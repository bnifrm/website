/* Das simulierte Fachgespräch mit KI-Prüfern: Aufgabe ziehen, vorbereiten, vorstellen, Nachfragen beantworten, Ergebnis.
   Wird in lernen.html vor lernen.js geladen und benutzt dessen Helfer und Daten (h, knopf, D, S ...).
   Die KI läuft in Supabase (supabase/functions/fachgespraech), ihre Adresse steht in ki.json unter "gespraech".

   S.lauf ist das Gespräch, das gerade läuft, S.gespraeche sind alle beendeten:
     id, fall (eigener: der ganze Fall, wenn ihn die KI geschrieben hat), laenge ("echt" oder "kurz"), wer (drei Plätze in Studio.PRUEFER), am, phase, rest (Millisekunden auf der Uhr),
     notizen[], vorstellung, fragen[{ f Frage, e erwartet, t Tipp, p Platz 0 bis 2, b Bereich, th Thema, z Zug (weiter ist ein neues Thema, sonst eine Nachfrage), a Antwort, weiss, tipp, ki, fertig }],
     ergebnis { m Maßstab, antworten[{ ..., nochmal[] weitere Versuche }], kriterien{}, stark[], eindruck, punkte, bereiche{} } oder null, solange die Bewertung fehlt */

/* ---------- Bewertung: Bereiche und Kriterien mit ihren Punkten ---------- */
// Die KI vergibt je Kriterium eine Stufe von 0 bis 4. Punkte und Note werden hier gerechnet.
// So viel ist eine Stufe wert: 3 heißt richtig und begründet, das ist bei der IHK ein „gut“ und keine 75 Prozent. Geeicht mit notentest.html.
// Seit dem 29. Dezember 2026 gilt Maßstab 2, richtig genannt und kaum begründet reicht damit nur noch für „ausreichend“. Ältere Gespräche behalten Maßstab 1.
const FG_MASSSTAB = 2;
const FG_ANTEIL = { 1: [0, 0.5, 0.7, 0.86, 1], 2: [0, 0.35, 0.6, 0.85, 1] };
const fgWert = (k, stufe, m = 1) => Math.round(FG_KRITERIEN[k][1] * FG_ANTEIL[m][stufe]);
const FG_BEREICHE = { planung: ["Planung", 20], durchfuehrung: ["Durchführung und Begründung", 40], rahmen: ["Rahmenbedingungen", 20], kontrolle: ["Kontrolle und Reflexion", 20] };
const FG_KRITERIEN = {
  aufgabe: ["planung", 8, "Aufgabe erfasst"], vorgehen: ["planung", 12, "Vorgehen geplant"],
  loesung: ["durchfuehrung", 16, "Lösung vollständig"], fachlich: ["durchfuehrung", 12, "Fachlich richtig"], begruendung: ["durchfuehrung", 12, "Entscheidungen begründet"],
  recht: ["rahmen", 8, "Recht"], kosten: ["rahmen", 4, "Kosten und Umwelt"], kommunikation: ["rahmen", 8, "Kunden, Team und Gespräch"],
  kontrolle: ["kontrolle", 12, "Erfolg kontrolliert"], reflexion: ["kontrolle", 8, "Lösung hinterfragt"]
};
const FG_NOTEN = [[92, "sehr gut"], [81, "gut"], [67, "befriedigend"], [50, "ausreichend"], [30, "mangelhaft"], [0, "ungenügend"]];
const fgNote = (p) => FG_NOTEN.find(([ab]) => p >= ab)[1];
function fgRechne(kriterien, m = 1) {
  const bereiche = Object.fromEntries(Object.keys(FG_BEREICHE).map((b) => [b, 0]));
  Object.entries(FG_KRITERIEN).forEach(([k, [b]]) => { bereiche[b] += fgWert(k, kriterien[k].stufe, m); });
  return { bereiche, punkte: Object.values(bereiche).reduce((a, b) => a + b, 0) };
}
// Punkte folgen immer aus den Stufen, auch bei Gesprächen, die mit einer älteren Umrechnung gespeichert sind.
const fgRechneNach = () => S.gespraeche.forEach((G) => { if (G.ergebnis) Object.assign(G.ergebnis, fgRechne(G.ergebnis.kriterien, G.ergebnis.m)); });
// Was Punkte gekostet hat, das Teuerste zuerst.
const fgFehler = (e) => Object.entries(e.kriterien).map(([k, x]) => ({ k, ...x, minus: FG_KRITERIEN[k][1] - fgWert(k, x.stufe, e.m) })).filter((x) => x.minus).sort((a, b) => b.minus - a.minus);

const FG_LAENGEN = {
  echt: { name: "Wie in echt", vorher: 20, reden: 20, themen: 7, vorstellung: 5 },
  kurz: { name: "Kurz", vorher: 5, reden: 10, themen: 5, vorstellung: 3 }
};
// Ein Thema beginnt mit einer Frage, danach kann der Ausschuss nachhaken. Was er wann darf, steht in der Function (planeZug) und in pruefer.json (ablauf).
const fgNeuesThema = (q) => !q.z || q.z === "weiter";
const fgThemen = (G) => G.fragen.filter(fgNeuesThema).length;
const fgWoGerade = (G) => { const n = FG_LAENGEN[G.laenge].themen; return `Thema ${Math.min(n, Math.max(1, fgThemen(G)))} von ${n}`; };
const FG_MAX = { vorstellung: 6000, antwort: 2500, einspruch: 800 }; // Zeichen, wie in der Function

/* ---------- KI ---------- */
// Was zusammengehört, bleibt in einer Zeile: 5.000 €, 12 %, § 102, z. B.
const fest = (t) => t.replace(/ ([€%])/g, "\u00a0$1").replace(/(§§?|Abs\.|Nr\.|Art\.) (?=\d)/g, "$1\u00a0").replace(/\bz\. B\./g, "z.\u00a0B.");
const festeTexte = (_, x) => (typeof x === "string" ? fest(x) : x); // für JSON.parse
let KG = null; // Adresse der Function, wenn eingeschaltet
let kiUnterwegs = 0; // laufende Anfragen an die KI, siehe abUebernimm()
async function fgSende(was, daten, zeit = 40000) {
  if (!KG) throw Object.assign(new Error("KI aus"), { meldung: "Die KI-Prüfer sind gerade ausgeschaltet." });
  const ki = !was.startsWith("stand-"); // sonst geht es um den Lerncode, siehe abgleich.js
  if (ki && typeof S !== "undefined" && !S.kiGespraech) throw Object.assign(new Error("ohne Zustimmung"), { meldung: "Du hast noch nicht zugestimmt, dass die KI deine Antworten prüft." });
  if (ki) kiUnterwegs++;
  try {
    const r = await fetch(KG, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ was, ...daten }), signal: AbortSignal.timeout(zeit) });
    const d = await r.text().then((t) => JSON.parse(t, festeTexte)).catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error("KI " + r.status), { meldung: d.fehler, art: d.art });
    return d;
  } finally { if (ki) kiUnterwegs--; }
}
const fgFall = (G) => G.eigener || D.faelle.find((f) => f.id === G.fall);
// Was die KI über das Gespräch wissen muss
const fgDaten = (G) => ({
  ...(G.eigener ? { eigener: Object.fromEntries(["teil", "titel", "lage", "auftraege", "loesung"].map((k) => [k, G.eigener[k]])) } : { fall: G.fall }), laenge: G.laenge, vorstellung: G.vorstellung,
  verlauf: G.fragen.filter((q) => q.fertig).map(({ f, e, a, weiss, tipp, th, z }) => ({ f, e, a, weiss, tipp, th, z }))
});
// Fragen aus den letzten beiden Gesprächen zum selben Fall, die nicht noch einmal kommen sollen
const fgSchonGefragt = (G) => S.gespraeche.filter((x) => x.fall === G.fall).slice(-2).flatMap((x) => x.fragen.map((q) => q.f)).slice(-30);

/* ---------- Sprechzeit ---------- */
// Frei gesprochen sind es ungefähr 130 Wörter in der Minute. So sieht man auch beim Tippen, wie viel man in der Prüfung wirklich gesagt hätte.
const fgSekunden = (text) => (text.match(/[\p{L}\p{N}]+(?:[-.,’'][\p{L}\p{N}]+)*/gu) || []).length / 130 * 60;
function fgSprechzeit(feldchen, minuten) {
  const p = h("p", { className: "sprechzeit" });
  const male = () => { const s = fgSekunden(feldchen.value); p.textContent = s < 2 ? "" : `Gesprochen etwa ${fgZeit(s * 1000)}${minuten ? ` von ${minuten}:00` : ""} Minuten`; };
  feldchen.addEventListener("input", male);
  male();
  return p;
}

/* ---------- Startseite ---------- */
let fgWahl = { laenge: "echt", teile: "MP" };
let fgZiehung = null;
let fgFrei = null; // { uebrig } oder { meldung } vom letzten Nachfragen bei der KI

function seiteGespraech(ziel, id) {
  if (id === "lauf" && S.lauf) return fgLauf(ziel);
  const G = id && S.gespraeche.find((x) => x.id === id);
  if (G) return fgErgebnis(ziel, G);
  if (fgZiehung) return fgAussuchen(ziel);
  if (fgAutor) return fgSchreibtFall(ziel);
  const lauf = S.lauf;
  const bild = ausschuss(lauf ? lauf.wer : [0, 3, 6]);
  const tafel = (titel, text, ...mehr) => h("section", { className: "tafelbild" }, h("div", {}, h("h2", {}, titel), h("p", {}, text), mehr), bild);
  if (lauf) {
    ziel.append(tafel("Dein Gespräch läuft noch", `${fgFall(lauf).titel}, ${lauf.phase === "vorbereitung" ? "du bist in der Vorbereitung" : lauf.phase === "vorstellung" ? "du stellst gerade deine Lösung vor" : fgWoGerade(lauf)}.`,
      h("div", { className: "knoepfe" }, h("a", { className: "knopf hell", href: "#gespraech/lauf" }, "Weitermachen"), knopf("Verwerfen", () => { if (confirm("Dieses Gespräch löschen? Deine Antworten gehen verloren.")) { merkeWeg(lauf.id); S.lauf = null; schreibe(); zeige(); } }))));
  } else {
    const stand = h("p", { className: "hinweis", role: "status" });
    const los = knopf("Aufgaben ziehen", () => {
      if (!S.kiGespraech) { ja.focus(); stand.textContent = "Setz zuerst den Haken, damit die KI deine Antworten prüfen darf."; return; }
      const [a, b] = fgWahl.teile;
      const eins = fgZiehe(a);
      fgZiehung = [eins, fgZiehe(b, eins)];
      zeige(); nachOben();
    }, "voll breit");
    const male = () => {
      if (!fgFrei) stand.textContent = "";
      else if (fgFrei.meldung) stand.textContent = fgFrei.meldung + (fgFrei.art ? " Üben kannst du trotzdem: Dann kommen die gespeicherten Nachfragen, und die Bewertung wird nachgeholt." : " Du kannst trotzdem anfangen: Dann kommen die gespeicherten Nachfragen, und die Bewertung wird nachgeholt.");
      else stand.textContent = `Heute noch ${fgFrei.uebrig} ${fgFrei.uebrig === 1 ? "Gespräch" : "Gespräche"} mit den KI-Prüfern.`;
    };
    // Erst mit der Einwilligung wird die Function überhaupt angesprochen.
    const frage = () => fgSende("bereit", {}, 15000).then((d) => { fgFrei = d; }, (e) => { fgFrei = { meldung: e.meldung || "Die KI-Prüfer sind gerade nicht erreichbar.", art: e.art }; }).then(() => { if (stand.isConnected && S.kiGespraech) male(); });
    if (S.kiGespraech) frage();
    const laenge = h("div", { className: "laenge", role: "group", "aria-label": "Wie lang soll das Gespräch sein?" }, Object.entries(FG_LAENGEN).map(([k, l]) =>
      h("button", { type: "button", "aria-pressed": String(fgWahl.laenge === k), onclick: (e) => { fgWahl.laenge = k; [...laenge.children].forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget))); } },
        h("b", {}, l.name), h("span", {}, `${l.vorher} Min. Vorbereitung`), h("span", {}, `${l.reden} Min. Gespräch`))));
    const ja = h("input", { type: "checkbox", checked: Boolean(S.kiGespraech), onchange: (e) => { S.kiGespraech = e.target.checked; schreibe(); fgFrei = null; male(); if (S.kiGespraech) frage(); } });
    ziel.append(tafel("Drei KI-Prüfer warten auf dich", "Zwei Aufgaben zur Wahl, eine nimmst du."),
      h("div", { className: "startwahl" }, laenge,
        h("label", { className: "eingabe" }, "Aufgaben aus", h("select", { onchange: (e) => { fgWahl.teile = e.target.value; } },
          [["MP", "beiden Wahlqualifikationen"], ["MM", "Marketing und Vertrieb"], ["PP", "Personalwirtschaft"]].map(([w, t]) => h("option", { value: w, selected: fgWahl.teile === w }, t)))),
        S.kiGespraech ? "" : h("label", { className: "haken einwilligung" }, ja, h("span", {}, "Meine Antworten dürfen zur Prüfung über Supabase an die KI von Anthropic (USA) geschickt werden. Ich schreibe keine echten Namen, Kundendaten oder Betriebsgeheimnisse hinein. ", h("a", { href: "/datenschutz.html" }, "Datenschutz"))),
        los, stand,
        KG ? h("button", { type: "button", className: "textknopf", onclick: () => { if (kiErlaubt()) fgNeuerFall(); } }, "Neuen Fall von der KI schreiben lassen") : "",
        AB || S.gespraeche.length ? "" : h("p", { className: "hinweis" }, "Schon auf einem anderen Gerät geübt? ", h("a", { href: "#code" }, "Lerncode eingeben"))));
    male();
  }
  const letztes = S.gespraeche[S.gespraeche.length - 1];
  if (letztes) ziel.append(h("h2", { className: "zwischen" }, "Letztes Gespräch"), fgZeile(letztes),
    kursLaeuft() ? h("a", { className: "zeile", href: "#kurs" }, h("h3", {}, "Dein Lernkurs"), h("p", {}, kursTitel())) : "", h("div", { className: "knoepfe" }, h("a", { className: "knopf", href: "#verlauf" }, "Alle Gespräche")));
  ziel.append(abschnitt("So läuft es ab",
    [["Vorbereiten", "Du löst den Fall allein. Deine Notizen sieht nur du."],
     ["Vorstellen", "Du stellst den Prüfern Aufgabe und Lösung vor, höchstens 5 Minuten. Tippen reicht, sprechen übt mehr. " + mikroHinweis(true)],
     ["Nachfragen", "Die nächste Frage hängt von deiner Antwort ab. Bleibt sie dünn, haken die Prüfer nach. Weißt du etwas nicht, helfen sie dir einmal weiter, dafür gibt es weniger Punkte."],
     ["Ergebnis", "Volle Punkte bekommt eine Antwort mit Aussage, Begründung und Beleg, zum Beispiel einer Zahl oder einem Paragrafen. Daraus entsteht deine Übungsnote, wie auf einem Bewertungsbogen der IHK."],
     ["Verbessern", "Schwache Antworten versuchst du gleich noch einmal. Aus den Themen, die Punkte gekostet haben, wird dein Lernkurs mit Erklärung, Übungen und Nachprüfung."]]
      .map(([t, p], i) => h("div", { className: "station schritt" }, h("div", { className: "zeit" }, `${i + 1}.`), h("div", {}, h("h3", {}, t), h("p", {}, p))))));
}

/* ---------- Neue Fälle ---------- */
// Eine KI schreibt den Fall, eine zweite prüft ihn. Das läuft im Hintergrund weiter, auch wenn man inzwischen woanders übt.
let fgAutor = null; // { fehler } solange geschrieben wird
async function fgNeuerFall() {
  const lauf = fgAutor = {}, seiten = fgWahl.teile === "MP" ? mische(["M", "P"]) : [...fgWahl.teile];
  zeige(); nachOben();
  try {
    const { fall } = await fgSende("fall", { teil: seiten[0], schon: fgAlleFaelle(seiten[0]).map((f) => f.titel) }, 145000);
    const id = "E" + Date.now().toString(36);
    const neu = { ...fall, id, am: new Date().toISOString(), nachfragen: fall.nachfragen.map((n, i) => ({ ...n, id: `${id}.n${i + 1}` })) };
    S.eigene = [...S.eigene, neu].slice(-12);
    schreibe();
    if (fgAutor !== lauf) return;
    fgAutor = null;
    fgZiehung = [neu, fgZiehe(seiten[1], neu)];
  } catch (e) { console.warn(e); lauf.fehler = e.meldung || "Die Verbindung zur KI ist abgebrochen."; }
  if (location.hash === "#gespraech" || !location.hash) { zeige(); nachOben(); }
}
function fgSchreibtFall(ziel) {
  const zurueck = knopf("Zurück", () => { fgAutor = null; zeige(); nachOben(); });
  if (fgAutor.fehler) return ziel.append(h("h2", { className: "gross" }, "Kein neuer Fall"), h("p", { className: "unterzeile", role: "status" }, fgAutor.fehler), h("div", { className: "knoepfe" }, knopf("Noch einmal versuchen", fgNeuerFall, "voll"), zurueck));
  ziel.append(h("h2", { className: "gross" }, "Die KI schreibt einen neuen Fall"), h("p", { className: "unterzeile", role: "status" }, "Eine zweite KI prüft ihn danach. Das dauert meist unter einer Minute, du kannst solange weiterlernen."),
    h("div", { className: "buehne" }, ausschuss([0, 3, 6], { heft: true, start: "beraet" })), h("div", { className: "knoepfe" }, h("a", { className: "knopf", href: "#kurs" }, "Solange üben"), zurueck));
}

// Neue Fälle kommen zuerst, dann die mit den wenigsten Punkten.
const fgAlleFaelle = (teil) => [...D.faelle, ...S.eigene].filter((f) => (f.teil || f.id[0]) === teil);
function fgZiehe(teil, nicht) {
  const f = fgAlleFaelle(teil).filter((x) => x !== nicht);
  const gewicht = f.map((x) => {
    const alte = S.gespraeche.filter((g) => g.fall === x.id);
    return alte.length ? (100 - (alte[alte.length - 1].ergebnis?.punkte ?? 60)) / 40 / alte.length + 0.2 : 6;
  });
  let wurf = Math.random() * gewicht.reduce((a, b) => a + b, 0);
  return f.find((_, i) => (wurf -= gewicht[i]) < 0) || f[0];
}

function fgAussuchen(ziel) {
  const L = FG_LAENGEN[fgWahl.laenge];
  ziel.append(h("h2", { className: "gross" }, "Wähle eine Aufgabe"),
    h("p", { className: "unterzeile" }, `Nimm die, zu der dir sofort drei Lösungsschritte und eine Rechtsregel einfallen. Danach laufen ${L.vorher} Minuten Vorbereitung.`),
    fgZiehung.map((f) => h("article", { className: "aufgabe" }, h("h3", {}, f.titel), h("p", { className: "fakten" }, fallTeil(f) + (S.eigene.includes(f) ? ", von der KI geschrieben" : "")), fallKopf(f), knopf("Diese Aufgabe nehmen", () => fgBeginne(f), "voll"))),
    h("div", { className: "knoepfe" }, knopf("Zurück", () => { fgZiehung = null; zeige(); nachOben(); })));
}

// wieder: das frühere Gespräch, wenn man denselben Fall noch einmal führt
function fgBeginne(f, wieder) {
  const laenge = wieder?.laenge || fgWahl.laenge, L = FG_LAENGEN[laenge];
  // Links sitzt immer jemand anderes als rechts: drei verschiedene aus den zehn Prüfern der Quizshow
  const wer = mische([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3);
  S.lauf = { id: "g" + Date.now().toString(36), fall: f.id, ...(f.teil ? { eigener: f } : {}), ...(wieder ? { wieder: wieder.id } : {}), laenge, wer, am: new Date().toISOString(), phase: "vorbereitung", rest: L.vorher * 6e4, notizen: ["", "", "", "", "", ""], vorstellung: "", fragen: [], ergebnis: null };
  fgZiehung = null;
  fgAussetzer = 0;
  schreibe();
  location.hash = "#gespraech/lauf";
}

/* ---------- Uhr ---------- */
// Sie läuft nur, solange man im Gespräch ist. War die Seite länger weg, zählen davon höchstens zwei Minuten.
let fgUhr = null, fgZuletzt = 0, fgAnzeige = null, fgHaelt = false;
function fgStelleUhr() {
  clearInterval(fgUhr);
  fgZuletzt = Date.now();
  fgUhr = setInterval(fgTick, 500);
}
function fgTick() {
  const G = S.lauf;
  if (!G || !fgAktiv()) { clearInterval(fgUhr); fgUhr = null; return; }
  const jetzt = Date.now();
  const vorher = G.rest;
  if (!fgHaelt) G.rest = Math.max(0, G.rest - Math.min(jetzt - fgZuletzt, 12e4));
  fgZuletzt = jetzt;
  if (vorher > 0 && G.rest <= 0) { ton(); schreibe(); }
  fgAnzeige?.();
}
const fgAktiv = () => Boolean(S?.lauf && location.hash === "#gespraech/lauf");
const fgZeit = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

// Schwarze Leiste oben: links, wo man ist, rechts die Zeit
function fgLeiste(titel, { hinweis, uhr = true, zurueck = "#gespraech" } = {}) {
  const zeitText = h("span", { className: "rest", role: uhr ? "timer" : false });
  const text = h("span", { className: "leistentext" });
  fgAnzeige = () => {
    if (!uhr) return;
    const r = S.lauf?.rest ?? 0;
    zeitText.textContent = r > 0 ? `noch ${fgZeit(r)}` : "Zeit um";
    leiste.classList.toggle("um", r <= 0);
    const t = hinweis?.(r) || "";
    if (text.textContent !== t) text.textContent = t;
  };
  const leiste = h("div", { className: "leiste" }, h("b", {}, titel), zeitText,
    h("button", { type: "button", className: "textknopf", onclick: () => { schreibe(); location.hash = zurueck; } }, "Pause"), text);
  fgAnzeige();
  return leiste;
}

/* ---------- Das Gespräch ---------- */
// Textfeld, das in ein Objekt schreibt und mit dem Text wächst
function fgFeld(objekt, k, { zeilen = 4, platz = "", name, max = FG_MAX.antwort, tippt }) {
  const t = h("textarea", { rows: zeilen, value: objekt[k] || "", placeholder: platz, "aria-label": name, maxLength: max });
  const passe = () => { t.style.height = "auto"; if (t.scrollHeight) t.style.height = t.scrollHeight + 4 + "px"; };
  t.addEventListener("input", () => { objekt[k] = t.value; passe(); merke(); tippt?.(t.value); });
  t.passe = passe;
  requestAnimationFrame(passe);
  return t;
}
// Beschriftung, Textfeld und, wo der Browser es kann, der Mikrofonknopf
const fgEingabe = (text, feldchen, stand) => mitMikro(h("label", { className: "eingabe" }, text, feldchen), feldchen, stand);
const fgNotizen = (G) => h("div", { className: "sechs" }, D.schritte.map(([t, hilfe], i) => h("label", {}, h("strong", {}, `${i + 1}. ${t}`), h("span", {}, hilfe), fgFeld(G.notizen, i, { zeilen: 3, platz: "Stichworte", name: t }))));
const fgFallZumNachsehen = (G, mitNotizen) => {
  const f = fgFall(G);
  return [h("details", { className: "worum" }, h("summary", {}, "Aufgabe noch einmal lesen"), fallKopf(f)),
    mitNotizen ? h("details", { className: "worum" }, h("summary", {}, "Deine Notizen"), fgNotizen(G)) : ""];
};

function fgLauf(ziel) {
  const G = S.lauf;
  fgHaelt = false;
  fgStelleUhr();
  ({ vorbereitung: fgVorbereitung, vorstellung: fgVorstellung, fragen: fgFragen })[G.phase](ziel, G);
}
function fgWeiter(phase) {
  S.lauf.phase = phase;
  schreibe();
  zeige();
  scrollTo({ top: 0, behavior: "instant" });
}

function fgVorbereitung(ziel, G) {
  const L = FG_LAENGEN[G.laenge], f = fgFall(G);
  const teil = (r) => 1 - r / (L.vorher * 6e4);
  const davor = G.wieder && S.gespraeche.find((x) => x.id === G.wieder)?.ergebnis;
  ziel.append(fgLeiste("Vorbereitung", { hinweis: (r) => (r <= 0 ? "Die Zeit ist um, jetzt geht es zu den Prüfern." : teil(r) < 0.15 ? "Lesen und das Kernproblem in einem Satz notieren" : teil(r) < 0.65 ? "Lösung in Stichworten, Rechnungen mit Ergebnis" : teil(r) < 0.85 ? "Vorstellung gliedern: Einstieg, Kernschritte, Fazit" : "Welche Nachfragen kommen wohl?") }),
    h("h2", { className: "gross" }, f.titel), fallKopf(f),
    davor ? h("details", { className: "worum" }, h("summary", {}, "Das hat beim letzten Mal gefehlt"), h("ul", { className: "punkte" }, fgFehler(davor).slice(0, 4).map((x) => h("li", {}, `${x.fehlt || FG_KRITERIEN[x.k][2]}: ${x.richtig}`)))) : "",
    h("h2", { className: "zwischen" }, "Deine Notizen"), h("p", { className: "hinweis" }, "Nur für dich, sie werden nicht bewertet. Gleich beim Vorstellen kannst du sie übernehmen."), fgNotizen(G),
    h("div", { className: "knoepfe" }, knopf("Ich bin bereit", () => { G.rest = L.reden * 6e4; fgWeiter("vorstellung"); }, "voll breit")));
}

const FG_BEGRUESSUNG = "Guten Tag! Stellen Sie uns bitte Ihre Aufgabe und Ihre Lösung vor.";
// Die Namen der Prüfer stehen in studio.js. Direkt nach dem Öffnen der Seite ist das manchmal noch nicht geladen.
const fgName = (G, platz) => (window.Studio ? Studio.PRUEFER[G.wer[platz]].name : "Prüfungsausschuss");
function fgWer(G, platz, tut, eig = {}) {
  const p = h("p", eig), male = () => { p.textContent = `${fgName(G, platz)} ${tut}`.trim(); };
  male();
  if (!window.Studio) ladeSkript("/studio.js").then(male, () => {});
  return p;
}
// Was ein Prüfer sagt, steht auf einem Prüfungsbogen. Die Spitze zeigt auf seinen Platz.
function fgBogen(bild, G, platz, tut, text) {
  const satz = h("strong", { tabIndex: -1 });
  const vorlesen = () => { bild.redet = true; liesVor(text, fgName(G, platz), () => { bild.redet = false; }); };
  const laut = stimmen().length ? h("button", { type: "button", className: "laut", "aria-pressed": String(Boolean(S.vorlesen)), onclick: () => {
    S.vorlesen = !S.vorlesen;
    schreibe();
    laut.setAttribute("aria-pressed", String(S.vorlesen));
    if (S.vorlesen) vorlesen(); else stumm();
  } }, "Vorlesen") : "";
  const bogen = h("div", { className: `bogen platz-${platz}` }, fgWer(G, platz, tut), laut, satz);
  bogen.satz = satz;
  bogen.sage = () => { // Wort für Wort, solange bewegt der Prüfer den Mund
    const worte = text.split(" ");
    satz.replaceChildren(h("span", { className: "nur-vorlesen" }, text), h("span", { "aria-hidden": "true" }, worte.map((w, i) => [i ? " " : "", h("span", { className: "wort", style: `animation-delay:${i * 55}ms` }, w)])));
    if (S.vorlesen && laut) return vorlesen();
    bild.redet = true;
    setTimeout(() => { bild.redet = false; }, worte.length * 55 + 500);
  };
  satz.textContent = text;
  return bogen;
}

function fgVorstellung(ziel, G) {
  const L = FG_LAENGEN[G.laenge];
  const bild = ausschuss(G.wer, { heft: true, start: "hoert" });
  const bogen = fgBogen(bild, G, 1, "", FG_BEGRUESSUNG);
  const fertig = knopf("Vorstellung beenden", () => {
    if (!G.vorstellung.trim() && !confirm("Du hast noch nichts vorgestellt. Das kostet viele Punkte. Trotzdem weiter?")) return;
    weckeStimme();
    fgWeiter("fragen");
  }, "voll breit");
  const feldchen = fgFeld(G, "vorstellung", { zeilen: 8, platz: "In meiner Aufgabe geht es um …", name: "Deine Vorstellung", max: FG_MAX.vorstellung });
  const stand = h("p", { className: "hinweis", role: "status" });
  const gibtNotizen = G.notizen.some((n) => n.trim());
  const uebernimm = knopf("Notizen einfügen", () => {
    const t = D.schritte.map(([titel], i) => (G.notizen[i].trim() ? `${titel}: ${G.notizen[i].trim()}` : "")).filter(Boolean).join("\n");
    feldchen.value = G.vorstellung = [G.vorstellung.trim(), t].filter(Boolean).join("\n").slice(0, FG_MAX.vorstellung);
    feldchen.passe(); merke(); uebernimm.remove(); feldchen.focus();
  });
  ziel.append(fgLeiste("Deine Vorstellung", { hinweis: (r) => (r <= 0 ? "Komm bitte zum Schluss." : L.reden * 6e4 - r > L.vorstellung * 6e4 ? `Schon über ${L.vorstellung} Minuten, komm zum Fazit.` : `Höchstens ${L.vorstellung} Minuten, danach kommen die Fragen.`) }),
    bild, bogen,
    h("div", { className: "antwortteil" }, fgEingabe("Deine Vorstellung", feldchen, stand), stand, fgSprechzeit(feldchen, L.vorstellung), fertig,
      gibtNotizen ? uebernimm : "", h("p", { className: "hinweis" }, "Sprich wie im echten Gespräch. " + mikroHinweis(true)), fgFallZumNachsehen(G, true)));
  if (!G.begruesst) { G.begruesst = true; bild.zeige("fragt", 1); bogen.sage(); setTimeout(() => bild.zeige("hoert"), 2600); }
}

let fgHolt = null; // läuft gerade eine Anfrage nach der nächsten Frage?
let fgAussetzer = 0;

// Die nächste Frage kommt von der KI: eine Nachfrage zur letzten Antwort oder ein neues Thema. Fällt sie aus, kommt eine gespeicherte Nachfrage zum Fall.
async function fgHoleFrage(G) {
  const nr = G.fragen.length;
  if (KG && fgAussetzer < 2) {
    try {
      const d = await fgSende("frage", { ...fgDaten(G), fassung: 2, rest: Math.round(G.rest / 1000), vermeide: fgSchonGefragt(G) }, 48000);
      fgAussetzer = 0;
      return d.fertig ? null : { f: d.frage, e: d.erwartet, t: d.tipp, p: d.platz, b: d.bereich, ki: true, ...(d.thema ? { th: d.thema, z: d.zug } : {}) };
    } catch (e) { console.warn(e); fgAussetzer = e.art ? 9 : fgAussetzer + 1; }
  }
  if (fgThemen(G) >= FG_LAENGEN[G.laenge].themen) return null;
  const schon = G.fragen.map((x) => x.id);
  const n = mische(fgFall(G).nachfragen).filter((x) => !schon.includes(x.id)).sort((a, b) => (S.status[b.id] === "ueben") - (S.status[a.id] === "ueben"))[0];
  return n ? { f: n.frage, e: n.loesung, t: "", p: [2, 1, 0][nr % 3], b: "", id: n.id } : null;
}
// Nach dem letzten Thema ist Schluss, außer der Ausschuss will zur letzten Antwort noch etwas wissen.
function fgZuEnde(G) {
  const letzte = G.fragen.at(-1);
  return G.rest <= 0 || (fgThemen(G) >= FG_LAENGEN[G.laenge].themen && (!letzte.z || letzte.z === "helfen" || letzte.weiss));
}

const FG_ZUG = { nachhaken: "hakt nach", widerspruch: "hakt nach", lage: "ändert die Lage", helfen: "hilft dir weiter" };
function fgFragen(ziel, G) {
  const L = FG_LAENGEN[G.laenge];
  const q = G.fragen.find((x) => !x.fertig);
  if (!q && fgZuEnde(G)) return fgBeende(G);
  const davor = G.fragen[q ? G.fragen.indexOf(q) - 1 : G.fragen.length - 1];
  const bild = ausschuss(G.wer, { heft: true, start: q ? "fragt" : "denkt" });
  const leiste = fgLeiste(fgWoGerade(G), { hinweis: (r) => (r <= 0 ? "Die Zeit ist um. Beantworte noch diese Frage." : r < 18e4 && fgThemen(G) < L.themen ? "Endspurt, antworte auf den Punkt." : "") });
  ziel.append(leiste, bild);

  if (!q) {
    fgHaelt = true; // Die Denkpause der KI geht nicht von der Zeit ab.
    const platz = davor ? davor.p : 1; // Wer zuletzt gefragt hat, überlegt, ob ihm die Antwort reicht.
    bild.zeige("denkt", platz);
    ziel.append(h("div", { className: `bogen platz-${platz} denkt` }, davor ? fgWer(G, platz, "überlegt", { role: "status" }) : h("p", { role: "status" }, "Der Ausschuss überlegt sich die erste Frage"), h("span", { className: "punkte-laufen", "aria-hidden": "true" }, h("i"), h("i"), h("i"))));
    fgHolt ||= fgHoleFrage(G).then((neu) => {
      fgHolt = null;
      if (S.lauf !== G || G.fragen.some((x) => !x.fertig)) return;
      if (neu) { G.fragen.push(neu); fgNeu = neu; } else G.rest = 0; // Der Ausschuss hat genug gehört.
      schreibe();
      if (fgAktiv()) zeige();
    });
    return;
  }

  const bogen = fgBogen(bild, G, q.p, FG_ZUG[q.z] || "fragt", fest(q.f));
  bild.zeige("fragt", q.p);
  const sende = () => {
    if ((q.a || "").trim().length < 2) return;
    weckeStimme();
    q.fertig = true;
    schreibe(); zeige(); scrollTo({ top: 0, behavior: "instant" });
  };
  const ab = knopf("Antworten", sende, "voll breit");
  const feldchen = fgFeld(q, "a", { zeilen: 5, platz: "Aussage, Begründung, Beispiel", name: "Deine Antwort", tippt: () => { ab.disabled = (q.a || "").trim().length < 2; } });
  feldchen.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); sende(); } });
  ab.disabled = (q.a || "").trim().length < 2;
  const stand = h("p", { className: "hinweis", role: "status" });
  const tippText = h("p", { className: "tipptext", role: "status" });
  const tipp = knopf("Tipp", () => { q.tipp = true; tippText.textContent = q.t; tipp.disabled = true; merke(); });
  tipp.disabled = !q.t;
  if (q.tipp) { tippText.textContent = q.t; tipp.disabled = true; }
  const weiss = knopf("Weiß ich nicht", () => { weckeStimme(); q.weiss = true; q.a = ""; q.fertig = true; schreibe(); zeige(); scrollTo({ top: 0, behavior: "instant" }); });
  // Bei einer Nachfrage steht dabei, worauf sie sich bezieht.
  const bezug = !davor || !["nachhaken", "widerspruch", "helfen"].includes(q.z) ? "" : h("div", { className: "bezug" }, h("p", {}, q.z === "helfen" ? "Die Frage war" : "Du hast eben geantwortet"), h("p", { className: "gesagt" }, q.z === "helfen" ? fest(davor.f) : davor.a));
  ziel.append(bogen, h("div", { className: "antwortteil" }, bezug, fgEingabe("Deine Antwort", feldchen, stand), stand, fgSprechzeit(feldchen), tippText, ab, h("div", { className: "zwei" }, tipp, weiss),
    h("p", { className: "hinweis" }, `${mikroHinweis()} ${q.z === "helfen" ? "Mit Hilfe des Ausschusses gibt es höchstens 6 von 10 Punkten." : "Ein Tipp und „Weiß ich nicht“ fließen in die Bewertung ein."}`.trim()), fgFallZumNachsehen(G)));
  if (fgNeu === q) { fgNeu = null; bogen.sage(); }
  if (matchMedia("(pointer: fine)").matches) feldchen.focus({ preventScroll: true }); else bogen.satz.focus({ preventScroll: true });
}
let fgNeu = null; // gerade angekommene Frage, sie erscheint Wort für Wort

// Das Gespräch ist zu Ende: ablegen und die Bewertung starten.
function fgBeende(G) {
  delete G.begruesst; delete G.phase; delete G.rest;
  S.lauf = null;
  S.gespraeche.push(G);
  if (G.fragen.filter((q) => (q.a || "").trim()).length > 1) merkeSimulation();
  fgKuerze();
  schreibe();
  fgFrei = null;
  history.replaceState(history.state, "", "#gespraech/" + G.id);
  if (fgText(G)) fgBewerte(G);
  zeige();
  scrollTo({ top: 0, behavior: "instant" });
}
const fgText = (G) => [G.vorstellung, ...G.fragen.map((q) => q.a || "")].join("").trim();

// Alte Gespräche behalten Datum, Punkte und Kriterien, damit der Browser-Speicher nicht vollläuft.
function fgKuerze() {
  S.gespraeche.slice(0, -40).forEach((G) => { if (G.fragen.length) { G.fragen = []; G.notizen = []; G.vorstellung = ""; if (G.ergebnis) G.ergebnis.antworten = []; } });
}

/* ---------- Bewertung ---------- */
// Läuft im Hintergrund weiter, auch wenn man inzwischen woanders in der Seite ist.
const fgLaeufe = new Map(); // Gespräch -> { schritt, fehler }
async function fgBewerte(G) {
  if (fgLaeufe.get(G.id) && !fgLaeufe.get(G.id).fehler) return;
  const lauf = { schritt: G.geprueft ? 2 : 1, schnell: Boolean(fgLaeufe.get(G.id)?.fehler) };
  fgLaeufe.set(G.id, lauf);
  const zeigeStand = () => { if (location.hash === "#gespraech/" + G.id) { const y = scrollY; zeige(); scrollTo({ top: y, behavior: "instant" }); } };
  try {
    if (!G.geprueft) { G.geprueft = (await fgSende("pruefen", { ...fgDaten(G), schnell: lauf.schnell }, 145000)).antworten; schreibe(); }
    lauf.schritt = 2;
    zeigeStand();
    const e = await fgSende("benoten", { ...fgDaten(G), antworten: G.geprueft.map(({ urteil, punkte, fair, begruendung }) => ({ urteil, punkte, fair, begruendung })), schnell: lauf.schnell }, 145000);
    G.ergebnis = { ...e, m: FG_MASSSTAB, antworten: G.geprueft, ...fgRechne(e.kriterien, FG_MASSSTAB) };
    delete G.geprueft;
    fgLaeufe.delete(G.id);
    schreibe();
  } catch (e) {
    console.warn(e);
    lauf.fehler = e.meldung || "Die Verbindung zur KI ist abgebrochen.";
  }
  zeigeStand();
}

const FG_URTEIL = { stark: "Stark", richtig: "Richtig", teilweise: "Teilweise richtig", falsch: "Nicht richtig", offen: "Nicht beantwortet" };
const fgDatum = (iso, lang) => new Date(iso).toLocaleDateString("de-DE", lang ? { day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "long" });
const fgAlt = (G) => Boolean(G.ergebnis && (G.ergebnis.m || 1) < FG_MASSSTAB);
// Das letzte Gespräch davor mit demselben Fall, wenn man die Punkte vergleichen kann
const fgVorher = (G) => S.gespraeche.filter((x) => x.fall === G.fall && x.laenge === G.laenge && x.am < G.am && x.ergebnis && (x.ergebnis.m || 1) === (G.ergebnis.m || 1)).at(-1);
function fgZeile(G) {
  const f = fgFall(G), e = G.ergebnis;
  return h("a", { className: "zeile gespraechszeile", href: "#gespraech/" + G.id }, h("div", {}, h("h3", {}, f?.titel || "Fall"), h("p", {}, `${fgDatum(G.am)}, ${G.frueher ? "frühere Übung" : G.laenge === "echt" ? "wie in echt" : "kurz"}${fgAlt(G) ? ", alter Maßstab" : ""}`)),
    e ? h("div", { className: "endstand" }, h("strong", {}, String(e.punkte)), h("span", {}, fgNote(e.punkte))) : h("span", { className: "nochoffen" }, "Bewertung fehlt"));
}

function fgErgebnis(ziel, G) {
  const f = fgFall(G), e = G.ergebnis, lauf = fgLaeufe.get(G.id);
  const zurueck = h("a", { className: "zurueck", href: "#gespraech" }, "Zum Fachgespräch");
  if (!e) {
    const da = lauf && !lauf.fehler;
    const bild = ausschuss(G.wer, { heft: true, start: "beraet" });
    ziel.append(zurueck, h("h2", { className: "gross" }, da ? "Der Ausschuss berät sich" : "Bewertung fehlt noch"),
      h("p", { className: "unterzeile", role: "status" }, da ? (lauf.schritt === 1 ? "Schritt 1 von 2: Jede Frage und jede Antwort wird geprüft." : "Schritt 2 von 2: Punkte und Note werden vergeben.") + " Das dauert zusammen meist unter einer Minute."
        : lauf?.fehler ? lauf.fehler + " Dein Gespräch ist gespeichert."
        : fgText(G) ? "Dein Gespräch ist gespeichert. Die Bewertung kannst du jetzt nachholen." : "Du hast keine Frage beantwortet, deshalb gibt es nichts zu bewerten."),
      da ? h("div", { className: "buehne" }, bild) : "",
      h("div", { className: "knoepfe" }, da ? "" : fgText(G) ? knopf("Jetzt bewerten lassen", () => { if (kiErlaubt()) { fgBewerte(G); zeige(); } }, "voll") : "", da ? "" : fgLoeschen(G)),
      G.fragen.length ? [h("h2", { className: "zwischen" }, "Dein Gespräch"), fgProtokoll(G)] : "");
    return;
  }
  const naechste = [...FG_NOTEN].reverse().find(([ab]) => ab > e.punkte);
  const fehler = fgFehler(e), vorher = fgVorher(G)?.ergebnis, schwach = fgSchwache(G);
  ziel.append(zurueck, h("h2", { className: "gross" }, "Dein Ergebnis"), h("p", { className: "unterzeile" }, `${f?.titel}, ${fgDatum(G.am)}`),
    h("div", { className: "note" }, h("b", {}, String(e.punkte)), h("div", {}, h("strong", {}, fgNote(e.punkte)), h("span", {}, "Übungsnote der KI"), naechste ? h("span", {}, `${naechste[0] - e.punkte} ${naechste[0] - e.punkte === 1 ? "Punkt" : "Punkte"} bis ${naechste[1]}`) : "", vorher ? h("span", {}, `Beim letzten Mal ${vorher.punkte}`) : "")),
    fgGesprochen(G), fgAlt(G) ? h("p", { className: "hinweis" }, "Benotet nach dem alten, milderen Maßstab. Heute gäbe es dafür weniger Punkte.") : "",
    h("div", { className: "bereiche" }, Object.entries(FG_BEREICHE).map(([b, [name, max]]) => h("details", { className: "bereich" },
      h("summary", {}, h("span", {}, name, vorher ? h("small", {}, `vorher ${vorher.bereiche[b]}`) : ""), h("b", {}, `${e.bereiche[b]} von ${max}`), balken(e.bereiche[b], max)),
      h("ul", {}, Object.entries(FG_KRITERIEN).filter(([, k]) => k[0] === b).map(([k, [, wert, titel]]) => h("li", {}, h("b", {}, `${titel}, ${fgWert(k, e.kriterien[k].stufe, e.m)} von ${wert}`), h("span", {}, e.kriterien[k].grund))))))),
    e.eindruck ? h("div", { className: "eindruck" }, h("h3", {}, "Das sagt der Ausschuss"), h("p", {}, e.eindruck)) : "",
    e.stark.length ? h("ul", { className: "starkes", "aria-label": "Das war stark" }, e.stark.map((s) => h("li", {}, h("span", {}, s.text, h("q", {}, s.zitat))))) : "",
    fehler.length ? [h("h2", { className: "zwischen" }, "Das hat Punkte gekostet"),
      h("div", { className: "kosten" }, fehler.slice(0, 3).map((x) => h("details", {}, h("summary", {}, h("b", {}, `−${x.minus}`), h("span", {}, x.fehlt || FG_KRITERIEN[x.k][2])),
        h("p", {}, x.richtig), h("p", {}, "Nachlesen: ", h("a", { href: "#lernen/" + x.kapitel }, `${x.kapitel} ${kapitel(x.kapitel)?.titel || ""}`)))))] : "",
    h("div", { className: "knoepfe" }, fgVerbessern(G), kursKnopf(G, schwach.length)),
    h("div", { className: "knoepfe eng" }, f ? knopf("Denselben Fall noch einmal", () => { if (S.lauf) location.hash = "#gespraech"; else if (kiErlaubt()) fgBeginne(f, G); }) : "", h("a", { className: "knopf" + (schwach.length || (fehler.length && !kursGemacht(G)) ? "" : " voll"), href: "#gespraech" }, "Nächstes Gespräch")),
    e.antworten.length ? [h("h2", { className: "zwischen" }, "Frage für Frage"), h("p", { className: "hinweis" }, "Die Punkte hier zeigen, wie gut jede Antwort war. Die Note entsteht aus den vier Bereichen oben, ein zweiter Versuch ändert sie nicht."), h("div", { className: "blaetter" }, fgBlatt(G, 0), G.fragen.map((_, i) => fgBlatt(G, i + 1)))] : "",
    f ? h("details", { className: "loesung gross-details" }, h("summary", {}, "Lösungsskizze zum Fall"), h("p", {}, f.loesung), h("p", {}, (G.eigener ? "Fall und Lösung hat eine KI geschrieben. Schlag Paragrafen und Zahlen im Zweifel nach. " : "") + "Ein anderer Lösungsweg ist in Ordnung, wenn du ihn gut begründest.")) : "",
    h("p", { className: "hinweis" }, "Das ist eine Übungsnote von einer KI, keine Bewertung der IHK. Sie kann sich irren. Tempo, Stimme und Blickkontakt kann sie nicht beurteilen, und jede IHK gewichtet etwas anders."),
    fgZumSchluss(G));
}

// Unter einem bewerteten Gespräch: Protokoll und Löschen
function fgZumSchluss(G) {
  const [pdf, stand] = protokollKnopf(G);
  return [h("div", { className: "knoepfe" }, G.ergebnis.antworten.length ? pdf : "", fgLoeschen(G)), stand];
}

const fgLoeschen = (G) => knopf("Gespräch löschen", () => {
  if (!confirm("Dieses Gespräch samt Bewertung löschen?")) return;
  S.gespraeche = S.gespraeche.filter((x) => x.id !== G.id);
  merkeWeg(G.id);
  schreibe();
  location.hash = "#gespraech";
}, "warnung");

// Das reine Gespräch ohne Bewertung
const fgProtokoll = (G) => h("div", { className: "blaetter" }, [[FG_BEGRUESSUNG, G.vorstellung], ...G.fragen.map((q) => [q.f, q.weiss ? "Weiß ich nicht." : q.a])].map(([f, a]) => h("details", {}, h("summary", {}, h("span", {}, fest(f))), h("p", { className: "gesagt" }, a || "Keine Antwort"))));

// Wie viel man gesagt hat, gemessen in Sprechzeit
function fgGesprochen(G) {
  const s = fgSekunden([G.vorstellung, ...G.fragen.map((q) => q.a || "")].join(" ")), L = FG_LAENGEN[G.laenge];
  if (!s) return ""; // Von alten Gesprächen sind nur noch die Punkte da.
  const min = Math.round(s / 60);
  return h("p", { className: "gesprochen" }, h("b", {}, `Gesprochen ${min < 1 ? "keine Minute" : min === 1 ? "etwa eine Minute" : `etwa ${min} Minuten`}`), ` von ${L.reden}. `, s < L.reden * 60 * 0.3 ? "In der Prüfung füllst du die Zeit mit Gründen und Beispielen. Beim Einsprechen wird es von allein mehr." : "");
}

const FG_SCHWACH = 8; // Bei weniger Punkten lohnt sich ein zweiter Versuch.
const fgIstSchwach = (G, nr) => { const u = G.ergebnis.antworten[nr]; return Boolean(nr && u && u.fair !== false && Math.max(u.punkte, ...(u.nochmal || []).map((x) => x.punkte)) < FG_SCHWACH); };
const fgSchwache = (G) => G.ergebnis.antworten.map((_, nr) => nr).filter((nr) => fgIstSchwach(G, nr));
// Klappt eine Frage auf und schiebt sie nach oben. los: gleich das Feld für den nächsten Versuch zeigen
function fgZeigeBlatt(nr, los) {
  const blatt = document.querySelector(`.blatt[data-nr="${nr}"]`);
  if (!blatt) return;
  blatt.open = true;
  if (los) blatt.querySelector(".nochmal-los")?.click();
  scrollTo({ top: blatt.getBoundingClientRect().top + scrollY - $("reiter").offsetHeight - 8, behavior: "instant" });
}

// Eine Frage mit Antwort, Urteil und besserer Fassung. nr 0 ist die Vorstellung.
function fgBlatt(G, nr) {
  const e = G.ergebnis, u = e.antworten[nr], q = nr ? G.fragen[nr - 1] : { f: "Deine Vorstellung", a: G.vorstellung };
  if (!u) return "";
  const inhalt = h("div", {}), punkte = h("b", {});
  const male = () => {
    const sp = u.einspruch, weitere = u.nochmal || [], darf = nr && KG && G.vorstellung !== undefined && (weitere.length || fgIstSchwach(G, nr));
    punkte.textContent = weitere.length ? `${u.punkte}, dann ${weitere.at(-1).punkte} von 10` : `${u.punkte} von 10`;
    inhalt.replaceChildren(...[
      weitere.length ? h("h3", { className: "versuch" }, "1. Versuch", h("b", {}, `${u.punkte} von 10`)) : "",
      h("p", { className: "gesagt" }, q.weiss ? "Weiß ich nicht." : q.a || "Keine Antwort"),
      q.tipp ? h("p", { className: "fakten" }, "Mit Tipp beantwortet") : "",
      q.z === "helfen" ? h("p", { className: "fakten" }, "Mit Hilfe des Ausschusses beantwortet") : "",
      u.fair === false ? h("p", { className: "warnhinweis" }, "Diese Frage war unklar oder nicht aus dem Stoff. Sie zählt nicht.") : "",
      h("p", {}, h("b", { className: "urteil " + u.urteil }, FG_URTEIL[u.urteil]), u.zitat ? [" ", h("q", {}, u.zitat)] : ""), h("p", {}, u.begruendung),
      weitere.map(fgVersuch),
      darf ? fgNochmalKnopf(G, nr, male) : "",
      // Wer es noch einmal versuchen kann, soll die Lösung nicht schon vorher lesen.
      !u.besser || weitere.length ? "" : darf ? h("details", { className: "besser-auf" }, h("summary", {}, "So hättest du es sagen können"), h("p", {}, u.besser)) : h("div", { className: "besser" }, h("h3", {}, "So hättest du es sagen können"), h("p", {}, u.besser)),
      sp ? h("div", { className: "einspruch" }, h("h3", {}, sp.entscheidung === "ja" ? "Einspruch angenommen" : sp.entscheidung === "teilweise" ? "Einspruch teilweise angenommen" : "Einspruch abgelehnt"), h("p", {}, sp.begruendung))
        : q.a && KG && G.vorstellung !== undefined && !weitere.length ? fgEinspruchKnopf(G, nr) : ""].flat().filter(Boolean));
  };
  male();
  return h("details", { className: "blatt " + u.urteil, "data-nr": String(nr) }, h("summary", {}, h("span", {}, nr && !fgNeuesThema(q) ? h("small", {}, q.z === "helfen" ? "Mit Hilfe" : "Nachfrage") : "", nr ? fest(q.f) : q.f), punkte), inhalt);
}

/* ---------- Noch einmal antworten ---------- */
// Der Knopf oben im Ergebnis führt zur ersten schwachen Antwort und zählt mit, wie viele es noch sind.
function fgVerbessern(G) {
  const k = knopf("", () => fgZeigeBlatt(fgSchwache(G)[0], true), "voll verbessern");
  k.male = () => { const n = fgSchwache(G).length; k.hidden = !n || !KG; k.textContent = n === 1 ? "Schwache Antwort verbessern" : `${n} schwache Antworten verbessern`; };
  k.male();
  return k;
}
// Ein weiterer Versuch zu einer Frage: was jetzt da ist und was noch offen ist
const fgVersuch = (x) => h("div", { className: "versuch-neu" }, h("h3", { className: "versuch" }, `${x.nr}. Versuch`, h("b", {}, `${x.punkte} von 10`)), h("p", { className: "gesagt" }, x.a),
  h("ul", { className: "luecken" }, x.geschlossen ? h("li", {}, h("span", { className: "kasten ja", "aria-hidden": "true" }), h("span", {}, x.geschlossen)) : "", x.offen ? h("li", {}, h("span", { className: "kasten", "aria-hidden": "true" }), h("span", {}, h("b", {}, "Noch offen: "), x.offen)) : ""),
  x.besser ? h("details", { className: "besser-auf" }, h("summary", {}, "Noch besser"), h("p", {}, x.besser)) : "");

function fgNochmalKnopf(G, nr, male) {
  const u = G.ergebnis.antworten[nr], q = G.fragen[nr - 1], box = h("div", { className: "nochmal" });
  const naechste = fgSchwache(G).find((x) => x > nr) ?? fgSchwache(G).find((x) => x !== nr);
  const auf = knopf(u.nochmal?.length ? "Noch ein Versuch" : "Noch einmal antworten", () => {
    const x = { a: u.entwurf || "" }, stand = h("p", { className: "hinweis", role: "status" });
    const t = fgFeld(x, "a", { zeilen: 5, platz: "Aussage, Begründung, Beispiel", name: "Dein neuer Versuch", tippt: (w) => { u.entwurf = w; } });
    const los = knopf("Antwort prüfen lassen", async () => {
      const a = x.a.trim();
      if (a.length < 2) { stand.textContent = "Schreib zuerst eine Antwort."; t.focus(); return; }
      if (!kiErlaubt()) return;
      los.disabled = t.disabled = true;
      stand.textContent = "Die KI vergleicht deine Antworten. Das dauert ein paar Sekunden.";
      const alt = u.nochmal?.at(-1) || { a: q.a, weiss: q.weiss, punkte: u.punkte, begruendung: u.begruendung };
      try {
        const { fall, eigener } = fgDaten(G), davor = fgNeuesThema(q) ? null : G.fragen[nr - 2]; // „Warum gerade das?“ versteht man nur mit der Antwort davor.
        const d = await fgSende("nochmal", { fall, eigener, frage: q.f, erwartet: q.e, antwort: a, ...(davor ? { davor: { f: davor.f, a: davor.a, weiss: davor.weiss } } : {}), alt: { a: alt.a, weiss: alt.weiss, punkte: alt.punkte, begruendung: alt.begruendung || alt.offen } }, 65000);
        u.nochmal = [...(u.nochmal || []), { nr: (alt.nr || 1) + 1, a, punkte: d.punkte, geschlossen: d.geschlossen, offen: d.offen, besser: d.besser }].slice(-3); // Die letzten drei reichen.
        delete u.entwurf;
        schreibe();
        document.querySelector(".verbessern")?.male?.();
        if (box.isConnected) { male(); fgZeigeBlatt(nr); }
      } catch (e) {
        console.warn(e);
        stand.textContent = e.message === "KI 400" ? "Das geht erst, wenn die KI-Prüfer umgestellt sind. Versuch es später noch einmal." : e.meldung || "Die Verbindung zur KI ist abgebrochen. Versuch es noch einmal.";
        los.disabled = t.disabled = false;
      }
    }, "voll");
    box.replaceChildren(h("div", { className: "antwortteil" }, fgEingabe("Dein neuer Versuch", t, stand), stand, fgSprechzeit(t), los));
    t.focus({ preventScroll: true });
  }, "nochmal-los" + (u.nochmal?.length ? "" : " voll"));
  box.append(h("div", { className: "knoepfe" }, u.nochmal?.length && naechste !== undefined ? knopf("Nächste schwache Antwort", () => fgZeigeBlatt(naechste, true), "voll") : "", auf));
  return box;
}

function fgEinspruchKnopf(G, nr) {
  const u = G.ergebnis.antworten[nr];
  if (G.ergebnis.antworten.filter((x) => x.einspruch).length >= 3) return "";
  const box = h("div", { className: "einspruch" });
  const auf = h("button", { type: "button", className: "textknopf", onclick: () => {
    const e = { grund: "" };
    const stand = h("p", { className: "hinweis", role: "status" });
    const t = fgFeld(e, "grund", { zeilen: 3, platz: "Das Urteil stimmt nicht, weil …", name: "Dein Einspruch", max: FG_MAX.einspruch });
    const los = knopf("Neu prüfen lassen", async () => {
      if (e.grund.trim().length < 8) { stand.textContent = "Schreib kurz, warum das Urteil nicht stimmt."; t.focus(); return; }
      los.disabled = t.disabled = true;
      stand.textContent = "Die KI prüft diese Antwort noch einmal. Das dauert bis zu einer Minute.";
      try {
        const d = await fgSende("einspruch", { ...fgDaten(G), nr, grund: e.grund.trim(), urteil: { urteil: u.urteil, punkte: u.punkte, fair: u.fair, begruendung: u.begruendung }, stufen: Object.fromEntries(Object.entries(G.ergebnis.kriterien).map(([k, x]) => [k, x.stufe])) }, 115000);
        u.einspruch = { entscheidung: d.entscheidung, begruendung: d.begruendung, grund: e.grund.trim() };
        u.urteil = d.urteil; u.punkte = d.punkte;
        d.kriterien.forEach((k) => { const x = G.ergebnis.kriterien[k.id]; x.stufe = Math.max(x.stufe, k.stufe); x.grund = k.grund || x.grund; });
        Object.assign(G.ergebnis, fgRechne(G.ergebnis.kriterien, G.ergebnis.m));
        schreibe();
        if (location.hash === "#gespraech/" + G.id) { zeige(); fgZeigeBlatt(nr); }
      } catch (x) {
        console.warn(x);
        stand.textContent = x.meldung || "Die Verbindung zur KI ist abgebrochen. Versuch es noch einmal.";
        los.disabled = t.disabled = false;
      }
    }, "voll");
    box.replaceChildren(h("label", { className: "eingabe" }, "Warum stimmt das Urteil nicht?", t), h("div", { className: "knoepfe" }, los), stand);
    t.focus();
  } }, "Einspruch einlegen");
  box.append(auf);
  return box;
}

/* ---------- Verlauf ---------- */
function seiteVerlauf(ziel) {
  const alle = S.gespraeche, fertig = alle.filter((G) => G.ergebnis);
  const neue = fertig.filter((G) => !fgAlt(G)), gueltig = neue.length ? neue : fertig; // Punkte nach altem und neuem Maßstab mischen sich nicht.
  if (!alle.length) {
    ziel.append(h("p", { className: "unterzeile" }, "Nach dem ersten Gespräch stehen hier deine Punkte, deine Entwicklung und alle Antworten zum Nachlesen."),
      h("div", { className: "knoepfe" }, h("a", { className: "knopf voll", href: "#gespraech" }, "Erstes Gespräch führen")));
  } else {
    if (fertig.length > 1) ziel.append(fgKurve(fertig.slice(-20), Math.min(860, ziel.clientWidth || 640)));
    if (fertig.length) {
      const letzte = gueltig.slice(-5);
      const schnitt = (b) => Math.round(letzte.reduce((n, G) => n + G.ergebnis.bereiche[b], 0) / letzte.length);
      ziel.append(abschnitt(letzte.length > 1 ? `Deine letzten ${letzte.length} Gespräche` : "Deine Bereiche", Object.entries(FG_BEREICHE).map(([b, [name, max]]) => h("div", { className: "standzeile" }, h("h3", {}, name), h("span", {}, `${letzte.length > 1 ? "im Schnitt " : ""}${schnitt(b)} von ${max}`), balken(schnitt(b), max)))));
    }
    ziel.append(abschnitt("Alle Gespräche", [...alle].reverse().map(fgZeile)));
  }
  const echte = gueltig.slice(-3);
  ziel.append(abschnitt("Gesamtnote", notenrechner(echte.length ? Math.round(echte.reduce((n, G) => n + G.ergebnis.punkte, 0) / echte.length) : null, echte.length)),
    abschnitt("Dein Lernstand", lernstand()));
}

// Punkte je Gespräch als Linie, die Notengrenzen als feine Linien dahinter
function fgKurve(liste, B) {
  const H = 270, L = 0, R = 98, O = 12, U = 30;
  const unten = Math.max(0, Math.min(40, Math.floor(Math.min(...liste.map((G) => G.ergebnis.punkte)) / 10) * 10 - 10));
  const x = (i) => L + 10 + i * (B - L - R - 20) / (liste.length - 1), y = (p) => O + (100 - p) * (H - O - U) / (100 - unten);
  const s = (tag, eig, ...kinder) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); Object.entries(eig).forEach(([k, v]) => e.setAttribute(k, v)); e.append(...kinder); return e; };
  const info = h("p", { className: "kurveninfo", role: "status" });
  const zeigeInfo = (i) => { const G = liste[i]; info.textContent = `${fgDatum(G.am)}: ${G.ergebnis.punkte} Punkte, ${fgNote(G.ergebnis.punkte)}${fgAlt(G) ? " nach dem alten Maßstab" : ""}. ${fgFall(G)?.titel || ""}`; bild.querySelectorAll(".punkt").forEach((p, j) => p.classList.toggle("an", i === j)); };
  const bild = s("svg", { viewBox: `0 0 ${B} ${H}`, class: "kurve", role: "img", "aria-label": `Punkte in ${liste.length} Gesprächen, zuletzt ${liste[liste.length - 1].ergebnis.punkte}` },
    ...FG_NOTEN.filter(([p]) => p > unten).flatMap(([p, t]) => [s("line", { x1: L, x2: B - R + 4, y1: y(p), y2: y(p), class: "grenze" }), s("text", { x: B - R + 10, y: y(p) + 5 }, t)]),
    s("line", { x1: L, x2: B - R + 4, y1: y(unten), y2: y(unten), class: "boden" }),
    s("polyline", { points: liste.map((G, i) => `${x(i)},${y(G.ergebnis.punkte)}`).join(" "), class: "linie" }),
    ...liste.map((G, i) => s("circle", { cx: x(i), cy: y(G.ergebnis.punkte), r: 6, class: "punkt" + (fgAlt(G) ? " alt" : "") })),
    s("text", { x: x(0) - 10, y: H - 8 }, fgDatum(liste[0].am)),
    s("text", { x: x(liste.length - 1) + 10, y: H - 8, class: "ende" }, fgDatum(liste[liste.length - 1].am)));
  const suche = (e) => { const r = bild.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * B; zeigeInfo(liste.reduce((n, _, i) => (Math.abs(x(i) - px) < Math.abs(x(n) - px) ? i : n), 0)); };
  bild.addEventListener("pointermove", suche);
  bild.addEventListener("pointerdown", suche);
  zeigeInfo(liste.length - 1);
  return h("div", { className: "entwicklung" }, bild, info, liste.some(fgAlt) ? h("p", { className: "hinweis" }, "Leere Punkte sind nach dem alten, milderen Maßstab benotet.") : "");
}
