/* Prüfungstrainer Fachgespräch mit vier Bereichen: Fachgespräch, Mein Kurs, Verlauf und Stoff.
   Inhalte stehen in lernen-daten.json. Hier sind die Helfer, der Bereich „Stoff“, der Lernstand und die Navigation,
   der Rest steht in gespraech.js, kurs.js, heute.js und ki.js.
   Alle Antworten bleiben im Browser (localStorage). Nur wer der KI-Prüfung zustimmt oder einen Lerncode erstellt, schickt etwas ab. */
let D;                       // Inhalte
let S;                       // Lernstand
const SCHLUESSEL = "fachgespraech-v1";
const LEER = () => ({ v: 2, zuletzt: 0, geleert: 0, weg: [], termin: "", text: {}, status: {}, kann: {}, quiz: {}, karten: {}, rechnen: [], haken: {}, noten: {}, wdh: {}, heute: null, tage: {}, dauer: 15, simTag: "", kiGespraech: null, vorlesen: false, mikroOk: false, lauf: null, gespraeche: [], eigene: [], kurs: null, kurse: [], kursfragen: [] });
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
const kapitel = (id) => D.kapitel.find((k) => k.id === id);

/* ---------- Speichern ---------- */
let speicherUhr;
let speicherGeht = true;
function lade() {
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    return roh ? { ...LEER(), v: 1, zuletzt: 1, ...JSON.parse(roh) } : LEER();
  } catch {
    return LEER();
  }
}
let gespeichert = ""; // der Stand, wie er zuletzt gespeichert wurde
function schreibe() {
  clearTimeout(speicherUhr);
  if (JSON.stringify(S) === gespeichert) return;
  S.zuletzt = Date.now();
  speichere();
  abGeaendert();
}
function speichere() {
  gespeichert = JSON.stringify(S);
  try {
    localStorage.setItem(SCHLUESSEL, gespeichert);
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

// Bis v1.1 hatte der Trainer eigene Seiten für Fälle mit Checklisten zum Abhaken. Was dort steht, zieht einmal um:
// Texte zu einem Fall werden ein Gespräch, das die KI nachträglich bewerten kann. Aus fehlenden Punkten wird eine Frage für die Wiederholung.
function zieheUm() {
  if (S.v > 1) return;
  const { luecken = {}, laeufe = {} } = S, alte = [];
  D.faelle.forEach((f) => {
    const T = (id) => (S.text[id] || "").trim(), tag = S.wdh[f.id]?.r || S.simTag || "2026-12-25";
    const notizen = D.schritte.map((_, i) => T(`${f.id}.s${i + 1}`));
    const fragen = f.nachfragen.filter((n) => T(n.id)).map((n, i) => ({ f: n.frage, e: n.loesung, t: "", p: [2, 1, 0][i % 3], b: "", id: n.id, a: T(n.id).slice(0, FG_MAX.antwort), fertig: true }));
    const vorstellung = [...D.schritte.map(([titel], i) => notizen[i] && `${titel}: ${notizen[i]}`), T(f.id + ".v")].filter(Boolean).join("\n").slice(0, FG_MAX.vorstellung);
    if (vorstellung || fragen.length) alte.push({ id: "alt" + f.id, fall: f.id, laenge: "echt", wer: [0, 3, 6], am: tag + "T12:00:00.000Z", notizen: notizen.map(() => ""), vorstellung, fragen, frueher: true, ergebnis: null });
    const fehlt = (luecken[f.id] || []).map((i) => f.punkte[i]).filter(Boolean);
    if (fehlt.length) {
      const id = "kf.alt." + f.id;
      S.kursfragen.push({ id, fall: f.id, frage: `Beim letzten Üben ${fehlt.length === 1 ? "hat dir hier ein Punkt" : `haben dir hier ${fehlt.length} Punkte`} gefehlt. Was gehört noch in die Lösung, und warum?`, loesung: fehlt.join("; ") + "." });
      S.wdh[id] = { s: 0, r: tag, d: tag, n: laeufe[f.id] || 1, f: 1 };
    }
    Object.keys(S.text).filter((k) => k.startsWith(f.id + ".")).forEach((k) => delete S.text[k]);
    delete S.wdh[f.id];
  });
  S.gespraeche = [...alte.sort((a, b) => (a.am < b.am ? -1 : 1)), ...S.gespraeche];
  ["pruefung", "luecken", "laeufe", "wertung", "kiOk", "name"].forEach((k) => delete S[k]);
  S.v = 2;
  schreibe();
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
  gruppe.male = () => [...gruppe.children].forEach((c, i) => c.setAttribute("aria-pressed", String(S.status[id] === ["sicher", "ueben"][i])));
  [["sicher", "Sicher"], ["ueben", "Nochmal üben"]].forEach(([wert, text]) => gruppe.append(h("button", { type: "button", className: "wahl", onclick: () => {
    S.status[id] = S.status[id] === wert ? undefined : wert;
    if (S.status[id]) merkeWdh(id, wert === "sicher", true); else delete S.wdh[id];
    gruppe.male();
    merke();
  } }, text)));
  gruppe.male();
  return gruppe;
}

function aufgabe(a, nr, zeilen = 4) {
  const wahl = einschaetzung(a.id);
  return h("article", { className: "aufgabe", id: "a-" + a.id },
    h("h3", {}, h("span", { className: "nr" }, nr), " ", a.frage),
    feld(a.id, zeilen, "Deine Antwort", "Antwort zu: " + a.frage),
    h("details", { className: "loesung" }, h("summary", {}, "Lösung vergleichen"), h("p", {}, a.loesung)),
    kiPruefung(a.id, wahl.male), wahl);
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
  fragen: () => {
    const f = [...D.fragen.V, ...D.fragen.P];
    return [f.filter((x) => hat(x.id)).length, f.length];
  }
};

const fallKopf = (f) => [
  h("p", { className: "lage" }, f.lage),
  h("ol", { className: "auftraege" }, f.auftraege.map((a) => h("li", {}, a)))];
const fallTeil = (f) => ((f.teil || f.id[0]) === "M" ? "Marketing und Vertrieb" : "Personalwirtschaft");

// schnitt: Punkte im Schnitt der letzten Gespräche mit den KI-Prüfern, dann rechnet er damit auch die Gesamtnote aus.
function notenrechner(schnitt = null, menge = 0) {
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
    const gesamt = schnitt === null ? 0 : Math.round((basis + schnitt * 35) / 100);
    aus.replaceChildren(schnitt === null ? "" : h("p", { className: "tage" }, `${menge > 1 ? `Mit dem Schnitt deiner letzten ${menge} Gespräche` : "Mit deinem letzten Gespräch"} (${schnitt} Punkte) kämst du auf ${gesamt} Punkte, ${fgNote(gesamt)}.`),
      h("dl", { className: "paare" }, zeilen.map(([t, f]) => [h("dt", {}, t), h("dd", {}, f === null ? "nicht mehr erreichbar" : `ab ${f} Punkten im Fachgespräch`)])));
  };
  const ein = (id, text) => h("label", { className: "eingabe" }, text,
    h("input", { type: "number", min: 0, max: 100, inputMode: "numeric", value: S.noten[id] || "", oninput: (e) => { S.noten[id] = e.target.value; rechne(); merke(); } }));
  rechne();
  return h("div", { className: "zeile" },
    h("div", { className: "felder" }, ein("ap1", "AP1 (25 %)"), ein("kbp", "Kunden\u00adbeziehungs\u00adprozesse (30 %)"), ein("wiso", "WiSo (10 %)")), aus);
}

/* ---------- Stoff ---------- */
function seiteStoff(ziel) {
  const zeile = (name, seite, [a, b], einheit) => h("a", { className: "standzeile", href: "#" + seite }, h("h3", {}, name), h("span", {}, `${a} von ${b} ${einheit}`), balken(a, b));
  ziel.append(h("p", { className: "unterzeile" }, "Die KI-Prüfer fragen nur, was sich mit diesem Stoff lösen lässt. Lerne beide Wahlqualifikationen gleich gründlich."),
    abschnitt("Üben",
      zeile("Quiz", "quiz", stat.quiz(), "richtig"),
      zeile("Karteikarten", "karten", stat.karten(), "gewusst"),
      zeile("Prüferfragen", "fragen", stat.fragen(), "beantwortet"),
      h("a", { className: "standzeile", href: "#rechnen" }, h("h3", {}, "Rechnen"), h("span", {}, S.rechnen.length ? `${S.rechnen.filter((r) => r.ok).length} von ${S.rechnen.length} richtig` : "Noch nichts gerechnet")),
      h("a", { className: "standzeile", href: "#nachschlagen" }, h("h3", {}, "Nachschlagen"), h("span", {}, "Zahlen, Formeln, Fristen"))),
    D.teile.map((t) => abschnitt(t.titel, D.kapitel.filter((x) => x.id[0] === t.id).map((x) => {
      const [a, b] = stat.aufgaben(x);
      const [q, r] = stat.quiz(x);
      return h("a", { className: "zeile stand", href: "#lernen/" + x.id },
        h("h3", {}, `${x.id} ${x.titel}`),
        h("p", {}, `${a} von ${b} Aufgaben, ${q} von ${r} Quizfragen richtig${S.kann[x.id] ? ", sitzt" : ""}`), balken(a + q, b + r));
    }))),
    h("p", { className: "hinweis" }, `Rechtsstand und Zahlen: ${D.stand}. Prüfe Ablauf und Hilfsmittel in deiner Einladung und aktuelle Werte kurz vor der Prüfung. Alle Angaben ohne Gewähr.`));
}

function seiteKapitel(ziel, id) {
  const k = kapitel(id);
  if (!k) return seiteStoff(ziel);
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

// Antworten und Rückmeldung zu einer Quizfrage. danach(ok) liefert den Knopf (oder mehrere), mit dem es weitergeht.
function quizAufgabe(q, danach) {
  const rueck = h("div", { className: "rueckmeldung", role: "status" });
  const fertig = (ok, antwort, loesung) => {
    S.quiz[q.id] = { r: ok, a: antwort, n: (S.quiz[q.id]?.n || 0) + 1 };
    merkeWdh(q.id, ok);
    const weiter = danach(ok);
    schreibe();
    rueck.className = "rueckmeldung " + (ok ? "gut" : "schlecht");
    rueck.append(h("p", {}, h("strong", {}, ok ? "Richtig." : "Nicht richtig."), " ", ok ? "" : loesung), q.e ? h("p", {}, q.e) : "", weiter);
    (weiter.matches("button") ? weiter : weiter.querySelector("button")).focus({ preventScroll: true });
    rueck.scrollIntoView({ block: "nearest" });
  };
  return [q.art === "wahl" ? wahlFrage(q, fertig) : q.art === "ordnen" ? ordneFrage(q, fertig) : zuordnenFrage(q, fertig), rueck];
}

function quizFrage(ziel) {
  const q = runde.fragen[runde.i];
  const [antworten, rueck] = quizAufgabe(q, (ok) => {
    if (ok) runde.richtig++; else runde.falsch.push(q);
    return knopf(runde.i + 1 < runde.fragen.length ? "Nächste Frage" : "Ergebnis ansehen", () => { runde.i++; zeige(); nachOben(); }, "voll");
  });
  ziel.append(
    h("div", { className: "quizkopf" }, h("span", {}, `Frage ${runde.i + 1} von ${runde.fragen.length}`), h("span", {}, `${q.k} ${kapitel(q.k).titel}`),
      h("button", { type: "button", className: "textknopf", onclick: () => { runde = null; zeige(); } }, "Beenden")),
    balken(runde.i, runde.fragen.length),
    h("h2", { className: "frage" }, fest(q.f)), antworten, rueck);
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
// Lange Wörter dürfen auf schmalen Handys an diesen Stellen getrennt werden, z. B. Beitrags-bemessungs-grenze.
const TRENNSTELLE = /bemessungs|grenze|versicherung|management|klausel|schutz|klage|bescheid|bedarf|preis|frist|förderung|beschreibung|profil|gespräch|forschung|verdiener|gründe|quote|kosten|zahlung|setzung|gericht/g;
const trenne = (t) => t.replace(/\p{L}{15,}/gu, (wort) => wort.replace(TRENNSTELLE, (teil, i) => (i > 3 ? "\u00ad" : "") + teil));

// Karte zum Umdrehen mit den Knöpfen darunter. weiter(gewusst) entscheidet, wie es weitergeht.
function karteZumDrehen(c, weiter, nein = "Nochmal zeigen") {
  const antwort = h("div", { className: "karten-rueck", role: "status" });
  const karte = h("div", { className: "karte-gross" }, h("div", { className: "seite vorn" }, h("h2", {}, trenne(c.v))), h("div", { className: "seite hinten" }, h("h3", {}, trenne(c.v)), antwort));
  const drehe = () => {
    if (karte.classList.contains("gedreht")) return;
    karte.classList.add("gedreht");
    antwort.append(h("p", {}, trenne(fest(c.h))));
    const gut = knopf("Gewusst", () => weiter(true), "voll");
    leiste.replaceChildren(gut, knopf(nein, () => weiter(false)));
    gut.focus({ preventScroll: true });
  };
  karte.addEventListener("click", drehe);
  const leiste = h("div", { className: "knoepfe" }, knopf("Umdrehen", drehe, "voll"));
  return [karte, leiste];
}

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
  const weiter = (gut) => {
    S.karten[c.id] = gut ? Math.min(3, (S.karten[c.id] || 0) + 1) : 0;
    merkeWdh(c.id, gut);
    if (gut) stapel.gut++;
    schreibe();
    stapel.i++;
    zeige();
  };
  ziel.append(h("div", { className: "quizkopf" }, h("span", {}, `Karte ${stapel.i + 1} von ${stapel.karten.length}`), h("span", {}, kapitel(c.k)?.titel || c.k),
    h("button", { type: "button", className: "textknopf", onclick: () => { stapel = null; zeige(); } }, "Beenden")),
    ...karteZumDrehen(c, weiter));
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
  note: ["Gesamtergebnis der Prüfung", () => { const [a, k, w, f] = [zz(55, 95), zz(50, 92), zz(50, 95), zz(50, 95)], s = a * 25 + k * 30 + w * 10 + f * 35, g = Math.round(s / 100); return { f: `AP1 ${a} Punkte, Kundenbeziehungsprozesse ${k}, WiSo ${w}, Fachgespräch ${f}. Wie viele Punkte hat das Gesamtergebnis (gerundet)?`, a: g, e: "Punkte", l: `(${a} × 25 + ${k} × 30 + ${w} × 10 + ${f} × 35) ÷ 100 = ${zahl(s / 100)} → ${g} Punkte, Note ${fgNote(g)}` }; }]
};
const liesZahl = (t) => {
  let s = t.replace(/[€%\s]|[a-zäöü]+\.?$/gi, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
};
// Eingabe und Rechenweg zu einer Rechenaufgabe. danach(ok) liefert den Knopf, mit dem es weitergeht.
function rechenFrage(q, danach) {
  const ein = h("input", { type: "text", inputMode: "decimal", autocomplete: "off", "aria-label": "Dein Ergebnis" });
  const rueck = h("div", { className: "rueckmeldung", role: "status" });
  const form = h("form", { className: "rechenform", onsubmit: (e) => {
    e.preventDefault();
    const n = liesZahl(ein.value);
    if (Number.isNaN(n)) { rueck.className = "rueckmeldung"; rueck.replaceChildren(h("p", {}, "Gib eine Zahl ein, z. B. 1.234,56.")); return; }
    const ok = Math.abs(n - q.a) <= (q.t || 0.005);
    S.rechnen.push({ t: RECHNEN[q.typ][0], f: q.f, a: ein.value.trim(), l: q.l, ok });
    S.rechnen = S.rechnen.slice(-100);
    merkeWdh("r:" + q.typ, ok);
    const weiter = danach(ok);
    schreibe();
    ein.disabled = true;
    pruefen.remove();
    rueck.className = "rueckmeldung " + (ok ? "gut" : "schlecht");
    rueck.replaceChildren(h("p", {}, h("strong", {}, ok ? "Richtig." : "Nicht richtig.")), h("p", {}, q.l), weiter);
    weiter.focus({ preventScroll: true });
  } });
  const pruefen = h("button", { type: "submit", className: "knopf voll" }, "Prüfen");
  form.append(h("div", { className: "mit-einheit" }, ein, h("span", {}, q.e)), pruefen);
  return [form, rueck];
}

let rechenTyp = "zufall";
let rechnung = null;
function seiteRechnen(ziel) {
  const neu = () => { const t = rechenTyp === "zufall" ? aus(...Object.keys(RECHNEN)) : rechenTyp; rechnung = { typ: t, ...RECHNEN[t][1]() }; };
  if (!rechnung) neu();
  const q = rechnung;
  const [form, rueck] = rechenFrage(q, () => knopf("Nächste Aufgabe", () => { neu(); zeige(); }, "voll"));
  ziel.append(
    h("p", { className: "unterzeile" }, "Jede Aufgabe kommt mit neuen Zahlen. Rechne mit dem Taschenrechner und schreib die Schritte mit."),
    h("div", { className: "felder oben" }, h("label", { className: "eingabe" }, "Aufgabentyp",
      h("select", { onchange: (e) => { rechenTyp = e.target.value; neu(); zeige(); } },
        h("option", { value: "zufall" }, "Zufällig gemischt"), Object.entries(RECHNEN).map(([k, [t]]) => h("option", { value: k, selected: rechenTyp === k }, t))))),
    h("h2", { className: "frage" }, fest(q.f)), form, rueck,
    h("p", { className: "hinweis" }, "Formeln findest du unter ", h("a", { href: "#nachschlagen" }, "Nachschlagen"), "."));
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

/* ---------- Im Gespräch ---------- */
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

// Hält den Bildschirm im Gespräch an.
let wach = null;
async function bleibWach(an) {
  try {
    if (an && !wach) {
      wach = await navigator.wakeLock.request("screen");
      wach.addEventListener("release", () => { wach = null; });
    } else if (!an && wach) await wach.release();
  } catch { /* geht nicht auf jedem Gerät */ }
}

/* ---------- Lernstand ---------- */
const heute = () => isoTag(new Date());
function sichere(blob, name) {
  const a = h("a", { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
// Einen anderen Stand übernehmen: aus einer Datei oder einen leeren. Ein leerer gilt nicht als Änderung, außer für den Lerncode.
function uebernimm(neu, leeren) {
  S = neu;
  runde = stapel = fgZiehung = null;
  heuteOffen = false;
  zieheUm();
  fgRechneNach();
  if (AB) S.geleert = Date.now(); // damit nicht zurückkommt, was auf dem Server noch steht
  if (leeren && !AB) speichere(); else schreibe();
  zeige();
}
function lernstand() {
  const status = h("p", { className: "hinweis", role: "status" });
  const datei = h("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: async () => {
    try {
      const neu = JSON.parse(await datei.files[0].text());
      if (![1, 2].includes(neu.v) || typeof neu.text !== "object") throw 0;
      if (confirm("Der gespeicherte Stand ersetzt alles, was hier gerade steht. Fortfahren?")) uebernimm({ ...LEER(), ...neu });
    } catch { status.textContent = "Diese Datei ist kein Lernstand aus diesem Trainer."; }
    datei.value = "";
  } });
  return [codeBlock(), h("div", { className: "zeile" }, h("h3", {}, "Sicherungsdatei"),
    h("p", {}, "Eine Kopie für dich. Ohne Lerncode liegt dein Stand nur in diesem Browser, und Safari löscht ihn, wenn du die Seite länger nicht öffnest."),
    h("div", { className: "knoepfe" }, knopf("Als Datei sichern", () => { sichere(new Blob([JSON.stringify(S)], { type: "application/json" }), `Lernstand-Fachgespraech-${heute()}.json`); status.textContent = "Der Lernstand wurde als Datei gespeichert."; }),
      knopf("Datei laden", () => datei.click()),
      knopf("Alles löschen", () => { if (confirm("Wirklich alle Gespräche, Antworten und Ergebnisse löschen?" + (AB ? " Das gilt für alle Geräte mit deinem Lerncode." : "") + " Das lässt sich nicht rückgängig machen.")) uebernimm(LEER(), true); }, "warnung")), datei, status,
    S.kiGespraech ? h("p", {}, "Du hast zugestimmt, dass die KI deine Antworten prüft. ", h("button", { type: "button", className: "textknopf im-satz", onclick: () => { S.kiGespraech = false; schreibe(); zeige(); } }, "Zustimmung zurückziehen")) : "")];
}

/* ---------- Navigation ---------- */
const TABS = [["gespraech", "Fachgespräch"], ["kurs", "Mein Kurs"], ["verlauf", "Verlauf"], ["stoff", "Stoff"]];
// Adresse hinter dem # -> [Bereich, Überschrift, Seite]
const SEITEN = {
  gespraech: ["gespraech", "", seiteGespraech], kurs: ["kurs", "", seiteKurs], heute: ["kurs", "", seiteHeute], verlauf: ["verlauf", "Verlauf", seiteVerlauf],
  stoff: ["stoff", "Stoff", seiteStoff], lernen: ["stoff", "", seiteKapitel], quiz: ["stoff", "Quiz", seiteQuiz], karten: ["stoff", "Karteikarten", seiteKarten],
  rechnen: ["stoff", "Rechnen", seiteRechnen], fragen: ["stoff", "Prüferfragen", seiteFragen], nachschlagen: ["stoff", "Nachschlagen", seiteNachschlagen]
};
// Adressen von früher führen dorthin, wo die Inhalte jetzt stehen.
const FRUEHER = { faelle: "gespraech", uebersicht: "verlauf", auswertung: "verlauf" };
function wohin() {
  const [seite, id] = decodeURIComponent(location.hash.slice(1)).split("/");
  // Link mit Lerncode: Der Code kommt ins Eingabefeld und verschwindet aus der Adresse.
  if (seite === "code") {
    if (!AB) codeOffen = codeLies(id || "");
    history.replaceState(history.state, "", "#verlauf");
    requestAnimationFrame(() => $("lerncode")?.scrollIntoView({ block: "center", behavior: "instant" }));
    return ["verlauf"];
  }
  const neu = FRUEHER[seite] || (seite === "heute" && !heuteDa() ? "kurs" : seite === "lernen" && !kapitel(id) ? "stoff" : "");
  if (neu) history.replaceState(history.state, "", "#" + neu);
  return neu ? [neu] : SEITEN[seite] ? [seite, id] : ["gespraech"];
}

let gezeigtAm = ""; // Lerntag, zu dem die Seite gerade gehört
// Zum Anfang des Inhalts unter der Leiste mit den Bereichen, mit etwas Luft über der Überschrift.
// genau: ohne Luft und auch dann, wenn man schon weiter oben ist. So steht im Paket jede Aufgabe an derselben Stelle.
function nachOben(genau = false) {
  const oben = $("inhalt").offsetTop - $("reiter").offsetHeight - (genau ? 0 : 12);
  if (genau || scrollY > oben) scrollTo({ top: oben, behavior: "instant" });
}

function zeige() {
  const [seite, id] = wohin(), [bereich, titel, baue] = SEITEN[seite];
  const ziel = $("inhalt");
  stumm();
  mikroAus();
  bleibWach(fgAktiv());
  ziel.dataset.seite = seite;
  ziel.replaceChildren();
  ziel.append = (...kinder) => Element.prototype.append.apply(ziel, kinder.flat(9)); // nimmt auch Listen an
  const laeuft = (seite === "quiz" && runde) || (seite === "karten" && stapel);
  gezeigtAm = bezugstag();
  ziel.classList.toggle("im-paket", seite === "heute" && heuteLaeuft());
  if (titel && bereich === "stoff" && seite !== "stoff" && !laeuft) ziel.append(h("a", { className: "zurueck", href: "#stoff" }, "Stoff"));
  if (titel && !laeuft) ziel.append(h("h2", { className: "gross" }, titel));
  baue(ziel, id);
  document.body.classList.toggle("im-gespraech", fgAktiv() || kursImGespraech());
  document.querySelectorAll("#reiter a").forEach((a) => {
    if (a.dataset.tab === bereich) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  zeigeReiter();
}

// Schiebt die Leiste so, dass der offene Bereich links am Rand steht.
function zeigeReiter() {
  const a = document.querySelector("#reiter [aria-current]");
  if (a) a.parentElement.scrollLeft = a.offsetLeft - parseFloat(getComputedStyle(a.parentElement).paddingLeft);
}

async function starteTrainer() {
  S = lade();
  gespeichert = JSON.stringify(S);
  await ladeKI();
  $("reiter").append(...TABS.map(([k, t]) => h("a", { href: "#" + k, "data-tab": k }, t)));
  try {
    const r = await fetch("/lernen-daten.json?v=" + VERSION);
    if (!r.ok) throw 0;
    D = JSON.parse(await r.text(), festeTexte);
  } catch {
    $("inhalt").append(h("p", { className: "unterzeile" }, "Die Lerninhalte konnten nicht geladen werden. Prüfe die Verbindung und lade die Seite neu."));
    return;
  }
  zieheUm();
  fgRechneNach();
  // Neue Seiten beginnen oben, „Zurück“ führt an die Stelle, an der man war. Jeder Eintrag im Verlauf bekommt dafür eine Nummer.
  const stellen = new Map();
  let eintrag = 0;
  const nummeriere = () => {
    eintrag = history.state?.nr;
    if (eintrag === undefined) history.replaceState({ nr: eintrag = Date.now() + Math.random() }, "");
  };
  addEventListener("scroll", () => stellen.set(eintrag, scrollY), { passive: true });
  addEventListener("hashchange", () => {
    zeige();
    const war = stellen.get(history.state?.nr);
    nummeriere();
    const imPaket = $("inhalt").classList.contains("im-paket");
    if (!imPaket && war !== undefined) scrollTo({ top: war, behavior: "instant" });
    else nachOben(imPaket);
    if (imPaket) fokusiere();
  });
  nummeriere();
  addEventListener("pagehide", schreibe);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return schreibe();
    bleibWach(fgAktiv());
    // Seite über Nacht offen gelassen: neues Paket und neuen Tag anzeigen.
    if (gezeigtAm !== bezugstag() && ["kurs", "heute"].includes($("inhalt").dataset.seite)) zeige();
  });
  zeige();
  abStart();
  document.fonts?.ready.then(zeigeReiter); // mit der richtigen Schrift sind die Wörter anders breit
}
