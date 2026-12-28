/* „Heute lernen“ im Bereich „Mein Kurs“: stellt jeden Tag ein Paket aus Karten, Quiz, Rechnen und offenen Fragen zusammen.
   Wird in lernen.html vor lernen.js geladen und benutzt dessen Helfer und Daten (h, knopf, D, S ...).

   Jedes Ergebnis steht in S.wdh: Stufe (s), Tag der letzten Übung (r), nächster Termin (d), Anzahl (n) und Fehltage (f).
   Richtig heißt eine Stufe höher und damit später wieder dran. Falsch heißt Stufe 0 und am nächsten Tag wieder dran. */
const ABSTAND = [1, 3, 7, 14, 30]; // Tage bis zur nächsten Wiederholung, nach Stufe
const NEU_MINDESTENS = 1 / 3; // Anteil neuer Aufgaben in einem Paket, solange es noch welche gibt
const NEU_HOECHSTENS = 0.7;
const SEKUNDEN = { karte: 25, quiz: 40, rechnen: 90, frage: 100 }; // geschätzte Dauer je Schritt

// Was in ein Paket kommt: [Karten, Quiz, Rechnen, offene Fragen] für 10, 15 oder 30 Minuten.
// Welche Zeile gilt, hängt von den Tagen bis zur Prüfung ab, siehe phaseVon().
const PAKETE = {
  aufbau: { 10: [6, 4, 1, 1], 15: [9, 6, 1, 2], 30: [15, 12, 2, 5] },
  festigen: { 10: [5, 3, 0, 3], 15: [6, 4, 1, 4], 30: [12, 8, 1, 9] },
  endspurt: { 10: [4, 1, 0, 4], 15: [4, 3, 1, 5], 30: [9, 6, 1, 11] },
  ruhe: { 10: [9, 2, 0, 2], 15: [12, 4, 1, 2], 30: [19, 9, 1, 6] },
  pruefung: { 10: [8, 0, 0, 1], 15: [8, 0, 0, 1], 30: [8, 0, 0, 1] }
};
const PHASENTEXT = {
  aufbau: "Erst die Grundlagen: viele Karten und Quizfragen, dazu offene Fragen.",
  festigen: "Jetzt mehr offene Fragen. Führ dazu alle paar Tage ein Fachgespräch.",
  endspurt: "Endspurt: Jetzt kommen vor allem offene Fragen. Führ dazu jeden zweiten Tag ein Fachgespräch.",
  ruhe: "Jetzt nur noch wiederholen, nichts Neues mehr.",
  pruefung: "Heute ist deine Prüfung, viel Erfolg! Das hier ist nur zum Aufwärmen, mit dem, was du schon kannst."
};

/* ---------- Tage ---------- */
// Gerechnet wird mit 12 Uhr mittags, damit die Zeitumstellung keinen Tag verschiebt.
const isoTag = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
const plusTage = (iso, n) => { const d = new Date(iso + "T12:00"); d.setDate(d.getDate() + n); return isoTag(d); };
const tageZwischen = (von, bis) => Math.round((new Date(bis + "T12:00") - new Date(von + "T12:00")) / 864e5);
// Ein Lerntag geht bis 4 Uhr nachts, damit eine späte Runde noch zum Abend zählt.
const lerntag = () => { const d = new Date(); d.setHours(d.getHours() - 4); return isoTag(d); };

function tageBisPruefung() {
  const n = S.termin ? tageZwischen(isoTag(new Date()), S.termin) : NaN;
  return Number.isNaN(n) ? null : n;
}
function terminText() {
  const n = tageBisPruefung();
  if (n === null) return "";
  return n > 1 ? `Noch ${n} Tage bis zur Prüfung.` : n === 1 ? "Morgen ist die Prüfung. Heute nur noch wiederholen." : n === 0 ? "Heute ist die Prüfung. Viel Erfolg!" : "Der Termin liegt in der Vergangenheit.";
}
function phaseVon(rest) {
  if (rest === null || rest < 0 || rest > 21) return "aufbau";
  return rest === 0 ? "pruefung" : rest <= 2 ? "ruhe" : rest <= 10 ? "endspurt" : "festigen";
}

/* ---------- Wiederholen ---------- */
// Merkt sich ein Ergebnis. selbst: eigene Einschätzung, die man am selben Tag noch ändern darf.
function merkeWdh(id, ok, selbst = false) {
  const t = bezugstag();
  const w = S.wdh[id];
  let s = 0;
  if (ok) {
    if (!w) s = 2; // gleich beim ersten Mal gewusst
    else if (faelligAm(w) <= t || (w.s === 0 && (selbst || w.r !== t))) s = Math.min(w.s + 1, ABSTAND.length - 1);
    else if (w.r === t) return; // zählt nur einmal am Tag, auch die Wiederholung am Ende eines Pakets
    // Früher geübt als nötig: Nach der halben Zeit zählt es voll, sonst bleibt die Stufe und der Abstand beginnt neu.
    else s = tageZwischen(w.r, t) * 2 >= ABSTAND[w.s] ? Math.min(w.s + 1, ABSTAND.length - 1) : w.s;
  }
  const heuteSchonFalsch = w && w.s === 0 && w.r === t;
  S.wdh[id] = { s, r: t, d: plusTage(t, ABSTAND[s]), n: (w?.n || 0) + 1, f: (w?.f || 0) + (ok || heuteSchonFalsch ? 0 : 1) };
}

// Vor der Prüfung soll alles noch einmal drankommen: spätestens nach der Hälfte der Zeit, die bis dahin bleibt.
function faelligAm(w) {
  const rest = S.termin ? tageZwischen(w.r, S.termin) : 0;
  if (!(rest > 1)) return w.d;
  const halb = plusTage(w.r, Math.max(1, Math.floor(rest / 2)));
  return halb < w.d ? halb : w.d;
}

// Ergebnisse aus der Zeit vor „Heute lernen“ haben noch keinen Termin.
// Falsches ist sofort dran, Richtiges verteilt sich auf die nächsten Tage.
function ergaenzeWdh() {
  const t = bezugstag();
  let i = 0;
  const neu = (id, ok, s = 1) => {
    if (S.wdh[id]) return;
    S.wdh[id] = ok ? { s, r: t, d: plusTage(t, 1 + (i++ % 6)), n: 1, f: 0 } : { s: 0, r: t, d: t, n: 1, f: 1 };
  };
  D.karten.forEach((c) => { if (S.karten[c.id] !== undefined) neu(c.id, S.karten[c.id] > 0, S.karten[c.id]); });
  D.quiz.forEach((q) => { if (S.quiz[q.id]) neu(q.id, S.quiz[q.id].r); });
  alleFragen().forEach((x) => { if (S.status[x.id]) neu(x.id, S.status[x.id] === "sicher"); });
  const gerechnet = Object.fromEntries(S.rechnen.map((r) => [r.t, r.ok])); // das letzte Ergebnis je Aufgabentyp zählt
  rechenTypen().forEach((id) => { const titel = RECHNEN[id.slice(2)][0]; if (titel in gerechnet) neu(id, gerechnet[titel]); });
}

/* ---------- Inhalte in Lernreihenfolge ---------- */
// Nimmt reihum aus jeder Liste ein Element, damit Marketing und Personal im Wechsel drankommen.
function reissverschluss(listen) {
  const lang = Math.max(0, ...listen.map((l) => l.length));
  return Array.from({ length: lang }, (_, i) => listen.filter((l) => i < l.length).map((l) => l[i])).flat();
}
// Kapitel, die schon als gekonnt abgehakt sind, kommen zuletzt.
const abgehaktZuletzt = (liste) => [...liste].sort((a, b) => Boolean(S.kann[a.k]) - Boolean(S.kann[b.k]));
const rechenTypen = () => Object.keys(RECHNEN).filter((k) => k !== "note").map((k) => "r:" + k);

function kartenFolge() {
  const ids = (passt) => abgehaktZuletzt(D.karten.filter(passt)).map((c) => c.id);
  const ohneKapitel = [...new Set(D.karten.map((c) => c.k))].filter((k) => !kapitel(k)); // Zahlen, Formeln, Fristen
  return reissverschluss([
    ...D.teile.map((t) => ids((c) => kapitel(c.k) && c.k[0] === t.id)),
    reissverschluss(ohneKapitel.map((k) => ids((c) => c.k === k)))
  ]);
}
function quizFolge() {
  const platz = new Map(D.kapitel.map((k, i) => [k.id, i]));
  return reissverschluss(D.teile.map((t) => abgehaktZuletzt(D.quiz.filter((q) => q.k[0] === t.id).sort((a, b) => platz.get(a.k) - platz.get(b.k))).map((q) => q.id)));
}
function rechenFolge() {
  const marketing = ["marktanteil", "werberendite", "kritisch", "vertreter", "verkauf", "zinsen"].map((k) => "r:" + k);
  const alle = rechenTypen();
  return reissverschluss([alle.filter((id) => marketing.includes(id)), alle.filter((id) => !marketing.includes(id))]);
}
function alleFragen() {
  return [
    ...[["V", "Marketing und Vertrieb"], ["P", "Personalwirtschaft"]].flatMap(([g, teil]) => D.fragen[g].map((x) => ({ ...x, teil }))),
    ...D.faelle.flatMap((f) => f.nachfragen.map((x) => ({ ...x, fall: f }))),
    ...D.kapitel.flatMap((k) => k.aufgaben.map((x) => ({ ...x, kap: k }))),
    ...S.kursfragen.map((x) => ({ ...x, kap: kapitel(x.k), fall: D.faelle.find((f) => f.id === x.fall), kurs: true })).filter((x) => x.kap || x.fall)
  ];
}
// Erst die typischen Prüferfragen, dann Nachfragen, zuerst die aus schon geübten Fällen.
// Aufgaben aus den Kapiteln kommen nur dazu, wenn dort „Nochmal üben“ gewählt ist. Fragen aus dem Lernkurs kommen immer wieder.
function fragenFolge() {
  const geuebt = (f) => S.gespraeche.some((G) => G.fall === f.id);
  const faelle = [...D.faelle].sort((a, b) => geuebt(b) - geuebt(a));
  const nachfragen = (teil) => faelle.filter((f) => f.id[0] === teil).flatMap((f) => f.nachfragen.map((n) => n.id));
  return [
    ...S.kursfragen.map((x) => x.id),
    ...reissverschluss([D.fragen.V.map((x) => x.id), D.fragen.P.map((x) => x.id)]),
    ...reissverschluss([nachfragen("M"), nachfragen("P")]),
    ...D.kapitel.flatMap((k) => k.aufgaben).filter((a) => S.status[a.id] === "ueben").map((a) => a.id)
  ];
}

/* ---------- Paket zusammenstellen ---------- */
const nachTag = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// art "": Fälliges zuerst, dazu ein Anteil Neues. "bekannt": nur wiederholen. "sicher": nur, was sitzt.
// Reicht das nicht, werden spätere Wiederholungen vorgezogen.
function waehle(ids, menge, art, rest) {
  if (menge <= 0) return [];
  const t = bezugstag();
  const bekannt = mische(ids.filter((id) => S.wdh[id])).map((id) => ({ id, s: S.wdh[id].s, r: S.wdh[id].r, d: faelligAm(S.wdh[id]) }));
  if (art === "sicher") return bekannt.filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, menge).map((x) => x.id);
  const dran = bekannt.filter((x) => x.d <= t).sort((a, b) => a.s - b.s || nachTag(a.d, b.d)).map((x) => x.id);
  const spaeter = bekannt.filter((x) => x.d > t).sort((a, b) => nachTag(a.r, b.r) || a.s - b.s).map((x) => x.id); // am längsten her zuerst
  const neu = ids.filter((id) => !S.wdh[id]);
  if (art === "bekannt") return [...dran, ...spaeter, ...neu].slice(0, menge);
  // Mit Termin so viel Neues, dass möglichst alles vor den letzten zwei Tagen einmal dran war, sonst die Hälfte.
  const wunsch = rest > 2 ? neu.length / (rest - 2) / menge : 0.5;
  const quote = Math.min(NEU_HOECHSTENS, Math.max(NEU_MINDESTENS, wunsch));
  // Zufällig gerundet, damit auch bei nur einer Frage im Paket mal eine neue und mal eine alte drankommt.
  const anteil = Math.min(neu.length, Math.floor(menge * quote + Math.random()));
  const alt = dran.slice(0, menge - anteil);
  const frisch = neu.slice(0, menge - alt.length);
  return [...alt, ...frisch, ...spaeter].slice(0, menge);
}

function bauePaket(schon = []) {
  ergaenzeWdh();
  const ohne = new Set(schon);
  const rest = tageBisPruefung();
  const phase = phaseVon(rest);
  const art = phase === "ruhe" ? "bekannt" : phase === "pruefung" ? "sicher" : "";
  const [nk, nq, nr, nf] = PAKETE[phase][S.dauer] || PAKETE[phase][15];
  const nimm = (ids, menge) => waehle(ids.filter((id) => !ohne.has(id)), menge, art, rest);
  const schritt = (a) => (id) => ({ a, id, ...(S.wdh[id] ? {} : { neu: true }) });
  return [
    ...mische(nimm(kartenFolge(), nk)).map(schritt("karte")),
    ...mische(nimm(quizFolge(), nq)).map(schritt("quiz")),
    ...nimm(rechenFolge(), nr).map(schritt("rechnen")),
    ...nimm(fragenFolge(), nf).map(schritt("frage"))
  ];
}

// Reicht die gewählte Zeit, damit bis zur Prüfung jede Karte und jede Quizfrage einmal drankommt?
function reichtDieZeit(dauer) {
  const neu = [kartenFolge(), quizFolge()].map((ids) => ids.filter((id) => !S.wdh[id]).length);
  const platz = [0, 0];
  for (let rest = tageBisPruefung(); rest > 2; rest--) {
    const phase = phaseVon(rest);
    [0, 1].forEach((i) => { platz[i] += PAKETE[phase][dauer][i] * NEU_HOECHSTENS; });
  }
  return platz.every((p, i) => p >= neu[i] * 0.95);
}
function zeitHinweis() {
  if (!(tageBisPruefung() > 2) || reichtDieZeit(S.dauer)) return "";
  return `Mit ${S.dauer} Minuten am Tag kommen bis zur Prüfung voraussichtlich nicht alle Karten und Quizfragen dran. ` +
    (S.dauer < 30 && reichtDieZeit(30) ? "Mit 30 Minuten klappt es." : "Mach, wenn du kannst, auch mal ein zweites Paket.");
}

/* ---------- Stand des Pakets ---------- */
let heuteOffen = false; // true: Man ist gerade in einem Paket, sonst zeigt der Bereich die Startseite des Tages.
const offen = (s) => s.e === undefined; // e: true richtig, false falsch, "x" übersprungen
const blockVon = (s) => (s.w ? "nach" : s.a);

// Inhalt zu einem Schritt. undefined, wenn es ihn nach einer Änderung der Inhalte nicht mehr gibt.
function inhaltVon(s) {
  if (s.a === "karte") return D.karten.find((c) => c.id === s.id);
  if (s.a === "quiz") return D.quiz.find((q) => q.id === s.id);
  if (s.a === "rechnen") return RECHNEN[s.id.slice(2)];
  if (s.a === "frage") return alleFragen().find((x) => x.id === s.id);
  return undefined;
}

// Das angefangene oder fertige Paket von heute. Wer über den Tageswechsel hinweg lernt, darf es zu Ende machen.
function aktuellesPaket() {
  const P = S.heute;
  if (!P || !Array.isArray(P.plan)) return null;
  if (P.tag !== lerntag() && !(Date.now() - P.t < 2 * 36e5)) return null;
  P.plan = P.plan.filter(inhaltVon);
  return P.plan.length ? P : null;
}
// Gibt es auf der Seite „Heute“ gerade etwas zu sehen, eine Aufgabe oder das Ergebnis?
const heuteDa = () => { const P = aktuellesPaket(); return Boolean(P && (heuteOffen || !P.plan.some(offen))); };
const heuteLaeuft = () => Boolean(heuteOffen && aktuellesPaket()?.plan.some(offen));

function beginnePaket(plan, vorher) {
  S.heute = {
    tag: vorher ? vorher.tag : lerntag(), t: Date.now(), nr: (vorher?.nr || 0) + 1,
    schon: [...new Set([...(vorher?.schon || []), ...(vorher?.plan || []).map((s) => s.id)])], plan
  };
  oeffnePaket();
}
function oeffnePaket() {
  heuteOffen = true;
  S.heute.t = Date.now();
  schreibe();
  if (location.hash === "#heute") { zeige(); nachOben(true); fokusiere(); } else location.hash = "#heute";
}

function schrittFertig(s, e) {
  const P = S.heute;
  if (!aktuellesPaket()) P.tag = lerntag(); // Paket blieb über Nacht offen und geht heute weiter
  s.e = e;
  P.t = Date.now();
  const tag = (S.tage[P.tag] ||= { n: 0, r: 0, f: 0 });
  if (!s.w && e !== "x") { tag.n++; if (e) tag.r++; }
  // Falsche Karten und Quizfragen kommen am Ende des Pakets noch einmal dran.
  if (e === false && !s.w && (s.a === "karte" || s.a === "quiz")) P.plan.push({ a: s.a, id: s.id, w: true });
  if (!P.plan.some(offen)) tag.f++;
  schreibe();
}

// Etwa ein Drittel der Karten und Quizfragen kommt erfahrungsgemäß noch einmal dran, das ist eingerechnet.
function minuten(schritte) {
  const sek = schritte.reduce((n, s) => n + SEKUNDEN[s.a] * (!s.w && (s.a === "karte" || s.a === "quiz") ? 4 / 3 : 1), 0);
  return Math.max(1, Math.round(sek / 60));
}
const minutenText = (schritte) => { const m = minuten(schritte); return `etwa\u00a0${m}\u00a0${m === 1 ? "Minute" : "Minuten"}`; };

// Der Tag, zu dem gerade gelernt wird. Läuft ein Paket über 4 Uhr hinaus, ist das noch der Vortag.
const bezugstag = () => aktuellesPaket()?.tag || lerntag();
const gelernt = (tag) => Boolean(S.tage[tag]?.f || S.tage[tag]?.sim);
function serie() {
  let t = bezugstag();
  if (!gelernt(t)) t = plusTage(t, -1);
  let n = 0;
  while (gelernt(t)) { n++; t = plusTage(t, -1); }
  return n;
}
function serienText() {
  const n = serie();
  const heuteSchon = gelernt(bezugstag());
  if (n > 1) return `${n} Tage in Folge gelernt.` + (heuteSchon ? "" : " Mach heute weiter.");
  return n === 1 ? (heuteSchon ? "Der Anfang ist gemacht." : "Gestern hast du gelernt. Mach heute weiter.") : "";
}
// Ein ganzes Fachgespräch zählt auch als Lerntag.
function merkeSimulation() {
  const t = lerntag();
  (S.tage[t] ||= { n: 0, r: 0, f: 0 }).sim = 1;
  S.simTag = t;
}
function gespraechEmpfohlen() {
  const rest = tageBisPruefung();
  return rest !== null && rest >= 2 && rest <= 21 && !(S.simTag && tageZwischen(S.simTag, lerntag()) < 3);
}

/* ---------- Anzeige: Bausteine ---------- */
const NAMEN = {
  karte: ["Karteikarte", "Karteikarten"], quiz: ["Quizfrage", "Quizfragen"], rechnen: ["Rechenaufgabe", "Rechenaufgaben"],
  frage: ["offene Frage", "offene Fragen"], nach: ["Wiederholung", "Wiederholungen"]
};
const anzahl = (n, [einzahl, mehrzahl]) => `${n}\u00a0${n === 1 ? einzahl : mehrzahl}`; // Zahl und Wort bleiben in einer Zeile

// Gruppiert die Schritte eines Pakets: [["karte", [...]], ["quiz", [...]], ...]
function bloecke(plan) {
  return Object.keys(NAMEN).map((b) => [b, plan.filter((s) => blockVon(s) === b)]).filter(([, l]) => l.length);
}
function aufzaehlung(plan) {
  const teile = bloecke(plan).map(([b, l]) => anzahl(l.length, NAMEN[b]));
  return teile.length > 1 ? teile.slice(0, -1).join(", ") + " und " + teile[teile.length - 1] : teile[0] || "";
}

function woche() {
  const t = bezugstag();
  const montag = plusTage(t, -((new Date(t + "T12:00").getDay() + 6) % 7));
  return h("ol", { className: "woche", "aria-label": "Deine Woche" }, ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"].map((name, i) => {
    const tag = plusTage(montag, i);
    const stand = gelernt(tag) ? "fertig" : S.tage[tag]?.n ? "angefangen" : "";
    return h("li", { className: [stand, tag === t ? "heutiger" : ""].join(" ").trim(), "aria-current": tag === t ? "date" : false },
      h("span", { className: "tagpunkt", "aria-hidden": "true" }), h("span", { "aria-hidden": "true" }, name.slice(0, 2)),
      h("span", { className: "nur-vorlesen" }, `${name}: ${stand === "fertig" ? "gelernt" : stand || (tag > t ? "kommt noch" : tag === t ? "noch offen" : "nicht gelernt")}`));
  }));
}

function terminZeile(danach) {
  const text = h("p", { className: "tage", role: "status" }, terminText());
  return h("div", { className: "zeile" },
    h("label", { className: "eingabe" }, "Datum aus deiner Einladung",
      h("input", { type: "date", value: S.termin, onchange: (e) => { S.termin = e.target.value; text.textContent = terminText(); merke(); danach?.(); } })),
    text);
}

// Die Tafel mit dem Paket. Auf der Seite mit dem Ergebnis fehlt der Verweis dorthin.
function paketKarte(amEnde) {
  const P = aktuellesPaket();
  const karte = (titel, ...inhalt) => h("section", { className: "paket" }, h("div", {}, h("h3", {}, titel), inhalt), h("div", { className: "paket-woche" }, woche(), h("p", {}, serienText())));
  if (P) {
    const rest = P.plan.filter(offen);
    if (!rest.length) return karte(P.nr > 1 ? `Paket ${P.nr} geschafft` : "Für heute geschafft", h("p", {}, ergebnisText(P)), amEnde ? "" : h("a", { className: "knopf", href: "#heute" }, "Ergebnis ansehen"));
    return karte("Dein Paket läuft", h("p", {}, `Noch ${rest.length} von ${P.plan.length} Schritten, ${minutenText(rest)}.`), balken(P.plan.length - rest.length, P.plan.length), knopf("Weitermachen", oeffnePaket));
  }
  const plan = bauePaket();
  const phase = phaseVon(tageBisPruefung());
  if (!plan.length) return karte("Heute ist deine Prüfung", h("p", {}, "Viel Erfolg! Du musst heute nichts mehr lernen."), h("a", { className: "knopf", href: "#nachschlagen" }, "Tipps fürs Gespräch"));
  const neu = plan.filter((s) => s.neu).length;
  return karte((phase === "pruefung" ? "Aufwärmen, " : "Dein Paket, ") + minutenText(plan),
    h("p", {}, `${aufzaehlung(plan)}, ${neu === plan.length ? "alles neu" : neu ? `davon ${neu} neu` : "alles zur Wiederholung"}.`),
    S.termin && tageBisPruefung() >= 0 ? h("p", {}, phase === "ruhe" && neu ? "Zum Wiederholen ist noch nicht genug da, deshalb ist auch Neues dabei." : PHASENTEXT[phase]) : "",
    knopf("Los geht’s", () => beginnePaket(plan)));
}

function ergebnisText(P) {
  const erste = P.plan.filter((s) => !s.w);
  const beantwortet = erste.filter((s) => s.e !== "x");
  const gut = beantwortet.filter((s) => s.e).length;
  const weg = erste.length - beantwortet.length;
  if (!beantwortet.length) return "Du hast alles übersprungen.";
  const satz = gut === beantwortet.length ? "Alles saß auf Anhieb." : `${gut} von ${beantwortet.length} Aufgaben ${gut === 1 ? "saß" : "saßen"} auf Anhieb.`;
  return satz + (weg ? ` ${weg} übersprungen.` : "");
}

/* ---------- Seiten ---------- */
// #heute: eine Aufgabe nach der anderen, am Ende das Ergebnis. Ist kein Paket offen, führt die Adresse zu „Mein Kurs“.
function seiteHeute(ziel) {
  const P = aktuellesPaket(), s = P.plan.find(offen);
  if (s) return heuteSchritt(ziel, P, s);
  heuteOffen = false;
  heuteEnde(ziel, P);
}

// Steht unter „Mein Kurs“: das Paket für heute, die Dauer und der Prüfungstermin
function heuteStart(ziel) {
  const P = aktuellesPaket();
  const karte = h("div");
  const hinweis = h("p", { className: "hinweis", role: "status" });
  const male = () => { karte.replaceChildren(paketKarte()); hinweis.textContent = P ? "" : zeitHinweis(); };
  const dauer = h("div", { className: "wahlreihe dauer", role: "group", "aria-label": "Wie viel Zeit hast du heute?" });
  [10, 15, 30].forEach((m) => dauer.append(h("button", { type: "button", className: "wahl", "aria-pressed": String(S.dauer === m), onclick: () => {
    S.dauer = m;
    [...dauer.children].forEach((b, i) => b.setAttribute("aria-pressed", String([10, 15, 30][i] === m)));
    merke();
    male();
  } }, `${m} Min.`)));
  ziel.append(h("h2", { className: "zwischen" }, "Heute lernen"), karte,
    P ? "" : h("div", { className: "dauerzeile" }, h("p", {}, "Wie viel Zeit hast du heute?"), dauer, hinweis),
    abschnitt("Prüfungstermin", terminZeile(P ? null : male), h("p", { className: "hinweis" }, "Mit Termin passt sich das Paket an: erst Grundlagen, dann mehr offene Fragen, in den letzten zwei Tagen nur noch Wiederholung.")),
    h("details", { className: "loesung gross-details" }, h("summary", {}, "So funktioniert „Heute lernen“"), h("ul", { className: "punkte" },
      ["Fälliges und deine Lücken kommen zuerst, dazu etwas Neues, Marketing und Personal im Wechsel.",
        "Was du kannst, kommt in immer größeren Abständen wieder: nach 3, 7, 14 und 30 Tagen, vor der Prüfung auch früher.",
        "Falsche Karten und Quizfragen wiederholst du am Ende des Pakets und in den nächsten Tagen.",
        "Was du im Lernkurs und unter „Stoff“ übst, zählt mit. Fragen aus deinen Lernkursen kommen hier wieder.",
        "Ein Lerntag geht bis 4 Uhr nachts."].map((t) => h("li", {}, t)))));
  male();
}

function heuteEnde(ziel, P) {
  const falsch = P.plan.filter((s) => !s.w && s.e === false);
  const rest = tageBisPruefung();
  const naechstes = D.kapitel.find((k) => !S.kann[k.id]);
  const weiter = bauePaket([...(P.schon || []), ...P.plan.map((s) => s.id)]);
  const zeile = (href, titel, text) => h("a", { className: "zeile", href }, h("h3", {}, titel), h("p", {}, text));
  ziel.append(h("a", { className: "zurueck", href: "#kurs" }, "Mein Kurs"), paketKarte(true),
    rest === 1 ? h("p", { className: "warnhinweis" }, "Morgen ist die Prüfung. Leg alles bereit und geh früh schlafen. Die Checkliste „Am Vorabend“ findest du unter ", h("a", { href: "#nachschlagen" }, "Nachschlagen"), ".") : "",
    falsch.length ? h("section", { className: "abschnitt" }, h("h2", {}, "Das übst du bald noch einmal"),
      h("div", {}, h("div", { className: "zeile" }, h("ul", { className: "punkte" }, falsch.map((s) => h("li", {}, ...nachlesen(s))))))) : "",
    abschnitt("Noch Zeit?",
      gespraechEmpfohlen() ? zeile("#gespraech", "Fachgespräch führen", "Ein ganzer Durchlauf mit den KI-Prüfern dauert etwa 45 Minuten, ein kurzer 15.") : "",
      naechstes && !(rest !== null && rest >= 0 && rest <= 2) ? zeile("#lernen/" + naechstes.id, `${naechstes.id} ${naechstes.titel}`, "Dein nächstes Kapitel im Lernstoff") : "",
      weiter.length > 2 ? h("div", { className: "knoepfe" }, knopf("Noch ein Paket, " + minutenText(weiter), () => beginnePaket(weiter, P))) : h("p", { className: "hinweis" }, "Mehr gibt es für heute nicht. Morgen geht es weiter.")));
}

// Text und Verweis zu einem Schritt, der nicht saß.
function nachlesen(s) {
  const x = inhaltVon(s);
  const oft = (S.wdh[s.id]?.f || 0) > 2 ? [" ", h("span", { className: "nochoffen" }, `schon ${S.wdh[s.id].f}-mal falsch`)] : "";
  const zuKapitel = (k) => (kapitel(k) ? h("a", { href: "#lernen/" + k }, `Kapitel ${k}`) : h("a", { href: "#nachschlagen" }, "Nachschlagen"));
  if (s.a === "karte") return [x.v, " ", zuKapitel(x.k), oft];
  if (s.a === "quiz") return [fest(x.f), " ", zuKapitel(x.k), oft];
  if (s.a === "rechnen") return ["Rechnen: " + x[0], " ", h("a", { href: "#rechnen", onclick: () => { rechenTyp = s.id.slice(2); rechnung = null; } }, "Üben"), oft];
  return [fest(x.frage), " ", x.kap ? zuKapitel(x.kap.id) : x.fall ? `Fall „${x.fall.titel}“` : h("a", { href: "#fragen" }, "Prüferfragen"), oft];
}

/* ---------- Ein Schritt nach dem anderen ---------- */
// Leiste mit einem Stück je Block. Sie füllt sich schon beim Antworten, nicht erst beim nächsten Schritt.
function wegLeiste(P) {
  const leiste = h("div", { className: "weg", "aria-hidden": "true" });
  leiste.male = () => bloecke(P.plan).forEach(([b, l]) => {
    let teil = leiste.querySelector(`[data-block="${b}"]`);
    if (!teil) leiste.append(teil = h("span", { "data-block": b }, h("span")));
    teil.style.flexGrow = l.reduce((n, s) => n + SEKUNDEN[s.a], 0);
    teil.firstChild.style.width = `${Math.round((l.filter((s) => !offen(s)).length / l.length) * 100)}%`;
  });
  leiste.male();
  return leiste;
}

function heuteSchritt(ziel, P, s) {
  const x = inhaltVon(s);
  const block = blockVon(s);
  const gleiche = P.plan.filter((y) => blockVon(y) === block);
  const name = s.w ? "Noch einmal" : s.a === "frage" ? "Frage" : NAMEN[s.a][0];
  const thema = s.a === "karte" ? kapitel(x.k)?.titel || x.k : s.a === "quiz" ? `${x.k} ${kapitel(x.k).titel}` : s.a === "rechnen" ? x[0] : x.fall ? fallTeil(x.fall) : x.teil || x.kap.titel;
  const leiste = wegLeiste(P);
  const weiter = () => { zeige(); nachOben(heuteLaeuft()); fokusiere(); };
  const fertig = (e) => { schrittFertig(s, e); leiste.male(); };
  const weiterKnopf = () => knopf(P.plan.some(offen) ? "Weiter" : "Fertig", weiter, "voll");
  const ueberspringen = () => h("button", { type: "button", className: "textknopf", onclick: () => { fertig("x"); weiter(); } }, "Überspringen");
  ziel.append(
    h("div", { className: "quizkopf paketkopf" }, h("span", {}, gleiche.length > 1 ? `${name} ${gleiche.indexOf(s) + 1} von ${gleiche.length}` : name), h("span", {}, thema),
      h("button", { type: "button", className: "textknopf", onclick: () => { heuteOffen = false; location.hash = "#kurs"; } }, "Pause")),
    leiste);
  ({ karte: schrittKarte, quiz: schrittQuiz, rechnen: schrittRechnen, frage: schrittFrage })[s.a](ziel, s, x, { fertig, weiter, weiterKnopf, ueberspringen });
}

// Für Tastatur und Vorlesen: Der neue Schritt ist gleich angewählt, man muss nicht oben auf der Seite neu anfangen.
// Bei Karten ist es mit Tastatur der Knopf zum Umdrehen, so geht es mit der Eingabetaste schnell weiter.
let mitTastatur = false;
addEventListener("keydown", () => { mitTastatur = true; }, true);
addEventListener("pointerdown", () => { mitTastatur = false; }, true);
function fokusiere() {
  const e = (mitTastatur && document.querySelector("#inhalt .karte-gross + .knoepfe .knopf")) || document.querySelector("#inhalt h2");
  if (!e) return;
  if (e.tagName === "H2") e.tabIndex = -1;
  e.focus({ preventScroll: true });
}

function schrittKarte(ziel, s, c, { fertig, weiter }) {
  ziel.append(...karteZumDrehen(c, (gut) => {
    S.karten[c.id] = gut ? Math.min(3, (S.karten[c.id] || 0) + 1) : 0;
    merkeWdh(c.id, gut);
    fertig(gut);
    weiter();
  }, s.w ? "Nicht gewusst" : "Nochmal zeigen"));
}

function schrittQuiz(ziel, s, q, { fertig, weiterKnopf }) {
  const [antworten, rueck] = quizAufgabe(q, (ok) => {
    fertig(ok);
    return ok ? weiterKnopf() : h("div", { className: "knoepfe" }, weiterKnopf(), h("a", { className: "knopf", href: "#lernen/" + q.k }, `In ${q.k} nachlesen`));
  });
  ziel.append(h("h2", { className: "frage" }, fest(q.f)), antworten, rueck);
}

function schrittRechnen(ziel, s, typ, { fertig, weiterKnopf, ueberspringen }) {
  if (!s.q) { s.q = { typ: s.id.slice(2), ...typ[1]() }; merke(); } // Die Zahlen bleiben gleich, auch wenn man die Seite neu lädt.
  const weg = h("div", { className: "knoepfe" }, ueberspringen());
  const [form, rueck] = rechenFrage(s.q, (ok) => { delete s.q; fertig(ok); weg.remove(); return weiterKnopf(); });
  ziel.append(h("h2", { className: "frage" }, fest(s.q.f)), form, rueck,
    h("p", { className: "hinweis" }, "Rechne mit dem Taschenrechner. Die Formeln findest du unter ", h("a", { href: "#nachschlagen" }, "Nachschlagen"), "."), weg);
}

// Offene Fragen: schreiben oder diktieren und von der KI prüfen lassen, oder laut antworten und selbst vergleichen.
function schrittFrage(ziel, s, x, { fertig, weiter, weiterKnopf, ueberspringen }) {
  const herkunft = x.fall ? `Nachfrage aus dem Fall „${x.fall.titel}“`
    : x.kurs ? `Aus deinem Lernkurs, Kapitel ${x.k}`
    : x.kap ? `Aufgabe ${x.id} aus dem Lernstoff, die du noch einmal üben wolltest`
    : "Typische Prüferfrage. Nimm ein Beispiel aus deinem Betrieb oder aus einem Übungsfall.";
  const zaehle = (ok) => {
    S.status[x.id] = ok ? "sicher" : "ueben";
    merkeWdh(x.id, ok, true);
    if ((s.text || "").trim()) S.text[x.id] = s.text.trim();
    delete s.text;
    fertig(ok);
  };
  const muster = () => [h("h3", {}, "So könnte die Antwort lauten"), h("p", {}, x.loesung), hat(x.id) ? h("details", {}, h("summary", {}, "Deine Antwort von früher"), h("p", {}, S.text[x.id])) : ""];
  const kann = x.kurs ? KG : KI;
  const stand = h("p", { className: "hinweis", role: "status" });
  const feldchen = kann ? fgFeld(s, "text", { zeilen: 4, platz: "Aussage, Begründung, Beispiel", name: "Deine Antwort" }) : "";
  const pruefe = knopf("Von der KI prüfen lassen", async () => {
    const antwort = (s.text || "").trim();
    if (antwort.length < 2) { stand.textContent = "Schreib zuerst eine Antwort oder vergleich sie selbst."; feldchen.focus(); return; }
    if (!kiErlaubt()) return;
    pruefe.disabled = feldchen.disabled = true;
    stand.textContent = "Die KI prüft deine Antwort. Das dauert bis zu einer halben Minute.";
    try {
      const e = x.kurs ? await fgSende("uebung", { kapitel: x.k || "A2", frage: x.fall ? `${x.fall.lage} ${x.frage}` : x.frage, erwartet: x.loesung, antwort }, 65000) : await kiFrage(x.id, antwort);
      if (!offen(s)) return;
      const da = vorher.isConnected, loesung = h("details", {}, h("summary", {}, "Musterlösung"), h("p", { className: "gesagt" }, x.loesung));
      zaehle(e.punkte >= KURS_SITZT);
      if (da) { vorher.replaceWith(h("p", { className: "gesagt" }, antwort), x.kurs ? kursUrteil(e) : kiKarte(e), loesung, h("div", { className: "knoepfe" }, weiterKnopf())); }
    } catch (e) {
      console.warn(e);
      stand.textContent = (e.meldung || "Die KI ist gerade nicht erreichbar.") + " Vergleich deine Antwort solange selbst.";
      pruefe.disabled = feldchen.disabled = false;
    }
  }, "voll");
  const vergleich = h("div", { className: "vergleich", tabIndex: -1, hidden: true }, muster(), h("p", { className: "tage" }, "Hattest du das Wichtigste dabei?"),
    h("div", { className: "knoepfe" }, knopf("Ja, sicher", () => { zaehle(true); weiter(); }, "voll"), knopf("Nochmal üben", () => { zaehle(false); weiter(); })));
  const vorher = h("div", { className: "antwortteil" }, kann ? h("label", { className: "eingabe" }, "Deine Antwort", feldchen) : "", stand,
    h("div", { className: "knoepfe" }, kann ? pruefe : "", knopf(kann ? "Selbst vergleichen" : "Antwort vergleichen", () => { vorher.querySelectorAll(".knoepfe, .hinweis").forEach((e) => e.remove()); vergleich.hidden = false; vergleich.focus({ preventScroll: true }); }, kann ? "" : "voll"), ueberspringen()),
    h("p", { className: "hinweis" }, kann ? "Du kannst auch laut antworten und dann selbst vergleichen." : "Antworte laut: Aussage, Begründung, Beispiel. Erst danach vergleichst du."));
  ziel.append(h("p", { className: "hinweis" }, herkunft), h("h2", { className: "frage eng" }, fest(x.frage)),
    x.fall ? h("details", { className: "worum" }, h("summary", {}, "Worum geht es in dem Fall?"), h("p", {}, x.fall.lage)) : "", vorher, vergleich);
}
