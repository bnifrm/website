/* Quizshow für die Wartungsseite. Wird von seite.js geladen, wenn jemand das Spiel auswählt.
   Du läufst von Tisch zu Tisch, an jedem stellt ein Prüfer eine Frage. Die Tische haben Level 1 bis 10.
   Fragen ändern oder ergänzen: quizshow-fragen.json. Aussehen: quizshow.css.
   Tasten: 1, 2, 3 oder A, B, C zum Antworten, Escape für Pause.
   Andere Quizspiele nutzen dieselbe Show und geben in "spiel" nur an, was anders ist, siehe gta-quiz.js. */
function starteQuizshow(ziel, version, spiel = {}) {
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

  /* ---------- Auswahl vor dem Start: der erste Wert steht links ---------- */
  const THEMEN = spiel.themen || [["beide", "Beide"], ["marketing", "Marketing"], ["personal", "Personal"]];
  const FIGUREN = spiel.figuren || {
    alex: { name: "Alex", haut: "#f2c9a4", haar: "#6b4327", frisur: "kurz", jacke: "#ffe45c" },
    mika: { name: "Mika", haut: "#8d5b3e", haar: "#2a1d22", frisur: "locken", jacke: "#86efc5" },
    robin: { name: "Robin", haut: "#f7d9bf", haar: "#e0a83e", frisur: "bob", jacke: "#ff9ccf" },
    sam: { name: "Sam", haut: "#c98f63", haar: "#2c2230", frisur: "scheitel", jacke: "#ffffff" },
    kim: { name: "Kim", haut: "#f0cba3", haar: "#23202f", frisur: "pony", jacke: "#ff9a62", brille: true },
    toni: { name: "Toni", haut: "#e9bb93", haar: "#a33b2a", frisur: "dutt", jacke: "#add6ff" }
  };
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
  const FARBEN = ["#86efc5", "#86efc5", "#add6ff", "#add6ff", "#ffe45c", "#ffe45c", "#ffc085", "#ffc085", "#ffb3d9", "#ffb3d9"];
  const THEMA_LANG = spiel.themaLang || { marketing: "Marketing und Vertrieb", personal: "Personalwirtschaft" };
  const REGELN = spiel.regeln || "An jedem Tisch wartet eine Prüferfrage. Bei Level 1 hast du 30 Sekunden Zeit und bekommst 100 Punkte, bei Level 10 sind es 1.000 Punkte, aber weniger Zeit. Jede richtige Antwort in Folge macht die nächste Frage 10 % mehr wert, und der Bonus stapelt sich. Bei einem Fehler ist er weg, du wirst verwarnt und fängst wieder bei Level 1 an. Beim dritten Fehler bist du raus.";
  const DATEI = spiel.fragen || "/quizshow-fragen.json";
  const SPEICHER = spiel.speicher || "quizshow"; // jedes Spiel merkt sich eigene Rekorde und Einstellungen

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
  box.setAttribute("aria-label", spiel.name || "Quizshow");

  const leiste = el("div", "show-leiste");
  const stand = el("div", "show-stand");
  const punkteText = el("strong", "show-punkte");
  const serieText = el("span");
  stand.append(punkteText, serieText);
  const karten = el("div", "show-karten");
  karten.setAttribute("role", "img");
  for (let i = 0; i < FEHLER; i++) karten.append(el("span"));
  const pauseKnopf = knopf("show-pause", "Pause", () => pause());
  leiste.append(stand, karten, Ton.knopf(), pauseKnopf);

  const buehne = el("div", "show-buehne");
  const canvas = el("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const start = knopf("show-start", "", () => neuesSpiel());
  const warnung = el("span", "show-warnung"); // oben auf der Bühne, z. B. Spoiler
  const startMeldung = el("strong");
  start.append(warnung, startMeldung, el("span", "show-los", (spiel.name || "Quizshow") + " starten"));
  buehne.append(canvas, start);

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
  const unten = el("div", "show-unten");
  unten.append(tafel, naechstes);

  const ergebnis = el("div", "show-ende");
  const halt = el("div", "show-halt");
  halt.append(el("h2", "", "Pause"), knopf("show-haupt", "Weiterspielen", () => { Ton.spiele("weiter"); weiter(); }), knopf("show-neben", "Runde beenden", () => { weiter(); ende(true); }), Ton.knopf());
  const ansage = el("div", "show-ansage"); // für Vorleseprogramme
  ansage.setAttribute("aria-live", "polite");
  const optionen = el("div", "show-optionen");
  box.append(leiste, buehne, unten, ergebnis, halt, ansage, optionen);
  ziel.append(box);

  /* ---------- Einstellungen ---------- */
  const wahl = { thema: "beide", figur: Object.keys(FIGUREN)[0] };
  const alt = hole(SPEICHER + "-wahl") || {};
  if (THEMEN.some(([w]) => w === alt.thema)) wahl.thema = alt.thema;
  if (FIGUREN[alt.figur]) wahl.figur = alt.figur;

  // Der Name gilt für alle Quizspiele.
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

  function gruppe(titel, schluessel, werte, bild) {
    const g = el("div", "show-gruppe" + (bild ? " mit-figur" : ""));
    g.setAttribute("role", "group");
    g.setAttribute("aria-label", titel);
    const reihe = el("div", "show-reihe");
    werte.forEach(([wert, text]) => {
      const b = knopf("show-wahl", "", () => {
        wahl[schluessel] = wert;
        [...reihe.children].forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        merke(SPEICHER + "-wahl", wahl);
        Ton.spiele("klick");
        zeigeLeiste();
        male();
      });
      if (bild) b.append(bild(wert));
      b.append(el("span", "", text));
      b.setAttribute("aria-pressed", String(wahl[schluessel] === wert));
      reihe.append(b);
    });
    g.append(el("h2", "", titel), reihe);
    optionen.append(g);
  }

  /* ---------- Fragen ---------- */
  let fragen = [];
  let gesehen = hole(SPEICHER + "-gesehen") || {}; // wie oft eine Frage schon richtig beantwortet wurde
  const kennung = (f) => [...f.frage].reduce((h, z) => (h * 31 + z.codePointAt(0)) >>> 0, 7).toString(36);
  const mal = (f) => gesehen[kennung(f)] || 0;
  const passt = (f) => wahl.thema === "beide" || f.thema === wahl.thema;

  const geladen = fetch(DATEI, { cache: "no-cache" })
    .then((a) => a.json())
    .then((d) => {
      fragen = d.fragen;
      hinweis.textContent = `${fragen.length} Fragen, ${spiel.stand || "Rechtsstand"} ${d.stand}.${spiel.zusatz ? " " + spiel.zusatz : ""}`;
    });

  // Neue Fragen zuerst. Falsch beantwortete kommen dadurch bald wieder. Die beiden Themen wechseln sich ab.
  function zieheFrage(level) {
    const amTisch = fragen.filter((f) => f.level === level);
    let topf = amTisch.filter((f) => passt(f) && !gestellt.has(f));
    const wechsel = topf.filter((f) => f.thema !== frage?.thema);
    if (wechsel.length) topf = wechsel;
    if (!topf.length) topf = amTisch.filter(passt);
    if (!topf.length) topf = amTisch.length ? amTisch : fragen;
    const wenig = Math.min(...topf.map(mal));
    topf = topf.filter((f) => mal(f) === wenig);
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
  // bereit, weg, frage, antwort, richtig, falsch, runde, ende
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

  const levelVon = (t) => (t % LEVEL) + 1;
  const runde = () => Math.floor(tisch / LEVEL);
  const faktor = () => (1 + BONUS / 100) ** serie; // Serie 3 bei 10 %: 1,1 * 1,1 * 1,1
  const wertVon = (level) => Math.round(level * PUNKTE * faktor());
  const spaeter = (ms, tun) => aufgaben.push({ zeit: uhr + ms, tun });
  const rekordName = () => `${SPEICHER}-rekord-neu-${wahl.thema}-${ZEIT}-${BONUS}`;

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
      const [zeile] = await frageSupabase(SPALTEN, {
        method: "POST", headers: { Prefer: "return=representation" },
        body: JSON.stringify({ spiel: SPEICHER, name: eintrag.name, punkte: eintrag.punkte, level: eintrag.level, bonus: Number(eintrag.bonus) })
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
      const li = el("li", e === neu ? "neu" : "");
      const wer = el("span", "show-wer");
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
    spieler = { x: STEHT, phase: 0, tempo: 0, richtung: 1 };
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
    zustand = "weg";
    zeigeBereich("tafel");
    zeigeLeiste();
    vollbild(true);
    weiter();
    Ton.spiele("start");
    if (!ruhig) spieler.x -= 170; // Auftritt von links
    laufeZu(0);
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
    vollbild(false);
    zeigeLeiste();
    male();
    box.scrollIntoView({ block: "nearest" });
  }

  function pause() {
    if (!laeuft || zustand === "ende") return;
    laeuft = false;
    halt.hidden = false;
    Ton.musik(null);
    Ton.spiele("pause");
    halt.querySelector("button").focus({ preventScroll: true });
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
    Ton.musik(denkt ? (zustand === "antwort" && rest <= 7 ? "knapp" : "denk") : zustand === "weg" ? "lauf" : null, levelVon(tisch));
  }

  /* ---------- Ablauf ---------- */
  function laufeZu(neuerTisch) {
    tisch = neuerTisch;
    zustand = "weg";
    tafel.classList.remove("da");
    laune = "neutral";
    zeigt = null;
    spieleMusik();
    const bis = tisch * ABSTAND + STEHT;
    const strecke = Math.abs(bis - spieler.x);
    const level = levelVon(tisch);
    const schild = el("strong", "", (bis < spieler.x ? "Zurück zu Level " : "Level ") + level);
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
    weg = { von: spieler.x, bis, zeit: 0, dauer: Math.min(2600, 300 + strecke * 2.5) };
  }

  function stelleFrage() {
    const level = levelVon(tisch);
    frage = zieheFrage(level);
    gestellt.add(frage);
    bestesLevel = Math.max(bestesLevel, level);
    const startzeit = ZEIT;
    const anteil = 1 - (1 - ZEIT_LEVEL_10) * (level - 1) / (LEVEL - 1);
    gesamt = Math.round(Math.max(ZEIT_MINDESTENS, startzeit * anteil * ZEIT_PRO_RUNDE ** runde()));
    if (frage.rechnen) gesamt += Math.round(RECHENZEIT * startzeit / 30);
    rest = gesamt;

    box.style.setProperty("--stufe", FARBEN[level - 1]);
    levelText.textContent = "Level " + level;
    wertText.textContent = zahl(wertVon(level)) + " Punkte";
    themaText.textContent = `${PRUEFER[level - 1].name}, ${THEMA_LANG[frage.thema]}`;
    worte = fest(frage.frage).split(" ").map((w) => el("span", "", w));
    frageText.replaceChildren(...worte.flatMap((w) => [w, " "]));
    frageText.dataset.laenge = frage.frage.length <= 48 ? "kurz" : frage.frage.length <= 80 ? "mittel" : "lang";
    loesung.replaceChildren();
    antworten.replaceChildren(...mische([frage.richtig, ...frage.falsch]).map((text, i) => {
      const b = knopf("show-antwort", "", () => pruefe(b));
      b.append(el("span", "show-buchstabe", "ABC"[i]), el("span", "", fest(text)));
      b.antwort = text;
      b.disabled = true;
      return b;
    }));
    tafel.className = "show-tafel da liest";
    zeigeZeit();
    ansage.textContent = `Level ${level}. ${frage.frage} ` + [...antworten.children].map((b, i) => `${"ABC"[i]}: ${b.antwort}`).join(". ");
    zustand = "frage";
    Ton.spiele("frage");
    spieleMusik();
    // Der Prüfer liest vor, erst danach läuft die Zeit.
    worte.forEach((w, i) => { if (ruhig) w.className = "da"; else spaeter(i * 75, () => { w.className = "da"; }); });
    spaeter(worte.length * 75 + 250, fragAntwort);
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
    if (stimmt) richtig(); else falsch(gewaehlt);
    zeigeLeiste();
  }

  function richtig() {
    zustand = "richtig";
    const plus = wertVon(levelVon(tisch)); // so viel stand auf der Karte
    serie++;
    richtige++;
    besteSerie = Math.max(besteSerie, serie);
    Ton.leiser(1);
    Ton.spiele("richtig", serie);
    gesehen[kennung(frage)] = mal(frage) + 1;
    merke(SPEICHER + "-gesehen", gesehen);
    punkte += plus;
    laune = "froh";
    jubel = uhr;
    schwebt = { text: "+" + zahl(plus), zeit: uhr };
    geloest.add(tisch);
    ansage.textContent = `Richtig. ${zahl(plus)} Punkte.`;
    spaeter(1050, () => (levelVon(tisch) === LEVEL ? rundeGeschafft() : laufeZu(tisch + 1)));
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
      laufeZu(runde() * LEVEL);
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
    zustand = "ende";
    aufgaben = [];
    weg = null;
    spieler.tempo = 0;
    Ton.musik(null);
    const alterRekord = hole(rekordName()) || 0;
    const rekord = punkte > alterRekord;
    if (rekord) {
      merke(rekordName(), punkte);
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
    const titel = el("h2", "", abgebrochen ? "Runde beendet" : `Raus in Level ${level}`);
    titel.tabIndex = -1;
    const wieder = el("div", "show-knoepfe");
    wieder.append(knopf("show-haupt", "Nochmal spielen", () => neuesSpiel()), knopf("show-neben", "Einstellungen", () => { Ton.spiele("klick"); zuEinstellungen(); }));
    ergebnis.replaceChildren(titel, el("p", "show-endstand", zahl(punkte)),
      el("p", rekord ? "show-rekord neu" : "show-rekord", rekord ? "Neuer Rekord!" : `Punkte. Dein Rekord: ${zahl(Math.max(alterRekord, punkte))}`), werte, wieder);
    const versuch = punkte ? trageEin() : null;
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
      ergebnis.append(el("h3", "", spiel.fehlerTitel || "Das kannst du nochmal üben"), liste);
    }
    zeigeBereich("ergebnis");
    ergebnis.scrollTop = 0;
    zeigeLeiste();
    titel.focus({ preventScroll: true });
  }

  /* ---------- Anzeige ---------- */
  function zeigeLeiste() {
    if (zustand === "bereit") {
      punkteText.textContent = "Rekord: " + zahl(hole(rekordName()) || 0);
      serieText.textContent = "";
      warnung.textContent = spiel.warnung?.[wahl.thema] || "";
    } else {
      punkteText.textContent = zahl(punkte) + " Punkte";
      serieText.textContent = serie ? `Serie ${serie}, +${prozent((faktor() - 1) * 100)} Bonus` : "Noch keine Serie";
    }
    karten.hidden = zustand === "bereit";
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
      if (t === 1) {
        weg = null;
        spieler.tempo = 0;
        spieler.richtung = 1;
        stelleFrage();
      }
    }
    kamera += (spieler.x + (spieler.richtung > 0 ? BLICK : -30) - kamera) * (1 - Math.exp(-dt / 75));

    if (zustand === "antwort") {
      rest -= dt / 1000;
      zeigeZeit();
      if (rest <= 0) pruefe(null);
    }
    // Beim Nachdenken reicht jedes zweite Bild, das spart Akku.
    if (zustand !== "antwort" || ++bildNr % 2) male();
    requestAnimationFrame(takt);
  }

  function konfetti() {
    if (ruhig) return;
    for (let i = 0; i < 90; i++)
      funken.push({ x: Math.random(), y: -Math.random() * 0.6, fall: 0.25 + Math.random() * 0.3, dreh: Math.random() * 9, farbe: FARBEN[(i * 2) % 10], zeit: uhr });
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

  // Figuren mit eigenem Kopf (kopf) oder Körper (koerper) zeichnen sich damit selbst, siehe gta-quiz.js.
  const PINSEL = { oval, strich, kasten, form, dunkler, linie: (pfad, farbe, dicke) => { s.strokeStyle = farbe; s.lineWidth = dicke; s.stroke(pfad); } };
  const maleGesicht = (p, blick, mund, stimmung, zu) => (p.kopf ? p.kopf(PINSEL, stimmung, zu) : maleKopf(p, blick, mund, stimmung, zu));

  /* ---------- Zeichnen: Bühne ---------- */
  const HOCH = 300;      // Höhe der Szene in Bühneneinheiten
  const BODEN = 240;
  let breite = 1;        // sichtbare Breite in Bühneneinheiten
  let oben = 0;          // oberer Rand, negativ bei hohen Bühnen
  let rand = 0;          // Platz unter der Szene, vor dem Start für den Knopf

  const blinzelt = (nr) => !ruhig && (uhr + nr * 1370) % 4100 < 130;

  function maleTisch(nr) {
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
    const atmet = ruhig ? 0 : Math.sin(uhr / 900 + nr) * 0.7;
    const blick = Math.max(-1, Math.min(1, (spieler.x - nr * ABSTAND) / 90));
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
      s.font = '800 46px "Funnel Display", system-ui, sans-serif';
      s.textAlign = "center";
      s.textBaseline = "alphabetic";
      s.fillText(String(level), 0, 228);
    }
    oval(-26, 169, 7, 5.5, p.haut);
    if (!(dran && zeigt)) oval(26, 169, 7, 5.5, p.haut);
    s.restore();
  }

  function maleKandidat(p) {
    const { x, phase, tempo, richtung } = spieler;
    const huepft = laune === "froh" && !ruhig ? Math.abs(Math.sin((uhr - jubel) / 130)) * 13 * Math.max(0, 1 - (uhr - jubel) / 800) : 0;
    const wippt = Math.abs(Math.sin(phase)) * 3.5 * tempo;
    oval(x, BODEN + 25, 26 - huepft * 0.6, 5.5, "rgba(8, 9, 28, 0.55)");
    s.save();
    s.translate(x, BODEN + 24 - huepft - wippt);
    s.scale(richtung, 1);
    s.rotate(0.05 * tempo);

    const bein = (versatz, farbe) => {
      const w = Math.sin(phase + versatz) * 0.62 * tempo;
      const knie = Math.max(0, Math.cos(phase + versatz)) * 0.95 * tempo;
      const kx = Math.sin(w) * 21, ky = -42 + Math.cos(w) * 21;
      const fx = kx + Math.sin(w - knie) * 20, fy = ky + Math.cos(w - knie) * 20;
      const seite = versatz ? -5.5 : 5.5;
      strich(farbe, p.beinDicke || 11, seite * (1 - tempo), -42, kx + seite * (1 - tempo), ky, fx + seite * (1 - tempo), fy - 2);
      oval(fx + 3.5 + seite * (1 - tempo), fy - 1.5, 8.5, 4.5, p.schuhe || "#ffffff");
    };
    const arm = (versatz, farbe) => {
      const hoch = laune === "froh" && huepft > 0 && !tempo;
      if (p.fluegel && !hoch) return versatz ? undefined : p.fluegel(PINSEL, Math.sin(phase * 2) * tempo);
      const w = Math.sin(phase + versatz) * 0.75 * tempo;
      const seite = versatz ? 14 : -14;
      const sx = seite * (1 - tempo * 0.7), sy = -80;
      const ex = hoch ? sx + seite * 0.9 : sx + Math.sin(w) * 16 + seite * 0.25 * (1 - tempo), ey = hoch ? sy - 10 : sy + Math.cos(w) * 16;
      const hx = hoch ? ex + seite * 0.2 : ex + Math.sin(w + 0.7 * tempo) * 15, hy = hoch ? ey - 17 : ey + Math.cos(w + 0.7 * tempo) * 15;
      strich(farbe, 9.5, sx, sy, ex, ey, hx, hy);
      oval(hx, hy, 5, 5, p.haut);
    };
    s.save();
    s.translate(1, -109);
    maleHaarHinten(p);
    s.restore();
    arm(Math.PI, dunkler(p.jacke, 0.2));
    bein(Math.PI, p.beine?.[0] || "#4a54c4");
    bein(0, p.beine?.[1] || "#6a74e8");
    if (p.koerper) p.koerper(PINSEL); else kasten(-17, -90, 34, 53, 13, p.jacke);
    arm(0, dunkler(p.jacke, 0.08));
    s.translate(1, -109);
    if (laune === "streng" && !tempo) { s.translate(-2, 3); s.rotate(0.14); }
    maleGesicht(p, 1, 0, laune === "streng" ? "traurig" : laune, blinzelt(20));
    s.restore();
  }

  function male() {
    if (!canvas.width) return;
    const g = canvas.width / breite;
    s = stift;
    s.lineCap = s.lineJoin = "round";
    s.setTransform(g, 0, 0, g, 0, canvas.height - (HOCH + rand) * g);

    // Wand und Boden
    const wand = s.createLinearGradient(0, oben, 0, BODEN);
    wand.addColorStop(0, "#101231");
    wand.addColorStop(1, "#2a2f78");
    s.fillStyle = wand;
    s.fillRect(0, oben, breite, BODEN - oben);
    // Lichterwand, bewegt sich langsamer als die Tische
    const fern = kamera * 0.55 - breite / 2;
    const tanzt = !ruhig && uhr - jubel < 1100;
    for (let i = Math.floor(fern / 34); i < (fern + breite) / 34 + 1; i++) {
      const h = Math.max(9, 50 + 34 * Math.sin(i * 1.7) + 16 * Math.sin(i * 0.6) + (tanzt ? 26 * Math.sin(uhr / 90 + i) : 0));
      kasten(i * 34 - fern - 5, 132 - h, 10, h * 2, 5, i % 5 ? "rgba(151, 162, 255, 0.10)" : "rgba(151, 162, 255, 0.2)");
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
    maleKandidat(FIGUREN[wahl.figur]);

    if (schwebt) {
      const t = (uhr - schwebt.zeit) / 1300;
      if (t < 1) {
        s.globalAlpha = Math.min(1, (1 - t) * 2.5);
        s.font = '800 25px "Funnel Display", system-ui, sans-serif';
        s.textAlign = "center";
        s.lineWidth = 6;
        s.strokeStyle = NACHT;
        s.fillStyle = "#ffe45c";
        const y = 96 - (ruhig ? 0 : t * 34);
        s.strokeText(schwebt.text, spieler.x + 6, y);
        s.fillText(schwebt.text, spieler.x + 6, y);
        s.globalAlpha = 1;
      }
    }
    s.restore();

    // Publikum im Vordergrund
    const nah = kamera * 1.2 - breite / 2;
    for (let i = Math.floor(nah / 31) - 1; i < (nah + breite) / 31 + 1; i++) {
      const wer = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1;
      const huepft = tanzt ? Math.abs(Math.sin(uhr / 110 + wer * 6)) * 7 : 0;
      const x = i * 31 - nah + wer * 9, y = 294 + rand - wer * 6 - huepft;
      oval(x, y, 9.5, 10.5, "#090a1e");
      oval(x, y + 19, 16, 12, "#090a1e");
    }

    // Konfetti fällt über das ganze Bild
    funken = funken.filter((f) => f.y + (uhr - f.zeit) / 1000 * f.fall < 1.1);
    funken.forEach((f) => {
      const t = (uhr - f.zeit) / 1000;
      s.save();
      s.translate(f.x * breite + Math.sin(t * 3 + f.dreh) * 8, oben + (f.y + t * f.fall) * (HOCH - oben));
      s.rotate(f.dreh + t * 4);
      s.fillStyle = f.farbe;
      s.fillRect(-3, -5, 6, 10 * Math.abs(Math.cos(t * 5 + f.dreh)));
      s.restore();
    });
  }

  function passeGroesseAn() {
    const b = buehne.clientWidth, h = buehne.clientHeight;
    if (!b || !h) return;
    if (zustand === "bereit" && document.activeElement !== name) name.value = hole("quiz-name") || name.value; // im anderen Quiz geändert?
    const dichte = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(b * dichte)) canvas.width = Math.round(b * dichte);
    if (canvas.height !== Math.round(h * dichte)) canvas.height = Math.round(h * dichte);
    // einheit: Pixel pro Bühneneinheit
    const einheit = box.classList.contains("spielt") ? Math.min(h / HOCH, b / 390) : Math.min((h - 48) / HOCH, b / 390);
    rand = box.classList.contains("spielt") ? 0 : 48 / einheit;
    breite = b / einheit;
    oben = HOCH + rand - h / einheit;
    const zeiger = Math.round((-STEHT - BLICK) * einheit) + "px"; // die Sprechblase zeigt auf den Prüfer
    if (box.style.getPropertyValue("--zeiger") !== zeiger) box.style.setProperty("--zeiger", zeiger);
    male();
  }

  function figurBild(wert) {
    const c = el("canvas");
    c.width = c.height = 144;
    s = c.getContext("2d");
    s.lineCap = s.lineJoin = "round";
    const p = FIGUREN[wert];
    const [g, x, y] = p.bild || [2.1, 72, 76]; // Vergrößerung und Mitte des Kopfs
    s.setTransform(g, 0, 0, g, x, y);
    maleHaarHinten(p);
    if (!p.kopf) form(PFAD.koerper, p.jacke);
    maleGesicht(p, 0, 0, "froh", false);
    s = stift;
    const bild = el("img");
    bild.alt = "";
    bild.src = c.toDataURL();
    return bild;
  }

  /* ---------- Eingaben ---------- */
  karte.addEventListener("click", fragAntwort); // antippen überspringt das Vorlesen
  window.addEventListener("pointerdown", () => box.classList.remove("tasten"));
  window.addEventListener("keydown", (e) => {
    box.classList.add("tasten"); // zeigt den Rahmen um den ausgewählten Knopf
    if (!box.classList.contains("spielt") || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const nr = { 1: 0, 2: 1, 3: 2, a: 0, b: 1, c: 2 }[e.key.toLowerCase()];
    if (e.key === "Escape") {
      if (halt.hidden) pause(); else weiter();
    } else if (nr !== undefined && laeuft && zustand === "antwort") {
      pruefe(antworten.children[nr]);
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("blur", pause);
  new ResizeObserver(passeGroesseAn).observe(buehne);
  stil.addEventListener("load", passeGroesseAn);
  document.fonts?.load('800 46px "Funnel Display"').then(() => male(), () => {});

  /* ---------- Start ---------- */
  optionen.append(nameFeld, el("p", "show-regeln", REGELN));
  gruppe("Thema", "thema", THEMEN);
  gruppe("Kandidat", "figur", Object.entries(FIGUREN).map(([w, f]) => [w, f.name]), figurBild);
  const hinweis = el("p", "show-hinweis");
  optionen.append(baueScoreboard(), hinweis);
  geladen.catch(() => {});
  halt.hidden = true;
  setzeZurueck();
  zeigeBereich("");
  zeigeLeiste();
  passeGroesseAn();
}
