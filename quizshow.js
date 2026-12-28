/* Quizshow: Regeln, Ablauf und Regie. Wird von seite.js geladen, wenn jemand das Spiel auswählt.
   Du läufst von Tisch zu Tisch, an jedem stellt ein Prüfer eine Frage. Die Tische haben Level 1 bis 10.
   Wie Studio, Prüfer und Figuren aussehen und sich bewegen, steht in studio.js, die 40 Kandidaten stehen in figuren.js.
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
  const { PRUEFER } = Studio; // die zehn Prüfer, siehe studio.js
  // Farbe der Schilder und Buchstaben, in CSS als --stufe benutzt: im Studio gelb wie die Website, in der Hölle mit jedem Level röter
  const GLUT = ["#ffc933", "#ffb92e", "#ffa82a", "#ff9727", "#ff8625", "#ff7726", "#ff6829", "#fb592d", "#f54b31", "#ee3f36"];
  const stufenfarbe = (level) => (level > LEVEL ? GLUT[level - LEVEL - 1] : "var(--gelb)");
  const KONFETTI = ["#ffffff", "#000000", "#d8342b", "#2f7fb8", "#00a651", "#ff8f3f", "#ffdd00"];
  const REGELN = [
    ["Drei Antworten, eine stimmt", "Die Fragen kommen aus deinen Themen. An jedem Tisch wird es schwerer: Bei Level 1 gibt es 100 Punkte und 30 Sekunden Zeit, bei Level 10 sind es 1.000 Punkte, aber weniger Zeit."],
    ["Serie", "Jede richtige Antwort in Folge macht die nächste Frage 10 % mehr wert. Der Bonus stapelt sich."],
    ["Blitzbonus", "In unter 5 Sekunden richtig geantwortet: 50 % extra."],
    ["Verwarnungen", "Bei einem Fehler ist die Serie weg, und du fängst wieder bei Level 1 an. Beim dritten bist du raus."],
    ["Begegnungen", "Wen du aus einer früheren Runde kennst, der kommt dir manchmal entgegen und bietet dir eine Abkürzung an."]
  ];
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
  const pauseKnopf = knopf("show-pause", "", () => pause());
  pauseKnopf.setAttribute("aria-label", "Pause");
  leiste.append(stand, karten, leben, Ton.knopf(), pauseKnopf);

  const buehne = el("div", "show-buehne");
  const canvas = el("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const start = knopf("show-start", "", () => neuesSpiel());
  const startMeldung = el("strong");
  start.append(startMeldung, el("span", "show-los", "Quizshow starten"));
  const ueberschrift = el("div", "show-titel"); // große Schrift auf der Bühne, z. B. „Willkommen in der Hölle“
  ueberschrift.hidden = true;
  const wegleiste = el("div", "show-weg"); // zehn Kästchen: so weit bist du schon
  wegleiste.setAttribute("role", "img");
  for (let i = 0; i < LEVEL; i++) wegleiste.append(el("span"));
  buehne.append(canvas, wegleiste, ueberschrift, start);

  const tafel = el("div", "show-tafel");
  const karte = el("div", "show-frage");
  const kopf = el("div", "show-kopf");
  const levelText = el("span", "show-level");
  const wertText = el("span", "show-wert");
  const sekunden = el("span", "show-sekunden");
  sekunden.setAttribute("aria-hidden", "true");
  kopf.append(levelText, wertText, sekunden);
  const balken = el("div", "show-zeit");
  balken.append(el("span"), el("i")); // Lineal: ein Strich je Sekunde. Das i ist in der Hölle der Funke am Ende.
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
  const haltStand = el("p", "show-haltstand");
  halt.append(el("h2", "", "Pause"), haltStand, knopf("show-haupt", "Weiterspielen", () => { Ton.spiele("weiter"); weiter(); }), knopf("show-neben", "Runde beenden", () => { weiter(); ende(true); }), Ton.knopf());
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
        krone.innerHTML = '<svg viewBox="0 0 28 20" width="28" height="20"><path d="M2 15L0 3L8 8L14 0L20 8L28 3L26 15ZM2 17H26V20H2Z"/></svg>';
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
    schnipsel = [];
    staubKorn = [];
    amt = {};
    weg = null;
    angezeigt = zaehlt = 0;
    spieler = { x: STEHT, phase: 0, tempo: 0, richtung: 1, hoch: 0, dreh: 0, zappelt: false, da: true, haltung: Studio.neueHaltung(), schwung: 0 };
    stelleKamera();
    wandbild = davorBild = { art: null };
    aus = volkFroh = volkSchreck = 0;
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
    // Vor der ersten Runde steht der Kandidat schon auf der Bühne oder kommt gerade herein, dann macht er da weiter.
    const { x, haltung, phase, schwung } = spieler, bild = wandbild, vorschau = zustand === "bereit";
    setzeZurueck();
    if (!figurNeu) loseFigur();
    figurNeu = false;
    zuletztLevel = 0;
    neueSitzungsrunde();
    zieheBuehne(() => {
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
        stelleKamera();
      }
      if (!ruhig) {
        if (vorschau && !probe) { Object.assign(spieler, { x, haltung, phase, schwung }); wandbild = bild; }
        else spieler.x = Math.max(spieler.x - 420, Math.min(spieler.x - 190, kamera - breite / 2 - 34)); // Auftritt von links
        spieler.auftritt = spieler.x < STEHT - 1 || Boolean(probe);
      }
      laufeZu(tisch, undefined, 1150);
    }, vorschau ? BALKEN : 0);
    if (!weg && !ruhig) { laune = "froh"; jubel = uhr; } // Freudensprung zur Begrüßung
    zeigeTitel(figur.name, "Deine Figur", "klein");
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
    warte();
  }

  function pause() {
    if (!laeuft || zustand === "ende") return;
    laeuft = false;
    halt.hidden = false;
    haltStand.textContent = `Level ${levelVon(tisch)}, ${zahl(punkte)} Punkte`;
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
    sage("Moment mal", "Da kommt dir jemand entgegen");
    zeigeWand(null);
    spieleMusik();
    const vor = naechster > tisch;
    const halt = vor ? tisch * ABSTAND + (hoelle ? 68 : 92) : spieler.x - 90; // in der Hölle bleibt das Lavaloch zwischen beiden
    const platz = halt + (hoelle ? 158 : 98);
    const da = () => bieteAn(naechster, nr);
    Ton.spiele("treffen");
    if (ruhig) {
      spieler.x = halt;
      stelleKamera();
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
    karte.style.setProperty("--stufe", stufenfarbe(level));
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
    laufeZu(nr, "Direkt zu Level");
    if (weg) schickeGast(nr * ABSTAND, weg.dauer * 0.88, () => { gast = null; }); else gast = null;
  }
  function lehneAb(naechster) {
    treffen.hidden = true;
    Ton.spiele("klick");
    zustand = "weg";
    sage("Na gut", `${gastName(gast.nr)} geht zurück zu Level ${levelVon(gast.nr)}`);
    if (ruhig) { gast = null; return laufeZu(naechster); }
    schickeGast(gast.x + breite, 1300, () => { gast = null; });
    spaeter(650, () => laufeZu(naechster));
  }
  function bewegeGast(dt) {
    const g = gast, w = g.weg;
    if (!w) { g.tempo = 0; if (g.haltung) Studio.bewege(g.haltung, dt, { uhr, extra: { ah: 0.7 + 0.12 * Math.sin(uhr / 210), bh: 0.9 + 0.2 * Math.sin(uhr / 160) } }); return; }
    w.zeit += dt;
    const t = Math.min(1, w.zeit / w.dauer);
    const x = w.von + (w.bis - w.von) * laufkurve(t);
    const schritt = Math.abs(x - g.x);
    g.tempo = Math.min(1, schritt / Math.max(dt, 1) / RENNT);
    g.phase += Math.min(schritt / Studio.schrittlaenge(g.tempo), dt * 0.0036);
    g.x = x;
    if (t === 1) { g.weg = null; g.tempo = 0; g.richtung = -1; w.danach(); }
    if (g.haltung) Studio.bewege(g.haltung, dt, { uhr, tempo: g.tempo, phase: g.phase });
  }

  // vorlauf: Ist er schon am Tisch, kommt die Frage nach so vielen Millisekunden
  function laufeZu(neuerTisch, ansagen, vorlauf = 350) {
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
    const level = levelVon(tisch), zurueck = bis < spieler.x;
    const dauer = Math.min(2600, 300 + strecke * (hoelle ? 2.1 : 2.5));
    rolleLevel(level, ansagen || (zurueck ? "Zurück zu Level" : "Level"), `${hoelle ? daemon().name : PRUEFER[level - 1].name}, ${zahl(wertVon(level))} Punkte`, ruhig || strecke < 1 ? 0 : dauer);
    box.scrollTop = 0;
    if (ruhig || strecke < 1) {
      spieler.x = bis;
      stelleKamera();
      zeigeWand(level);
      spaeter(ruhig ? 350 : vorlauf, () => { laune = "neutral"; stelleFrage(); });
      return;
    }
    if (strecke > 200) zeigeWand("pfeil", { x: spieler.x + BLICK + (zurueck ? -1 : 1) * Math.min(230, strecke * 0.6), spiegel: zurueck });
    if (bis < spieler.x) Ton.spiele("zurueck");
    else if (level === LEVEL) Ton.spiele("wirbel");
    spieler.richtung = zurueck ? -1 : 1;
    weg = { von: spieler.x, bis, zeit: 0, dauer };
    spaeter(dauer * 0.72, () => zeigeWand(level));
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

    box.style.setProperty("--stufe", stufenfarbe(level));
    balken.style.setProperty("--teile", gesamt);
    levelText.textContent = "Level " + level;
    // Das „+ 50“ steht nur da, solange der Blitzbonus noch zu holen ist.
    wertText.replaceChildren(zahl(wertVon(level)), el("b", "", "+" + zahl(blitzExtra(wertVon(level)))), el("span", "", " Punkte" + (noetig(level) > 1 ? ` (${amTisch + 1}/${noetig(level)})` : "")));
    machPlatz(() => {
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
    });
    stelleZeiger();
    zeigeZeit();
    ansage.textContent = `Level ${level}. ${frage.frage} ` + [...antworten.children].map((b, i) => `${"ABCDEF"[i]}: ${b.antwort}`).join(". ");
    zustand = "frage";
    seitFrage = uhr;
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
    zeigeWand(null);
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
    if (hoelle && !stimmt) tafel.classList.add("daneben");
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
    lassFliegen("+" + zahl(plus));
    zeigeWand(blitz ? null : "haken", { farbe: "gut" }); // bei „Blitzschnell!“ steht dort die große Schrift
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
        sage(`Noch ${noetig(level) - amTisch}`, hoelle ? "Satan wankt!" : "Gleicher Tisch, neue Frage");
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
    if (!gross) { // fährt wieder hinaus
      if (!ueberschrift.hidden && !ruhig) ueberschrift.classList.add("weg"); else ueberschrift.hidden = true;
      return;
    }
    ueberschrift.classList.toggle("klein", art === "klein" || art === "blitz");
    ueberschrift.classList.toggle("blitz", art === "blitz");
    ueberschrift.hidden = false;
    ueberschrift.classList.remove("weg");
    ueberschrift.replaceChildren(el("strong", "", gross), el("span", "", klein));
    ansage.textContent = `${gross.replace("\n", " ")}. ${klein}`;
  }
  // Beginnt einen Abschnitt des Films. Solange er läuft, ist die Tafel weg und die Bühne füllt den Bildschirm.
  function film(art, mehr) {
    zustand = "szene";
    szene = { art, zeit: uhr, ...mehr };
    tafel.classList.remove("da");
    naechstes.replaceChildren();
    zeigeLeiste();
    const auf = () => zieheBuehne(() => { unten.hidden = true; box.classList.add("film"); });
    if (ruhig || box.classList.contains("film")) auf(); else spaeter(170, auf); // erst blendet die Frage aus
  }
  function filmEnde(zuTisch) {
    szene = null;
    zeigeTitel();
    spieler.zappelt = false;
    spieler.hoch = spieler.dreh = 0;
    zieheBuehne(() => {
      box.classList.remove("film");
      unten.hidden = false;
      laufeZu(zuTisch, undefined, 800);
    });
  }

  // Nach dem 10. Tisch: Die Bühne bebt, unter dem Kandidaten geht ein Loch auf, und er landet in der Hölle.
  function stuerze() {
    rueck = (runde() + 1) * LEVEL;
    const lande = () => {
      betreteHoelle(true);
      geloest.clear();
      tisch = 0;
      spieler.x = STEHT;
      stelleKamera();
      spieler.dreh = 0;
      film("landung", { von: ruhig ? 0 : 520 });
      spaeter(ruhig ? 0 : 430, () => {
        spieler.zappelt = false;
        beben = 16;
        staub = uhr;
        szene.musik = true;
        spieleMusik();
        Ton.spiele("aufschlag");
        zeigeTitel("Willkommen\nin der Hölle", "Jetzt gibt es 6 Antworten. Ein einziger Fehler, und du wirst gefressen.");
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
    fehlerZeit = uhr;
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
      stelleKamera();
      zeigeWand("krone");
      film("heimkehr", { von: ruhig ? 0 : 420 });
      laune = "froh";
      Ton.spiele("jubel");
      konfetti();
      zeigeTitel("Du hast Satan\nbesiegt", `Zurück im Studio. Runde\u00a0${rueck / LEVEL + 1} beginnt wieder bei Level\u00a01, mit weniger Zeit.`);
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
    fehlerZeit = uhr;
    zeigt = { farbe: fehler >= FEHLER ? "#e3203a" : Studio.nachts.matches ? "#ffb300" : "#ffdd00", zeit: uhr }; // im Dunkeln steht der Prüfer vor einer gelben Tafel
    zeigeWand("kreuz", { farbe: "schlecht" });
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
    machPlatz(() => {
      tafel.classList.add("daneben");
      loesung.replaceChildren(el("h3", raus ? "raus" : "", titel), el("p", "", fest(frage.warum)), b);
    });
    ansage.textContent = `${titel}. Richtig ist: ${frage.richtig}. ${frage.warum}`;
    b.focus({ preventScroll: true });
  }

  function rundeGeschafft() {
    zustand = "runde";
    zeigeWand("krone");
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
    gast = null;
    szene = hoelle ? { art: verschlungen ? "satt" : "ruhe", zeit: uhr } : null;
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
    if (rekord) jubel = uhr;
    zeigt = null;
    zeigeWand(hoelle ? null : rekord ? "krone" : null);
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
    const endstand = el("p", "show-endstand", zahl(punkte));
    zaehleAuf(endstand, punkte);
    ergebnis.replaceChildren(titel, endstand,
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
    zieheBuehne(() => {
      treffen.hidden = true;
      box.classList.remove("film");
      zeigeBereich("ergebnis");
      zeigeLeiste();
    });
    ergebnis.scrollTop = 0;
    titel.focus({ preventScroll: true });
  }

  /* ---------- Anzeige ---------- */
  let angezeigt = 0;    // so viele Punkte stehen gerade da, sie zählen hoch
  let zaehlt = 0;       // ab dieser Spielzeit geht es mit dem Hochzählen los
  function zeigeLeiste() {
    const bereit = zustand === "bereit";
    if (ruhig || zustand === "ende") angezeigt = punkte;
    if (bereit) {
      punkteText.textContent = "Rekord: " + zahl(hole(REKORD) || 0);
      serieText.textContent = "Ausgelost: " + figur.name;
    } else {
      punkteText.textContent = zahl(angezeigt) + " Punkte";
      serieText.textContent = testlauf ? `Testlauf, Serie ${serie}` : serie ? `Serie ${serie}, +${prozent((faktor() - 1) * 100)} Bonus` : "Noch keine Serie";
    }
    karten.hidden = bereit || hoelle;
    leben.hidden = !hoelle || tisch !== LEVEL - 1 || zustand === "ende" || zustand === "szene";
    [...leben.children].forEach((k, i) => { k.className = i < FRAGEN_SATAN - amTisch ? "" : "aus"; });
    leben.setAttribute("aria-label", `Satan hat noch ${FRAGEN_SATAN - amTisch} von ${FRAGEN_SATAN} Leben`);
    [...karten.children].forEach((k, i) => { k.className = i >= fehler ? "" : i === FEHLER - 1 ? "rot" : "gelb"; });
    karten.setAttribute("aria-label", `${fehler} von ${FEHLER} Verwarnungen`);
    // Zehn Kästchen: abgehakt, gerade dran, noch offen
    const ab = tisch - (tisch % LEVEL);
    wegleiste.hidden = bereit || zustand === "ende";
    wegleiste.setAttribute("aria-label", `Level ${levelVon(tisch)} von ${hoelle ? 2 * LEVEL : LEVEL}`);
    [...wegleiste.children].forEach((k, i) => {
      k.textContent = levelVon(ab + i);
      k.className = geloest.has(ab + i) ? "ja" : ab + i === tisch ? "jetzt" : "";
    });
    pauseKnopf.hidden = bereit || zustand === "ende";
    start.hidden = !bereit;
  }
  function zaehleHoch(dt) {
    if (angezeigt === punkte || uhr < zaehlt) return;
    const fehlt = punkte - angezeigt;
    angezeigt = Math.abs(fehlt) < 2 ? punkte : angezeigt + Math.ceil(fehlt * (1 - Math.exp(-dt / 130)));
    punkteText.textContent = zahl(angezeigt) + " Punkte";
  }

  // Im Ergebnis zählen die Punkte einmal von null hoch.
  function zaehleAuf(feld, bis) {
    if (ruhig || bis < 10) return;
    const beginn = performance.now();
    const bild = (jetzt) => {
      const t = klemme((jetzt - beginn) / 850);
      feld.textContent = zahl(bis * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(bild);
    };
    requestAnimationFrame(bild);
  }

  // Die Punkte springen beim Kandidaten auf und fliegen dann nach oben in den Punktestand.
  function lassFliegen(text) {
    zaehlt = uhr + (ruhig ? 0 : hoelle ? 1180 : 880);
    if (ruhig || !punkteText.animate) return;
    const plus = el("strong", "show-plus", text);
    box.append(plus);
    const b = box.getBoundingClientRect(), c = canvas.getBoundingClientRect(), z = punkteText.getBoundingClientRect(), e = c.width / breite;
    const frei = wegleiste.offsetHeight + (blitz ? 2.45 * plus.offsetHeight : 30); // unter den Kästchen und dem Band „Blitzschnell!“
    const x = c.left - b.left + (breite / 2 + spieler.x - kamera) * e, y = c.top - b.top + Math.min(c.height - 24, Math.max(frei, (88 - oben) * e));
    plus.style.left = x + "px";
    plus.style.top = y + "px";
    const an = (dx, dy, g) => `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(${g})`;
    plus.animate([
      { transform: an(0, 14, 0.3), opacity: 0 }, { transform: an(0, -4, 1.3), opacity: 1, offset: 0.14 }, { transform: an(0, 0, 1), opacity: 1, offset: 0.24 },
      { transform: an(0, -8, 1), opacity: 1, offset: 0.58, easing: "cubic-bezier(0.6, 0, 0.9, 0.5)" }, { transform: an(z.left - b.left + z.width / 2 - x, z.top - b.top + z.height / 2 - y, 0.5), opacity: 0.5 }
    ], { duration: 980, delay: hoelle ? 300 : 0, easing: "ease-out", fill: "backwards" }).onfinish = () => { // in der Hölle erst der Einschlag, dann die Punkte
      plus.remove();
      punkteText.animate([{ transform: "none" }, { transform: "scale(1.18)" }, { transform: "none" }], { duration: 340, easing: "ease-out" });
    };
    setTimeout(() => plus.remove(), 2000); // falls die Animation abgebrochen wird
  }

  // Zwischen zwei Fragen steht unten, wohin es geht. Die Levelzahl rollt wie ein Zählwerk von der alten zur neuen.
  let zuletztLevel = 0;
  const blendeEin = () => { if (!ruhig) naechstes.animate?.([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: 130, easing: "ease-out", fill: "backwards" }); }; // erst wenn die Frage weg ist
  function rolleLevel(level, davor, danach, dauer) {
    const liste = [];
    for (let l = zuletztLevel || level; l !== level; l += Math.sign(level - l)) liste.push(l);
    liste.push(level);
    zuletztLevel = level;
    const rolle = el("span", "show-rolle"), band = el("span");
    band.append(...liste.map((l) => el("b", "", String(l))));
    rolle.append(band);
    naechstes.replaceChildren(el("span", "show-davor", davor), rolle, el("span", "", danach));
    blendeEin();
    const ziel = `translateY(${-100 * (liste.length - 1) / liste.length}%)`;
    band.style.transform = ziel;
    if (dauer && liste.length > 1 && band.animate) band.animate([{ transform: "none" }, { transform: ziel }], { duration: dauer * 0.75, delay: dauer * 0.12, easing: "cubic-bezier(0.65, 0, 0.25, 1)", fill: "backwards" });
  }
  // Braucht der untere Teil mehr oder weniger Platz, gibt die Bühne ihn weich her, statt zu springen.
  function machPlatz(tun) {
    const vorher = unten.offsetHeight;
    tun();
    const nachher = unten.offsetHeight;
    if (ruhig || !vorher || Math.abs(vorher - nachher) < 2 || !unten.animate) return;
    box.classList.add("rueckt");
    const film = unten.animate([{ height: vorher + "px" }, { height: nachher + "px" }], { duration: 300, easing: "cubic-bezier(0.3, 0, 0.15, 1)" });
    film.onfinish = film.oncancel = () => box.classList.remove("rueckt");
  }
  // Ändert tun() die Größe der Bühne, zieht sie sich weich von der alten auf die neue Fläche. knopf: Höhe des Startknopfs, der unten auf der Bühne lag
  let zug = null;
  function zieheBuehne(tun, knopf = 0) {
    const alt = buehne.getBoundingClientRect();
    zug?.cancel();
    zug = null;
    box.classList.remove("zieht");
    tun();
    const neu = buehne.getBoundingClientRect(), mass = getComputedStyle(buehne);
    const fehlt = { marginTop: alt.top - neu.top, marginRight: neu.right - alt.right, marginBottom: neu.bottom - alt.bottom + knopf, marginLeft: alt.left - neu.left };
    if (ruhig || !buehne.animate || !Object.values(fehlt).some((px) => Math.abs(px) > 2)) return;
    const von = {}, bis = {};
    for (const seite in fehlt) { const px = parseFloat(mass[seite]) || 0; bis[seite] = px + "px"; von[seite] = px + fehlt[seite] + "px"; }
    box.classList.add("zieht"); // die Bühne liegt so lange über Frage und Ergebnis
    zug = buehne.animate([von, bis], { duration: 460, easing: "cubic-bezier(0.45, 0, 0.15, 1)" });
    zug.onfinish = () => box.classList.remove("zieht");
  }
  const sage = (gross, klein) => { naechstes.replaceChildren(el("strong", "", gross), el("span", "", klein)); blendeEin(); };

  function zeigeZeit() {
    const s = Math.max(0, Math.ceil(rest)), anteil = Math.max(0, rest / gesamt);
    if (sekunden.textContent !== String(s)) {
      sekunden.textContent = s;
      if (zustand === "antwort" && s > 0 && s <= 5) { Ton.spiele("uhr"); zeigeWand(s, { farbe: s <= 3 ? "schlecht" : "zeichen" }); }
      if (zustand === "antwort" && s <= 7) spieleMusik();
    }
    balken.firstChild.style.transform = `scaleX(${1 - anteil})`; // deckt von rechts zu, was schon um ist
    balken.lastChild.style.transform = `translateX(${(anteil - 1) * 100}%)`;
    karte.classList.toggle("knapp", rest <= 5);
    karte.classList.toggle("schnell", gesamt - rest < BLITZ_ZEIT); // jetzt gibt es noch den Blitzbonus
  }

  /* ---------- Bewegung ---------- */
  const ABSTAND = 360;   // von Tisch zu Tisch, in Bühneneinheiten
  const STEHT = -128;    // so weit links vom Tisch steht der Kandidat
  const BLICK = 68;      // die Kamera schaut zwischen Kandidat und Prüfer
  const RENNT = 0.34;    // volles Tempo in Bühneneinheiten je Millisekunde
  const ANLAUF = 0.2, BREMSEN = 0.26; // Anteil der Laufzeit
  let spieler, weg, geloest;
  let kamera, kameraTempo = 0;
  let naehe = 1;         // über 1: Die Kamera ist näher dran, z. B. beim Nachdenken
  let aus = 0;           // 0 = Licht an, 1 = Licht aus
  let volkFroh = 0, volkSchreck = 0; // Publikum: 0 = schaut zu, 1 = klatscht, 2 = tobt
  let laune = "neutral"; // neutral, froh, streng
  let zeigt = null;      // Karte in der Hand des Prüfers
  let jubel = -9999;
  let seitFrage = -9999;
  let schnipsel = [];    // Konfetti
  let staubKorn = [];    // was die Schuhe aufwirbeln
  let amt = {};          // Haltung der Prüfer, die gerade zu sehen sind
  let bildNr = 0;
  let sichtbar = false;  // ist die Bühne im Bild?
  const { klemme, misch, sanft, zufall } = Studio;
  const naeher = (alt, ziel, ms, dt) => alt + (ziel - alt) * (1 - Math.exp(-dt / ms));

  // Zeichen aus Kästchen an der Wand: Level, Haken, Kreuz, Countdown. Beim Wechsel klappen die Kästchen um.
  let wandbild = { art: null }, davorBild = { art: null }, wandZeit = -9999;
  function zeigeWand(art, { farbe = "zeichen", x, spiegel = false } = {}) {
    if (hoelle && art !== null) return;
    if (wandbild.art !== null) davorBild = wandbild;
    wandbild = { art, farbe, spiegel, fest: x, daheim: tisch * ABSTAND + STEHT };
    wandZeit = uhr;
  }
  // In die Mitte, wenn über der Tafel Platz ist, sonst über den Kandidaten
  function haengeAuf(bild) {
    const frei = 6 - decke, mitte = klemme((frei - 96) / 26);
    return { ...bild, x: bild.fest ?? bild.daheim + misch(-26, BLICK, mitte), y: misch(Math.max(decke + 6, 4), decke + (frei - 90) / 2, mitte) };
  }
  const stelleKamera = () => { kamera = spieler.x + BLICK; kameraTempo = 0; };

  // Anlaufen, rennen, abbremsen: t läuft von 0 bis 1, zurück kommt der Anteil der Strecke.
  function laufkurve(t) {
    const v = 1 / (1 - (ANLAUF + BREMSEN) / 2);
    return t < ANLAUF ? v * t * t / (2 * ANLAUF) : t > 1 - BREMSEN ? 1 - v * (1 - t) ** 2 / (2 * BREMSEN) : v * (t - ANLAUF / 2);
  }

  function takt(jetzt) {
    if (!laeuft) return;
    const dt = Math.min(jetzt - letzterTakt, 100);
    letzterTakt = jetzt;
    uhr += dt;
    const faellig = aufgaben.filter((a) => uhr >= a.zeit);
    aufgaben = aufgaben.filter((a) => uhr < a.zeit);
    faellig.forEach((a) => a.tun());
    bewege(dt);
    if (zustand === "antwort") {
      rest -= dt / 1000;
      zeigeZeit();
      if (rest <= 0) pruefe(null);
    }
    zaehleHoch(dt);
    // Beim Nachdenken reicht jedes zweite Bild, das spart Akku.
    if (zustand !== "antwort" || rest < 5.2 || ++bildNr % 2) male();
    requestAnimationFrame(takt);
  }

  // Vor dem Start ist im Studio schon Leben, aber nur, solange man es sieht. Der Kandidat kommt herein und winkt.
  let wartet = false;
  const ruht = () => laeuft || ruhig || zustand !== "bereit" || !sichtbar || document.hidden;
  function warte() {
    if (wartet || ruht()) return;
    wartet = true;
    letzterTakt = performance.now();
    requestAnimationFrame(warteTakt);
  }
  function warteTakt(jetzt) {
    if (ruht()) { wartet = false; return; }
    requestAnimationFrame(warteTakt);
    if (document.querySelector(".flug")) { letzterTakt = jetzt; return; } // der Flug ins Spiel ist noch nicht gelandet
    if (jetzt - letzterTakt < 24) return;
    const dt = Math.min(jetzt - letzterTakt, 100);
    letzterTakt = jetzt;
    uhr += dt;
    if (!spieler.begruesst) { spieler.begruesst = uhr; if (spieler.x < STEHT - 1) weg = { von: spieler.x, bis: STEHT, zeit: 0, dauer: 1250, danach: () => {} }; }
    const t = (uhr - spieler.begruesst - 1500) % 9000;
    if (t > 0 && Math.floor(t / 3000) !== Math.floor((t - dt) / 3000)) zeigeWand([null, "frage", "haken"][Math.floor(t / 3000)]);
    bewege(dt);
    male();
  }

  function bewege(dt) {
    let schub = 0; // 1 = läuft an, -1 = bremst
    if (weg) {
      weg.zeit += dt;
      const t = Math.min(1, weg.zeit / weg.dauer);
      const x = weg.von + (weg.bis - weg.von) * laufkurve(t);
      const weit = Math.abs(x - spieler.x), beine = Math.floor(spieler.phase * 2);
      schub = t < ANLAUF ? 1 : t > 1 - BREMSEN ? -1 : 0;
      spieler.tempo = Math.min(1, weit / Math.max(dt, 1) / RENNT);
      spieler.phase += Math.min(weit / Studio.schrittlaenge(spieler.tempo), dt * 0.0036);
      if (Math.floor(spieler.phase * 2) !== beine && !spieler.hoch) {
        if (laeuft) Ton.spiele("schritt");
        wirbleAuf(schub < 0 ? 4 : 2);
      }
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
        spieler.auftritt = false;
        (danach || stelleFrage)();
      }
    }
    if (gast) bewegeGast(dt);
    bewegeKamera(dt);
    beben = beben > 0.2 ? beben * Math.exp(-dt / 260) : 0;
    if (szene) spieleSzene(dt);
    bewegeKandidat(dt, schub);
    bewegePruefer(dt);
    bewegeLicht(dt);
    bewegeSchnipsel(dt);
    const ziel = zoomZiel();
    if (Math.abs(zoom - ziel) > 0.002) { zoom += (ziel - zoom) * (1 - Math.exp(-dt / 180)); stelleSicht(); }
  }

  // Die Kamera hängt an einer weichen Feder. Beim Rennen schaut sie etwas voraus, beim Nachdenken geht sie langsam näher heran.
  function bewegeKamera(dt) {
    const daheim = zustand === "bereit" ? STEHT + BLICK : spieler.auftritt ? tisch * ABSTAND + STEHT + BLICK : null;
    const ziel = daheim ?? spieler.x + (spieler.richtung > 0 ? BLICK + (szene?.zoom ? 95 : 0) : -30) + spieler.tempo * spieler.richtung * 30;
    const w = 1 / 85, d = kamera - ziel, e = Math.exp(-w * dt), k = kameraTempo + w * d;
    kamera = ziel + (d + k * dt) * e;
    kameraTempo = (kameraTempo - w * k * dt) * e;
    const eng = zustand === "antwort" ? 0.045 * (1 - rest / gesamt) + (rest <= 5 ? 0.016 * Math.exp(-(1 - (rest % 1)) * 5) : 0) : zustand === "richtig" && uhr - jubel < 260 ? 0.07 : laune === "streng" && zeigt && uhr - zeigt.zeit < 700 ? 0.05 : 0;
    naehe = ruhig || szene ? 1 : naeher(naehe, 1 + eng, zustand === "antwort" ? 60 : uhr - jubel < 260 ? 60 : 240, dt);
  }

  /* Freudensprünge. Gibt Höhe, Drehung und Stauchung zurück. Bei einer blitzschnellen Antwort gibt es einen Salto. */
  function hopser() {
    const t = uhr - jubel;
    if (laune !== "froh" || ruhig || szene || t > 3000) return null;
    const folge = blitz && zustand !== "ende" ? [[130, 660, 62, 1], [150, 330, 17, 0], [110, 300, 11, 0]] : [[90, 400, 27, 0], [80, 320, 15, 0]]; // [in die Knie, in der Luft, Höhe, Umdrehungen]
    let ab = 0;
    for (const [knie, luft, hoch, rund] of folge) {
      if (t < ab + knie) return { hoch: 0, dreh: 0, dehnt: -0.09 * Math.sin(Math.PI * (t - ab) / knie), hocke: 11 * Math.sin(Math.PI * (t - ab) / knie) };
      ab += knie;
      if (t < ab + luft) { const u = (t - ab) / luft; return { hoch: hoch * 4 * u * (1 - u), dreh: rund * Math.PI * 2 * sanft(u), dehnt: 0.07 * (1 - 2 * u) ** 2, hocke: rund ? 9 * Math.sin(Math.PI * u) : 0 }; }
      ab += luft;
    }
    const t2 = t - ab;
    return { hoch: 0, dreh: 0, dehnt: t2 < 160 ? -0.07 * Math.sin(Math.PI * t2 / 160) : 0, hocke: 0 };
  }
  function bewegeKandidat(dt, schub) {
    const art = szene?.art, seit = szene ? uhr - szene.zeit : 0;
    const name = art ? { beben: "bangt", loch: "bangt", sturz: "zappelt", schacht: "faellt", fressen: "zappelt", heimkehr: "jubelt", landung: seit > 380 && seit < 1000 ? "kniet" : seit <= 380 ? "faellt" : "steht", satansfall: szene.strahl ? "jubelt" : "steht" }[art] || "steht"
      : laune === "froh" ? (hoelle && uhr - jubel < 420 ? "wirft" : "jubelt")
      : laune === "streng" ? (uhr - fehlerZeit < 240 ? "schreckt" : "traurig")
      : zustand === "antwort" ? (rest <= 5 ? "bangt" : gesamt - rest > 1.3 ? "denkt" : "steht")
      : zustand === "bereit" && !weg && (uhr - spieler.begruesst - 1300) % 9000 < 1700 && uhr - spieler.begruesst > 1300 ? "winkt" : "steht";
    spieler.sprung = hopser();
    const h = Studio.bewege(spieler.haltung, dt, { name, uhr: ruhig ? 0 : uhr, tempo: spieler.zappelt ? 0 : spieler.tempo, phase: spieler.phase, schub, flott: name === "schreckt" || name === "wirft" || spieler.sprung ? 45 : 90, extra: spieler.sprung?.hocke ? { hocke: spieler.sprung.hocke } : undefined });
    h.dehnt = spieler.sprung?.dehnt || (art === "landung" && seit > 420 && seit < 640 ? -0.2 * Math.sin(Math.PI * (seit - 420) / 220) : 0);
    spieler.schwung = naeher(spieler.schwung, spieler.zappelt ? Math.sin(uhr / 70) : spieler.tempo * (0.8 + 0.35 * Math.sin(spieler.phase * Math.PI * 4)) + 0.08 * Math.sin(uhr / 700), 70, dt);
  }
  let fehlerZeit = -9999;

  // Prüfer: Hände, Blick und Kopf gehen weich in die nächste Haltung über.
  const RUHT = { lx: -25, ly: 63, rx: 25, ry: 63, blick: 0, hoch: 0, neigt: 0, nickt: 0, schuettelt: 0 };
  const sichtbareTische = () => { const l = []; for (let nr = Math.max(0, Math.floor((kamera - breite / 2 - 100) / ABSTAND)); nr <= Math.ceil((kamera + breite / 2 + 100) / ABSTAND); nr++) if (Math.abs(nr * ABSTAND - kamera) < breite / 2 + 100) l.push(nr); return l; };
  function bewegePruefer(dt) {
    if (hoelle) return;
    const da = sichtbareTische();
    for (const nr in amt) if (!da.includes(Number(nr))) delete amt[nr];
    da.forEach((nr) => {
      const neu = !amt[nr], a = amt[nr] ||= { ...RUHT }, z = { ...RUHT, blick: klemme((spieler.x - nr * ABSTAND) / 90, -1, 1) };
      let ms = 85;
      if (nr === tisch && zustand !== "weg" && zustand !== "bereit") {
        const sagt = uhr - seitFrage;
        if (zustand === "frage") { // hebt den Finger, dann erklärt die Hand mit
          if (sagt < 850) Object.assign(z, { rx: 37, ry: 9, neigt: 0.03 }); else Object.assign(z, { rx: 37 + 5 * Math.sin(uhr / 230), ry: 38 + 4 * Math.sin(uhr / 150), neigt: 0.02 * Math.sin(uhr / 400) });
          a.haelt = sagt < 1000 ? "finger" : null;
        } else if (zustand === "antwort") { // schreibt mit und schaut ab und zu hoch
          const schaut = Math.sin(uhr / 1500 + nr) > 0.1;
          a.haelt = "stift";
          if (rest <= 5) Object.assign(z, { rx: 31, ry: 59 - 5 * Math.max(0, Math.sin(uhr / 62)) }); // trommelt mit dem Stift
          else Object.assign(z, { rx: 10 + 5 * Math.sin(uhr / 260) + 1.4 * Math.sin(uhr / 45), ry: 62 + Math.sin(uhr / 52), hoch: schaut ? 0 : 0.95, blick: schaut ? z.blick : 0.1, neigt: schaut ? 0 : 0.03 });
        } else if (laune === "froh") {
          const t = uhr - jubel;
          z.nickt = Math.sin(t / 75) * 2.6 * Math.max(0, 1 - t / 900);
          if (blitz && t < 1900) { const k = 5 + 6 * Math.abs(Math.sin(uhr / 85)); Object.assign(z, { lx: -k, ly: 45, rx: k, ry: 45 }); a.haelt = null; ms = 30; } else { Object.assign(z, { rx: 39, ry: 30 }); a.haelt = "daumen"; }
        } else if (zeigt) {
          const t = uhr - zeigt.zeit;
          Object.assign(z, { rx: 50, ry: 9, neigt: 0.035 });
          z.schuettelt = Math.sin(t / 65) * 3 * Math.max(0, 1 - t / 850);
          a.haelt = "karte";
          a.farbe = zeigt.farbe;
          ms = 60;
        }
      } else if (Math.abs(a.ry - RUHT.ry) < 6) a.haelt = null;
      if (neu || ruhig) Object.assign(a, z); else for (const k in RUHT) a[k] = naeher(a[k], z[k], k === "schuettelt" || k === "nickt" ? 25 : ms, dt);
    });
  }

  function bewegeLicht(dt) {
    const platz = Studio.rest(kamera / ABSTAND, LEVEL), finale = sanft((platz - 8.2) / 0.45) * (1 - sanft((platz - 9.15) / 0.4)); // am 10. Tisch
    const flackert = szene?.art === "beben" ? (Math.sin(uhr / 37) * Math.sin(uhr / 23) > 0.1 ? 1 : 0.15) : szene && ["loch", "sturz"].includes(szene.art) ? 1 : 0;
    const ziel = hoelle ? 0 : Math.max(finale, flackert, laune === "streng" && zeigt ? 1 : 0);
    aus = ruhig ? ziel : naeher(aus, ziel, flackert ? 25 : ziel > aus ? 75 : 190, dt);
    const seit = uhr - jubel;
    volkFroh = naeher(volkFroh, laune !== "froh" && !szene ? 0 : szene?.art === "heimkehr" ? 2 : seit < (blitz || zustand === "ende" || zustand === "runde" ? 2100 : 1250) ? (blitz || zustand === "ende" || zustand === "runde" ? 2 : 1) : 0, 130, dt);
    volkSchreck = naeher(volkSchreck, laune === "streng" || flackert ? 1 : 0, 160, dt);
  }

  const GRUBE = 150;     // so weit rechts vom Tisch liegt in der Hölle das Lavaloch
  function spieleSzene(dt) {
    const t = uhr - szene.zeit;
    if (szene.art === "beben") beben = Math.max(beben, 1 + t / 260);
    if (szene.art === "sturz") { spieler.hoch = -(Math.max(0, t - 260) ** 2) * 0.0014; spieler.dreh = Math.max(0, t - 260) * 0.0012; }
    if (szene.art === "schacht") { spieler.hoch = 0; spieler.dreh = Math.sin(uhr / 260) * 0.7 + t * 0.0006; }
    if (szene.art === "landung") { spieler.hoch = szene.von * Math.max(0, 1 - (t / 430) ** 2); spieler.dreh = szene.von ? Math.max(0, 1 - t / 400) * 0.5 : 0; }
    if (szene.art === "heimkehr") spieler.hoch = szene.von * Math.max(0, 1 - t / 900) ** 1.6;
    if (szene.art === "satansfall") {
      glut = Math.max(0.12, 1 - Math.max(0, t - 1200) / 1500);
      if (szene.strahl) { const u = uhr - szene.strahl; spieler.hoch = Math.max(0, u - 350) ** 2 * 0.00026; spieler.zappelt = false; laune = "froh"; }
    }
  }

  /* Konfetti: fliegt schnell los, wird von der Luft gebremst, trudelt zu Boden und bleibt kurz liegen. */
  const wurf = (x, y, vx, vy) => schnipsel.push({ x, y, vx, vy, dreh: Math.random() * 7, kipp: Math.random() * 7, breit: 4 + Math.random() * 4.5, farbe: KONFETTI[Math.floor(Math.random() * KONFETTI.length)], boden: BODEN - 6 + Math.random() * 40, liegt: 0 });
  // Zwei Kanonen links und rechts, für blitzschnelle Antworten. Je höher die Bühne, desto höher fliegt es.
  function kanonen() {
    if (ruhig) return;
    const kraft = klemme((HOCH - oben) / 330, 1, 2.1);
    for (let i = 0; i < 84; i++) { const k = i % 2 ? 1 : -1, w = 0.35 + Math.random() * 0.75, v = (1 + Math.random() * 1.35) * kraft; wurf(kamera + k * (breite / 2 + 6), HOCH - 14, -k * Math.sin(w) * v, -Math.cos(w) * v); }
  }
  // Für Rekorde und geschaffte Runden regnet es zusätzlich von oben.
  function konfetti() {
    if (ruhig) return;
    kanonen();
    for (let i = 0; i < 90; i++) wurf(kamera + (Math.random() - 0.5) * breite, oben - 10 - Math.random() * 330, 0, 0.9);
  }
  function bewegeSchnipsel(dt) {
    if (!schnipsel.length) return;
    const luft = Math.exp(-dt / 185);
    schnipsel.forEach((k) => {
      if (k.liegt) { k.liegt += dt; return; }
      k.vx *= luft; k.vy = k.vy * luft + 0.00068 * dt;
      k.x += k.vx * dt + Math.sin(uhr / 210 + k.dreh) * 0.026 * dt; k.y += k.vy * dt;
      k.dreh += dt * 0.004; k.kipp += dt * 0.011;
      if (k.y > k.boden && k.vy > 0) k.liegt = 1;
    });
    schnipsel = schnipsel.filter((k) => k.liegt < 1900);
  }
  function wirbleAuf(n) {
    if (ruhig) return;
    for (let i = 0; i < n; i++) staubKorn.push({ x: spieler.x - spieler.richtung * (4 + Math.random() * 10), vx: -spieler.richtung * (0.02 + Math.random() * 0.06), vy: -0.05 - Math.random() * 0.07, g: 3 + Math.random() * 3, zeit: uhr });
  }

  /* ---------- Zeichnen ---------- */
  const s = canvas.getContext("2d");
  const HOCH = 300;      // Höhe der Szene in Bühneneinheiten
  const BODEN = Studio.BODEN;
  let breite = 1;        // sichtbare Breite in Bühneneinheiten
  let oben = 0;          // oberer Rand, negativ bei hohen Bühnen
  let decke = 0;         // darunter hängen die Scheinwerfer
  const BALKEN = 60;     // Höhe des Startknopfs in Pixeln, wie .show-los in quizshow.css
  let rand = 0;          // Platz unter der Szene, vor dem Start für den Knopf

  const blinzelt = (nr) => !ruhig && (uhr + nr * 1370) % 4100 < 130;
  const redet = () => 0.2 + 0.8 * Math.abs(Math.sin(uhr / 88) * Math.sin(uhr / 37));

  function malePruefer(nr) {
    const a = amt[nr] || RUHT, level = levelVon(nr), dran = nr === tisch && zustand !== "weg", seit = uhr - jubel;
    const stimmung = dran && zustand !== "bereit" ? laune : "neutral";
    s.save();
    s.translate(nr * ABSTAND, 0);
    Studio.stand(level, {
      uhr: ruhig ? 0 : uhr, tobt: volkFroh > 0.5, ohne: gast?.nr === nr, stimmung, zu: blinzelt(nr),
      mund: dran && zustand === "frage" && !ruhig ? redet() : 0, atmet: ruhig ? 0 : Math.sin(uhr / 900 + nr) * 0.8,
      ...a, links: [a.lx, a.ly], rechts: [a.rx, a.ry],
      gewendet: !geloest.has(nr) ? 0 : nr === tisch && !ruhig ? klemme((seit - 60) / 560) : 1,
      wackelt: geloest.has(nr) && nr === tisch && !ruhig && seit > 60 && seit < 420 ? Math.sin((seit - 60) / 57) * (1 - (seit - 60) / 360) : 0
    });
    s.restore();
  }

  function maleKandidat(x = spieler.x, y = BODEN + 24) {
    if (!spieler.da) return;
    const { sprung, zappelt } = spieler, flug = spieler.hoch + (sprung?.hoch || 0);
    const bangt = zustand === "antwort" && rest <= 5;
    Studio.figur(figur, spieler.haltung, {
      x: x + (zappelt && !spieler.hoch ? Math.sin(uhr / 21) * 1.8 : 0), y, uhr, richtung: spieler.richtung, flug, dreh: spieler.dreh + (sprung?.dreh || 0), schwung: ruhig ? 0 : spieler.schwung,
      stimmung: zappelt || laune === "streng" || bangt ? "traurig" : laune, mund: zappelt ? 0.9 : laune === "streng" && uhr - fehlerZeit < 260 ? 0.6 : 0,
      blick: zustand === "antwort" && !bangt && gesamt - rest > 1.3 ? 0.6 : 1, hoch: laune === "streng" ? 0.8 : zustand === "antwort" && !bangt && gesamt - rest > 1.3 && Math.sin(uhr / 900) > -0.4 ? -0.9 : 0,
      zu: !zappelt && blinzelt(20), schwitzt: bangt ? klemme(5.4 - rest) : 0, schattig: spieler.hoch >= 0 && szene?.art !== "schacht"
    });
  }

  // Der Prüfer oder Dämon, der gerade unterwegs ist
  function maleGast() {
    if (!gast) return;
    const { x, phase, tempo, richtung, nr } = gast;
    const mund = zustand === "treffen" && !ruhig && Math.sin(uhr / 900) > -0.3 ? redet() : 0;
    if (hoelle) { Hoelle.maleWanderer(s, ruhig ? 0 : uhr, nr, x, BODEN + 26, { phase: phase * Math.PI * 2, tempo, richtung, auf: mund }); return Studio.setze(s); }
    gast.haltung ||= Studio.neueHaltung();
    Studio.figur(Studio.zuFuss(PRUEFER[levelVon(nr) - 1]), gast.haltung, { x, richtung, mund, zu: blinzelt(nr), uhr });
  }

  // Zackenstern, der kurz hinter etwas aufblitzt. ringe: [außen, innen, Farbe]
  function maleStern(x, y, g, dreh, ringe) {
    s.save();
    s.translate(x, y);
    s.rotate(dreh);
    ringe.forEach(([aussen, innen, farbe]) => {
      s.fillStyle = farbe;
      s.beginPath();
      for (let i = 0; i < 24; i++) { const w = (i / 24) * Math.PI * 2, r = (i % 2 ? innen : aussen * (0.82 + 0.18 * zufall(i + 3))) * g; s.lineTo(Math.cos(w) * r, Math.sin(w) * r); }
      s.fill();
    });
    s.restore();
  }

  // Kritischer Treffer: heller Zackenstern am Dämon, Druckwelle und Funken, die herausspritzen. t: Millisekunden seit dem Einschlag
  function maleKritisch(x, y, t) {
    if (t < 0 || t > 950) return;
    if (t < 420) { s.globalAlpha = Math.min(1, (420 - t) / 220); maleStern(x, y, ruhig ? 1 : Math.min(1, 0.35 + t / 110), 0.2 + (ruhig ? 0 : t / 1600), [[104, 52, "#ff7a1f"], [80, 38, "#ffdd00"], [50, 24, "#ffffff"]]); }
    if (ruhig) { s.globalAlpha = 1; return; }
    const u = t / 950;
    s.globalAlpha = (1 - u) * 0.8;
    s.strokeStyle = "#ffe9a8";
    s.lineWidth = 9 * (1 - u) + 1;
    s.beginPath(); s.arc(x, y, 30 + 190 * (1 - (1 - u) ** 3), 0, Math.PI * 2); s.stroke();
    s.globalAlpha = 1 - u * u;
    for (let i = 0; i < 28; i++) { // Funken als kleine Kästchen
      const w = i * 2.4, tempo = 90 + (i * 47) % 150, sek = t / 1000, g = 7 * (1 - u) + 1.5;
      s.save();
      s.translate(x + Math.cos(w) * tempo * sek * 1.5, y + Math.sin(w) * tempo * sek * 1.3 - 70 * sek + 260 * sek * sek);
      s.rotate(w + t / 160);
      s.fillStyle = i % 3 ? "#ffdd00" : "#ffffff";
      s.fillRect(-g / 2, -g / 2, g, g);
      s.restore();
    }
    s.globalAlpha = 1;
  }

  // Was die Schuhe aufwirbeln und die Wolke nach einem Aufprall
  function maleStaub(farbe, x = spieler.x) {
    staubKorn = staubKorn.filter((k) => uhr - k.zeit < 380);
    s.fillStyle = farbe;
    staubKorn.forEach((k) => { const t = uhr - k.zeit, g = k.g * (1 - t / 380); s.globalAlpha = 0.9; s.fillRect(k.x + k.vx * t - g / 2, BODEN + 22 + k.vy * t + 0.0003 * t * t - g / 2, g, g); });
    const t = (uhr - staub) / 760;
    if (t >= 0 && t < 1) for (let i = 0; i < 26; i++) {
      const k = i % 2 ? 1 : -1, weit = 14 + zufall(i) * 120, g = (5 + zufall(i + 5) * 9) * (1 - t);
      s.globalAlpha = 1 - t * t;
      s.fillRect(x + k * weit * (1 - (1 - t) ** 3) - g / 2, BODEN + 22 - Math.sin(Math.PI * Math.min(1, t * 1.3)) * (8 + zufall(i + 9) * 34) - g / 2, g, g);
    }
    s.globalAlpha = 1;
  }
  function maleSchnipsel() {
    schnipsel.forEach((k) => {
      s.save();
      s.translate(k.x, k.y);
      s.rotate(k.dreh);
      if (k.liegt) { s.globalAlpha = Math.min(1, (1900 - k.liegt) / 500); s.scale(1, 0.45); } else s.scale(1, Math.max(0.12, Math.abs(Math.cos(k.kipp))));
      s.fillStyle = k.farbe;
      s.fillRect(-k.breit / 2, -k.breit * 0.75, k.breit, k.breit * 1.5);
      s.restore();
    });
  }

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
      blick: klemme((spieler.x - nr * ABSTAND) / 90, -1, 1),
      wut: satan ? amTisch / FRAGEN_SATAN : dran && laune === "streng" ? 1 : 0.2,
      zu: blinzelt(nr)
    };
    const fort = geloest.has(nr) ? (dran ? klemme(t / 850) : 1) : 0;
    s.save();
    s.translate(nr * ABSTAND, 0);
    Hoelle.maleTisch(s, ruhig ? 0 : uhr, nr, levelVon(nr), {
      o, weg: fort,
      blitz: getroffen ? Math.max(0, 1 - t / (kritisch ? 520 : 260)) : 0,
      rueck: kritisch && !ruhig ? (Math.sin(t / 30) * 9 + 16) * (1 - t / 900) : getroffen && satan ? Math.sin(t / 38) * 7 * (1 - t / 900) : 0,
      statt: dran && szene?.art === "fressen" ? () => Hoelle.maleRiese(s, uhr, nr, uhr - szene.zeit, KOERPER_MITTE, "koerper") : undefined,
      ohne: gast?.nr === nr || (dran && szene && (szene.art === "fressen" || szene.art === "satansfall"))
    });
    s.restore();
  }

  // Die ganze Szene in der Hölle, gezeichnet mit hoelle.js
  function maleHoelle() {
    const zeit = ruhig ? 0 : uhr;
    const welt = { breite, oben: oben - 14, unten: HOCH + rand + 14, kamera, glut, ruhig };
    Studio.licht(1); // dunkle Schatten
    Hoelle.maleHintergrund(s, zeit, welt);
    s.save();
    s.translate(breite / 2 - kamera, 0);
    const von = Math.max(0, Math.floor((kamera - breite / 2 - 130) / ABSTAND));
    const bis = Math.min(LEVEL - 1, Math.ceil((kamera + breite / 2 + 130) / ABSTAND));
    for (let nr = von; nr <= bis; nr++) {
      if (nr < LEVEL - 1) Hoelle.maleGrube(s, zeit, nr * ABSTAND + GRUBE, BODEN + 25);
      maleDaemonTisch(nr);
    }
    const art = szene?.art, t = szene ? uhr - szene.zeit : 0;
    const x = tisch * ABSTAND, mitte = 170 - 62 * daemon().groesse, seit = uhr - schuss - 220;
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
    Studio.setze(s);
    maleStaub("#a5564a", art === "satansfall" ? x + 130 : spieler.x);
    maleGast();
    maleKandidat();
    const wirft = (uhr - schuss) / 220;
    if (wirft >= 0 && wirft < 1) (blitz ? [-34, 26, 0] : [0]).forEach((d) => Hoelle.maleBlitz(s, zeit, spieler.x + 20, 160 + d, x, mitte + d * 0.3, wirft));
    if (blitz && zustand !== "ende") maleKritisch(x, mitte, seit);
    else if (seit > 0 && seit < 240 && zustand !== "ende") maleStern(x, mitte, 0.5 + seit / 400, 0.3, [[76, 36, "#ffdd00"], [46, 22, "#ffffff"]]);
    if (art === "fressen") { s.save(); s.translate(x, 0); Hoelle.maleRiese(s, uhr, tisch, t, KOERPER_MITTE, "kopf", figur.schuhe); s.restore(); }
    s.restore();
    Hoelle.maleVorne(s, zeit, { ...welt, tobt: art === "landung" || art === "fressen" || laune === "streng" ? 1 : 0 });
    Studio.setze(s);
  }

  // Zwei Scheinwerfer je Tisch: Der linke folgt dem Kandidaten und gibt ihn an den nächsten weiter, der rechte steht auf dem Pult.
  function scheinwerfer(tische, wie) {
    const y = Math.min(decke + 15, -18), wiegt = volkFroh * 13, an = szene?.art === "beben" && Math.sin(uhr / 37) * Math.sin(uhr / 23) > 0.05 ? 0.2 : 1; // beim Beben flackern sie
    tische.forEach((nr) => {
      const x0 = nr * ABSTAND, da = spieler.da && spieler.hoch >= 0, nah = da ? 1 - sanft((Math.abs(spieler.x - x0 - STEHT) - 130) / 130) : 0.5;
      const zx = da ? klemme(spieler.x + 8, x0 - 330, x0 - 20) : x0 + STEHT, streng = laune === "streng" && zeigt && nr === tisch;
      wie(x0 - 218, y, zx + Math.sin(uhr / 170 + nr) * wiegt, BODEN + 24, 72, nah * an, streng ? "#ff8a80" : undefined);
      wie(x0 + 84, y, x0 - 6 - Math.sin(uhr / 190 + nr) * wiegt, BODEN + 18, 96, (streng ? 0.12 : nr === tisch ? 0.85 : 0.4) * an);
    });
  }

  function maleStudio() {
    const zeit = ruhig ? 0 : uhr, welt = { breite, oben: oben - 14, unten: HOCH + rand + 14, kamera };
    Studio.licht(aus);
    Studio.wand(zeit, welt, Math.min(1, volkFroh));
    const wandSeit = ruhig ? 9999 : uhr - wandZeit;
    if (wandSeit < 700) Studio.zeichen(haengeAuf(davorBild), wandSeit, welt, true);
    Studio.zeichen(haengeAuf(wandbild), wandSeit, welt);
    const bebt = szene && ["beben", "loch", "sturz"].includes(szene.art) ? szene.art : null;
    if (bebt) Studio.broeckelt(bebt === "beben" ? uhr - szene.zeit : 1500 + uhr - szene.zeit, welt);
    Studio.boden(welt);
    s.save();
    s.translate(breite / 2 - kamera, 0);
    const tische = sichtbareTische();
    scheinwerfer(tische, Studio.strahl);
    tische.forEach(malePruefer);
    if (bebt) {
      const t = uhr - szene.zeit;
      Hoelle.maleRisse(s, spieler.x, BODEN + 25, bebt === "beben" ? Math.min(1, t / 1400) : 1);
      if (bebt !== "beben") Hoelle.maleLoch(s, uhr, spieler.x, BODEN + 25, bebt === "loch" ? Math.min(1, t / 380) : 1);
      Studio.setze(s);
    }
    s.save();
    if (bebt === "sturz") { // hinter der vorderen Kante des Lochs verschwinden
      s.beginPath();
      s.rect(spieler.x - 200, oben - 50, 400, BODEN + 25 - oben + 50);
      s.ellipse(spieler.x, BODEN + 25, 42, 12, 0, 0, Math.PI);
      s.clip();
    }
    const seit = uhr - jubel;
    if (zustand === "richtig" && laune === "froh" && seit < 330 && !ruhig) maleStern(spieler.x, 180, seit < 200 ? Studio.feder(seit / 130) : 1 - ((seit - 200) / 130) ** 2, 0.15 + seit / 900, [[92, 64, "#000000"], [87, 59, "#ffffff"]]);
    maleStaub(Studio.farben().strahl);
    maleGast();
    maleKandidat();
    s.restore();
    maleSchnipsel();
    scheinwerfer(tische, (x, y, zx, zy, weite, stark, farbe) => Studio.lampe(x, y, zx, zy, stark, farbe));
    s.restore();
    Studio.publikum(zeit, { ...welt, unten: HOCH }, { jubel: volkFroh, schreck: volkSchreck });
  }

  function male() {
    if (!canvas.width) return;
    const g = canvas.width / breite, wackel = ruhig ? 0 : beben;
    s.setTransform(1, 0, 0, 1, 0, 0);
    if (wackel) { s.fillStyle = hoelle ? "#1a0508" : "#0a0a08"; s.fillRect(0, 0, canvas.width, canvas.height); } // sonst bleiben am Rand Reste vom letzten Bild stehen
    s.setTransform(g, 0, 0, g, Math.sin(uhr / 17) * wackel * g * 0.5, canvas.height - (HOCH + rand) * g + Math.sin(uhr / 13) * wackel * g * 0.4);
    if (naehe > 1.001) { s.translate(breite / 2 + 60, 170); s.scale(naehe, naehe); s.translate(-breite / 2 - 60, -170); } // der Prüfer bleibt dabei an seinem Platz
    Studio.setze(s);
    if (szene?.art === "schacht") {
      const t = Math.min(1, (uhr - szene.zeit) / 1850);
      Hoelle.maleSchacht(s, uhr, { breite, oben: oben - 20, unten: HOCH + rand + 20, t });
      s.save();
      Studio.setze(s);
      s.translate(breite / 2 - spieler.x + Math.sin(uhr / 430) * 16, (oben + HOCH) / 2 - BODEN + 42 + Math.sin(uhr / 190) * 8);
      maleKandidat();
      s.restore();
      return;
    }
    if (hoelle) maleHoelle(); else maleStudio();
  }

  let zoomWeit = 1;      // so weit muss die Kamera zurück, damit ein Riese ins Bild passt
  let nah = 1;           // Pixel je Bühneneinheit ohne Zoom
  // Große Dämonen brauchen Platz nach oben: Die Kamera geht so weit zurück, dass auch die Hörner zu sehen sind.
  function zoomZiel() {
    if (szene?.weit) return Math.min(zoomWeit, szene.zoom || 1);
    if (!hoelle || szene) return 1;
    return klemme((buehne.clientHeight - wegleiste.offsetHeight) / (HOCH - Math.min(14 - 1.5 * tisch, 172 - 118 * daemon().groesse)) / nah, 0.6, 1);
  }
  function stelleSicht() {
    const b = buehne.clientWidth, h = buehne.clientHeight, spielt = box.classList.contains("spielt");
    const leiste = spielt ? Math.max(0, wegleiste.getBoundingClientRect().bottom - buehne.getBoundingClientRect().top) : 0; // so weit ragen die zehn Kästchen herein, sie fahren von oben ein
    nah = spielt ? Math.min((h - leiste) / (HOCH - Math.min(10, leiste)), b / 390) : Math.min((h - BALKEN) / HOCH, b / 390);
    const ganz = box.getBoundingClientRect().bottom - buehne.getBoundingClientRect().top; // so hoch wird die Bühne im Film
    zoomWeit = Math.min(1, ganz / 500 / Math.min(ganz / HOCH, box.clientWidth / 390));
    const einheit = nah * zoom; // Pixel pro Bühneneinheit
    rand = spielt ? 0 : BALKEN / einheit;
    breite = b / einheit;
    oben = HOCH + rand - h / einheit;
    decke = oben + leiste / einheit; // darunter hängen die Scheinwerfer
  }
  // Die Spitze der Sprechblase zeigt auf den Prüfer.
  const stelleZeiger = () => box.style.setProperty("--zeiger", Math.round((-STEHT - BLICK) * nah * (zustand === "bereit" ? 1 : zoomZiel())) + "px");

  function passeGroesseAn() {
    if (!halt.hidden) setzePunkt(); // Gerät gedreht: der Punkt soll auf dem Bildschirm bleiben
    const b = buehne.clientWidth, h = buehne.clientHeight;
    if (!b || !h) return;
    if (zustand === "bereit" && document.activeElement !== name) name.value = hole("quiz-name") || name.value; // im anderen Quiz geändert?
    const dichte = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(b * dichte)) canvas.width = Math.round(b * dichte);
    if (canvas.height !== Math.round(h * dichte)) canvas.height = Math.round(h * dichte);
    stelleSicht();
    stelleZeiger();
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
  ["animationend", "transitionend"].forEach((was) => wegleiste.addEventListener(was, (e) => { if (e.target === wegleiste) passeGroesseAn(); }));
  stil.addEventListener("load", passeGroesseAn);
  document.fonts?.load('800 46px "Fira Sans Condensed"').then(() => male(), () => {});
  Studio.nachts.addEventListener?.("change", () => male());
  new IntersectionObserver((e) => { sichtbar = e[e.length - 1].isIntersecting; warte(); }).observe(buehne);
  document.addEventListener("visibilitychange", () => warte());

  /* ---------- Start ---------- */
  optionen.append(nameFeld);
  baueThemenwahl();
  const regeln = el("dl", "show-regeln");
  REGELN.forEach(([was, text]) => { const zeile = el("div"); zeile.append(el("dt", "", was), el("dd", "", fest(text))); regeln.append(zeile); });
  const regelteil = el("section");
  regelteil.append(el("h2", "", "Regeln"), regeln);
  optionen.append(regelteil);
  const hinweis = el("p", "show-hinweis");
  optionen.append(baueScoreboard(), hinweis);
  geladen.catch(() => {});
  halt.hidden = true;
  setzeZurueck();
  if (!ruhig) spieler.x = STEHT - 300; // kommt gleich herein, siehe warteTakt
  zeigeBereich("");
  zeigeLeiste();
  passeGroesseAn();
  warte();
}
