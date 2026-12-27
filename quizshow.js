/* Quizshow für die Wartungsseite. Wird von seite.js geladen, wenn jemand das Spiel auswählt.
   Du läufst von Tisch zu Tisch, an jedem stellt ein Prüfer eine Frage. Die Tische haben Level 1 bis 10.
   Fragen ändern oder ergänzen: quizshow-fragen.json. Jede Zeile ist eine Frage: level 1 bis 20, thema wie in THEMEN unten,
   2 falsche Antworten bis Level 10, 5 ab Level 11. "rechnen": true gibt mehr Zeit. Aussehen: quizshow.css.
   Wer alle 10 Tische hintereinander schafft, fällt in die Hölle: Level 11 bis 20 mit Dämonen, 6 Antworten und
   ohne zweite Chance. Aussehen und Töne dazu: hoelle.js und hoelle-ton.js. Gibt es in der Fragendatei keine Fragen
   über Level 10, fällt die Hölle weg und es beginnt einfach die nächste Runde.
   Ausprobieren ohne Eintrag ins Scoreboard: /spiele.html?spiel=quizshow&probe=10 (Zahl von 1 bis 20 = Start-Level).
   Testlauf mitten im Spiel: Im Pausenmenü liegt jedes Mal woanders ein roter Punkt. 3-mal innerhalb von 5 Sekunden
   antippen, dann blinken bis zum Ende der Runde die richtigen Antworten, und nichts wird gespeichert.
   Begegnungen: Unterwegs kommt einem manchmal ein Prüfer von weiter hinten entgegen und bietet eine Abkürzung zu seinem Tisch an,
   aber nur, wenn man in dieser Sitzung (bis der Tab zugeht) in einer früheren Runde schon bei ihm war. Regeln: TREFFEN_...
   Ausprobieren: &probe=3&treffen anhängen, dann kommt nach jeder Frage jemand, auch ein Unbekannter.
   Tasten: 1 bis 6 oder A bis F zum Antworten, Escape für Pause. */
function starteQuizshow(ziel, version) {
  /* ---------- Spielregeln: hier kannst du Werte ändern ---------- */
  const LEVEL = 10;             // Tische pro Runde
  const PUNKTE = 100;           // Basispunkte mal Level: Level 1 = 100, Level 10 = 1.000
  const FEHLER = 3;             // beim dritten Fehler ist Schluss
  const ZEIT = 30;              // Sekunden pro Frage bei Level 1
  const BONUS = 10;             // Prozent je richtiger Antwort in Folge, stapelt sich wie Zinseszins
  const ZEIT_LEVEL_10 = 0.6;    // bei Level 10 bleiben 60 % der Zeit von Level 1
  const ZEIT_PRO_RUNDE = 0.85;  // jede weitere Runde hat 15 % weniger Zeit
  const ZEIT_MINDESTENS = 10;   // Sekunden
  const RECHENZEIT = 20;        // Sekunden extra bei Rechenfragen
  const BLITZ_ZEIT = 5;         // wer schneller als in 5 Sekunden richtig antwortet, bekommt den Blitzbonus
  const BLITZ_BONUS = 50;       // Prozent extra auf die Punkte dieser Frage
  const FRAGEN_TISCH_10 = 1;    // so viele richtige Antworten am 10. Tisch öffnen das Loch zur Hölle
  const FRAGEN_SATAN = 5;       // so viele richtige Antworten besiegen Satan
  const TREFFEN_CHANCE = 0.1;   // so oft kommt einem unterwegs ein Prüfer entgegen: 0.1 = 10 %
  const TREFFEN_AB = 3;         // frühestens nach der 3. Frage der Runde
  const TREFFEN_SPRUNG = 3;     // so viele Tische überspringt man dabei mindestens
  const ZEIT_HOELLE = [40, 30]; // Sekunden bei Level 11 und bei Level 20, es sind ja 6 Antworten zu lesen

  /* ---------- Themen: die zehn Wahlqualifikationen ---------- */
  // Schlüssel wie "thema" in quizshow-fragen.json: [Name in der Auswahl, kurzer Name an der Frage]
  const THEMEN = {
    auftrag: ["Auftragssteuerung und -\u2060koordination", "Auftragssteuerung"], // \u2060 hält Strich und Wort zusammen
    steuerung: ["Kaufmännische Steuerung und Kontrolle", "Kaufmännische Steuerung"],
    kmu: ["Kaufmännische Abläufe in kleinen und mittleren Unternehmen", "Kaufmännische Abläufe"],
    einkauf: ["Einkauf und Logistik", "Einkauf und Logistik"],
    marketing: ["Marketing und Vertrieb", "Marketing und Vertrieb"],
    personal: ["Personalwirtschaft", "Personalwirtschaft"],
    assistenz: ["Assistenz und Sekretariat", "Assistenz und Sekretariat"],
    pr: ["Öffentlichkeitsarbeit und Veranstaltungsmanagement", "Öffentlichkeitsarbeit"],
    verwaltung: ["Verwaltung und Recht", "Verwaltung und Recht"],
    haushalt: ["Öffentliche Finanzwirtschaft", "Öffentliche Finanzwirtschaft"]
  };

  const FIGUREN = KANDIDATEN; // 40 Kandidaten, siehe figuren.js
  const PRUEFER = [
    { name: "Frau Linde", haut: "#f3cda9", haar: "#9aa0c0", frisur: "dutt", jacke: "#5b3fd1", brille: true },
    { name: "Herr Kaya", haut: "#dba57c", haar: "#2b2333", frisur: "kurz", jacke: "#e8476f", bart: true },
    { name: "Frau Okoye", haut: "#8a5a3c", haar: "#2b1c20", frisur: "locken", jacke: "#ff8f3f" },
    { name: "Herr Brand", haut: "#f6d3b3", haar: "#c9683a", frisur: "scheitel", jacke: "#1f7a5c", krawatte: "#ffe45c" },
    { name: "Frau Nowak", haut: "#f9dcc2", haar: "#b8472f", frisur: "bob", jacke: "#2f7de0" },
    { name: "Herr Silva", haut: "#c68a5e", haar: "#3a2a24", frisur: "wellen", jacke: "#7a3fb8", bart: true },
    { name: "Frau Demir", haut: "#e8b890", haar: "#4b2c20", frisur: "lang", jacke: "#0f8f9c", brille: true },
    { name: "Herr Petersen", haut: "#f4cfae", haar: "#e9ebf5", frisur: "kranz", jacke: "#4553b8", brille: true, krawatte: "#ff9ccf" },
    { name: "Frau Tran", haut: "#f0c9a0", haar: "#1d1b26", frisur: "pony", jacke: "#15806a" },
    { name: "Herr Dr. Falk", haut: "#a8714b", haar: "#f1f0f6", frisur: "kurz", jacke: "#23265c", bart: true, krawatte: "#ffe45c" }
  ];
  // Farbe je Level, in CSS als --stufe benutzt
  const FARBEN = ["#86efc5", "#86efc5", "#add6ff", "#add6ff", "#ffe45c", "#ffe45c", "#ffc085", "#ffc085", "#ffb3d9", "#ffb3d9",
    "#ffb870", "#ffab60", "#ff9e52", "#ff9148", "#ff8640", "#ff7c3c", "#ff723c", "#ff683c", "#ff5f3e", "#ff5540"]; // Hölle
  const REGELN = "An jedem Tisch wartet eine Prüferfrage aus deinen Themen. Bei Level 1 hast du 30 Sekunden Zeit und bekommst 100 Punkte, bei Level 10 sind es 1.000 Punkte, aber weniger Zeit. Jede richtige Antwort in Folge macht die nächste Frage 10 % mehr wert, und der Bonus stapelt sich. Antwortest du in unter 5 Sekunden richtig, gibt es noch 50 % extra. Bei einem Fehler ist die Serie weg, du wirst verwarnt und fängst wieder bei Level 1 an. Beim dritten Fehler bist du raus. Wen du schon aus einer früheren Runde kennst, der kommt dir manchmal entgegen und bietet dir eine Abkürzung an.";
  const DATEI = "/quizshow-fragen.json";
  const SPEICHER = "quizshow"; // unter diesem Namen liegen Rekorde und Einstellungen im Browser und im Online-Scoreboard

  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const zahl = (n) => Math.round(n).toLocaleString("de-DE");
  const prozent = (n) => n.toLocaleString("de-DE", { maximumFractionDigits: 0 }) + "\u00a0%";
  // Zahl und Einheit bleiben in einer Zeile.
  const fest = (t) => t.replace(/(\d) (?=[€%])/g, "$1\u00a0").replace(/§ (?=\d)/g, "§\u00a0");
  const merke = (name, wert) => { try { localStorage.setItem(name, JSON.stringify(wert)); } catch { /* wird nicht gemerkt */ } };
  const hole = (name) => { try { return JSON.parse(localStorage.getItem(name)); } catch { return null; } };

  /* ---------- Aufbau ---------- */
  const stil = document.querySelector("link.show-stil") || el("link", "show-stil");
  if (!stil.href) {
    stil.rel = "stylesheet";
    stil.href = "/quizshow.css?v=" + version;
    document.head.append(stil);
  }

  const knopf = (klasse, text, tun) => {
    const b = el("button", klasse, text);
    b.type = "button";
    if (tun) b.addEventListener("click", tun);
    return b;
  };

  const box = el("section", "show");
  box.setAttribute("aria-label", "Quizshow");

  const leiste = el("div", "show-leiste");
  const stand = el("div", "show-stand");
  const punkteText = el("strong", "show-punkte");
  const serieText = el("span");
  stand.append(punkteText, serieText);
  const karten = el("div", "show-karten");
  karten.setAttribute("role", "img");
  const leben = el("div", "show-leben"); // Satans Leben
  leben.setAttribute("role", "img");
  for (let i = 0; i < FRAGEN_SATAN; i++) leben.append(el("span"));
  for (let i = 0; i < FEHLER; i++) karten.append(el("span"));
  const pauseKnopf = knopf("show-pause", "Pause", () => pause());
  leiste.append(stand, karten, leben, Ton.knopf(), pauseKnopf);

  const buehne = el("div", "show-buehne");
  const canvas = el("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const start = knopf("show-start", "", () => neuesSpiel());
  const startMeldung = el("strong");
  start.append(startMeldung, el("span", "show-los", "Quizshow starten"));
  const ueberschrift = el("div", "show-titel"); // große Schrift auf der Bühne, z. B. „Willkommen in der Hölle“
  ueberschrift.hidden = true;
  buehne.append(canvas, ueberschrift, start);

  const tafel = el("div", "show-tafel");
  const karte = el("div", "show-frage");
  const kopf = el("div", "show-kopf");
  const levelText = el("span", "show-level");
  const wertText = el("span", "show-wert");
  const sekunden = el("span", "show-sekunden");
  sekunden.setAttribute("aria-hidden", "true");
  kopf.append(levelText, wertText, sekunden);
  const balken = el("div", "show-zeit");
  balken.append(el("span"));
  const themaText = el("p", "show-thema");
  const frageText = el("p", "show-text");
  karte.append(kopf, balken, themaText, frageText);
  const antworten = el("div", "show-antworten");
  const loesung = el("div", "show-loesung");
  tafel.append(karte, antworten, loesung);
  const naechstes = el("div", "show-naechstes"); // steht da, während du läufst
  naechstes.setAttribute("aria-hidden", "true");
  const treffen = el("div", "show-treffen"); // Angebot eines Prüfers, der einem entgegenkommt
  treffen.hidden = true;
  const unten = el("div", "show-unten");
  unten.append(tafel, treffen, naechstes);

  const ergebnis = el("div", "show-ende");
  const halt = el("div", "show-halt");
  halt.append(el("h2", "", "Pause"), knopf("show-haupt", "Weiterspielen", () => { Ton.spiele("weiter"); weiter(); }), knopf("show-neben", "Runde beenden", () => { weiter(); ende(true); }), Ton.knopf());
  // Geheimer roter Punkt für den Testlauf
  const PUNKT_TIPPS = 3, PUNKT_ZEIT = 5000; // so oft antippen, in höchstens so vielen Millisekunden
  let tipps = [];
  const punkt = knopf("show-punkt", "", () => {
    const jetzt = performance.now();
    tipps = [...tipps, jetzt].slice(-PUNKT_TIPPS);
    if (tipps.length === PUNKT_TIPPS && jetzt - tipps[0] <= PUNKT_ZEIT) starteTestlauf();
    else Ton.spiele("klick");
  });
  punkt.setAttribute("aria-hidden", "true");
  punkt.tabIndex = -1;
  const testHinweis = el("p", "show-testhinweis", "Testlauf an: Die richtigen Antworten blinken, und diese Runde wird nicht gespeichert.");
  testHinweis.setAttribute("role", "status");
  testHinweis.hidden = true;
  halt.append(testHinweis, punkt);
  const ansage = el("div", "show-ansage"); // für Vorleseprogramme
  ansage.setAttribute("aria-live", "polite");
  const optionen = el("div", "show-optionen");
  box.append(leiste, buehne, unten, ergebnis, halt, ansage, optionen);
  ziel.append(box);

  /* ---------- Einstellungen ---------- */
  const alt = hole(SPEICHER + "-wahl") || {}; // früher stand hier nur ein einzelnes Thema
  const wahl = { themen: (Array.isArray(alt.themen) ? alt.themen : [alt.thema]).filter((t) => THEMEN[t]) }; // leer heißt: alle

  // Der Kandidat wird vor jeder Runde ausgelost. Wer gerade erst dran war, setzt erst mal aus.
  const PAUSIERT = Math.min(12, Math.floor(FIGUREN.length / 2));
  let figur = null;
  let figurNeu = false; // schon ausgelost, aber noch nicht gespielt
  function loseFigur() {
    const alt = hole(SPEICHER + "-figuren");
    const zuletzt = Array.isArray(alt) ? alt.slice(0, PAUSIERT) : [];
    const topf = FIGUREN.filter((f) => !zuletzt.includes(f.name));
    figur = topf[Math.floor(Math.random() * topf.length)];
    merke(SPEICHER + "-figuren", [figur.name, ...zuletzt]);
    figurNeu = true;
  }
  loseFigur();

  // Der Name fürs Scoreboard bleibt gemerkt.
  const name = el("input");
  name.type = "text";
  name.maxLength = 16;
  name.placeholder = "Name oder Spitzname";
  name.required = true;
  name.autocomplete = "off";
  name.spellcheck = false;
  name.enterKeyHint = "done";
  name.value = hole("quiz-name") || "";
  name.addEventListener("input", () => {
    merke("quiz-name", name.value);
    if (hatNamen()) zeigeNameFehlt(false);
  });
  const nameFeld = el("label", "show-name", "Dein Name fürs Scoreboard");
  const nameFehlt = el("strong", "show-namefehlt");
  nameFehlt.setAttribute("role", "alert");
  nameFeld.append(name, nameFehlt);
  // Ohne Namen startet keine Runde. Nur Leerzeichen oder Satzzeichen zählen nicht.
  const hatNamen = () => /[\p{L}\p{N}\p{S}]/u.test(name.value);
  function zeigeNameFehlt(an) {
    nameFehlt.textContent = an ? "Gib zuerst einen Namen ein, dann kannst du starten." : "";
    name.setAttribute("aria-invalid", String(an));
  }
  name.addEventListener("keydown", (e) => { if (e.key === "Enter") name.blur(); });

  // Zugeklappt steht nur da, was gewählt ist. Jedes Thema lässt sich an- und ausschalten. Ist keins oder sind alle an, gilt „Alle Themen“.
  const themenZahl = el("span", "show-themenzahl");
  themenZahl.setAttribute("aria-live", "polite");
  function baueThemenwahl() {
    const g = el("details", "show-gruppe");
    const kopfzeile = el("summary");
    kopfzeile.append(el("strong", "", "Themen"), themenZahl);
    kopfzeile.addEventListener("click", () => Ton.spiele("klick"));
    const liste = el("div", "show-themen");
    const alle = Object.keys(THEMEN);
    const zeige = () => {
      [...liste.children].forEach((b) => b.setAttribute("aria-pressed", String(b.thema ? wahl.themen.includes(b.thema) : !wahl.themen.length)));
      zeigeThemenzahl();
    };
    const neu = (text, thema) => {
      const b = knopf("show-wahl", "", () => {
        const an = wahl.themen.includes(thema);
        wahl.themen = thema ? alle.filter((t) => (t === thema ? !an : wahl.themen.includes(t))) : [];
        if (wahl.themen.length === alle.length) wahl.themen = [];
        merke(SPEICHER + "-wahl", wahl);
        Ton.spiele("klick");
        zeige();
      });
      b.thema = thema;
      b.append(el("span", "", text));
      liste.append(b);
    };
    neu("Alle Themen");
    alle.forEach((t) => neu(THEMEN[t][0], t));
    g.append(kopfzeile, liste);
    optionen.append(g);
    zeige();
  }
  function zeigeThemenzahl() {
    const n = zahl(fragen.filter(passt).length), t = wahl.themen.length;
    const was = !t ? `Alle ${Object.keys(THEMEN).length} Themen` : t === 1 ? THEMEN[wahl.themen[0]][1] : t + " Themen";
    themenZahl.textContent = was + (fragen.length ? `, ${n} Fragen` : "");
  }

  /* ---------- Fragen ---------- */
  let fragen = [];
  let gesehen = hole(SPEICHER + "-gesehen") || {}; // wie oft eine Frage schon richtig beantwortet wurde
  const kennung = (f) => [...f.frage].reduce((h, z) => (h * 31 + z.codePointAt(0)) >>> 0, 7).toString(36);
  const mal = (f) => gesehen[kennung(f)] || 0;
  const passt = (f) => !wahl.themen.length || wahl.themen.includes(f.thema);

  const geladen = fetch(DATEI, { cache: "no-cache" })
    .then((a) => a.json())
    .then((d) => {
      fragen = d.fragen;
      hinweis.textContent = `${zahl(fragen.length)} Fragen, Rechtsstand ${d.stand}.`;
      zeigeThemenzahl();
    });

  // Die gewählten Themen wechseln sich ab: Dran ist, was in dieser Runde am seltensten vorkam.
  // Innerhalb davon neue Fragen zuerst. Falsch beantwortete kommen dadurch bald wieder.
  function zieheFrage(level) {
    const amTisch = fragen.filter((f) => f.level === level);
    let topf = amTisch.filter((f) => passt(f) && !gestellt.has(f));
    if (!topf.length) topf = amTisch.filter(passt);
    if (!topf.length) topf = amTisch.length ? amTisch : fragen;
    const oft = {};
    gestellt.forEach((f) => { oft[f.thema] = (oft[f.thema] || 0) + 1; });
    const wenigste = (wert) => { const w = Math.min(...topf.map(wert)); topf = topf.filter((f) => wert(f) === w); };
    wenigste((f) => oft[f.thema] || 0);
    wenigste((f) => (f.thema === frage?.thema ? 1 : 0)); // nicht zweimal hintereinander dasselbe, wenn es anders geht
    wenigste(mal);
    return topf[Math.floor(Math.random() * topf.length)];
  }

  function mische(liste) {
    for (let i = liste.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [liste[i], liste[j]] = [liste[j], liste[i]];
    }
    return liste;
  }

  /* ---------- Spielstand ---------- */
  // bereit, weg, frage, antwort, richtig, falsch, treffen, runde, szene, ende
  let zustand = "bereit";
  let laeuft = false;          // false in der Pause und vor dem Start
  let uhr = 0;                 // Spielzeit in Millisekunden, steht in der Pause still
  let letzterTakt = 0;
  let aufgaben = [];           // was zu einer bestimmten Spielzeit passieren soll
  let tisch, punkte, fehler, serie, besteSerie, bestesLevel, richtige, gestellt, falsche;
  let frage = null;
  let worte = [];
  let rest = 0;
  let gesamt = 1;

  /* In der Hölle zählt tisch von 0 bis 9 neu. rueck ist der Tisch im Studio, an dem es danach weitergeht. */
  let hoelle = false;
  let rueck = 0;
  let amTisch = 0;             // richtige Antworten am aktuellen Tisch
  let szene = null;            // { art, zeit }: Film ohne Frage, z. B. der Sturz oder wenn der Dämon zubeißt
  let schuss = -9999;          // wann zuletzt ein Dämon getroffen wurde
  let blitz = false;           // die letzte richtige Antwort kam blitzschnell: Jubel oder kritischer Treffer
  let beben = 0;               // wie stark die Bühne wackelt, klingt von selbst ab
  let staub = -9999;
  let zoom = 1;                // kleiner als 1: die Kamera geht zurück, damit große Dämonen ins Bild passen
  let glut = 1;                // wie stark es brennt
  const probe = (() => { const n = Number(new URLSearchParams(location.search).get("probe")); return n >= 1 && n <= 2 * LEVEL ? Math.floor(n) : 0; })();
  let gefragt = 0;             // beantwortete Fragen in dieser Runde
  let gast = null;             // Prüfer, der gerade unterwegs ist: { nr, x, phase, tempo, richtung, weg }
  const treffenImmer = Boolean(probe) && new URLSearchParams(location.search).has("treffen");
  let testlauf = false;        // über den roten Punkt im Pausenmenü, gilt bis zum Ende der Runde
  const zaehltNicht = () => Boolean(probe || testlauf); // dann werden weder Punkte noch Rekord oder Lernstand gespeichert
  const gibtHoelle = () => typeof Hoelle !== "undefined" && fragen.some((f) => f.level > LEVEL);
  const daemon = () => Hoelle.DAEMONEN[tisch];

  const levelVon = (t) => (hoelle ? LEVEL + t + 1 : (t % LEVEL) + 1);
  const runde = () => (hoelle ? rueck / LEVEL - 1 : Math.floor(tisch / LEVEL));
  const noetig = (level) => (level === LEVEL ? FRAGEN_TISCH_10 : level === 2 * LEVEL ? FRAGEN_SATAN : 1);
  const faktor = () => (1 + BONUS / 100) ** serie; // Serie 3 bei 10 %: 1,1 * 1,1 * 1,1
  const wertVon = (level) => Math.round(level * PUNKTE * faktor());
  const blitzExtra = (wert) => Math.round(wert * BLITZ_BONUS / 100);
  const spaeter = (ms, tun) => aufgaben.push({ zeit: uhr + ms, tun });
  // Ein Rekord für alles, wie im Scoreboard. Früher gab es ihn je Thema, dann zählt der beste davon.
  const REKORD = `${SPEICHER}-rekord-${ZEIT}-${BONUS}`;
  if (hole(REKORD) === null) merke(REKORD, Math.max(...["beide", "marketing", "personal"].map((t) => hole(`${SPEICHER}-rekord-neu-${t}-${ZEIT}-${BONUS}`) || 0)));

  /* ---------- Scoreboard ---------- */
  // Ist scoreboard-online.json ausgefüllt, kommt die Liste für alle aus Supabase, sonst nur aus diesem Browser.
  const MERKEN = 100; // so viele Versuche bleiben gespeichert, die besten zuerst
  const ZEIGEN = 10;  // so viele stehen ohne Antippen da
  let bestenliste = hole(SPEICHER + "-scoreboard");
  if (!Array.isArray(bestenliste)) bestenliste = [];

  let online = null;      // { adresse, schluessel }, wenn eingerichtet
  let onlineListe = null; // null: nicht eingerichtet oder nicht erreichbar

  async function frageSupabase(wege, wahlweise = {}) {
    const abbruch = new AbortController();
    const frist = setTimeout(() => abbruch.abort(), 8000);
    try {
      const antwort = await fetch(online.adresse + "/rest/v1/scoreboard?" + wege, {
        ...wahlweise, cache: "no-store", signal: abbruch.signal,
        headers: { apikey: online.schluessel, "Content-Type": "application/json", ...wahlweise.headers }
      });
      if (!antwort.ok) throw new Error(antwort.status + " " + await antwort.text());
      return await antwort.json();
    } finally {
      clearTimeout(frist);
    }
  }
  const SPALTEN = "select=id,name,punkte,level,bonus";
  async function ladeOnline() {
    onlineListe = await frageSupabase(`${SPALTEN}&spiel=eq.${SPEICHER}&order=punkte.desc,id.asc&limit=${MERKEN}`);
  }
  const meldeFehler = (e) => { onlineListe = null; console.warn("Online-Scoreboard:", e); };

  fetch("/scoreboard-online.json", { cache: "no-store" })
    .then((a) => (a.ok ? a.json() : {}))
    .then((d) => {
      if (!d.adresse || !d.schluessel) return;
      online = { adresse: new URL(d.adresse.trim()).origin, schluessel: d.schluessel.trim() };
      nameFeld.append(el("small", "", "Name und Punkte sind für alle sichtbar. Nimm am besten einen Spitznamen."));
      return ladeOnline();
    })
    .catch(meldeFehler)
    .then(() => { if (online) optionen.querySelector(".show-board").replaceWith(baueScoreboard()); });

  // Schickt den Versuch ab und tauscht danach die Liste im Ergebnis aus.
  async function sendeVersuch(eintrag, feld) {
    let neu = eintrag;
    try {
      const schicke = (level) => frageSupabase(SPALTEN, {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({ spiel: SPEICHER, name: eintrag.name, punkte: eintrag.punkte, level, bonus: Number(eintrag.bonus) })
      });
      // Erlaubt die Datenbank nur Level bis 10, wird der Versuch wenigstens mit Level 10 eingetragen.
      const [zeile] = await schicke(eintrag.level).catch((e) => {
        if (eintrag.level > LEVEL && /23514|check constraint/i.test(String(e))) return schicke(LEVEL);
        throw e;
      });
      await ladeOnline();
      neu = onlineListe.find((e) => e.id === zeile.id) || zeile;
    } catch (e) {
      meldeFehler(e);
    }
    if (feld.isConnected) feld.replaceWith(baueScoreboard(neu));
    else if (zustand === "bereit") optionen.querySelector(".show-board").replaceWith(baueScoreboard());
  }

  function trageEin() {
    const eintrag = { name: name.value.trim(), punkte, level: bestesLevel, bonus: BONUS };
    bestenliste.push(eintrag);
    bestenliste.sort((a, b) => b.punkte - a.punkte);
    bestenliste = bestenliste.slice(0, MERKEN);
    merke(SPEICHER + "-scoreboard", bestenliste);
    return eintrag;
  }

  // neu: der gerade beendete Versuch, er wird hervorgehoben und steht immer da
  function baueScoreboard(neu, alle) {
    const feld = el("section", "show-board");
    feld.append(el("h2", "", "Scoreboard"));
    if (online && !onlineListe) feld.append(el("p", "show-offline", "Das Online-Scoreboard ist gerade nicht erreichbar. Hier siehst du nur die Versuche von diesem Gerät."));
    const eintraege = onlineListe || bestenliste;
    if (!eintraege.length) {
      feld.append(el("p", "", "Noch kein Versuch. Spiel eine Runde, dann steht dein Name hier."));
      return feld;
    }
    const liste = el("ol");
    eintraege.forEach((e, i) => {
      if (!alle && i >= ZEIGEN && e !== neu) return;
      const rang = eintraege.findIndex((x) => x.punkte === e.punkte) + 1; // gleiche Punkte, gleicher Rang
      const li = el("li", (e === neu ? "neu" : "") + (Number(e.level) > LEVEL ? " brennt" : "") + (rang <= 3 ? " platz" + rang : "")); // brennt: bis in die Hölle gekommen
      const wer = el("span", "show-wer");
      if (rang === 1) {
        const krone = el("span", "show-krone");
        krone.setAttribute("aria-hidden", "true");
        krone.innerHTML = '<svg viewBox="0 0 40 28" width="34" height="24"><path d="M4 23L1.5 7L11.5 14L20 2L28.5 14L38.5 7L36 23Z" fill="#eeb83c" stroke="#14163a" stroke-width="2.2" stroke-linejoin="round"/><path d="M4.5 22.5H35.5" stroke="#14163a" stroke-width="5" stroke-linecap="round"/><path d="M5 22.5H35" stroke="#ffd84a" stroke-width="2" stroke-linecap="round"/><circle cx="20" cy="15" r="2.6" fill="#e8335a"/><circle cx="11.5" cy="17" r="1.8" fill="#fff"/><circle cx="28.5" cy="17" r="1.8" fill="#fff"/></svg>';
        wer.append(krone);
      }
      wer.append(el("strong", "", e.name), el("small", "", `Bis Level ${e.level}` + (Number(e.bonus) === BONUS ? "" : `, ${e.bonus} % Bonus`)));
      li.append(el("span", "show-rang", rang + "."), wer, el("span", "show-summe", zahl(e.punkte)));
      liste.append(li);
    });
    feld.append(liste);
    if (neu && !eintraege.includes(neu)) feld.append(el("p", "show-offline", `${zahl(neu.punkte)} Punkte reichen gerade nicht für die besten ${MERKEN}.`));
    const tausche = (an) => feld.replaceWith(baueScoreboard(neu, an));
    const knoepfe = el("div", "show-boardknoepfe");
    if (eintraege.length > ZEIGEN) knoepfe.append(knopf("show-klein", alle ? "Weniger anzeigen" : `Alle ${eintraege.length} anzeigen`, () => tausche(!alle)));
    if (zustand === "bereit" && !online) {
      const leeren = knopf("show-klein", "Scoreboard leeren", () => {
        if (!leeren.sicher) { leeren.sicher = true; leeren.textContent = "Wirklich alles löschen?"; return; }
        bestenliste = [];
        merke(SPEICHER + "-scoreboard", bestenliste);
        tausche(false);
      });
      knoepfe.append(leeren);
    }
    feld.append(knoepfe);
    return feld;
  }

  function setzeZurueck() {
    betreteHoelle(false);
    box.classList.remove("film");
    testlauf = false;
    testHinweis.hidden = true;
    treffen.hidden = true;
    gast = null;
    gefragt = 0;
    szene = null;
    amTisch = beben = 0;
    schuss = staub = -9999;
    blitz = false;
    glut = 1;
    zeigeTitel();
    tisch = 0;
    punkte = fehler = serie = besteSerie = richtige = 0;
    bestesLevel = 1;
    gestellt = new Set();
    falsche = [];
    frage = null;
    aufgaben = [];
    geloest = new Set();
    laune = "neutral";
    zeigt = null;
    funken = [];
    weg = null;
    spieler = { x: STEHT, phase: 0, tempo: 0, richtung: 1, hoch: 0, dreh: 0, zappelt: false, da: true };
    kamera = spieler.x + BLICK;
  }

  async function neuesSpiel() {
    if (!hatNamen()) {
      if (zustand !== "bereit") zuEinstellungen();
      zeigeNameFehlt(true);
      Ton.spiele("nein");
      name.focus(); // muss direkt beim Antippen passieren, sonst öffnet das iPhone keine Tastatur
      return;
    }
    try {
      await geladen;
    } catch (fehlerMeldung) {
      console.error(DATEI + ":", fehlerMeldung); // zeigt bei Tippfehlern die Stelle in der Datei
      startMeldung.textContent = "Die Fragen konnten nicht geladen werden. Lade die Seite neu.";
      return;
    }
    name.blur(); // schließt die Bildschirmtastatur
    setzeZurueck();
    if (!figurNeu) loseFigur();
    figurNeu = false;
    neueSitzungsrunde();
    zustand = "weg";
    zeigeBereich("tafel");
    zeigeLeiste();
    vollbild(true);
    weiter();
    Ton.spiele("start");
    if (probe && (probe <= LEVEL || gibtHoelle())) {
      if (probe > LEVEL) { rueck = LEVEL; betreteHoelle(true); }
      tisch = hoelle ? probe - LEVEL - 1 : probe - 1;
      spieler.x = tisch * ABSTAND + STEHT;
      kamera = spieler.x + BLICK;
    }
    if (!ruhig) spieler.x -= 170; // Auftritt von links
    laufeZu(tisch);
    zeigeTitel(figur.name, "So trittst du in dieser Runde an", "klein");
    spaeter(2300, () => { if (!szene && !ueberschrift.classList.contains("blitz")) zeigeTitel(); });
  }

  function vollbild(an) {
    box.classList.toggle("spielt", an);
    document.documentElement.classList.toggle("show-vollbild", an);
    passeGroesseAn();
  }

  function zeigeBereich(name) {
    unten.hidden = name !== "tafel";
    ergebnis.hidden = name !== "ergebnis";
    tafel.classList.remove("da");
  }

  function zuEinstellungen() {
    zustand = "bereit";
    laeuft = false;
    optionen.querySelector(".show-board").replaceWith(baueScoreboard());
    setzeZurueck();
    if (!figurNeu) loseFigur();
    zeigeBereich(""); // das Ergebnis der letzten Runde weg, sonst stehen die Einstellungen weit unten
    vollbild(false);
    zeigeLeiste();
    male();
    box.scrollIntoView({ block: "nearest" });
  }

  function pause() {
    if (!laeuft || zustand === "ende") return;
    laeuft = false;
    halt.hidden = false;
    tipps = [];
    setzePunkt();
    Ton.musik(null);
    Ton.spiele("pause");
    halt.querySelector("button").focus({ preventScroll: true });
  }

  // Legt den Punkt an eine zufällige freie Stelle, nie auf oder dicht neben einen Knopf.
  function setzePunkt() {
    punkt.hidden = testlauf;
    if (testlauf) return;
    const b = halt.clientWidth, h = halt.clientHeight, g = 48, rand = 20;
    const belegt = [...halt.children].filter((k) => k !== punkt && !k.hidden).map((k) => k.getBoundingClientRect());
    for (let i = 0; i < 60; i++) {
      const x = rand + Math.random() * (b - g - 2 * rand), y = rand + 24 + Math.random() * (h - g - 2 * rand - 48);
      punkt.style.left = x + "px";
      punkt.style.top = y + "px";
      if (!belegt.some((r) => x < r.right + 12 && x + g > r.left - 12 && y < r.bottom + 12 && y + g > r.top - 12)) return;
    }
  }
  function starteTestlauf() {
    testlauf = true;
    for (const l in besuche.level) if (besuche.level[l] === besuche.runde) delete besuche.level[l]; // Bekanntschaften aus dem Testlauf zählen nicht
    merkeSitzung();
    punkt.hidden = true;
    testHinweis.hidden = false;
    Ton.spiele("richtig", 3);
    [...antworten.children].forEach((b) => b.classList.toggle("tipp", b.antwort === frage?.richtig)); // auch bei der laufenden Frage
    zeigeLeiste();
  }

  function weiter() {
    halt.hidden = true;
    if (laeuft) return;
    laeuft = true;
    spieleMusik();
    letzterTakt = performance.now();
    requestAnimationFrame(takt);
  }

  // Unterwegs läuft nur der Rhythmus, beim Nachdenken kommt die Melodie dazu, am Ende wird sie drängender.
  function spieleMusik() {
    const denkt = zustand === "frage" || zustand === "antwort";
    if (szene) return Ton.musik(szene.musik ? "lauf" : null, levelVon(tisch), "metal");
    Ton.musik(denkt ? (zustand === "antwort" && rest <= 7 ? "knapp" : "denk") : zustand === "weg" || zustand === "treffen" ? "lauf" : null, levelVon(tisch), hoelle ? "metal" : "show");
  }

  /* ---------- Ablauf ---------- */
  /* Wen man schon kennt, merkt sich der Tab: { runde: wievielte Runde, level: { 8: in Runde 1 zum ersten Mal da } } */
  const SITZUNG = SPEICHER + "-besucht";
  let besuche = (() => { try { const b = JSON.parse(sessionStorage.getItem(SITZUNG)); return b?.level ? b : null; } catch { return null; } })() || { runde: 0, level: {} };
  const merkeSitzung = () => { try { sessionStorage.setItem(SITZUNG, JSON.stringify(besuche)); } catch { /* gilt dann, bis die Seite neu lädt */ } };
  function neueSitzungsrunde() { besuche.runde++; merkeSitzung(); }
  function merkeBesuch(level) {
    if (zaehltNicht() || besuche.level[level]) return;
    besuche.level[level] = besuche.runde;
    merkeSitzung();
  }
  const kennt = (level) => besuche.level[level] < besuche.runde; // aus einer früheren Runde, nicht aus dieser

  // Wer könnte einem auf dem Weg zum Tisch naechster entgegenkommen? Gibt seinen Tisch zurück oder null.
  function sucheGast(naechster) {
    if (gefragt < TREFFEN_AB || naechster === tisch) return null;
    if (!treffenImmer && Math.random() >= TREFFEN_CHANCE) return null;
    const start = levelVon(naechster), moeglich = [];
    for (let l = start + TREFFEN_SPRUNG; l <= (hoelle ? 2 * LEVEL : LEVEL); l++) if (treffenImmer || kennt(l)) moeglich.push(l);
    return moeglich.length ? naechster + moeglich[Math.floor(Math.random() * moeglich.length)] - start : null;
  }
  // Zum nächsten Tisch, vielleicht mit einer Begegnung unterwegs
  function geheZu(naechster) {
    const nr = sucheGast(naechster);
    if (nr === null) laufeZu(naechster); else begegne(naechster, nr);
  }
  const gastName = (nr) => (hoelle ? Hoelle.DAEMONEN[nr].name : PRUEFER[levelVon(nr) - 1].name);

  function begegne(naechster, nr) {
    zustand = "weg";
    tafel.classList.remove("da");
    laune = "neutral";
    zeigt = null;
    naechstes.replaceChildren(el("strong", "", "Moment mal"), el("span", "", "Da kommt dir jemand entgegen"));
    naechstes.firstChild.style.background = FARBEN[levelVon(nr) - 1];
    spieleMusik();
    const vor = naechster > tisch;
    const halt = vor ? tisch * ABSTAND + (hoelle ? 68 : 92) : spieler.x - 90; // in der Hölle bleibt das Lavaloch zwischen beiden
    const platz = halt + (hoelle ? 158 : 98);
    const da = () => bieteAn(naechster, nr);
    Ton.spiele("treffen");
    if (ruhig) {
      spieler.x = halt;
      kamera = halt + BLICK;
      gast = { nr, x: platz, phase: 0, tempo: 0, richtung: -1, weg: null };
      spaeter(350, da);
      return;
    }
    spieler.richtung = vor ? 1 : -1;
    weg = { von: spieler.x, bis: halt, zeit: 0, dauer: 900, danach: () => {} };
    gast = { nr, x: halt + BLICK + breite / 2 + 70, phase: 0, tempo: 0, richtung: -1 };
    schickeGast(platz, 1500, da);
  }
  function schickeGast(bis, dauer, danach) {
    gast.richtung = bis < gast.x ? -1 : 1;
    gast.weg = { von: gast.x, bis, zeit: 0, dauer, danach };
  }

  function bieteAn(naechster, nr) {
    zustand = "treffen";
    const level = levelVon(nr), ueber = nr - naechster, wer = gastName(nr);
    const spruch = !hoelle ? `Wir kennen uns doch! Traust du dich, gleich an meinem Tisch weiterzumachen? Dann überspringst du ${ueber} Tische.`
      : level === 2 * LEVEL ? `Du schon wieder. Spar dir den Weg und stell dich sofort mir. Du überspringst ${ueber} Tische und landest gleich in meinem Magen.`
      : `Dich kenne ich doch, du riechst lecker. Komm direkt an meinen Tisch, wenn du dich traust. Du überspringst ${ueber} Tische.`;
    const karte = el("div", "show-frage");
    const kopf = el("div", "show-kopf");
    const schild = el("span", "show-level", "Level " + level);
    kopf.append(schild, el("span", "show-wert", `${zahl(wertVon(level))} Punkte`));
    karte.style.setProperty("--stufe", FARBEN[level - 1]);
    karte.style.setProperty("--zeiger", Math.round((gast.x - spieler.x - BLICK) * canvas.clientWidth / breite) + "px");
    karte.append(kopf, el("p", "show-thema", wer), el("p", "show-text", spruch));
    const ja = knopf("show-haupt", "Ich wage es", () => { if (zustand === "treffen") nimmAn(nr); });
    const nein = knopf("show-neben", `Lieber zu Level ${levelVon(naechster)}`, () => { if (zustand === "treffen") lehneAb(naechster); });
    const knoepfe = el("div", "show-knoepfe");
    knoepfe.append(ja, nein);
    treffen.replaceChildren(karte, knoepfe);
    treffen.hidden = false;
    box.scrollTop = 0;
    if (hoelle) Ton.spiele("lachen", nr);
    ansage.textContent = `${wer}: ${spruch}`;
    ja.focus({ preventScroll: true });
  }
  // Beide rennen zusammen zu seinem Tisch, er ist etwas schneller.
  function nimmAn(nr) {
    treffen.hidden = true;
    Ton.spiele("wagnis");
    laufeZu(nr, "Direkt zu Level ");
    if (weg) schickeGast(nr * ABSTAND, weg.dauer * 0.88, () => { gast = null; }); else gast = null;
  }
  function lehneAb(naechster) {
    treffen.hidden = true;
    Ton.spiele("klick");
    zustand = "weg";
    naechstes.replaceChildren(el("strong", "", "Na gut"), el("span", "", `${gastName(gast.nr)} geht zurück zu Level ${levelVon(gast.nr)}`));
    naechstes.firstChild.style.background = FARBEN[levelVon(gast.nr) - 1];
    if (ruhig) { gast = null; return laufeZu(naechster); }
    schickeGast(gast.x + breite, 1300, () => { gast = null; });
    spaeter(650, () => laufeZu(naechster));
  }
  function bewegeGast(dt) {
    const g = gast, w = g.weg;
    if (!w) { g.tempo = 0; return; }
    w.zeit += dt;
    const t = Math.min(1, w.zeit / w.dauer);
    const x = w.von + (w.bis - w.von) * (0.5 - Math.cos(Math.PI * t) / 2);
    const schritt = Math.abs(x - g.x);
    g.phase += Math.min(schritt * 0.065, dt * 0.021);
    g.tempo = Math.min(1, schritt / Math.max(dt, 1) / 0.22);
    g.x = x;
    if (t === 1) { g.weg = null; g.tempo = 0; g.richtung = -1; w.danach(); }
  }

  function laufeZu(neuerTisch, ansagen) {
    tisch = neuerTisch;
    zustand = "weg";
    tafel.classList.remove("da");
    laune = "neutral";
    zeigt = null;
    amTisch = 0;
    zeigeLeiste();
    spieleMusik();
    const bis = tisch * ABSTAND + STEHT;
    const strecke = Math.abs(bis - spieler.x);
    const level = levelVon(tisch);
    const schild = el("strong", "", (ansagen || (bis < spieler.x ? "Zurück zu Level " : "Level ")) + level);
    schild.style.background = FARBEN[level - 1];
    naechstes.replaceChildren(schild, el("span", "", zahl(wertVon(level)) + " Punkte"));
    box.scrollTop = 0;
    if (ruhig || strecke < 1) {
      spieler.x = bis;
      kamera = bis + BLICK;
      spaeter(350, stelleFrage);
      return;
    }
    if (bis < spieler.x) Ton.spiele("zurueck");
    else if (level === LEVEL) Ton.spiele("wirbel");
    spieler.richtung = bis < spieler.x ? -1 : 1;
    weg = { von: spieler.x, bis, zeit: 0, dauer: Math.min(2600, 300 + strecke * (hoelle ? 2.1 : 2.5)) };
  }

  function stelleFrage() {
    const level = levelVon(tisch);
    frage = zieheFrage(level);
    gestellt.add(frage);
    bestesLevel = Math.max(bestesLevel, level);
    merkeBesuch(level);
    const imLauf = ((level - 1) % LEVEL) / (LEVEL - 1); // 0 am ersten, 1 am letzten Tisch
    const startzeit = hoelle ? ZEIT_HOELLE[0] : ZEIT;
    const anteil = 1 - (1 - (hoelle ? ZEIT_HOELLE[1] / ZEIT_HOELLE[0] : ZEIT_LEVEL_10)) * imLauf;
    gesamt = Math.round(Math.max(ZEIT_MINDESTENS, startzeit * anteil * ZEIT_PRO_RUNDE ** runde()));
    if (frage.rechnen) gesamt += RECHENZEIT;
    rest = gesamt;

    box.style.setProperty("--stufe", FARBEN[level - 1]);
    levelText.textContent = "Level " + level;
    // Das „+ 50“ steht nur da, solange der Blitzbonus noch zu holen ist.
    wertText.replaceChildren(zahl(wertVon(level)), el("b", "", " + " + zahl(blitzExtra(wertVon(level)))), el("span", "", " Punkte" + (noetig(level) > 1 ? ` (${amTisch + 1}/${noetig(level)})` : "")));
    themaText.textContent = `${hoelle ? daemon().name : PRUEFER[level - 1].name}, ${THEMEN[frage.thema]?.[1] || frage.thema}`;
    worte = fest(frage.frage).split(" ").map((w) => el("span", "", w));
    frageText.replaceChildren(...worte.flatMap((w) => [w, " "]));
    frageText.dataset.laenge = frage.frage.length <= 48 ? "kurz" : frage.frage.length <= 80 ? "mittel" : "lang";
    loesung.replaceChildren();
    antworten.replaceChildren(...mische([frage.richtig, ...frage.falsch]).map((text, i) => {
      const b = knopf("show-antwort", "", () => pruefe(b));
      b.append(el("span", "show-buchstabe", "ABCDEF"[i]), el("span", "", fest(text)));
      b.antwort = text;
      b.classList.toggle("tipp", testlauf && text === frage.richtig);
      b.disabled = true;
      return b;
    }));
    antworten.classList.toggle("sechs", antworten.children.length > 3);
    tafel.className = "show-tafel da liest";
    zeigeZeit();
    ansage.textContent = `Level ${level}. ${frage.frage} ` + [...antworten.children].map((b, i) => `${"ABCDEF"[i]}: ${b.antwort}`).join(". ");
    zustand = "frage";
    Ton.spiele("frage");
    spieleMusik();
    // Der Prüfer liest vor, erst danach läuft die Zeit.
    const tempo = hoelle ? 55 : 75;
    worte.forEach((w, i) => { if (ruhig) w.className = "da"; else spaeter(i * tempo, () => { w.className = "da"; }); });
    spaeter(worte.length * tempo + 250, fragAntwort);
  }

  function fragAntwort() {
    if (zustand !== "frage") return;
    zustand = "antwort";
    Ton.spiele("antworten");
    worte.forEach((w) => { w.className = "da"; });
    tafel.classList.remove("liest");
    [...antworten.children].forEach((b) => { b.disabled = false; });
  }

  // gewaehlt: der angetippte Knopf oder null, wenn die Zeit abgelaufen ist
  function pruefe(gewaehlt) {
    if (zustand !== "antwort") return;
    const stimmt = gewaehlt?.antwort === frage.richtig;
    [...antworten.children].forEach((b) => {
      b.disabled = true;
      b.classList.add(b.antwort === frage.richtig ? "richtig" : b === gewaehlt ? "falsch" : "rest");
    });
    tafel.classList.add("fertig");
    tafel.classList.toggle("daneben", !stimmt);
    gefragt++;
    if (stimmt) richtig(); else if (hoelle) gefressen(gewaehlt); else falsch(gewaehlt);
    zeigeLeiste();
  }

  function richtig() {
    zustand = "richtig";
    const wert = wertVon(levelVon(tisch)); // so viel stand auf der Karte
    blitz = gesamt - rest < BLITZ_ZEIT;
    const plus = wert + (blitz ? blitzExtra(wert) : 0);
    serie++;
    richtige++;
    besteSerie = Math.max(besteSerie, serie);
    amTisch++;
    const level = levelVon(tisch);
    const fertig = amTisch >= noetig(level); // Tisch geschafft
    Ton.leiser((hoelle ? 0.5 : 1) + (blitz ? 0.6 : 0));
    Ton.spiele("richtig", serie);
    if (blitz && !hoelle) { spaeter(120, () => Ton.spiele("blitzjubel")); kanonen(); }
    if (hoelle) {
      schuss = uhr;
      Ton.spiele("blitz");
      if (blitz) Ton.spiele("kritisch");
      spaeter(220, () => { beben = blitz ? 20 : fertig ? 9 : 6; Ton.spiele(level === 2 * LEVEL ? "satanTreffer" : "daemonTod", tisch); });
    }
    if (!zaehltNicht()) {
      gesehen[kennung(frage)] = mal(frage) + 1;
      merke(SPEICHER + "-gesehen", gesehen);
    }
    punkte += plus;
    laune = "froh";
    jubel = uhr;
    schwebt = { text: "+" + zahl(plus), zeit: uhr };
    if (fertig && level < 2 * LEVEL) geloest.add(tisch);
    // In der Hölle sieht man erst den Einschlag, dann die Schrift
    if (blitz) spaeter(hoelle ? 560 : 0, () => zeigeTitel(hoelle ? "Kritischer Treffer!" : "Blitzschnell!", `+${zahl(plus - wert)} Bonuspunkte`, "blitz"));
    else ansage.textContent = `Richtig. ${zahl(plus)} Punkte.`;
    spaeter((hoelle ? 1250 : 1050) + (blitz ? (hoelle ? 850 : 550) : 0), () => {
      if (blitz) zeigeTitel();
      if (!fertig) { // gleicher Tisch, nächste Frage
        zustand = "weg";
        laune = "neutral";
        tafel.classList.remove("da");
        naechstes.replaceChildren(el("strong", "", `Noch ${noetig(level) - amTisch}`), el("span", "", hoelle ? "Satan wankt!" : "Gleicher Tisch, neue Frage"));
        naechstes.firstChild.style.background = FARBEN[level - 1];
        spaeter(ruhig ? 300 : 750, stelleFrage);
      } else if (level === 2 * LEVEL) besiegeSatan();
      else if (level === LEVEL) { if (gibtHoelle()) stuerze(); else rundeGeschafft(); }
      else geheZu(tisch + 1);
    });
  }

  /* ---------- Hölle ---------- */
  function betreteHoelle(an) {
    hoelle = an;
    box.classList.toggle("hoelle", an);
  }
  function zeigeTitel(gross, klein, art) {
    ueberschrift.classList.toggle("klein", art === "klein" || art === "blitz");
    ueberschrift.classList.toggle("blitz", art === "blitz");
    ueberschrift.hidden = !gross;
    if (!gross) return;
    ueberschrift.replaceChildren(el("strong", "", gross), el("span", "", klein));
    ansage.textContent = `${gross}. ${klein}`;
  }
  // Beginnt einen Abschnitt des Films. Solange er läuft, ist die Tafel weg und die Bühne füllt den Bildschirm.
  function film(art, mehr) {
    zustand = "szene";
    szene = { art, zeit: uhr, ...mehr };
    unten.hidden = true;
    box.classList.add("film");
    tafel.classList.remove("da");
    zeigeLeiste();
  }
  function filmEnde(zuTisch) {
    szene = null;
    zeigeTitel();
    box.classList.remove("film");
    unten.hidden = false;
    spieler.zappelt = false;
    spieler.hoch = spieler.dreh = 0;
    laufeZu(zuTisch);
  }

  // Nach dem 10. Tisch: Die Bühne bebt, unter dem Kandidaten geht ein Loch auf, und er landet in der Hölle.
  function stuerze() {
    rueck = (runde() + 1) * LEVEL;
    const lande = () => {
      betreteHoelle(true);
      geloest.clear();
      tisch = 0;
      spieler.x = STEHT;
      kamera = STEHT + BLICK;
      spieler.dreh = 0;
      film("landung", { von: ruhig ? 0 : 520 });
      spaeter(ruhig ? 0 : 430, () => {
        spieler.zappelt = false;
        beben = 16;
        staub = uhr;
        szene.musik = true;
        spieleMusik();
        Ton.spiele("aufschlag");
        zeigeTitel("Willkommen in der Hölle", "Jetzt gibt es 6 Antworten. Ein einziger Fehler, und du wirst gefressen.");
      });
      spaeter(ruhig ? 3200 : 4300, () => filmEnde(0));
    };
    Ton.musik(null);
    if (ruhig) return lande();
    laune = "neutral";
    film("beben");
    Ton.spiele("beben");
    spaeter(1500, () => { film("loch"); beben = 10; Ton.spiele("riss"); });
    spaeter(2150, () => { film("sturz"); spieler.zappelt = true; Ton.spiele("sturz"); });
    spaeter(2850, () => { film("schacht"); box.classList.add("hoelle"); });
    spaeter(4700, lande);
  }

  // Falsche Antwort in der Hölle: Der Dämon wird riesig und frisst den Kandidaten. Das Spiel ist vorbei.
  function gefressen(gewaehlt) {
    zustand = "falsch";
    falsche.push({ ...frage, gewaehlt: gewaehlt?.antwort });
    laune = "streng";
    Ton.musik(null);
    Ton.spiele(gewaehlt ? "falsch" : "zeitaus");
    spaeter(350, () => Ton.spiele("lachen", tisch));
    ansage.textContent = `${gewaehlt ? "Falsch" : "Zeit abgelaufen"}. Richtig ist: ${frage.richtig}. ${daemon().name} frisst dich.`;
    spaeter(ruhig ? 1800 : 1150, () => {
      if (ruhig) { spieler.da = false; return ende(); }
      const F = Hoelle.FRISST;
      film("fressen", { weit: true });
      spieler.zappelt = true;
      Ton.spiele("wachsen", tisch);
      spaeter(F.stoss, () => Ton.spiele("bruell", tisch));
      spaeter(F.schnapp, () => { spieler.da = false; beben = 15; Ton.spiele("biss"); });
      spaeter(F.kaut, () => Ton.spiele("kauen"));
      spaeter(F.schluckt, () => Ton.spiele("schluck"));
      spaeter(F.ruelpst, () => Ton.spiele("ruelps"));
      spaeter(F.fertig, () => ende());
    });
  }

  // Satan ist besiegt: Er stürzt um, das Feuer geht aus, ein Lichtstrahl trägt den Kandidaten zurück an Tisch 1.
  function besiegeSatan() {
    Ton.musik(null);
    const heim = () => {
      betreteHoelle(false);
      glut = 1;
      geloest.clear();
      tisch = rueck;
      spieler.x = rueck * ABSTAND + STEHT;
      kamera = spieler.x + BLICK;
      film("heimkehr", { von: ruhig ? 0 : 420 });
      laune = "froh";
      Ton.spiele("jubel");
      konfetti();
      zeigeTitel("Du hast Satan besiegt", `Zurück im Studio. Runde ${rueck / LEVEL + 1} beginnt wieder bei Level 1, mit weniger Zeit.`);
      spaeter(ruhig ? 3200 : 3600, () => filmEnde(rueck));
    };
    if (ruhig) return heim();
    film("satansfall", { weit: true, zoom: 0.66 });
    laune = "neutral";
    Ton.spiele("satanTod");
    spaeter(2350, () => { beben = 22; staub = uhr; Ton.spiele("aufschlag"); });
    spaeter(3300, () => { szene.strahl = uhr; Ton.spiele("erloesung"); });
    spaeter(5300, heim);
  }

  function falsch(gewaehlt) {
    zustand = "falsch";
    serie = 0;
    fehler++;
    falsche.push({ ...frage, gewaehlt: gewaehlt?.antwort });
    laune = "streng";
    zeigt = { farbe: fehler < FEHLER ? "#ffd43b" : "#ff4d5e", zeit: uhr };
    const raus = fehler >= FEHLER;
    Ton.musik(null); // plötzliche Stille
    Ton.spiele(gewaehlt ? "falsch" : "zeitaus");
    spaeter(420, () => Ton.spiele("karte", raus));
    if (raus) spaeter(1100, () => Ton.spiele("raus"));
    const titel = (gewaehlt ? "" : "Zeit abgelaufen. ") + (raus ? "Dritter Fehler, du bist raus" : `${fehler}. Verwarnung`);
    const text = raus ? "Zum Ergebnis" : levelVon(tisch) === 1 ? "Neue Frage" : "Zurück zu Level 1";
    const b = knopf("show-haupt", text, () => {
      if (zustand !== "falsch") return;
      if (raus) return ende();
      geloest.clear();
      geheZu(runde() * LEVEL);
    });
    loesung.replaceChildren(el("h3", raus ? "raus" : "", titel), el("p", "", fest(frage.warum)), b);
    ansage.textContent = `${titel}. Richtig ist: ${frage.richtig}. ${frage.warum}`;
    b.focus({ preventScroll: true });
  }

  function rundeGeschafft() {
    zustand = "runde";
    Ton.musik(null);
    Ton.spiele("jubel");
    konfetti();
    const neu = runde() + 2;
    const b = knopf("show-haupt", `Runde ${neu} starten`, () => { if (zustand === "runde") { geloest.clear(); laufeZu(tisch + 1); } });
    levelText.textContent = `Runde ${neu - 1} geschafft`;
    wertText.textContent = sekunden.textContent = themaText.textContent = "";
    frageText.replaceChildren("Alle 10 Tische richtig beantwortet!");
    antworten.replaceChildren();
    loesung.replaceChildren(el("p", "", `In Runde ${neu} geht es wieder bei Level 1 los, mit weniger Zeit. Punkte, Serie und Verwarnungen bleiben.`), b);
    tafel.className = "show-tafel da fertig pause";
    ansage.textContent = "Alle 10 Tische richtig beantwortet.";
    b.focus({ preventScroll: true });
  }

  function ende(abgebrochen) {
    const level = levelVon(tisch);
    const verschlungen = hoelle && !abgebrochen;
    treffen.hidden = true;
    gast = null;
    szene = hoelle ? { art: verschlungen ? "satt" : "ruhe", zeit: uhr } : null;
    box.classList.remove("film");
    zeigeTitel();
    schuss = -9999;
    spieler.zappelt = false;
    spieler.hoch = spieler.dreh = 0;
    zustand = "ende";
    aufgaben = [];
    weg = null;
    spieler.tempo = 0;
    Ton.musik(null);
    const alterRekord = hole(REKORD) || 0;
    const rekord = punkte > alterRekord && !zaehltNicht();
    if (rekord) {
      merke(REKORD, punkte);
      Ton.spiele("jubel");
      konfetti();
    } else Ton.spiele("ende");
    laune = rekord ? "froh" : "neutral";
    zeigt = null;
    spaeter(5000, () => { laeuft = false; });

    const werte = el("dl", "show-werte");
    [["Höchstes Level", bestesLevel], ["Längste Serie", besteSerie], ["Richtige Antworten", richtige]].forEach(([name, wert]) => {
      const zeile = el("div");
      zeile.append(el("dt", "", name), el("dd", "", String(wert)));
      werte.append(zeile);
    });
    const titel = el("h2", "", abgebrochen ? "Runde beendet" : verschlungen ? `${daemon().name} hat dich gefressen` : `Raus in Level ${level}`);
    titel.tabIndex = -1;
    const wieder = el("div", "show-knoepfe");
    wieder.append(knopf("show-haupt", "Nochmal spielen", () => neuesSpiel()), knopf("show-neben", "Einstellungen", () => { Ton.spiele("klick"); zuEinstellungen(); }));
    ergebnis.replaceChildren(titel, el("p", "show-endstand", zahl(punkte)),
      el("p", rekord ? "show-rekord neu" : "show-rekord", rekord ? "Neuer Rekord!" : zaehltNicht() ? "Punkte. Testlauf, wird nicht gespeichert." : `Punkte. Dein Rekord: ${zahl(Math.max(alterRekord, punkte))}`), werte, wieder);
    const versuch = punkte && !zaehltNicht() ? trageEin() : null;
    let feld = baueScoreboard(versuch);
    if (online && versuch) {
      feld = el("section", "show-board");
      feld.append(el("h2", "", "Scoreboard"), el("p", "", "Dein Versuch wird eingetragen …"));
      sendeVersuch(versuch, feld);
    }
    ergebnis.append(feld);
    if (falsche.length) {
      const liste = el("ol", "show-fehler");
      falsche.forEach((f) => {
        const li = el("li");
        const antwort = el("p");
        antwort.append("Richtig: ", el("strong", "", fest(f.richtig)));
        li.append(el("p", "", fest(f.frage)), antwort, el("p", "leise", fest(f.warum)));
        liste.append(li);
      });
      ergebnis.append(el("h3", "", "Das kannst du nochmal üben"), liste);
    }
    zeigeBereich("ergebnis");
    ergebnis.scrollTop = 0;
    zeigeLeiste();
    titel.focus({ preventScroll: true });
  }

  /* ---------- Anzeige ---------- */
  function zeigeLeiste() {
    if (zustand === "bereit") {
      punkteText.textContent = "Rekord: " + zahl(hole(REKORD) || 0);
      serieText.textContent = "Ausgelost: " + figur.name;
    } else {
      punkteText.textContent = zahl(punkte) + " Punkte";
      serieText.textContent = testlauf ? `Testlauf, Serie ${serie}` : serie ? `Serie ${serie}, +${prozent((faktor() - 1) * 100)} Bonus` : "Noch keine Serie";
    }
    karten.hidden = zustand === "bereit" || hoelle;
    leben.hidden = !hoelle || tisch !== LEVEL - 1 || zustand === "ende" || zustand === "szene";
    [...leben.children].forEach((k, i) => { k.className = i < FRAGEN_SATAN - amTisch ? "" : "aus"; });
    leben.setAttribute("aria-label", `Satan hat noch ${FRAGEN_SATAN - amTisch} von ${FRAGEN_SATAN} Leben`);
    [...karten.children].forEach((k, i) => { k.className = i >= fehler ? "" : i === FEHLER - 1 ? "rot" : "gelb"; });
    karten.setAttribute("aria-label", `${fehler} von ${FEHLER} Verwarnungen`);
    pauseKnopf.hidden = zustand === "bereit" || zustand === "ende";
    start.hidden = zustand !== "bereit";
  }

  function zeigeZeit() {
    const s = Math.max(0, Math.ceil(rest));
    if (sekunden.textContent !== String(s)) {
      sekunden.textContent = s;
      if (zustand === "antwort" && s > 0 && s <= 5) Ton.spiele("uhr");
      if (zustand === "antwort" && s <= 7) spieleMusik();
    }
    balken.firstChild.style.transform = `scaleX(${Math.max(0, rest / gesamt)})`;
    karte.classList.toggle("knapp", rest <= 5);
    karte.classList.toggle("schnell", gesamt - rest < BLITZ_ZEIT); // goldener Balken: jetzt gibt es noch den Blitzbonus
  }

  /* ---------- Bewegung ---------- */
  const ABSTAND = 360;   // von Tisch zu Tisch, in Bühneneinheiten
  const STEHT = -128;    // so weit links vom Tisch steht der Kandidat
  const BLICK = 68;      // die Kamera schaut zwischen Kandidat und Prüfer
  let spieler, kamera, weg, geloest;
  let laune = "neutral"; // neutral, froh, streng
  let zeigt = null;      // Karte in der Hand des Prüfers
  let jubel = -9999;
  let schwebt = null;    // Punkte, die nach oben steigen
  let funken = [];
  let bildNr = 0;

  function takt(jetzt) {
    if (!laeuft) return;
    const dt = Math.min(jetzt - letzterTakt, 100);
    letzterTakt = jetzt;
    uhr += dt;
    const faellig = aufgaben.filter((a) => uhr >= a.zeit);
    aufgaben = aufgaben.filter((a) => uhr < a.zeit);
    faellig.forEach((a) => a.tun());

    if (weg) {
      weg.zeit += dt;
      const t = Math.min(1, weg.zeit / weg.dauer);
      const x = weg.von + (weg.bis - weg.von) * (0.5 - Math.cos(Math.PI * t) / 2);
      const schritt = Math.abs(x - spieler.x);
      const beine = Math.floor(spieler.phase / Math.PI);
      spieler.phase += Math.min(schritt * 0.065, dt * 0.021);
      if (Math.floor(spieler.phase / Math.PI) !== beine) Ton.spiele("schritt");
      spieler.tempo = Math.min(1, schritt / Math.max(dt, 1) / 0.22);
      spieler.x = x;
      if (hoelle && !ruhig) { // Sprung über die Lava zwischen zwei Tischen
        const d = Math.abs(((x - GRUBE) % ABSTAND + ABSTAND * 1.5) % ABSTAND - ABSTAND / 2);
        if (d < 66 && !spieler.hoch) Ton.spiele("sprung");
        spieler.hoch = d < 66 ? 50 * (1 - (d / 66) ** 2) : 0;
      }
      if (t === 1) {
        const { danach } = weg;
        weg = null;
        spieler.tempo = spieler.hoch = 0;
        spieler.richtung = 1;
        (danach || stelleFrage)();
      }
    }
    if (gast) bewegeGast(dt);
    kamera += (spieler.x + (spieler.richtung > 0 ? BLICK + (szene?.zoom ? 95 : 0) : -30) - kamera) * (1 - Math.exp(-dt / 75));

    beben = beben > 0.2 ? beben * Math.exp(-dt / 260) : 0;
    if (szene) spieleSzene(dt);
    const zoomZiel = szene?.weit ? Math.min(zoomWeit, szene.zoom || 1) : 1;
    if (Math.abs(zoom - zoomZiel) > 0.002) { zoom += (zoomZiel - zoom) * (1 - Math.exp(-dt / 180)); stelleSicht(); }

    if (zustand === "antwort") {
      rest -= dt / 1000;
      zeigeZeit();
      if (rest <= 0) pruefe(null);
    }
    // Beim Nachdenken reicht jedes zweite Bild, das spart Akku.
    if (zustand !== "antwort" || ++bildNr % 2) male();
    requestAnimationFrame(takt);
  }

  const GRUBE = 150;     // so weit rechts vom Tisch liegt in der Hölle das Lavaloch
  function spieleSzene(dt) {
    const t = uhr - szene.zeit;
    if (szene.art === "beben") { beben = Math.max(beben, 1 + t / 260); spieler.phase = 0; }
    if (szene.art === "sturz") { spieler.hoch = -(Math.max(0, t - 260) ** 2) * 0.0014; spieler.dreh = Math.max(0, t - 260) * 0.0012; }
    if (szene.art === "schacht") { spieler.hoch = 0; spieler.dreh = Math.sin(uhr / 260) * 0.7; }
    if (szene.art === "landung") spieler.hoch = szene.von * Math.max(0, 1 - (t / 430) ** 2);
    if (szene.art === "heimkehr") spieler.hoch = szene.von * Math.max(0, 1 - t / 900) ** 1.6;
    if (szene.art === "satansfall") {
      glut = Math.max(0.12, 1 - Math.max(0, t - 1200) / 1500);
      if (szene.strahl) { const u = uhr - szene.strahl; spieler.hoch = Math.max(0, u - 350) ** 2 * 0.00026; spieler.zappelt = false; laune = "froh"; }
    }
  }

  function konfetti() {
    if (ruhig) return;
    for (let i = 0; i < 90; i++)
      funken.push({ x: Math.random(), y: -Math.random() * 0.6, fall: 0.25 + Math.random() * 0.3, dreh: Math.random() * 9, farbe: FARBEN[(i * 2) % 10], zeit: uhr });
  }

  // Zwei Konfettikanonen links und rechts, für blitzschnelle Antworten
  function kanonen() {
    if (ruhig) return;
    for (let i = 0; i < 70; i++) {
      const seite = i % 2 ? 1 : -1;
      funken.push({ seite, vx: -seite * (40 + Math.random() * 190), vy: 330 + Math.random() * 260, dreh: Math.random() * 9, farbe: FARBEN[i % 10], zeit: uhr });
    }
  }

  /* ---------- Zeichnen: Grundformen ---------- */
  const stift = canvas.getContext("2d");
  let s = stift; // die Funktionen unten zeichnen immer in s
  const VOLL = Math.PI * 2;
  const oval = (x, y, rx, ry, farbe, dreh = 0) => { s.fillStyle = farbe; s.beginPath(); s.ellipse(x, y, rx, ry, dreh, 0, VOLL); s.fill(); };
  const strich = (farbe, dicke, ...p) => {
    s.strokeStyle = farbe;
    s.lineWidth = dicke;
    s.beginPath();
    s.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) s.lineTo(p[i], p[i + 1]);
    s.stroke();
  };
  const kasten = (x, y, b, h, r, farbe) => {
    s.fillStyle = farbe;
    s.beginPath();
    s.moveTo(x + r, y);
    s.arcTo(x + b, y, x + b, y + h, r);
    s.arcTo(x + b, y + h, x, y + h, r);
    s.arcTo(x, y + h, x, y, r);
    s.arcTo(x, y, x + b, y, r);
    s.fill();
  };
  const form = (pfad, farbe) => { s.fillStyle = farbe; s.fill(pfad); };
  const dunkler = (hex, wie = 0.16) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return `rgb(${Math.round(r * (1 - wie))},${Math.round(g * (1 - wie))},${Math.round(b * (1 - wie))})`;
  };
  const NACHT = "#14163a";

  // Alle Köpfe sind gleich groß: Mitte bei 0/0, 19 breit und 21 hoch in jede Richtung.
  const PFAD = {
    kurz: new Path2D("M-20 2C-26-35 26-35 20 2C18-8 12-13 0-12S-18-8-20 2Z"),
    scheitel: new Path2D("M-20 2C-27-35 24-37 20 1C19-7 16-11 12-13C2-9-7-11-13-16C-17-12-19-6-20 2Z"),
    pony: new Path2D("M-21 3C-27-36 27-36 21 3L19-5C8-3-8-3-19-5Z"),
    lang: new Path2D("M-21 7C-27-37 27-37 21 7C19-6 9-13 0-19C-9-13-19-6-21 7Z"),
    bart: new Path2D("M-19 0C-19 33 19 33 19 0C16 6 12 7 7 5.5C3 4.5-3 4.5-7 5.5C-12 7-16 6-19 0Z"),
    koerper: new Path2D("M-43 78C-44 42-33 34-13 28L13 28C33 34 44 42 43 78Z"),
    hemd: new Path2D("M-10 27L10 27L0 52Z"),
    kragen: new Path2D("M-10 26L-17 32L-3 56L0 50ZM10 26L17 32L3 56L0 50Z"),
    krawatte: new Path2D("M-3.5 31L3.5 31L5.5 46L0 53L-5.5 46Z"),
    haken: new Path2D("M-17 1L-5 13L18-13")
  };

  function maleHaarHinten(p) {
    if (p.frisur === "bob" || p.frisur === "pony") kasten(-25, -25, 50, 48, 20, p.haar);
    if (p.frisur === "lang") kasten(-26, -25, 52, 76, 21, p.haar);
    if (p.frisur === "dutt") oval(0, -30, 11, 10, p.haar);
    if (p.frisur === "locken") for (let i = 0; i < 11; i++) { const w = Math.PI * (0.9 + i * 0.12); oval(Math.cos(w) * 22, Math.sin(w) * 21 - 3, 10, 10, p.haar); }
  }

  function maleHaarVorn(p) {
    if (p.frisur === "kranz") { oval(-19, -1, 5.5, 10, p.haar); oval(19, -1, 5.5, 10, p.haar); }
    if (p.frisur === "wellen" || p.frisur === "locken") {
      const g = p.frisur === "locken" ? 9 : 7.5;
      [[-15, -13], [-8, -19], [1, -21], [10, -19], [16, -13]].forEach(([x, y]) => oval(x, y, g, g, p.haar));
    }
    const pfad = { kurz: "kurz", scheitel: "scheitel", pony: "pony", lang: "lang", dutt: "kurz", bob: "scheitel" }[p.frisur];
    if (pfad) form(PFAD[pfad], p.haar);
  }

  // blick: -1 (links) bis 1 (rechts), mund: 0 zu bis 1 offen
  function maleKopf(p, blick, mund, stimmung, zu) {
    const b = blick * 3.5;
    kasten(-7, 10, 14, 22, 6, dunkler(p.haut));
    oval(-19, 2, 4, 5, p.haut);
    oval(19, 2, 4, 5, p.haut);
    oval(0, 0, 19, 21, p.haut);
    if (p.bart) form(PFAD.bart, p.haar);
    maleHaarVorn(p);
    // Augen und Brauen
    const braue = { neutral: 0, froh: -1.5, streng: 2.5, traurig: -2.6 }[stimmung];
    [-1, 1].forEach((seite) => {
      const x = seite * 7.5 + b;
      if (zu) strich(NACHT, 1.8, x - 2.6, 0.5, x + 2.6, 0.5); else oval(x, 0, 2.3, 3, NACHT);
      if (p.frisur !== "pony") strich(dunkler(p.haar, 0.25), 2, x - 3.6 * seite, -7.5 + braue, x + 3.6 * seite, -7.5 - braue * 0.4);
      if (p.brille) { s.strokeStyle = "#2b2f66"; s.lineWidth = 1.8; s.beginPath(); s.arc(x, 0, 6.2, 0, VOLL); s.stroke(); }
    });
    if (p.brille) strich("#2b2f66", 1.8, b - 1.4, -0.5, b + 1.4, -0.5);
    // Mund
    const lippe = p.bart ? "#ffd9cf" : "#8c2f3f";
    if (mund > 0.05) {
      oval(b, 11, 4.6, 1 + mund * 3.4, "#7a2233");
    } else {
      s.strokeStyle = s.fillStyle = lippe;
      s.lineWidth = 2;
      s.beginPath();
      if (stimmung === "froh") { s.moveTo(b - 6, 8.5); s.quadraticCurveTo(b, 18, b + 6, 8.5); s.closePath(); s.fill(); }
      else { const h = stimmung === "neutral" ? 13 : 8.5; s.moveTo(b - 4.5, 10.5); s.quadraticCurveTo(b, h, b + 4.5, 10.5); s.stroke(); }
    }
  }

  // Figuren mit eigenem Kopf (kopf) oder Körper (koerper) zeichnen sich damit selbst, siehe figuren.js.
  const PINSEL = { oval, strich, kasten, form, dunkler, linie: (pfad, farbe, dicke) => { s.strokeStyle = farbe; s.lineWidth = dicke; s.stroke(pfad); } };
  const maleGesicht = (p, blick, mund, stimmung, zu) => (p.kopf ? p.kopf(PINSEL, stimmung, zu) : maleKopf(p, blick, mund, stimmung, zu));

  /* ---------- Zeichnen: Bühne ---------- */
  const HOCH = 300;      // Höhe der Szene in Bühneneinheiten
  const BODEN = 240;
  let breite = 1;        // sichtbare Breite in Bühneneinheiten
  let oben = 0;          // oberer Rand, negativ bei hohen Bühnen
  let rand = 0;          // Platz unter der Szene, vor dem Start für den Knopf

  const blinzelt = (nr) => !ruhig && (uhr + nr * 1370) % 4100 < 130;

  // Tisch mit Dämon: redet beim Vorlesen, wird vom Blitz getroffen und zerfällt, Satan steckt mehr weg.
  const KOERPER_MITTE = { x: STEHT, y: BODEN - 38 }; // da beißt der Riese zu
  function maleDaemonTisch(nr) {
    const dran = nr === tisch;
    const t = uhr - schuss - 220; // Zeit seit dem Treffer
    const satan = nr === LEVEL - 1;
    const getroffen = dran && t > 0 && t < 900;
    const kritisch = getroffen && blitz;
    const o = {
      auf: dran && zustand === "frage" && !ruhig ? 0.12 + 0.5 * Math.abs(Math.sin(uhr / 88) * Math.sin(uhr / 37)) : dran && laune === "streng" ? 0.55 + 0.3 * Math.sin(uhr / 70) : getroffen ? 0.7 : 0,
      blick: Math.max(-1, Math.min(1, (spieler.x - nr * ABSTAND) / 90)),
      wut: satan ? amTisch / FRAGEN_SATAN : dran && laune === "streng" ? 1 : 0.2,
      zu: blinzelt(nr)
    };
    const fort = geloest.has(nr) ? (dran ? Math.max(0, Math.min(1, t / 850)) : 1) : 0;
    s.save();
    s.translate(nr * ABSTAND, 0);
    Hoelle.maleTisch(s, ruhig ? 0 : uhr, nr, levelVon(nr), {
      o, weg: fort, BODEN,
      blitz: getroffen ? Math.max(0, 1 - t / (kritisch ? 520 : 260)) : 0,
      rueck: kritisch && !ruhig ? (Math.sin(t / 30) * 9 + 16) * (1 - t / 900) : getroffen && satan ? Math.sin(t / 38) * 7 * (1 - t / 900) : 0,
      statt: dran && szene?.art === "fressen" ? () => Hoelle.maleRiese(s, uhr, nr, uhr - szene.zeit, KOERPER_MITTE, "koerper") : undefined,
      ohne: gast?.nr === nr || (dran && szene && (szene.art === "fressen" || szene.art === "satansfall"))
    });
    s.restore();
  }

  function maleTisch(nr) {
    if (hoelle) return maleDaemonTisch(nr);
    const level = levelVon(nr);
    const p = PRUEFER[level - 1];
    const farbe = FARBEN[level - 1];
    const dran = nr === tisch && zustand !== "weg";
    s.save();
    s.translate(nr * ABSTAND, 0);

    // farbiger Bogen hinter dem Prüfer
    s.fillStyle = farbe;
    s.beginPath();
    s.moveTo(-74, BODEN);
    s.lineTo(-74, 108);
    s.arc(0, 108, 74, Math.PI, 0);
    s.lineTo(74, BODEN);
    s.fill();

    // Finaltisch: Lampen rund um den Bogen
    if (level === LEVEL) for (let i = 0; i <= 12; i++) {
      const w = Math.PI + (i / 12) * Math.PI;
      const an = ruhig || Math.floor(uhr / 260) % 2 === i % 2;
      oval(Math.cos(w) * 83, 108 + Math.sin(w) * 83, 4, 4, an ? "#ffe45c" : "#8a7a2e");
    }

    // Prüfer
    const stimmung = dran ? laune : "neutral";
    const redet = dran && zustand === "frage" && !ruhig;
    const nickt = dran && laune === "froh" && !ruhig ? Math.sin((uhr - jubel) / 75) * 2.5 * Math.max(0, 1 - (uhr - jubel) / 900) : 0;
    const schuettelt = dran && laune === "streng" && zeigt && !ruhig ? Math.sin((uhr - zeigt.zeit) / 65) * 3 * Math.max(0, 1 - (uhr - zeigt.zeit) / 800) : 0;
    const unterwegs = gast?.nr === nr; // steht gerade nicht hinter seinem Tisch
    const atmet = ruhig ? 0 : Math.sin(uhr / 900 + nr) * 0.7;
    const blick = Math.max(-1, Math.min(1, (spieler.x - nr * ABSTAND) / 90));
    if (!unterwegs) {
    s.save();
    s.translate(0, 108 + atmet);
    s.save();
    s.translate(schuettelt, nickt);
    maleHaarHinten(p);
    s.restore();
    form(PFAD.koerper, p.jacke);
    form(PFAD.hemd, "#ffffff");
    if (p.krawatte) form(PFAD.krawatte, p.krawatte);
    form(PFAD.kragen, dunkler(p.jacke, 0.22));
    if (dran && zeigt) {
      const t = Math.min(1, (uhr - zeigt.zeit) / 260);
      const g = ruhig ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; // springt kurz über das Ziel hinaus
      strich(p.jacke, 15, 33, 50, 49, 62, 51, 40);
      s.save();
      s.translate(51, 24);
      s.rotate(0.12);
      s.scale(g, g);
      kasten(-9, -34, 18, 26, 3, zeigt.farbe);
      s.restore();
      oval(51, 28, 7, 7, p.haut);
    }
    s.translate(schuettelt, nickt);
    maleKopf(p, blick, redet ? 0.25 + 0.75 * Math.abs(Math.sin(uhr / 88) * Math.sin(uhr / 37)) : 0, stimmung, blinzelt(nr));
    s.restore();
    }

    // Tisch mit Levelnummer
    oval(0, BODEN + 3, 70, 8, "rgba(8, 9, 28, 0.5)");
    s.fillStyle = "#3a45ff";
    s.beginPath();
    s.moveTo(-54, 178);
    s.lineTo(54, 178);
    s.lineTo(46, BODEN + 4);
    s.lineTo(-46, BODEN + 4);
    s.fill();
    kasten(-61, 170, 122, 13, 6, "#6a74ff");
    if (geloest.has(nr)) {
      s.save();
      s.translate(0, 212);
      s.strokeStyle = "#86efc5";
      s.lineWidth = 8;
      s.stroke(PFAD.haken);
      s.restore();
    } else {
      s.fillStyle = "#ffffff";
      s.font = '800 46px "Fira Sans Condensed", system-ui, sans-serif';
      s.textAlign = "center";
      s.textBaseline = "alphabetic";
      s.fillText(String(level), 0, 228);
    }
    if (!unterwegs) oval(-26, 169, 7, 5.5, p.haut);
    if (!unterwegs && !(dran && zeigt)) oval(26, 169, 7, 5.5, p.haut);
    s.restore();
  }

  function maleKandidat(p) {
    if (!spieler.da) return;
    const { hoch: flug, dreh, zappelt } = spieler;
    maleFigur(p, {
      x: spieler.x + (zappelt && !flug ? Math.sin(uhr / 21) * 1.8 : 0), richtung: spieler.richtung, flug, dreh, zappelt, laune,
      tempo: zappelt ? 0.8 : flug ? 0.9 : spieler.tempo,
      phase: zappelt ? uhr / 70 : spieler.phase,
      huepft: laune === "froh" && !ruhig ? Math.abs(Math.sin((uhr - jubel) / 130)) * 13 * Math.max(0, 1 - (uhr - jubel) / 800) : 0,
      schatten: flug >= 0 && szene?.art !== "schacht", zu: !zappelt && blinzelt(20)
    });
  }

  // Der Prüfer oder Dämon, der gerade unterwegs ist
  function maleGast() {
    if (!gast) return;
    const { x, phase, tempo, richtung, nr } = gast;
    const mund = zustand === "treffen" && !ruhig ? 0.2 + 0.7 * Math.abs(Math.sin(uhr / 88) * Math.sin(uhr / 37)) * (Math.sin(uhr / 900) > -0.3 ? 1 : 0) : 0;
    if (hoelle) return Hoelle.maleWanderer(s, ruhig ? 0 : uhr, nr, x, BODEN + 26, { phase, tempo, richtung, auf: mund });
    const p = PRUEFER[levelVon(nr) - 1];
    maleFigur({ ...p, beine: [dunkler(p.jacke, 0.45), dunkler(p.jacke, 0.3)], schuhe: NACHT, brust: () => {
      s.save(); s.translate(1, -116); s.scale(0.78, 0.9); form(PFAD.hemd, "#ffffff"); if (p.krawatte) form(PFAD.krawatte, p.krawatte); form(PFAD.kragen, dunkler(p.jacke, 0.22)); s.restore();
    } }, { x, phase, tempo, richtung, mund, zu: blinzelt(nr) });
  }

  // Eine Figur von Kopf bis Fuß: der Kandidat oder ein Prüfer, der unterwegs ist. mund: 0 zu bis 1 offen
  function maleFigur(p, { x, richtung, tempo, phase, flug = 0, dreh = 0, zappelt = false, huepft = 0, laune = "neutral", mund = 0, schatten = true, zu = false }) {
    const wippt = Math.abs(Math.sin(phase)) * 3.5 * tempo;
    if (schatten) oval(x, BODEN + 25, Math.max(4, 26 - (huepft + flug * 0.4) * 0.6), 5.5, "rgba(8, 9, 28, 0.55)");
    s.save();
    s.translate(x, BODEN + 24 - huepft - wippt - flug);
    if (dreh) { s.translate(0, -66); s.rotate(dreh); s.translate(0, 66); }
    s.scale(richtung, 1);
    s.rotate(0.05 * tempo);

    const bein = (versatz, farbe) => {
      const w = Math.sin(phase + versatz) * 0.62 * tempo;
      const knie = Math.max(0, Math.cos(phase + versatz)) * 0.95 * tempo;
      const kx = Math.sin(w) * 21, ky = -42 + Math.cos(w) * 21;
      const fx = kx + Math.sin(w - knie) * 20, fy = ky + Math.cos(w - knie) * 20;
      const seite = versatz ? -5.5 : 5.5;
      strich(farbe, 11, seite * (1 - tempo), -42, kx + seite * (1 - tempo), ky, fx + seite * (1 - tempo), fy - 2);
      oval(fx + 3.5 + seite * (1 - tempo), fy - 1.5, 8.5, 4.5, p.schuhe || "#ffffff");
    };
    const arm = (versatz, farbe) => {
      const hoch = zappelt || (laune === "froh" && huepft > 0 && !tempo);
      const w = Math.sin(phase + versatz) * 0.75 * tempo;
      const seite = versatz ? 14 : -14;
      const sx = seite * (1 - tempo * 0.7), sy = -80;
      if (zappelt) { const u = Math.sin(uhr / 60 + versatz) * 7; strich(farbe, 9.5, sx, sy, sx + seite * 0.9 + u, sy - 12, sx + seite * 1.2 - u, sy - 30); if (!versatz) p.inHand?.(PINSEL, sx + seite * 1.2 - u, sy - 31); oval(sx + seite * 1.2 - u, sy - 31, 5, 5, p.haut); return; }
      const ex = hoch ? sx + seite * 0.9 : sx + Math.sin(w) * 16 + seite * 0.25 * (1 - tempo), ey = hoch ? sy - 10 : sy + Math.cos(w) * 16;
      const hx = hoch ? ex + seite * 0.2 : ex + Math.sin(w + 0.7 * tempo) * 15, hy = hoch ? ey - 17 : ey + Math.cos(w + 0.7 * tempo) * 15;
      if (!versatz) p.inHand?.(PINSEL, hx, hy);
      strich(farbe, 9.5, sx, sy, ex, ey, hx, hy);
      oval(hx, hy, 5, 5, p.haut);
    };
    p.ruecken?.(PINSEL, Math.sin(phase * 2) * tempo);
    s.save();
    s.translate(1, -109);
    p.hinterKopf?.(PINSEL);
    maleHaarHinten(p);
    s.restore();
    const aermel = p.aermel || p.jacke;
    arm(Math.PI, dunkler(aermel, 0.2));
    bein(Math.PI, p.beine?.[0] || "#4a54c4");
    bein(0, p.beine?.[1] || "#6a74e8");
    if (p.koerper) p.koerper(PINSEL); else kasten(-17, -90, 34, 53, 13, p.jacke);
    p.brust?.(PINSEL);
    arm(0, dunkler(aermel, 0.08));
    s.translate(1, -109);
    if (laune === "streng" && !tempo && !zappelt) { s.translate(-2, 3); s.rotate(0.14); }
    const stimmung = zappelt || laune === "streng" ? "traurig" : laune;
    maleGesicht(p, 1, zappelt ? 0.9 : mund, stimmung, zu);
    if (!p.kopf) p.zusatz?.(PINSEL, stimmung, zu);
    s.restore();
  }

  // Punkte, die nach einer richtigen Antwort aufsteigen
  function malePunkte() {
    const t = schwebt ? (uhr - schwebt.zeit) / 1300 : 1;
    if (t >= 1 || (blitz && (hoelle || oben > -60) && t > 0.35)) return; // da steht dann die große Schrift
    s.globalAlpha = Math.min(1, (1 - t) * 2.5);
    s.font = '800 25px "Fira Sans Condensed", system-ui, sans-serif';
    s.textAlign = "center";
    s.lineWidth = 6;
    s.strokeStyle = NACHT;
    s.fillStyle = "#ffe45c";
    const y = 96 - (ruhig ? 0 : t * 34);
    s.strokeText(schwebt.text, spieler.x + 6, y);
    s.fillText(schwebt.text, spieler.x + 6, y);
    s.globalAlpha = 1;
  }

  // Kritischer Treffer: heller Zackenstern am Dämon, Druckwelle und Funken, die herausspritzen. t: Millisekunden seit dem Einschlag
  function maleKritisch(x, y, t) {
    if (t < 0 || t > 950) return;
    if (t < 420) {
      const g = ruhig ? 1 : Math.min(1, 0.35 + t / 110);
      s.save();
      s.translate(x, y);
      s.rotate(0.2 + (ruhig ? 0 : t / 1600));
      s.globalAlpha = Math.min(1, (420 - t) / 220);
      [[96, 44, "#ff7a1f"], [74, 32, "#ffe45c"], [46, 20, "#ffffff"]].forEach(([aussen, innen, farbe]) => {
        s.fillStyle = farbe;
        s.beginPath();
        for (let i = 0; i < 20; i++) { const w = (i / 20) * VOLL, r = (i % 2 ? innen : aussen * (i % 4 ? 0.78 : 1)) * g; s.lineTo(Math.cos(w) * r, Math.sin(w) * r); }
        s.fill();
      });
      s.restore();
    }
    if (ruhig) return;
    const u = t / 950;
    s.globalAlpha = (1 - u) * 0.8;
    s.strokeStyle = "#ffe9a8";
    s.lineWidth = 9 * (1 - u) + 1;
    s.beginPath(); s.arc(x, y, 30 + 190 * (1 - (1 - u) ** 3), 0, VOLL); s.stroke();
    s.globalAlpha = 1 - u * u;
    for (let i = 0; i < 30; i++) {
      const w = i * 2.4, tempo = 90 + (i * 47) % 150, sek = t / 1000;
      const px = x + Math.cos(w) * tempo * sek * 1.5, py = y + Math.sin(w) * tempo * sek * 1.3 - 70 * sek + 260 * sek * sek;
      const lx = Math.cos(w) * 9, ly = Math.sin(w) * 9 + 5 * sek;
      strich(i % 3 ? "#ffd23a" : "#ffffff", 3.5 * (1 - u) + 1, px - lx, py - ly, px, py);
    }
    s.globalAlpha = 1;
  }

  // Die ganze Szene in der Hölle, gezeichnet mit hoelle.js
  function maleHoelle() {
    const zeit = ruhig ? 0 : uhr;
    const welt = { breite, oben: oben - 14, unten: HOCH + rand + 14, BODEN, kamera, glut, ruhig };
    Hoelle.maleHintergrund(s, zeit, welt);
    s.save();
    s.translate(breite / 2 - kamera, 0);
    const von = Math.max(0, Math.floor((kamera - breite / 2 - 130) / ABSTAND));
    const bis = Math.min(LEVEL - 1, Math.ceil((kamera + breite / 2 + 130) / ABSTAND));
    for (let nr = von; nr <= bis; nr++) {
      if (nr < LEVEL - 1) Hoelle.maleGrube(s, zeit, nr * ABSTAND + GRUBE, BODEN + 25);
      maleTisch(nr);
    }
    const art = szene?.art, t = szene ? uhr - szene.zeit : 0;
    const x = tisch * ABSTAND;
    if (art === "satansfall") {
      s.save(); s.translate(x, 0); Hoelle.maleSatansFall(s, zeit, t < 1500 ? t / 1500 : 1 + (t - 1500) / 850); s.restore();
      if (szene.strahl) { // Lichtstrahl von oben
        const a = Math.min(1, (uhr - szene.strahl) / 350);
        const licht = s.createLinearGradient(spieler.x - 60, 0, spieler.x + 60, 0);
        licht.addColorStop(0, "rgba(255, 255, 255, 0)"); licht.addColorStop(0.5, `rgba(255, 252, 225, ${0.9 * a})`); licht.addColorStop(1, "rgba(255, 255, 255, 0)");
        s.fillStyle = licht;
        s.fillRect(spieler.x - 60, oben - 20, 120, BODEN + 40 - oben);
      }
    }
    maleGast();
    maleKandidat(figur);
    const wirft = (uhr - schuss) / 220;
    const mitte = 170 - 62 * daemon().groesse;
    if (wirft >= 0 && wirft < 1) (blitz ? [-34, 26, 0] : [0]).forEach((d) => Hoelle.maleBlitz(s, zeit, spieler.x + 20, 160 + d, x, mitte + d * 0.3, wirft));
    if (blitz && zustand !== "ende") maleKritisch(x, mitte, uhr - schuss - 220);
    if (art === "fressen" || art === "satt") {
      s.save(); s.translate(x, 0);
      if (art === "fressen") Hoelle.maleRiese(s, uhr, tisch, t, KOERPER_MITTE, "kopf");
      s.restore();
    }
    const st = (uhr - staub) / 700;
    if (st >= 0 && st < 1) { // Staub nach einem Aufprall
      s.globalAlpha = 1 - st;
      const sx = art === "satansfall" ? x + 130 : spieler.x;
      for (let i = 0; i < 9; i++) oval(sx + (i - 4) * (16 + st * 22), BODEN + 24 - Math.sin(st * 2.6) * (10 + (i % 3) * 8), 13 + st * 12, 9 + st * 8, i % 2 ? "#6d3a34" : "#8c4f42");
      s.globalAlpha = 1;
    }
    malePunkte();
    s.restore();
    Hoelle.maleVorne(s, zeit, { ...welt, tobt: art === "landung" || art === "fressen" || laune === "streng" ? 1 : 0 });
  }

  function male() {
    if (!canvas.width) return;
    const g = canvas.width / breite;
    s = stift;
    s.lineCap = s.lineJoin = "round";
    const wackel = ruhig ? 0 : beben;
    if (wackel) { // sonst bleiben an den Rändern Reste vom letzten Bild stehen
      s.setTransform(1, 0, 0, 1, 0, 0);
      s.fillStyle = hoelle ? "#1d0508" : "#101231";
      s.fillRect(0, 0, canvas.width, canvas.height);
    }
    s.setTransform(g, 0, 0, g, Math.sin(uhr / 17) * wackel * g * 0.5, canvas.height - (HOCH + rand) * g + Math.sin(uhr / 13) * wackel * g * 0.4);
    if (szene?.art === "schacht") {
      Hoelle.maleSchacht(s, uhr, { breite, oben: oben - 20, unten: HOCH + rand + 20, t: Math.min(1, (uhr - szene.zeit) / 1850) });
      s.save();
      s.translate(breite / 2 - spieler.x, (oben + HOCH) / 2 - BODEN + 42 + Math.sin(uhr / 190) * 8);
      maleKandidat(figur);
      s.restore();
      return;
    }
    if (hoelle) return maleHoelle();

    // Wand und Boden
    const wand = s.createLinearGradient(0, oben, 0, BODEN);
    wand.addColorStop(0, "#101231");
    wand.addColorStop(1, "#2a2f78");
    s.fillStyle = wand;
    s.fillRect(0, oben, breite, BODEN - oben);
    // Lichterwand, bewegt sich langsamer als die Tische
    const fern = kamera * 0.55 - breite / 2;
    const tanzt = !ruhig && uhr - jubel < (blitz ? 1900 : 1100);
    const tobt = tanzt && blitz; // das Publikum reißt die Arme hoch
    for (let i = Math.floor(fern / 34); i < (fern + breite) / 34 + 1; i++) {
      const h = Math.max(9, 50 + 34 * Math.sin(i * 1.7) + 16 * Math.sin(i * 0.6) + (tanzt ? 26 * Math.sin(uhr / 90 + i) : 0));
      kasten(i * 34 - fern - 5, 132 - h, 10, h * 2, 5, tobt ? (i + Math.floor(uhr / 120)) % 3 ? "rgba(255, 228, 92, 0.22)" : "rgba(255, 228, 92, 0.5)" : i % 5 ? "rgba(151, 162, 255, 0.10)" : "rgba(151, 162, 255, 0.2)");
    }
    s.fillStyle = "#1a1e4a";
    s.fillRect(0, BODEN, breite, HOCH + rand - BODEN);
    s.fillStyle = "#4650d8";
    s.fillRect(0, BODEN, breite, 2.5);

    s.save();
    s.translate(breite / 2 - kamera, 0);
    // Scheinwerfer auf den aktuellen Tisch
    const licht = s.createLinearGradient(0, oben, 0, BODEN + 30);
    const farbe = laune === "streng" ? "255, 110, 130" : "255, 255, 255";
    licht.addColorStop(0, `rgba(${farbe}, 0.34)`);
    licht.addColorStop(1, `rgba(${farbe}, 0.07)`);
    const lx = kamera - BLICK - STEHT;
    s.fillStyle = licht;
    s.beginPath();
    s.moveTo(lx - 34, oben);
    s.lineTo(lx + 34, oben);
    s.lineTo(lx + 150, BODEN + 30);
    s.lineTo(lx - 215, BODEN + 30);
    s.fill();
    // Laufweg zum nächsten Tisch
    s.setLineDash([2, 17]);
    strich("rgba(173, 214, 255, 0.45)", 5, Math.round((kamera - breite) / 19) * 19, BODEN + 25, kamera + breite, BODEN + 25);
    s.setLineDash([]);

    const von = Math.max(0, Math.floor((kamera - breite / 2 - 90) / ABSTAND));
    const bis = Math.ceil((kamera + breite / 2 + 90) / ABSTAND);
    for (let nr = von; nr <= bis; nr++) if (Math.abs(nr * ABSTAND - kamera) < breite / 2 + 90) maleTisch(nr);
    const film10 = szene && ["beben", "loch", "sturz"].includes(szene.art) ? szene.art : null;
    if (film10) {
      const t = uhr - szene.zeit;
      Hoelle.maleRisse(s, spieler.x, BODEN + 25, film10 === "beben" ? Math.min(1, t / 1400) : 1);
      if (film10 !== "beben") Hoelle.maleLoch(s, uhr, spieler.x, BODEN + 25, film10 === "loch" ? Math.min(1, t / 380) : 1);
    }
    s.save();
    if (film10 === "sturz") { // hinter der vorderen Kante des Lochs verschwinden
      s.beginPath();
      s.rect(spieler.x - 200, oben - 50, 400, BODEN + 25 - oben + 50);
      s.ellipse(spieler.x, BODEN + 25, 42, 12, 0, 0, Math.PI);
      s.clip();
    }
    maleGast();
    maleKandidat(figur);
    s.restore();
    malePunkte();
    s.restore();

    // Publikum im Vordergrund
    const nah = kamera * 1.2 - breite / 2;
    for (let i = Math.floor(nah / 31) - 1; i < (nah + breite) / 31 + 1; i++) {
      const wer = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1;
      const huepft = tanzt ? Math.abs(Math.sin(uhr / 110 + wer * 6)) * (tobt ? 13 : 7) : 0;
      const x = i * 31 - nah + wer * 9, y = 294 + rand - wer * 6 - huepft;
      oval(x, y, 9.5, 10.5, "#090a1e");
      oval(x, y + 19, 16, 12, "#090a1e");
      if (tobt) [-1, 1].forEach((k) => { const w = Math.sin(uhr / 95 + wer * 9 + k) * 3; strich("#090a1e", 6, x + k * 12, y + 16, x + k * 15 + w, y - 4, x + k * 13 + w * 1.6, y - 20); });
    }

    // Konfetti fällt über das ganze Bild
    funken = funken.filter((f) => (f.seite ? uhr - f.zeit < 2600 : f.y + (uhr - f.zeit) / 1000 * f.fall < 1.1));
    funken.forEach((f) => {
      const t = (uhr - f.zeit) / 1000;
      s.save();
      if (f.seite) s.translate((f.seite < 0 ? 0 : breite) + f.vx * (1 - Math.exp(-1.6 * t)) + Math.sin(t * 3 + f.dreh) * 6, HOCH + rand - f.vy * t * Math.exp(-0.9 * t) + 70 * t * t);
      else s.translate(f.x * breite + Math.sin(t * 3 + f.dreh) * 8, oben + (f.y + t * f.fall) * (HOCH - oben));
      s.rotate(f.dreh + t * 4);
      s.fillStyle = f.farbe;
      s.fillRect(-3, -5, 6, 10 * Math.abs(Math.cos(t * 5 + f.dreh)));
      s.restore();
    });
  }

  let zoomWeit = 1;      // so weit muss die Kamera zurück, damit ein Riese ins Bild passt
  function stelleSicht() {
    const b = buehne.clientWidth, h = buehne.clientHeight, spielt = box.classList.contains("spielt");
    const nah = spielt ? Math.min(h / HOCH, b / 390) : Math.min((h - 48) / HOCH, b / 390);
    zoomWeit = Math.min(1, h / 500 / nah);
    const einheit = nah * zoom; // Pixel pro Bühneneinheit
    rand = spielt ? 0 : 48 / einheit;
    breite = b / einheit;
    oben = HOCH + rand - h / einheit;
    zeigerUnter = Math.round((-STEHT - BLICK) * nah) + "px"; // die Sprechblase zeigt auf den Prüfer
  }
  let zeigerUnter = "60px";

  function passeGroesseAn() {
    if (!halt.hidden) setzePunkt(); // Gerät gedreht: der Punkt soll auf dem Bildschirm bleiben
    const b = buehne.clientWidth, h = buehne.clientHeight;
    if (!b || !h) return;
    if (zustand === "bereit" && document.activeElement !== name) name.value = hole("quiz-name") || name.value; // im anderen Quiz geändert?
    const dichte = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(b * dichte)) canvas.width = Math.round(b * dichte);
    if (canvas.height !== Math.round(h * dichte)) canvas.height = Math.round(h * dichte);
    stelleSicht();
    if (box.style.getPropertyValue("--zeiger") !== zeigerUnter) box.style.setProperty("--zeiger", zeigerUnter);
    male();
  }

  /* ---------- Eingaben ---------- */
  karte.addEventListener("click", fragAntwort); // antippen überspringt das Vorlesen
  window.addEventListener("pointerdown", () => box.classList.remove("tasten"));
  window.addEventListener("keydown", (e) => {
    box.classList.add("tasten"); // zeigt den Rahmen um den ausgewählten Knopf
    if (!box.classList.contains("spielt") || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const nr = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, a: 0, b: 1, c: 2, d: 3, e: 4, f: 5 }[e.key.toLowerCase()];
    if (e.key === "Escape") {
      if (halt.hidden) pause(); else weiter();
    } else if (nr !== undefined && laeuft && zustand === "antwort" && antworten.children[nr]) {
      pruefe(antworten.children[nr]);
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("blur", pause);
  new ResizeObserver(passeGroesseAn).observe(buehne);
  stil.addEventListener("load", passeGroesseAn);
  document.fonts?.load('800 46px "Fira Sans Condensed"').then(() => male(), () => {});

  /* ---------- Start ---------- */
  optionen.append(nameFeld);
  baueThemenwahl();
  optionen.append(el("p", "show-regeln", REGELN));
  const hinweis = el("p", "show-hinweis");
  optionen.append(baueScoreboard(), hinweis);
  geladen.catch(() => {});
  halt.hidden = true;
  setzeZurueck();
  zeigeBereich("");
  zeigeLeiste();
  passeGroesseAn();
}
