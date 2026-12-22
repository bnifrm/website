/* Prüfungstrainer Fachgespräch. Inhalte stehen in lernen-daten.json.
   Alle Antworten bleiben im Browser (localStorage), nichts wird an einen Server geschickt. */
let D;                       // Inhalte
let S;                       // Lernstand
const SCHLUESSEL = "fachgespraech-v1";
const LEER = () => ({ v: 1, name: "", termin: "", text: {}, status: {}, kann: {}, quiz: {}, karten: {}, rechnen: [], wertung: {}, haken: {}, noten: {}, pruefung: null });
const $ = (id) => document.getElementById(id);

/* ---------- Kleine Helfer ---------- */
function h(tag, eig = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(eig)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== "list" && k !== "form") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kinder.flat(9).filter((x) => x !== null && x !== undefined && x !== false));
  return e;
}
const knopf = (text, tun, klasse = "") => h("button", { type: "button", className: "knopf " + klasse, onclick: tun }, text);
const mische = (a) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const zahl = (n, st = 2) => n.toLocaleString("de-DE", { minimumFractionDigits: Number.isInteger(n) ? 0 : st, maximumFractionDigits: st });
const euro = (n) => n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
const hat = (id) => Boolean((S.text[id] || "").trim());
const teilVon = (k) => D.teile.find((t) => t.id === k[0]);
const kapitel = (id) => D.kapitel.find((k) => k.id === id);

/* ---------- Speichern ---------- */
let speicherUhr;
let speicherGeht = true;
function lade() {
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    return roh ? { ...LEER(), ...JSON.parse(roh) } : LEER();
  } catch {
    return LEER();
  }
}
function schreibe() {
  clearTimeout(speicherUhr);
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(S));
    speicherGeht = true;
  } catch {
    speicherGeht = false;
  }
  $("speicher").hidden = speicherGeht;
}
function merke() {
  clearTimeout(speicherUhr);
  speicherUhr = setTimeout(schreibe, 300);
}

/* ---------- Bausteine ---------- */
function feld(id, zeilen = 4, platzhalter = "Deine Antwort", bezeichnung = "Deine Antwort") {
  const t = h("textarea", { rows: zeilen, value: S.text[id] || "", placeholder: platzhalter, "aria-label": bezeichnung });
  const passe = () => {
    t.style.height = "auto";
    if (t.scrollHeight) t.style.height = t.scrollHeight + 4 + "px";
  };
  t.addEventListener("input", () => {
    S.text[id] = t.value;
    passe();
    merke();
  });
  requestAnimationFrame(passe);
  return t;
}

function einschaetzung(id) {
  const gruppe = h("div", { className: "wahlreihe", role: "group", "aria-label": "Selbsteinschätzung" });
  [["sicher", "Sicher"], ["ueben", "Nochmal üben"]].forEach(([wert, text]) => {
    const b = h("button", { type: "button", className: "wahl", "aria-pressed": String(S.status[id] === wert) }, text);
    b.onclick = () => {
      S.status[id] = S.status[id] === wert ? undefined : wert;
      [...gruppe.children].forEach((c, i) => c.setAttribute("aria-pressed", String(S.status[id] === ["sicher", "ueben"][i])));
      merke();
    };
    gruppe.append(b);
  });
  return gruppe;
}

function aufgabe(a, nr, zeilen = 4) {
  return h("article", { className: "aufgabe", id: "a-" + a.id },
    h("h3", {}, h("span", { className: "nr" }, nr), " ", a.frage),
    feld(a.id, zeilen, "Deine Antwort", "Antwort zu: " + a.frage),
    h("details", { className: "loesung" }, h("summary", {}, "Lösung vergleichen"), h("p", {}, a.loesung)),
    einschaetzung(a.id));
}

const balken = (wert, von) => h("span", { className: "balken", "aria-hidden": "true" }, h("span", { style: `width:${von ? Math.round((wert / von) * 100) : 0}%` }));

function abschnitt(titel, ...inhalt) {
  return h("section", { className: "abschnitt" }, h("h2", {}, titel), h("div", {}, inhalt));
}

const stat = {
  aufgaben: (k) => {
    const a = (k ? [k] : D.kapitel).flatMap((x) => x.aufgaben);
    return [a.filter((x) => hat(x.id)).length, a.length];
  },
  quiz: (k) => {
    const q = D.quiz.filter((x) => !k || x.k === k.id);
    return [q.filter((x) => S.quiz[x.id]?.r).length, q.length];
  },
  karten: () => [D.karten.filter((c) => (S.karten[c.id] || 0) > 0).length, D.karten.length],
  faelle: () => [D.faelle.filter((f) => D.schritte.some((_, i) => hat(`${f.id}.s${i + 1}`))).length, D.faelle.length],
  fragen: () => {
    const f = [...D.fragen.V, ...D.fragen.P];
    return [f.filter((x) => hat(x.id)).length, f.length];
  }
};

/* ---------- Übersicht ---------- */
function seiteUebersicht(ziel) {
  const tage = () => {
    if (!S.termin) return "";
    const d = Math.round((new Date(S.termin + "T00:00") - new Date(new Date().toDateString())) / 864e5);
    return d > 1 ? `Noch ${d} Tage bis zur Prüfung.` : d === 1 ? "Morgen ist die Prüfung. Heute nur noch wiederholen." : d === 0 ? "Heute ist die Prüfung. Viel Erfolg!" : "Der Termin liegt in der Vergangenheit.";
  };
  const tageText = h("p", { className: "tage", role: "status" }, tage());
  const naechstes = D.kapitel.find((k) => !S.kann[k.id]) || D.kapitel[0];
  const zeile = (name, tab, [a, b], einheit) => h("a", { className: "kachel stand", href: "#" + tab, "data-tab": tab },
    h("div", { className: "bild zahl", "aria-hidden": "true" }, Math.round((a / b) * 100) + " %"), h("div", {}, h("h3", {}, name), h("p", {}, `${a} von ${b} ${einheit}`), balken(a, b)));

  ziel.append(
    h("p", { className: "einstieg" }, "Trainiere für das Fachgespräch der Kaufleute für Büromanagement in den Wahlqualifikationen Marketing und Vertrieb sowie Personalwirtschaft. Am Ende bekommst du alle Fragen und deine Antworten als PDF, das eine KI prüfen kann."),
    h("div", { className: "knoepfe" },
      h("a", { className: "knopf voll", href: "#lernen/" + naechstes.id }, `Weiter mit ${naechstes.id}`),
      h("a", { className: "knopf", href: "#faelle" }, "Probeprüfung starten")),
    abschnitt("Dein Stand", h("div", { className: "kacheln drei" },
      zeile("Aufgaben", "lernen", stat.aufgaben(), "beantwortet"),
      zeile("Quiz", "quiz", stat.quiz(), "richtig"),
      zeile("Karteikarten", "karten", stat.karten(), "gewusst"),
      zeile("Fallaufgaben", "faelle", stat.faelle(), "bearbeitet"),
      zeile("Prüferfragen", "fragen", stat.fragen(), "beantwortet"),
      h("a", { className: "kachel stand", href: "#rechnen", "data-tab": "rechnen" },
        h("div", { className: "bild zahl", "aria-hidden": "true" }, String(S.rechnen.length)),
        h("div", {}, h("h3", {}, "Rechnen"), h("p", {}, S.rechnen.length ? `gerechnet, ${S.rechnen.filter((r) => r.ok).length} davon richtig` : "Noch nichts gerechnet"))))),
    abschnitt("Prüfungstermin",
      h("div", { className: "zeile" },
        h("label", { className: "eingabe" }, "Datum aus deiner Einladung",
          h("input", { type: "date", value: S.termin, onchange: (e) => { S.termin = e.target.value; tageText.textContent = tage(); merke(); } })),
        tageText)),
    abschnitt("So läuft es ab",
      [["5 Min.", "Einführung", "Du bekommst zwei praxisbezogene Aufgaben und wählst eine."],
       ["20 Min.", "Vorbereitung", "Du löst den Fall allein. Deine Notizen werden nicht bewertet."],
       ["20 Min.", "Fachgespräch", "Du stellst deine Lösung vor, höchstens ca. 5 Minuten. Danach fragt der Ausschuss."]]
        .map(([z, t, p]) => h("div", { className: "station" }, h("div", { className: "zeit" }, z), h("div", {}, h("h3", {}, t), h("p", {}, p))))),
    abschnitt("Notenrechner", notenrechner()),
    h("p", { className: "hinweis" }, `Rechtsstand und Zahlen: ${D.stand}. Prüfe Ablauf und Hilfsmittel in deiner Einladung und aktuelle Werte kurz vor der Prüfung. Alle Angaben ohne Gewähr.`));
}

const note = (p) => (p >= 92 ? "sehr gut" : p >= 81 ? "gut" : p >= 67 ? "befriedigend" : p >= 50 ? "ausreichend" : p >= 30 ? "mangelhaft" : "ungenügend");

function notenrechner() {
  const aus = h("div", { className: "ergebnis", role: "status" });
  const rechne = () => {
    const [a, k, w] = ["ap1", "kbp", "wiso"].map((x) => parseInt(S.noten[x], 10));
    if ([a, k, w].some((x) => !(x >= 0 && x <= 100))) {
      aus.replaceChildren(h("p", {}, "Trag deine drei Ergebnisse ein (0 bis 100 Punkte). Dann siehst du, was du im Fachgespräch brauchst."));
      return;
    }
    const basis = a * 25 + k * 30 + w * 10;
    const bestanden = (f) => {
      const t2 = (k * 30 + w * 10 + f * 35) / 75;
      return Math.round((basis + f * 35) / 100) >= 50 && Math.round(t2) >= 50 && [k, w, f].filter((x) => x >= 50).length >= 2 && Math.min(k, w, f) >= 30;
    };
    const erstes = (pr) => { for (let f = 0; f <= 100; f++) if (pr(f)) return f; return null; };
    const zeilen = [["Bestehen", erstes(bestanden)], ...[["Note befriedigend", 67], ["Note gut", 81], ["Note sehr gut", 92]].map(([t, g]) => [t, erstes((f) => bestanden(f) && Math.round((basis + f * 35) / 100) >= g)])];
    aus.replaceChildren(h("dl", { className: "paare" }, zeilen.map(([t, f]) => [h("dt", {}, t), h("dd", {}, f === null ? "nicht mehr erreichbar" : `ab ${f} Punkten im Fachgespräch`)])));
  };
  const ein = (id, text) => h("label", { className: "eingabe" }, text,
    h("input", { type: "number", min: 0, max: 100, inputMode: "numeric", value: S.noten[id] || "", oninput: (e) => { S.noten[id] = e.target.value; rechne(); merke(); } }));
  rechne();
  return h("div", { className: "zeile" },
    h("div", { className: "felder" }, ein("ap1", "AP1 (25 %)"), ein("kbp", "Kundenbeziehungsprozesse (30 %)"), ein("wiso", "WiSo (10 %)")), aus);
}

/* ---------- Lernen ---------- */
function seiteLernen(ziel, id) {
  const k = kapitel(id);
  if (!k) {
    ziel.append(h("p", { className: "unterzeile" }, "Lies den Lernstoff, klapp ihn ein und beantworte die Aufgaben schriftlich. Vergleiche erst danach mit der Lösung. Lerne beide Wahlqualifikationen gleich gründlich."));
    D.teile.forEach((t) => ziel.append(abschnitt(t.titel, D.kapitel.filter((x) => x.id[0] === t.id).map((x) => {
      const [a, b] = stat.aufgaben(x);
      const [q, r] = stat.quiz(x);
      return h("a", { className: "zeile stand", href: "#lernen/" + x.id },
        h("h3", {}, `${x.id} ${x.titel}`),
        h("p", {}, `${a} von ${b} Aufgaben, ${q} von ${r} Quizfragen richtig${S.kann[x.id] ? ", sitzt" : ""}`), balken(a + q, b + r));
    }))));
    return;
  }
  const i = D.kapitel.indexOf(k);
  const nach = D.kapitel[i + 1];
  const haken = h("input", { type: "checkbox", checked: Boolean(S.kann[k.id]), onchange: (e) => { S.kann[k.id] = e.target.checked; merke(); } });
  ziel.append(
    h("a", { className: "zurueck", href: "#lernen" }, "Alle Kapitel"),
    h("h2", { className: "gross" }, `${k.id} ${k.titel}`),
    h("details", { className: "stoff", open: true },
      h("summary", {}, "Das musst du wissen"),
      k.wissen.map((w) => [h("h3", {}, w.titel), h("ul", { className: "punkte" }, w.punkte.map((p) => h("li", {}, p)))])),
    h("h2", { className: "zwischen" }, "Aufgaben"),
    h("p", { className: "hinweis" }, "Klapp den Lernstoff ein, bevor du antwortest. Am iPhone und iPad kannst du über das Mikrofon der Tastatur auch einsprechen, das übt gleich das freie Reden."),
    k.aufgaben.map((a) => aufgabe(a, a.id)),
    h("label", { className: "haken" }, haken, h("span", {}, "Ich kann das Thema ohne Unterlagen in einer Minute erklären.")),
    h("div", { className: "knoepfe" },
      knopf("Quiz zu diesem Kapitel", () => { quizWahl = { bereich: k.id, menge: 20 }; starteQuiz(); }, "voll"),
      nach && h("a", { className: "knopf", href: "#lernen/" + nach.id }, `Weiter mit ${nach.id}`)));
}

/* ---------- Quiz ---------- */
let quizWahl = { bereich: "alle", menge: 10 };
let runde = null;

function quizFragen(bereich) {
  if (bereich === "alle") return D.quiz;
  if (bereich === "fehler") return D.quiz.filter((q) => S.quiz[q.id] && !S.quiz[q.id].r);
  if (bereich === "neu") return D.quiz.filter((q) => !S.quiz[q.id]);
  return D.quiz.filter((q) => (bereich.length === 1 ? q.k[0] === bereich : q.k === bereich));
}
function starteQuiz(fragen) {
  const f = fragen || mische(quizFragen(quizWahl.bereich)).slice(0, quizWahl.menge);
  if (!f.length) return;
  runde = { fragen: f, i: 0, richtig: 0, falsch: [] };
  if (location.hash === "#quiz") zeige(); else location.hash = "#quiz";
}

function seiteQuiz(ziel) {
  if (runde) return runde.i < runde.fragen.length ? quizFrage(ziel) : quizEnde(ziel);
  const info = h("p", { className: "hinweis", role: "status" });
  const start = knopf("Quiz starten", () => starteQuiz(), "voll");
  const aktualisiere = () => {
    const n = quizFragen(quizWahl.bereich).length;
    start.disabled = !n;
    info.textContent = n ? `${n} Fragen in dieser Auswahl.` : "In dieser Auswahl gibt es gerade keine Fragen.";
  };
  const option = (w, t) => h("option", { value: w, selected: quizWahl.bereich === w }, t);
  ziel.append(
    h("p", { className: "unterzeile" }, "Auswahlfragen, Reihenfolgen und Zuordnungen. Nach jeder Antwort siehst du sofort die Erklärung."),
    h("div", { className: "felder oben" },
      h("label", { className: "eingabe" }, "Bereich",
        h("select", { onchange: (e) => { quizWahl.bereich = e.target.value; aktualisiere(); } },
          option("alle", "Alles gemischt"), option("neu", "Noch nicht beantwortet"), option("fehler", "Nur falsch beantwortete"),
          D.teile.map((t) => option(t.id, t.titel)),
          h("optgroup", { label: "Einzelnes Kapitel" }, D.kapitel.map((k) => option(k.id, `${k.id} ${k.titel}`))))),
      h("label", { className: "eingabe" }, "Anzahl",
        h("select", { onchange: (e) => { quizWahl.menge = Number(e.target.value); } },
          [10, 20, 50, 999].map((n) => h("option", { value: n, selected: quizWahl.menge === n }, n === 999 ? "Alle" : String(n)))))),
    info, h("div", { className: "knoepfe" }, start));
  aktualisiere();
}

function quizFrage(ziel) {
  const q = runde.fragen[runde.i];
  const rueck = h("div", { className: "rueckmeldung", role: "status" });
  const fertig = (ok, antwort, loesung) => {
    const alt = S.quiz[q.id];
    S.quiz[q.id] = { r: ok, a: antwort, n: (alt?.n || 0) + 1 };
    if (ok) runde.richtig++; else runde.falsch.push(q);
    schreibe();
    const weiter = knopf(runde.i + 1 < runde.fragen.length ? "Nächste Frage" : "Ergebnis ansehen", () => { runde.i++; zeige(); }, "voll");
    rueck.className = "rueckmeldung " + (ok ? "gut" : "schlecht");
    rueck.append(h("p", {}, h("strong", {}, ok ? "Richtig." : "Nicht richtig."), " ", ok ? "" : loesung), q.e ? h("p", {}, q.e) : "", weiter);
    weiter.focus({ preventScroll: true });
    rueck.scrollIntoView({ block: "nearest" });
  };
  ziel.append(
    h("div", { className: "quizkopf" }, h("span", {}, `Frage ${runde.i + 1} von ${runde.fragen.length}`), h("span", {}, `${q.k} ${kapitel(q.k).titel}`),
      h("button", { type: "button", className: "textknopf", onclick: () => { runde = null; zeige(); } }, "Beenden")),
    balken(runde.i, runde.fragen.length),
    h("h2", { className: "frage" }, q.f),
    q.art === "wahl" ? wahlFrage(q, fertig) : q.art === "ordnen" ? ordneFrage(q, fertig) : zuordnenFrage(q, fertig),
    rueck);
}

function wahlFrage(q, fertig) {
  const box = h("div", { className: "antworten" });
  mische([q.r, ...q.x]).forEach((t) => {
    const b = h("button", { type: "button", className: "antwort" }, t);
    b.onclick = () => {
      [...box.children].forEach((c) => {
        c.disabled = true;
        if (c.textContent === q.r) c.classList.add("richtig");
      });
      b.classList.add(t === q.r ? "richtig" : "falsch");
      fertig(t === q.r, t, `Richtig ist: ${q.r}.`.replace(/([.!?])\.$/, "$1"));
    };
    box.append(b);
  });
  return box;
}

function ordneFrage(q, fertig) {
  let gewaehlt = [];
  let vorrat = mische(q.r);
  if (vorrat.join() === q.r.join()) vorrat = [...vorrat.slice(1), vorrat[0]];
  const oben = h("ol", { className: "ordnung" });
  const unten = h("div", { className: "vorrat" });
  const box = h("div", {}, h("p", { className: "hinweis" }, "Tippe die Schritte in der richtigen Reihenfolge an. Ein Tipp auf einen gewählten Schritt nimmt ihn zurück."), oben, unten);
  const pruefe = knopf("Reihenfolge prüfen", () => {
    const ok = gewaehlt.join("|") === q.r.join("|");
    [...oben.children].forEach((li, i) => { li.firstChild.disabled = true; li.firstChild.classList.add(gewaehlt[i] === q.r[i] ? "richtig" : "falsch"); });
    pruefe.remove();
    fertig(ok, gewaehlt.join(" > "), "Richtige Reihenfolge: " + q.r.join(", ") + ".");
  }, "voll");
  const male = () => {
    oben.replaceChildren(...gewaehlt.map((t) => h("li", {}, h("button", { type: "button", className: "antwort", onclick: () => { gewaehlt = gewaehlt.filter((x) => x !== t); male(); } }, t))));
    unten.replaceChildren(...vorrat.filter((t) => !gewaehlt.includes(t)).map((t) => h("button", { type: "button", className: "antwort", onclick: () => { gewaehlt.push(t); male(); } }, t)));
    pruefe.hidden = gewaehlt.length < q.r.length;
  };
  male();
  box.append(pruefe);
  return box;
}

function zuordnenFrage(q, fertig) {
  const ziele = [...new Set(q.r.map((x) => x[1]))].sort((a, b) => a.localeCompare(b, "de"));
  const paare = mische(q.r);
  const auswahl = paare.map(([t]) => h("select", { "aria-label": t }, h("option", { value: "" }, "Bitte wählen"), ziele.map((z) => h("option", { value: z }, z))));
  const box = h("div", {}, h("div", { className: "zuordnung" }, paare.map(([t], i) => h("div", {}, h("span", {}, t), auswahl[i]))));
  const pruefe = knopf("Zuordnung prüfen", () => {
    auswahl.forEach((s, i) => { s.disabled = true; s.classList.add(s.value === paare[i][1] ? "richtig" : "falsch"); });
    pruefe.remove();
    fertig(auswahl.every((s, i) => s.value === paare[i][1]), paare.map(([t], i) => `${t}: ${auswahl[i].value}`).join("; "), "Richtig ist: " + paare.map(([t, z]) => `${t}: ${z}`).join("; ") + ".");
  }, "voll");
  pruefe.disabled = true;
  auswahl.forEach((s) => s.addEventListener("change", () => { pruefe.disabled = auswahl.some((x) => !x.value); }));
  box.append(pruefe);
  return box;
}

function quizEnde(ziel) {
  const { richtig, fragen, falsch } = runde;
  const p = Math.round((richtig / fragen.length) * 100);
  ziel.append(
    h("h2", { className: "gross" }, `${richtig} von ${fragen.length} richtig`),
    h("p", { className: "unterzeile" }, p >= 81 ? "Das sitzt. Wiederhole den Bereich in ein paar Tagen noch einmal." : p >= 50 ? "Gute Grundlage. Geh die Fehler gleich noch einmal durch." : "Lies den Lernstoff zu diesen Themen noch einmal und versuch es dann erneut."),
    falsch.length ? h("div", { className: "liste-falsch" }, h("h3", {}, "Falsch beantwortet"), h("ul", { className: "punkte" }, falsch.map((q) => h("li", {}, q.f, " ", h("a", { href: "#lernen/" + q.k }, `Kapitel ${q.k}`))))) : "",
    h("div", { className: "knoepfe" },
      falsch.length ? knopf("Fehler wiederholen", () => starteQuiz(mische(falsch)), "voll") : "",
      knopf("Neues Quiz", () => { runde = null; zeige(); }, falsch.length ? "" : "voll")));
}

/* ---------- Karteikarten ---------- */
let stapel = null;
let kartenWahl = "alle";
function seiteKarten(ziel) {
  const gruppen = [["alle", "Alle Karten"], ["B", "Marketing und Vertrieb"], ["C", "Personalwirtschaft"], ["Zahlen 2027", "Zahlen 2027"], ["Formel", "Formeln"], ["Frist", "Fristen"]];
  const passt = (c) => kartenWahl === "alle" || c.k === kartenWahl || (kartenWahl.length === 1 && /^[BC]\d/.test(c.k) && c.k[0] === kartenWahl);
  if (!stapel) {
    const n = (g) => { const alt = kartenWahl; kartenWahl = g; const r = D.karten.filter(passt); kartenWahl = alt; return `${r.filter((c) => S.karten[c.id] > 0).length} von ${r.length}`; };
    ziel.append(h("p", { className: "unterzeile" }, "Sag die Antwort laut, bevor du umdrehst. Karten, die du nicht wusstest, kommen zuerst wieder dran."),
      abschnitt("Stapel wählen", gruppen.map(([g, t]) => h("button", { type: "button", className: "zeile stand", onclick: () => {
        kartenWahl = g;
        stapel = { karten: mische(D.karten.filter(passt)).sort((a, b) => (S.karten[a.id] || 0) - (S.karten[b.id] || 0)).slice(0, 15), i: 0, gut: 0 };
        zeige();
      } }, h("h3", {}, t), h("p", {}, n(g) + " gewusst")))));
    return;
  }
  if (stapel.i >= stapel.karten.length) {
    ziel.append(h("h2", { className: "gross" }, `${stapel.gut} von ${stapel.karten.length} gewusst`),
      h("div", { className: "knoepfe" }, knopf("Weitere Karten", () => { stapel = null; zeige(); }, "voll")));
    return;
  }
  const c = stapel.karten[stapel.i];
  const antwort = h("div", { className: "karten-rueck", role: "status" });
  const weiter = (gut) => { S.karten[c.id] = gut ? Math.min(3, (S.karten[c.id] || 0) + 1) : 0; if (gut) stapel.gut++; schreibe(); stapel.i++; zeige(); };
  const karte = h("div", { className: "karte-gross" }, h("div", { className: "seite vorn" }, h("h2", {}, c.v)), h("div", { className: "seite hinten" }, h("h3", {}, c.v), antwort));
  const drehe = () => {
    if (karte.classList.contains("gedreht")) return;
    karte.classList.add("gedreht");
    antwort.append(h("p", {}, c.h));
    const gut = knopf("Gewusst", () => weiter(true), "voll");
    leiste.replaceChildren(gut, knopf("Nochmal zeigen", () => weiter(false)));
    gut.focus({ preventScroll: true });
  };
  karte.addEventListener("click", drehe);
  const leiste = h("div", { className: "knoepfe" }, knopf("Umdrehen", drehe, "voll"));
  ziel.append(h("div", { className: "quizkopf" }, h("span", {}, `Karte ${stapel.i + 1} von ${stapel.karten.length}`), h("span", {}, kapitel(c.k)?.titel || c.k),
    h("button", { type: "button", className: "textknopf", onclick: () => { stapel = null; zeige(); } }, "Beenden")),
    karte, leiste);
}

/* ---------- Rechentrainer ---------- */
const zz = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const aus = (...x) => x[zz(0, x.length - 1)];
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const RECHNEN = {
  marktanteil: ["Marktanteil", () => { const v = zz(10, 60) * 1e5, p = zz(4, 30), u = v * p / 100; return { f: `Das Marktvolumen beträgt ${zahl(v)} €. Dein Betrieb setzt ${zahl(u)} € um. Wie hoch ist der Marktanteil in Prozent?`, a: p, e: "%", l: `${zahl(u)} ÷ ${zahl(v)} × 100 = ${p} %` }; }],
  werberendite: ["Werberendite", () => { const k = zz(4, 20) * 500, w = zz(3, 12) / 2; return { f: `Eine Kampagne kostet ${zahl(k)} €. Der Umsatz steigt dadurch um ${zahl(k * w)} €. Wie hoch ist die Werberendite?`, a: w, e: "", l: `${zahl(k * w)} ÷ ${zahl(k)} = ${zahl(w)}` }; }],
  kritisch: ["Kritischer Umsatz", () => { const p = zz(1, 4), d = zz(3, 8), u = zz(4, 16) * 5000, x = u * d / 100; return { f: `Ein Reisender bekommt ${zahl(x)} € Fixum und ${p} % Provision, ein Handelsvertreter ${p + d} % Provision. Wie hoch ist der kritische Umsatz im Monat?`, a: u, e: "€", l: `${zahl(x)} ÷ (${p + d} % − ${p} %) = ${zahl(x)} ÷ ${zahl(d / 100)} = ${zahl(u)} €` }; }],
  vertreter: ["Reisender oder Handelsvertreter", () => { const p = zz(1, 4), d = zz(3, 8), k = zz(6, 14) * 5000, x = k * d / 100, u = k + aus(-3, -2, -1, 1, 2, 3) * 5000, re = x + u * p / 100, hv = u * (p + d) / 100; return { f: `Reisender: ${zahl(x)} € Fixum plus ${p} % Provision. Handelsvertreter: ${p + d} % Provision. Erwarteter Umsatz: ${zahl(u)} €. Um wie viel Euro ist die günstigere Lösung im Monat günstiger?`, a: Math.abs(re - hv), e: "€", l: `Reisender: ${zahl(x)} + ${zahl(u * p / 100)} = ${zahl(re)} €. Handelsvertreter: ${zahl(hv)} €. Der ${re < hv ? "Reisende" : "Handelsvertreter"} ist ${zahl(Math.abs(re - hv))} € günstiger.` }; }],
  verkauf: ["Listenverkaufspreis", () => { const s = zz(4, 60) * 50, g = zz(4, 12) * 2.5, sk = aus(2, 3), ra = aus(5, 10, 15, 20), b = r2(s * (1 + g / 100)), z = r2(b / (1 - sk / 100)), l = r2(z / (1 - ra / 100)); return { f: `Selbstkosten ${zahl(s)} €, Gewinnzuschlag ${zahl(g, 1)} %, Kundenskonto ${sk} %, Kundenrabatt ${ra} %. Wie hoch ist der Listenverkaufspreis netto? Runde nach jedem Schritt auf Cent.`, a: l, e: "€", t: 0.03, l: `Barverkaufspreis ${euro(b)}, Zielverkaufspreis ${euro(b)} ÷ ${zahl(1 - sk / 100)} = ${euro(z)}, Listenverkaufspreis ${euro(z)} ÷ ${zahl(1 - ra / 100)} = ${euro(l)}` }; }],
  zinsen: ["Verzugszinsen", () => { const b = zz(4, 40) * 500, f = Math.random() < 0.6, t = zz(2, 12) * 10, s = 2 + (f ? 9 : 5), z = r2(b * s / 100 * t / 360); return { f: `${f ? "Ein Unternehmen" : "Ein Verbraucher"} zahlt eine Rechnung eines Händlers über ${zahl(b)} € mit ${t} Tagen Verzug. Der Basiszinssatz sei 2 %. Wie hoch sind die Verzugszinsen (360 Tage, ohne Pauschale)?`, a: z, e: "€", t: 0.02, l: `Zinssatz 2 + ${f ? 9 : 5} = ${s} %. ${zahl(b)} × ${s} % × ${t} ÷ 360 = ${euro(z)}${f ? ". Zwischen Unternehmen kommen 40 € Pauschale dazu." : ""}` }; }],
  krank: ["Krankenquote", () => { const m = zz(1, 6) * 10, q = zz(4, 20) / 2, s = m * 220, t = s * q / 100; return { f: `${m} Mitarbeiter haben je 220 Soll-Arbeitstage. Es gab ${zahl(t)} Krankheitstage. Wie hoch ist die Krankenquote in Prozent?`, a: q, e: "%", l: `${m} × 220 = ${zahl(s)} Soll-Tage. ${zahl(t)} ÷ ${zahl(s)} × 100 = ${zahl(q, 1)} %` }; }],
  fluktuation: ["Fluktuationsquote", () => { const b = zz(2, 12) * 10, a = zz(1, Math.max(2, Math.floor(b / 7))), q = Math.round(a / b * 1000) / 10; return { f: `Bei durchschnittlich ${b} Mitarbeitern gab es ${a} ${a === 1 ? "Abgang" : "Abgänge"}. Wie hoch ist die Fluktuationsquote in Prozent (eine Nachkommastelle)?`, a: q, e: "%", t: 0.06, l: `${a} ÷ ${b} × 100 = ${zahl(q, 1)} %` }; }],
  bedarf: ["Nettopersonalbedarf", () => { const best = zz(20, 60), ab = zz(2, 6), zu = zz(1, 3), n = zz(1, 7), br = best - ab + zu + n; return { f: `Benötigt werden ${br} Stellen, besetzt sind ${best}. ${ab} Mitarbeiter gehen, ${zu} ${zu === 1 ? "kommt" : "kommen"} sicher dazu. Wie hoch ist der Nettopersonalbedarf?`, a: n, e: "Stellen", l: `${br} − (${best} − ${ab} + ${zu}) = ${br} − ${best - ab + zu} = ${n}` }; }],
  teilzeit: ["Urlaub bei Teilzeit", () => { const t = zz(2, 5); return { f: `Jemand arbeitet an ${t} Tagen pro Woche. Wie viele Arbeitstage Urlaub sind gesetzlich mindestens vorgeschrieben?`, a: 4 * t, e: "Tage", l: `24 Werktage ÷ 6 × ${t} = ${4 * t} Arbeitstage` }; }],
  teilurlaub: ["Teilurlaub", () => { const j = aus(24, 30), m = j === 30 ? aus(2, 4) : aus(2, 3, 4, 5), start = 13 - m; return { f: `Ein Mitarbeiter beginnt am 01.${String(start).padStart(2, "0")}. und hat ${j} Tage Jahresurlaub. Wie viele Urlaubstage hat er im Eintrittsjahr?`, a: j / 12 * m, e: "Tage", l: `Die Wartezeit von 6 Monaten ist im Eintrittsjahr nicht erfüllt: ${j} ÷ 12 × ${m} volle Monate = ${j / 12 * m} Tage` }; }],
  minijob: ["Minijob-Stunden 2027", () => { const l = r2(14.6 + zz(0, 16) * 0.25), s = Math.floor(633 / l + 1e-9); return { f: `Eine Aushilfe verdient ${euro(l)} pro Stunde. Wie viele volle Stunden darf sie 2027 im Monat höchstens arbeiten, damit es ein Minijob bleibt?`, a: s, e: "Stunden", l: `633 ÷ ${zahl(l)} = ${zahl(633 / l)}, also höchstens ${s} Stunden (${euro(r2(s * l))})` }; }],
  netto: ["Nettoentgelt", () => { const b = zz(24, 44) * 100, st = r2(b * (0.075 + (b - 2400) / 30000)), k = r2(st * 0.09), sv = r2(b * 0.2115), n = r2(b - st - k - sv); return { f: `Brutto ${zahl(b)} €, Lohnsteuer laut Tabelle ${euro(st)}, Kirchensteuer 9 %, kein Soli. Arbeitnehmeranteil zur Sozialversicherung insgesamt 21,15 %. Wie hoch ist das Netto?`, a: n, e: "€", t: 0.03, l: `Kirchensteuer ${euro(k)}, Sozialversicherung ${euro(sv)}. ${euro(b)} − ${euro(st)} − ${euro(k)} − ${euro(sv)} = ${euro(n)}` }; }],
  kosten: ["Arbeitgeberkosten", () => { const b = zz(24, 44) * 100, sv = r2(b * 0.2115), u = r2(b * 0.02), g = r2(b + sv + u); return { f: `Brutto ${zahl(b)} €, Arbeitgeberanteil zur Sozialversicherung 21,15 %, Umlagen und Berufsgenossenschaft zusammen 2 %. Was kostet der Mitarbeiter den Arbeitgeber im Monat?`, a: g, e: "€", t: 0.03, l: `${euro(b)} + ${euro(sv)} + ${euro(u)} = ${euro(g)}` }; }],
  note: ["Gesamtergebnis der Prüfung", () => { const [a, k, w, f] = [zz(55, 95), zz(50, 92), zz(50, 95), zz(50, 95)], s = a * 25 + k * 30 + w * 10 + f * 35, g = Math.round(s / 100); return { f: `AP1 ${a} Punkte, Kundenbeziehungsprozesse ${k}, WiSo ${w}, Fachgespräch ${f}. Wie viele Punkte hat das Gesamtergebnis (gerundet)?`, a: g, e: "Punkte", l: `(${a} × 25 + ${k} × 30 + ${w} × 10 + ${f} × 35) ÷ 100 = ${zahl(s / 100)} → ${g} Punkte, Note ${note(g)}` }; }]
};
const liesZahl = (t) => {
  let s = t.replace(/[€%\s]|[a-zäöü]+\.?$/gi, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
};
let rechenTyp = "zufall";
let rechnung = null;
function seiteRechnen(ziel) {
  const neu = () => { const t = rechenTyp === "zufall" ? aus(...Object.keys(RECHNEN)) : rechenTyp; rechnung = { typ: t, ...RECHNEN[t][1]() }; };
  if (!rechnung) neu();
  const q = rechnung;
  const ein = h("input", { type: "text", inputMode: "decimal", autocomplete: "off", "aria-label": "Dein Ergebnis" });
  const rueck = h("div", { className: "rueckmeldung", role: "status" });
  const form = h("form", { className: "rechenform", onsubmit: (e) => {
    e.preventDefault();
    const n = liesZahl(ein.value);
    if (Number.isNaN(n)) { rueck.className = "rueckmeldung"; rueck.replaceChildren(h("p", {}, "Gib eine Zahl ein, z. B. 1.234,56.")); return; }
    const ok = Math.abs(n - q.a) <= (q.t || 0.005);
    S.rechnen.push({ t: RECHNEN[q.typ][0], f: q.f, a: ein.value.trim(), l: q.l, ok });
    S.rechnen = S.rechnen.slice(-100);
    schreibe();
    ein.disabled = true;
    pruefen.remove();
    const weiter = knopf("Nächste Aufgabe", () => { neu(); zeige(); }, "voll");
    rueck.className = "rueckmeldung " + (ok ? "gut" : "schlecht");
    rueck.replaceChildren(h("p", {}, h("strong", {}, ok ? "Richtig." : "Nicht richtig.")), h("p", {}, q.l), weiter);
    weiter.focus({ preventScroll: true });
  } });
  const pruefen = h("button", { type: "submit", className: "knopf voll" }, "Prüfen");
  form.append(h("div", { className: "mit-einheit" }, ein, h("span", {}, q.e)), pruefen);
  ziel.append(
    h("p", { className: "unterzeile" }, "Jede Aufgabe kommt mit neuen Zahlen. Rechne mit dem Taschenrechner und schreib die Schritte mit."),
    h("div", { className: "felder oben" }, h("label", { className: "eingabe" }, "Aufgabentyp",
      h("select", { onchange: (e) => { rechenTyp = e.target.value; neu(); zeige(); } },
        h("option", { value: "zufall" }, "Zufällig gemischt"), Object.entries(RECHNEN).map(([k, [t]]) => h("option", { value: k, selected: rechenTyp === k }, t))))),
    h("h2", { className: "frage" }, q.f), form, rueck,
    h("p", { className: "hinweis" }, "Formeln findest du unter ", h("a", { href: "#nachschlagen" }, "Nachschlagen"), "."));
}

/* ---------- Zeitmesser ---------- */
let zeit = null; // { art: "ab" | "auf", start, dauer }
let zeitUhr;
function ton() {
  try {
    const c = new (window.AudioContext || window.webkitAudioContext)();
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.value = 660;
    g.gain.value = 0.15;
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + 0.5);
  } catch { /* ohne Ton geht es auch */ }
}
function starteZeit(art, minuten, text) {
  zeit = { art, start: Date.now(), dauer: minuten * 60, text };
  clearInterval(zeitUhr);
  zeitUhr = setInterval(zeigeZeit, 500);
  zeigeZeit();
}
function stoppeZeit() {
  clearInterval(zeitUhr);
  zeit = null;
  $("zeit").hidden = true;
}
function zeigeZeit() {
  if (!zeit) return;
  const s = Math.floor((Date.now() - zeit.start) / 1000);
  const rest = zeit.dauer - s;
  if (rest <= 0 && !zeit.um) { zeit.um = true; ton(); }
  const n = zeit.art === "ab" ? Math.max(0, rest) : s;
  const m = s / 60;
  const phase = zeit.art === "auf" ? (rest < 0 ? "Über der Zeit, komm zum Fazit." : zeit.text)
    : rest <= 0 ? "Die Zeit ist um." : m < 3 ? "Lesen, Arbeitsaufträge markieren, Kernproblem notieren" : m < 13 ? "Lösung nach dem Schema skizzieren" : m < 17 ? "Vortrag gliedern: Einstieg, Kernschritte, Fazit" : "Wahrscheinliche Nachfragen notieren, durchatmen";
  $("zeit").hidden = false;
  $("zeit").classList.toggle("um", rest <= 0);
  $("zeit-wert").textContent = `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
  if ($("zeit-text").textContent !== phase) $("zeit-text").textContent = phase;
}

/* ---------- Fallaufgaben ---------- */
let ziehung = null;
const fallKopf = (f) => [
  h("p", { className: "lage" }, f.lage),
  h("ol", { className: "auftraege" }, f.auftraege.map((a) => h("li", {}, a)))];
const fallTeil = (f) => (f.id[0] === "M" ? "Marketing und Vertrieb" : "Personalwirtschaft");

function seiteFaelle(ziel, id) {
  const f = D.faelle.find((x) => x.id === id);
  if (f) return S.pruefung?.id === id ? fallPruefung(ziel, f) : fallUeben(ziel, f);
  const modus = h("select", {}, h("option", { value: "MP" }, "Eine aus jeder Wahlqualifikation"), h("option", { value: "MM" }, "Beide aus Marketing und Vertrieb"), h("option", { value: "PP" }, "Beide aus Personalwirtschaft"));
  ziel.append(h("p", { className: "unterzeile" }, "Alle Fälle spielen in der fiktiven Muster Nutzfahrzeuge GmbH: Handel mit Lkw und Transportern, eigene Werkstatt, 85 Mitarbeitende, Betriebsrat vorhanden."));
  if (S.pruefung) ziel.append(h("p", { className: "hinweis" }, "Du hast eine Probeprüfung begonnen. ", h("a", { href: "#faelle/" + S.pruefung.id }, "Weitermachen")));
  if (ziehung) {
    ziel.append(h("h2", { className: "zwischen" }, "Wähle eine Aufgabe"),
      h("p", { className: "hinweis" }, "Nimm die, zu der dir sofort drei Lösungsschritte, eine Rechtsgrundlage und ein Beispiel einfallen. Mit der Wahl startet die Vorbereitungszeit."),
      ziehung.map((x) => h("article", { className: "aufgabe" }, h("h3", {}, x.titel), h("p", { className: "fakten" }, fallTeil(x)), fallKopf(x),
        knopf("Diese Aufgabe nehmen", () => {
          const altText = D.schritte.some((_, i) => hat(`${x.id}.s${i + 1}`));
          if (altText && !confirm("Zu diesem Fall gibt es schon Antworten. Für die Probeprüfung werden sie gelöscht. Fortfahren?")) return;
          Object.keys(S.text).filter((k) => k.startsWith(x.id + ".")).forEach((k) => delete S.text[k]);
          delete S.wertung[x.id];
          S.pruefung = { id: x.id, phase: 1, n: 0, start: Date.now() };
          ziehung = null;
          schreibe();
          starteZeit("ab", 20);
          location.hash = "#faelle/" + x.id;
        }, "voll"))),
      h("div", { className: "knoepfe" }, knopf("Abbrechen", () => { ziehung = null; zeige(); })));
    return;
  }
  ziel.append(
    abschnitt("Probeprüfung", h("div", { className: "zeile" },
      h("p", {}, "Wie in echt: zwei Aufgaben zur Wahl, 20 Minuten Vorbereitung, Vortrag, Nachfragen, dann die Auswertung."),
      h("label", { className: "eingabe" }, "Welche Aufgaben willst du bekommen?", modus),
      h("div", { className: "knoepfe" }, knopf("Aufgaben ziehen", () => {
        const [a, b] = modus.value;
        const m = mische(D.faelle);
        const eins = m.find((x) => x.id[0] === a);
        ziehung = [eins, m.find((x) => x.id[0] === b && x !== eins)];
        zeige();
        scrollTo(0, 0);
      }, "voll")))),
    ["M", "P"].map((t) => abschnitt(t === "M" ? "Marketing und Vertrieb" : "Personalwirtschaft", D.faelle.filter((x) => x.id[0] === t).map((x) => {
      const n = D.schritte.filter((_, i) => hat(`${x.id}.s${i + 1}`)).length;
      return h("a", { className: "zeile stand", href: "#faelle/" + x.id }, h("h3", {}, `${x.id} ${x.titel}`), h("p", {}, n ? `${n} von 6 Schritten bearbeitet` : x.lage), n ? balken(n, 6) : "");
    }))));
}

const sechsFelder = (f) => h("div", { className: "sechs" }, D.schritte.map(([t, hilfe], i) => h("label", {}, h("strong", {}, `${i + 1}. ${t}`), h("span", {}, hilfe), feld(`${f.id}.s${i + 1}`, 4, "Stichworte", t))));

function bewertung(f) {
  const w = (S.wertung[f.id] ||= {});
  return h("div", { className: "zuordnung" }, D.kriterien.map((k, i) => h("div", {}, h("span", {}, k),
    h("select", { "aria-label": k, onchange: (e) => { w[i] = e.target.value; merke(); } },
      h("option", { value: "" }, "Bewerten"), ["1 sehr gut", "2 gut", "3 mittel", "4 schwach", "5 sehr schwach"].map((t) => h("option", { value: t[0], selected: w[i] === t[0] }, t))))));
}

function fallUeben(ziel, f) {
  ziel.append(
    h("a", { className: "zurueck", href: "#faelle" }, "Alle Fälle"),
    h("h2", { className: "gross" }, `${f.id} ${f.titel}`), h("p", { className: "unterzeile" }, fallTeil(f)), fallKopf(f),
    h("div", { className: "knoepfe" }, knopf("20-Minuten-Timer starten", () => starteZeit("ab", 20))),
    h("h2", { className: "zwischen" }, "Deine Lösung"), sechsFelder(f),
    h("h2", { className: "zwischen" }, "Dein Vortrag"),
    h("p", { className: "hinweis" }, "Halte den Vortrag laut, 3 bis 4 Minuten. Hier kannst du ihn einsprechen oder in Stichworten festhalten."),
    feld(f.id + ".v", 5, "Dein Vortrag", "Vortrag"),
    h("div", { className: "knoepfe" }, knopf("Stoppuhr für den Vortrag", () => starteZeit("auf", 5, "Vortrag läuft, Ziel sind 3 bis 4 Minuten"))),
    h("h2", { className: "zwischen" }, "Nachfragen des Ausschusses"), f.nachfragen.map((n, i) => aufgabe(n, String(i + 1), 3)),
    h("details", { className: "loesung gross-details" }, h("summary", {}, "Lösungsskizze zum Fall"), h("p", {}, f.loesung)),
    h("h2", { className: "zwischen" }, "Bewerte dich selbst"), h("p", { className: "hinweis" }, "Noch besser: Lass jemanden zuhören und bewerten."), bewertung(f));
}

function fallPruefung(ziel, f) {
  const P = S.pruefung;
  const zu = (phase) => { P.phase = phase; schreibe(); zeige(); scrollTo(0, 0); };
  const schritt = ["", "Vorbereitung", "Vortrag", "Fachgespräch", "Auswertung"][P.phase];
  ziel.append(h("div", { className: "quizkopf" }, h("span", {}, `Probeprüfung, Schritt ${P.phase} von 4: ${schritt}`),
    h("button", { type: "button", className: "textknopf", onclick: () => { if (confirm("Probeprüfung beenden? Deine Antworten bleiben erhalten.")) { S.pruefung = null; stoppeZeit(); schreibe(); zeige(); } } }, "Beenden")),
    h("h2", { className: "gross" }, f.titel));
  if (P.phase === 1) {
    if (!zeit && Date.now() - P.start < 20 * 6e4) { starteZeit("ab", 20); zeit.start = P.start; zeigeZeit(); }
    ziel.append(fallKopf(f), sechsFelder(f), h("div", { className: "knoepfe" }, knopf("Vorbereitung beenden", () => { stoppeZeit(); zu(2); }, "voll")));
  } else if (P.phase === 2) {
    ziel.append(h("p", { className: "unterzeile" }, "Stell Aufgabe und Lösung laut vor, 3 bis 4 Minuten. Deine Notizen stehen unten."),
      h("div", { className: "knoepfe" }, knopf("Vortrag beginnen", () => starteZeit("auf", 5, "Vortrag läuft, Ziel sind 3 bis 4 Minuten"), "voll"), knopf("Vortrag beenden", () => { stoppeZeit(); P.n = 0; zu(3); })),
      h("p", { className: "hinweis" }, "Wenn du den Vortrag einsprichst oder in Stichworten festhältst, landet er im PDF."),
      feld(f.id + ".v", 6, "Dein Vortrag", "Vortrag"),
      h("h2", { className: "zwischen" }, "Deine Notizen"), sechsFelder(f));
  } else if (P.phase === 3) {
    const n = f.nachfragen[P.n];
    ziel.append(h("p", { className: "hinweis" }, `Frage ${P.n + 1} von ${f.nachfragen.length} des Ausschusses`), h("h3", { className: "frage" }, n.frage),
      feld(n.id, 5, "Antworte laut und halte die Kernpunkte fest", n.frage),
      h("p", { className: "hinweis" }, "Denk an die Formel: Aussage, Begründung, Beispiel."),
      h("div", { className: "knoepfe" }, knopf(P.n + 1 < f.nachfragen.length ? "Nächste Frage" : "Zur Auswertung", () => { if (P.n + 1 < f.nachfragen.length) { P.n++; zu(3); } else zu(4); }, "voll")));
  } else {
    ziel.append(h("p", { className: "unterzeile" }, "Vergleiche deine Lösung mit der Skizze. Ein anderer Lösungsweg ist in Ordnung, wenn du ihn gut begründest."),
      h("h2", { className: "zwischen" }, "Lösungsskizze"), h("p", {}, f.loesung),
      h("h2", { className: "zwischen" }, "Deine Lösung"), sechsFelder(f),
      h("h2", { className: "zwischen" }, "Nachfragen"), f.nachfragen.map((n, i) => aufgabe(n, String(i + 1), 3)),
      h("h2", { className: "zwischen" }, "Bewerte dich selbst"), bewertung(f),
      h("div", { className: "knoepfe" }, knopf("Probeprüfung abschließen", () => { S.pruefung = null; schreibe(); location.hash = "#auswertung"; }, "voll")));
  }
}

/* ---------- Prüferfragen ---------- */
function seiteFragen(ziel) {
  const alle = [...D.fragen.V, ...D.fragen.P];
  ziel.append(h("p", { className: "unterzeile" }, "Typische Fragen aus dem Fachgespräch. Antworte laut nach der Formel Aussage, Begründung, Beispiel und schreib die Kernpunkte auf."),
    h("div", { className: "knoepfe" }, knopf("Zufällige offene Frage", () => {
      const offen = alle.filter((x) => !hat(x.id));
      const x = aus(...(offen.length ? offen : alle));
      const e = $("a-" + x.id);
      e.scrollIntoView({ block: "start" });
      e.querySelector("textarea").focus({ preventScroll: true });
    }, "voll")),
    [["V", "Marketing und Vertrieb"], ["P", "Personalwirtschaft"]].map(([g, t]) => [h("h2", { className: "zwischen" }, t), D.fragen[g].map((x, i) => aufgabe(x, String(i + 1), 3))]));
}

/* ---------- Nachschlagen ---------- */
function seiteNachschlagen(ziel) {
  const liste = (p) => h("dl", { className: "paare" }, p.map(([a, b]) => [h("dt", {}, a), h("dd", {}, b)]));
  ziel.append(
    abschnitt("Zahlen 2027", liste(D.zahlen)), abschnitt("Formeln", liste(D.formeln)), abschnitt("Fristen", liste(D.fristen)),
    abschnitt("Im Gespräch", D.tipps.map((t) => h("div", { className: "zeile" }, h("h3", {}, t.titel), h("ul", { className: "punkte" }, t.punkte.map((p) => h("li", {}, p)))))),
    abschnitt("Lernplan und Checklisten", D.checklisten.map((c, i) => h("div", { className: "zeile" }, h("h3", {}, c.titel), c.punkte.map((p, j) => {
      const id = `${i}.${j}`;
      return h("label", { className: "haken" }, h("input", { type: "checkbox", checked: Boolean(S.haken[id]), onchange: (e) => { S.haken[id] = e.target.checked; merke(); } }), h("span", {}, p));
    })))),
    abschnitt("Gesetze", h("div", { className: "zeile" }, h("p", {}, "BGB, HGB, UWG, ArbZG, BUrlG, EFZG, KSchG, BetrVG und AGG kannst du kostenlos lesen auf ", h("a", { href: "https://www.gesetze-im-internet.de", target: "_blank", rel: "noopener" }, "gesetze-im-internet.de"), "."))));
}

/* ---------- Auswertung und PDF ---------- */
const AUFTRAG = () => [
  "Du bist Mitglied im IHK-Prüfungsausschuss für Kaufleute für Büromanagement (Abschlussprüfung Teil 2, Fachaufgabe in der Wahlqualifikation, klassische Variante mit Fallaufgabe). Dieses PDF enthält Übungsfragen und meine Antworten zu Marketing und Vertrieb sowie Personalwirtschaft.",
  "1. Prüfe jede beantwortete Frage fachlich: richtig, teilweise richtig oder falsch. Begründe kurz.",
  "2. Ergänze bei Fehlern und Lücken die richtige Antwort mit Rechtsgrundlage, Frist oder Rechenweg.",
  "3. Fragen mit Betriebsbezug haben keine einzige richtige Lösung. Bewerte dort, ob die Antwort fachlich stimmt und begründet ist.",
  `4. Die Musterlösungen sind eine Orientierung, Rechtsstand ${D.stand}. Weise mich darauf hin, wenn sich etwas geändert hat.`,
  "5. Bewerte jede bearbeitete Fallaufgabe mit 0 bis 100 Punkten nach dem IHK-Schlüssel. Kriterien: Aufgabe erfasst, Vorgehen erörtert, Lösung begründet und reflektiert, kundenorientiert, Recht, Wirtschaftlichkeit und Ökologie beachtet, Kommunikation berücksichtigt.",
  "6. Nicht beantwortete Fragen nur zählen, nicht für mich beantworten.",
  "7. Fasse am Ende zusammen: drei Stärken, die drei größten Lücken und einen Lernplan für die nächsten sieben Tage. Stell mir danach nacheinander fünf mündliche Nachfragen zu meinen schwächsten Themen."
];

function ladePDF() {
  if (window.jspdf) return Promise.resolve();
  return new Promise((ja, nein) => {
    const s = h("script", { src: "/jspdf.umd.min.js" });
    s.onload = ja;
    s.onerror = () => { s.remove(); nein(new Error("jspdf")); };
    document.head.append(s);
  });
}

// Die eingebaute PDF-Schrift kennt nur westeuropäische Zeichen.
function pdfText(t) {
  const ersatz = { "−": "-", "→": "->", "←": "<-", "≥": ">=", "≤": "<=", "≈": "ca.", "≠": "ungleich", "✓": "x", "ı": "i", "ł": "l", "Ł": "L", "\u00a0": " ", "\u202f": " ", "\t": "  " };
  return [...String(t).normalize("NFC")].map((c) => {
    if (ersatz[c] !== undefined) return ersatz[c];
    if (c === "\n" || (c >= " " && c <= "~") || (c >= "¡" && c <= "ÿ") || "€‚ƒ„…†‡‰Š‹ŒŽ‘’“”•–—™š›œžŸ".includes(c)) return c;
    const ohne = c.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return /^[ -~]+$/.test(ohne) ? ohne : "";
  }).join("");
}

function bauePDF(o) {
  const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
  const L = 18, B = 174, U = 278;
  let y = 20;
  const platz = (mm) => { if (y + mm > U) { doc.addPage(); y = 20; } };
  const text = (t, { g = 10, fett = false, farbe = [23, 35, 29], ein = 0, nach = 1.5, halte = 0 } = {}) => {
    doc.setFont("helvetica", fett ? "bold" : "normal").setFontSize(g).setTextColor(...farbe);
    const zh = g * 0.3528 * 1.38;
    const zeilen = pdfText(t).split("\n").flatMap((z) => doc.splitTextToSize(z || " ", B - ein));
    platz(Math.min(zeilen.length, 2) * zh + halte);
    zeilen.forEach((z) => {
      platz(zh);
      doc.setFont("helvetica", fett ? "bold" : "normal").setFontSize(g).setTextColor(...farbe);
      doc.text(z, L + ein, y + zh * 0.75);
      y += zh;
    });
    y += nach;
  };
  const gruen = [18, 112, 74], leise = [85, 101, 92];
  const teil = (t) => { if (y > 24) { doc.addPage(); y = 20; } text(t, { g: 16, fett: true, farbe: gruen, nach: 4 }); };
  const kap = (t) => { y += 3; platz(24); doc.setDrawColor(...gruen).setLineWidth(0.4).line(L, y, L + B, y); y += 3; text(t, { g: 12, fett: true, nach: 2.5, halte: 14 }); };
  let nFragen = 0, nAntworten = 0;
  const frage = (nr, f, antwort, loesung, status) => {
    nFragen++;
    text(`${nr}  ${f}`, { fett: true, nach: 1, halte: 6 });
    if (antwort) nAntworten++;
    text(antwort ? "Antwort: " + antwort : "Antwort: (nicht beantwortet)", { ein: 4, farbe: antwort ? undefined : leise });
    if (status) text("Selbsteinschätzung: " + (status === "sicher" ? "sicher" : "nochmal üben"), { g: 9, ein: 4, farbe: leise, nach: 1 });
    if (o.loesungen && loesung && antwort) text("Musterlösung: " + loesung, { g: 9, ein: 4, farbe: leise });
    y += 2;
  };
  const will = (id) => !o.nurBearbeitet || hat(id);
  const T = (id) => (S.text[id] || "").trim();

  // Deckblatt
  text("Fachgespräch AP2: Fragen und Antworten", { g: 20, fett: true, nach: 2 });
  text("Kaufleute für Büromanagement, Marketing und Vertrieb, Personalwirtschaft", { g: 11, farbe: leise, nach: 4 });
  if (S.name.trim()) text("Name: " + S.name.trim(), { nach: 0.5 });
  text("Erstellt am " + new Date().toLocaleDateString("de-DE"), { nach: 0.5 });
  const standY = y, standSeite = doc.getNumberOfPages();
  y += 9;
  text("Auftrag an die KI", { g: 13, fett: true, farbe: gruen, nach: 2 });
  AUFTRAG().forEach((z) => text(z, { nach: 1.8 }));

  if (o.aufgaben) {
    const ks = D.kapitel.map((k) => [k, k.aufgaben.filter((a) => will(a.id))]).filter(([, a]) => a.length);
    if (ks.length) {
      teil("Teil 1: Aufgaben nach Kapiteln");
      ks.forEach(([k, a]) => { kap(`${k.id} ${k.titel} (${teilVon(k.id).titel})`); a.forEach((x) => frage(x.id, x.frage, T(x.id), x.loesung, S.status[x.id])); });
    }
  }
  if (o.fragen) {
    const gr = [["Marketing und Vertrieb", D.fragen.V], ["Personalwirtschaft", D.fragen.P]].map(([t, f]) => [t, f.filter((x) => will(x.id))]).filter(([, f]) => f.length);
    if (gr.length) { teil("Teil 2: Typische Prüferfragen"); gr.forEach(([t, f]) => { kap(t); f.forEach((x) => frage(x.id.replace("F", ""), x.frage, T(x.id), x.loesung, S.status[x.id])); }); }
  }
  if (o.faelle) {
    const fs = D.faelle.filter((f) => !o.nurBearbeitet || Object.keys(S.text).some((k) => k.startsWith(f.id + ".") && hat(k)));
    if (fs.length) {
      teil("Teil 3: Fallaufgaben");
      fs.forEach((f) => {
        kap(`Fall ${f.id}: ${f.titel} (${fallTeil(f)})`);
        text("Ausgangssituation: " + f.lage);
        f.auftraege.forEach((a, i) => text(`Arbeitsauftrag ${i + 1}: ${a}`, { ein: 4, nach: 0.8 }));
        y += 2;
        D.schritte.forEach(([t], i) => frage(`${f.id}, Schritt ${i + 1}:`, t, T(`${f.id}.s${i + 1}`)));
        frage(`${f.id}, Vortrag:`, "Stelle Aufgabe und Lösungsweg vor.", T(f.id + ".v"));
        f.nachfragen.forEach((n, i) => frage(`${f.id}, Nachfrage ${i + 1}:`, n.frage, T(n.id), n.loesung, S.status[n.id]));
        const w = Object.entries(S.wertung[f.id] || {}).filter(([, v]) => v);
        if (w.length) text("Selbstbewertung (1 sehr gut bis 5 sehr schwach): " + w.map(([i, v]) => `${D.kriterien[i]}: ${v}`).join("; "), { g: 9, farbe: leise });
        if (o.loesungen && Object.keys(S.text).some((k) => k.startsWith(f.id + ".") && hat(k))) text("Lösungsskizze: " + f.loesung, { g: 9, farbe: leise });
      });
    }
  }
  if (o.quiz) {
    const q = D.quiz.filter((x) => !o.nurBearbeitet || S.quiz[x.id]);
    if (q.length) {
      teil("Teil 4: Quiz");
      text("Das Quiz ist schon automatisch ausgewertet. Es zeigt die letzte Antwort zu jeder Frage.", { farbe: leise, nach: 3 });
      let letztes = "";
      q.forEach((x) => {
        if (x.k !== letztes) { letztes = x.k; kap(`${x.k} ${kapitel(x.k).titel}`); }
        const s = S.quiz[x.id];
        const r = x.art === "wahl" ? x.r : x.art === "ordnen" ? x.r.join(" > ") : x.r.map(([a, b]) => `${a}: ${b}`).join("; ");
        nFragen++;
        if (s) nAntworten++;
        text(x.f, { fett: true, nach: 0.8, halte: 6 });
        text(s ? `Antwort: ${s.a} (${s.r ? "richtig" : "falsch"})` : "Antwort: (nicht beantwortet)", { ein: 4, nach: 0.8, farbe: s ? undefined : leise });
        if (s && !s.r) text("Richtig: " + r, { ein: 4, nach: 0.8, farbe: leise });
        y += 1.8;
      });
    }
  }
  if (o.rechnen && S.rechnen.length) {
    teil("Teil 5: Rechentrainer");
    S.rechnen.forEach((r, i) => {
      nFragen++; nAntworten++;
      text(`${i + 1}  ${r.t}: ${r.f}`, { fett: true, nach: 0.8, halte: 6 });
      text(`Antwort: ${r.a} (${r.ok ? "richtig" : "falsch"})`, { ein: 4, nach: 0.8 });
      text("Rechenweg: " + r.l, { g: 9, ein: 4, farbe: leise, nach: 3 });
    });
  }
  const seiten = doc.getNumberOfPages();
  doc.setPage(standSeite).setFont("helvetica", "normal").setFontSize(10).setTextColor(23, 35, 29);
  doc.text(`Beantwortet: ${nAntworten} von ${nFragen} Fragen in diesem Dokument`, L, standY + 3.6);
  for (let i = 1; i <= seiten; i++) {
    doc.setPage(i).setFont("helvetica", "normal").setFontSize(8).setTextColor(...leise);
    doc.text(`Seite ${i} von ${seiten}`, L + B, 289, { align: "right" });
    doc.text("Prüfungstrainer Fachgespräch, bueni.info", L, 289);
  }
  doc.setProperties({ title: "Fachgespräch AP2: Fragen und Antworten" });
  return doc.output("blob");
}

const pdfWahl = { aufgaben: true, fragen: true, faelle: true, quiz: true, rechnen: true, nurBearbeitet: false, loesungen: true };
const heute = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-"); };
function sichere(blob, name) {
  const a = h("a", { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

function seiteAuswertung(ziel) {
  ladePDF().catch(() => {});
  const status = h("p", { className: "hinweis", role: "status" });
  const box = (k, t) => h("label", { className: "haken" }, h("input", { type: "checkbox", checked: pdfWahl[k], onchange: (e) => { pdfWahl[k] = e.target.checked; } }), h("span", {}, t));
  const mache = async (teilen) => {
    status.textContent = "Das PDF wird erstellt.";
    try {
      schreibe();
      await ladePDF();
      const blob = bauePDF(pdfWahl);
      const name = `Fachgespraech-Antworten-${heute()}.pdf`;
      if (teilen) {
        await navigator.share({ files: [new File([blob], name, { type: "application/pdf" })] });
        status.textContent = "";
      } else {
        sichere(blob, name);
        status.textContent = `${name} wurde erstellt. Lade es in Claude, ChatGPT oder eine andere KI hoch. Der Prüfauftrag steht schon auf der ersten Seite.`;
      }
    } catch (e) {
      status.textContent = e.name === "AbortError" ? "" : e.message === "jspdf" ? "Das PDF-Modul konnte nicht geladen werden. Prüfe die Verbindung und versuch es noch einmal." : "Das PDF konnte nicht erstellt werden. Versuch es noch einmal.";
      if (e.name !== "AbortError") console.error(e);
    }
  };
  const kannTeilen = (() => { try { return navigator.canShare?.({ files: [new File([""], "x.pdf", { type: "application/pdf" })] }); } catch { return false; } })();
  const schwach = D.kapitel.map((k) => {
    const q = D.quiz.filter((x) => x.k === k.id && S.quiz[x.id]);
    const falsch = q.filter((x) => !S.quiz[x.id].r).length;
    const ueben = k.aufgaben.filter((a) => S.status[a.id] === "ueben").length;
    return { k, falsch, ueben, w: falsch + ueben };
  }).filter((x) => x.w).sort((a, b) => b.w - a.w).slice(0, 5);
  const wort = (n, e, m) => (n ? `${n} ${n === 1 ? e : m}` : "");
  const datei = h("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: async () => {
    try {
      const neu = JSON.parse(await datei.files[0].text());
      if (neu.v !== 1 || typeof neu.text !== "object") throw 0;
      if (!confirm("Der gespeicherte Stand ersetzt alles, was hier gerade steht. Fortfahren?")) return;
      S = { ...LEER(), ...neu };
      schreibe();
      zeige();
    } catch { sicherStatus.textContent = "Diese Datei ist kein Lernstand aus diesem Trainer."; }
  } });
  const sicherStatus = h("p", { className: "hinweis", role: "status" });

  ziel.append(
    h("p", { className: "unterzeile" }, "Das PDF enthält alle Fragen mit deinen Antworten. Auf der ersten Seite steht ein fertiger Prüfauftrag, du musst die Datei also nur noch in eine KI hochladen."),
    h("div", { className: "felder oben" }, h("label", { className: "eingabe" }, "Name im PDF (freiwillig)", h("input", { type: "text", value: S.name, autocomplete: "off", oninput: (e) => { S.name = e.target.value; merke(); } }))),
    h("fieldset", {}, h("legend", {}, "Was soll hinein?"), box("aufgaben", "Aufgaben aus allen Kapiteln"), box("fragen", "Prüferfragen"), box("faelle", "Fallaufgaben"), box("quiz", "Quizfragen mit Ergebnis"), box("rechnen", "Rechentrainer")),
    h("fieldset", {}, h("legend", {}, "Umfang"), box("nurBearbeitet", "Nur beantwortete Fragen, das PDF wird viel kürzer"), box("loesungen", "Musterlösungen zu beantworteten Fragen mitgeben, die KI prüft dann genauer")),
    h("div", { className: "knoepfe" }, knopf("PDF erstellen", () => mache(false), "voll"),
      kannTeilen ? knopf("PDF direkt teilen", () => mache(true)) : "",
      knopf("Prüfauftrag kopieren", async () => { try { await navigator.clipboard.writeText(AUFTRAG().join("\n")); status.textContent = "Der Prüfauftrag ist kopiert."; } catch { status.textContent = "Kopieren hat nicht geklappt. Der Auftrag steht auch auf der ersten Seite im PDF."; } })),
    status,
    h("p", { className: "hinweis" }, "Schreib keine Namen, Kundendaten oder Betriebsgeheimnisse in deine Antworten, wenn du das PDF in eine KI lädst."),
    abschnitt("Das solltest du wiederholen", schwach.length ? schwach.map(({ k, falsch, ueben }) => h("a", { className: "zeile", href: "#lernen/" + k.id }, h("h3", {}, `${k.id} ${k.titel}`), h("p", {}, [wort(falsch, "falsche Quizantwort", "falsche Quizantworten"), wort(ueben, "Aufgabe zum Wiederholen", "Aufgaben zum Wiederholen")].filter(Boolean).join(", ")))) : h("div", { className: "zeile" }, h("p", {}, "Hier erscheinen Themen, bei denen du im Quiz falsch lagst oder „Nochmal üben“ gewählt hast."))),
    abschnitt("Lernstand sichern", h("div", { className: "zeile" },
      h("p", {}, "Dein Stand liegt nur in diesem Browser. Safari löscht ihn, wenn du die Seite länger nicht öffnest. Sichere ihn als Datei, auch um auf einem anderen Gerät weiterzumachen."),
      h("div", { className: "knoepfe" }, knopf("Lernstand speichern", () => { sichere(new Blob([JSON.stringify(S)], { type: "application/json" }), `Lernstand-Fachgespraech-${heute()}.json`); sicherStatus.textContent = "Der Lernstand wurde als Datei gespeichert."; }),
        knopf("Lernstand laden", () => datei.click()),
        knopf("Alles löschen", () => { if (confirm("Wirklich alle Antworten und Ergebnisse löschen? Das lässt sich nicht rückgängig machen.")) { S = LEER(); runde = stapel = ziehung = null; stoppeZeit(); schreibe(); zeige(); } }, "warnung")), datei, sicherStatus)));
}

/* ---------- Navigation ---------- */
const TABS = [["uebersicht", "Übersicht", seiteUebersicht], ["lernen", "Lernen", seiteLernen], ["quiz", "Quiz", seiteQuiz], ["karten", "Karten", seiteKarten], ["rechnen", "Rechnen", seiteRechnen], ["faelle", "Fälle", seiteFaelle], ["fragen", "Prüferfragen", seiteFragen], ["nachschlagen", "Nachschlagen", seiteNachschlagen], ["auswertung", "Auswertung und PDF", seiteAuswertung]];

function zeige() {
  const [tab, id] = decodeURIComponent(location.hash.slice(1)).split("/");
  const t = TABS.find((x) => x[0] === tab) || TABS[0];
  const ziel = $("inhalt");
  ziel.dataset.tab = t[0]; // bestimmt die Markerfarbe
  ziel.replaceChildren();
  ziel.append = (...kinder) => Element.prototype.append.apply(ziel, kinder.flat(9)); // nimmt auch Listen an
  const laeuft = (t[0] === "quiz" && runde) || (t[0] === "karten" && stapel);
  if (t !== TABS[0] && !id && !laeuft) ziel.append(h("h2", { className: "gross" }, h("span", { className: "marker" }, t[1])));
  t[2](ziel, id);
  document.querySelectorAll("#reiter a").forEach((a) => {
    if (a.dataset.tab === t[0]) { a.setAttribute("aria-current", "page"); a.parentElement.scrollLeft = a.offsetLeft - parseFloat(getComputedStyle(a.parentElement).paddingLeft); } else a.removeAttribute("aria-current");
  });
}

async function starteTrainer() {
  S = lade();
  $("reiter").append(...TABS.map(([k, t]) => h("a", { href: "#" + k, "data-tab": k }, t)));
  try {
    const r = await fetch("/lernen-daten.json?v=" + VERSION);
    if (!r.ok) throw 0;
    D = await r.json();
  } catch {
    $("inhalt").append(h("p", { className: "unterzeile" }, "Die Lerninhalte konnten nicht geladen werden. Prüfe die Verbindung und lade die Seite neu."));
    return;
  }
  $("zeit-stopp").onclick = stoppeZeit;
  addEventListener("hashchange", () => { zeige(); const o = $("reiter").offsetTop; if (scrollY > o) scrollTo(0, o); });
  addEventListener("pagehide", schreibe);
  document.addEventListener("visibilitychange", () => { if (document.hidden) schreibe(); });
  zeige();
}
