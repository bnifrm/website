/* Töne für Quizshow und Snake, dazu die Hintergrundmusik der Quizshow.
   Alles wird im Browser erzeugt, es gibt keine Tondateien. Die Melodie ist selbst geschrieben.
   Lautstärke: LAUT für alles, MUSIK nur für die Hintergrundmusik (0 = keine Musik).
   Einen Klang ändern: Einträge in KLAENGE. Melodie ändern: AKKORDE und MELODIE.
   Der Lautsprecher-Knopf schaltet den Ton für alle Spiele aus, das bleibt gespeichert. */
const Ton = (() => {
  const LAUT = 1;
  const MUSIK = 0.9;
  let kontext, ausgang, senke, musikWeg, rausch;
  let an = true;
  try { an = localStorage.getItem("ton") !== "aus"; } catch { /* dann mit Ton */ }
  const alleKnoepfe = [];

  // Browser erlauben Ton erst nach einem Antippen, deshalb wird er dabei geweckt.
  function wecke() {
    if (!an || document.hidden) return;
    const Klasse = window.AudioContext || window.webkitAudioContext;
    if (!Klasse) return;
    if (!kontext) {
      kontext = new Klasse();
      ausgang = kontext.createGain();
      ausgang.gain.value = LAUT;
      ausgang.connect(kontext.destination);
      senke = ausgang;
      musikWeg = kontext.createGain();
      musikWeg.gain.value = modus ? stil.laut : 0; // Ton erst mitten in der Runde eingeschaltet
      musikWeg.connect(ausgang);
      rausch = kontext.createBuffer(1, kontext.sampleRate, kontext.sampleRate);
      const daten = rausch.getChannelData(0);
      for (let i = 0; i < daten.length; i++) daten[i] = Math.random() * 2 - 1;
    }
    if (kontext.state !== "running") kontext.resume?.().catch(() => {});
  }
  ["pointerup", "click", "keydown"].forEach((n) => window.addEventListener(n, wecke, true));
  document.addEventListener("visibilitychange", () => { if (document.hidden) kontext?.suspend?.().catch(() => {}); });

  function huelle(wann, dauer, laut, anstieg) {
    const g = kontext.createGain();
    g.gain.setValueAtTime(0.0001, wann);
    g.gain.exponentialRampToValueAtTime(laut, wann + anstieg);
    g.gain.exponentialRampToValueAtTime(0.0001, wann + dauer);
    g.connect(senke);
    return g;
  }
  // hz: Tonhöhe, ab: Sekunden Verzögerung, bis: Tonhöhe am Ende
  function note(hz, ab, dauer, laut, art = "sine", bis, anstieg = 0.008) {
    const wann = kontext.currentTime + ab;
    const o = kontext.createOscillator();
    o.type = art;
    o.frequency.setValueAtTime(hz, wann);
    if (bis) o.frequency.exponentialRampToValueAtTime(bis, wann + dauer);
    o.connect(huelle(wann, dauer, laut, anstieg));
    o.start(wann);
    o.stop(wann + dauer + 0.02);
  }
  // Geräusch, z. B. Schritte und Klatschen
  function geraeusch(ab, dauer, laut, hz, guete = 1) {
    const wann = kontext.currentTime + ab;
    const q = kontext.createBufferSource();
    q.buffer = rausch;
    const f = kontext.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = hz;
    f.Q.value = guete;
    q.connect(f);
    f.connect(huelle(wann, dauer, laut, 0.004));
    q.start(wann, Math.random() * 0.7, dauer + 0.02);
  }
  // Glockenton mit leiser Oktave darüber
  const glocke = (hz, ab, dauer, laut) => { note(hz, ab, dauer, laut); note(hz * 2, ab, dauer * 0.6, laut * 0.25); };
  const applaus = (ab, dauer, laut) => {
    for (let t = 0; t < dauer; t += 0.022) {
      const huegel = Math.sin(Math.PI * Math.min(1, (t + 0.15) / dauer)); // schwillt an und wieder ab
      geraeusch(ab + t + Math.random() * 0.02, 0.035, Math.max(0.002, laut * huegel * (0.4 + Math.random() * 0.6)), 1100 + Math.random() * 1300, 1.2);
    }
  };
  const TONLEITER = [0, 2, 4, 7, 9, 12, 14, 16]; // Halbtöne, mit jeder richtigen Antwort in Folge höher
  const hoeher = (hz, halbtoene) => hz * 2 ** (halbtoene / 12);

  const KLAENGE = {
    /* Quizshow */
    treffen() { [330, 392, 370, 494].forEach((hz, i) => glocke(hz, i * 0.13, 0.4, 0.07)); },
    wagnis() { note(260, 0, 0.55, 0.07, "sine", 1040); [523, 659, 784, 1047].forEach((hz, i) => glocke(hz, 0.25 + i * 0.07, 0.45, 0.09)); },
    klick() { note(620, 0, 0.05, 0.05, "sine", 520); },
    nein() { note(300, 0, 0.09, 0.07, "triangle"); note(260, 0.1, 0.14, 0.07, "triangle"); },
    start() { [392, 523, 659, 784].forEach((hz, i) => glocke(hz, i * 0.09, 0.32, 0.1)); applaus(0.2, 1.3, 0.07); },
    schritt() { geraeusch(0, 0.05, 0.16, 340, 1.2); },
    frage() { note(440, 0, 0.12, 0.07, "sine", 660); },
    // Antworten A, B, C klappen auf, die Zeit läuft
    antworten() { [523, 587, 698].forEach((hz, i) => note(hz, i * 0.06, 0.09, 0.06)); },
    richtig(serie = 1) {
      const n = TONLEITER[Math.min(serie, TONLEITER.length) - 1];
      glocke(hoeher(523, n), 0, 0.22, 0.12);
      glocke(hoeher(784, n), 0.09, 0.42, 0.12);
      [1568, 2093, 2637].forEach((hz, i) => note(hz, 0.24 + i * 0.05, 0.09, 0.025)); // die Punkte steigen auf
      if (serie >= 3) applaus(0.15, serie >= 6 ? 1.3 : 0.9, Math.min(0.09, 0.035 + serie * 0.007));
    },
    // Antwort in unter 5 Sekunden: Fanfare, Jubelrufe und kräftiger Applaus
    blitzjubel() {
      [[784, 0], [784, 0.1], [784, 0.2], [1047, 0.3], [1319, 0.42]].forEach(([hz, ab], i) => glocke(hz, ab, i > 2 ? 0.7 : 0.16, 0.09));
      [392, 523, 659].forEach((hz) => note(hz, 0.3, 0.8, 0.03, "sawtooth", undefined, 0.03));
      [300, 340, 390, 430, 520].forEach((hz, i) => note(hz, 0.12 + i * 0.04, 0.85, 0.02, "triangle", hz * 1.7, 0.2)); // „Woo!“
      applaus(0.05, 1.7, 0.13);
    },
    falsch() { note(247, 0, 0.2, 0.09, "triangle"); note(196, 0.16, 0.36, 0.09, "triangle", 185); },
    zeitaus() { [0, 0.2].forEach((ab) => { note(208, ab, 0.16, 0.07, "square"); note(196, ab, 0.16, 0.07, "triangle"); }); },
    // Der Prüfer zieht die Karte: kurzer Pfiff, dazu ein enttäuschtes „Oh“ aus dem Publikum
    karte(rot) {
      const pfiff = (ab, dauer) => { for (let t = 0; t < dauer; t += 0.035) note(2050 + (Math.round(t / 0.035) % 2) * 130, ab + t, 0.045, 0.03); };
      pfiff(0, 0.14);
      if (rot) pfiff(0.22, 0.32);
      [294, 330, 370, 415, 440].forEach((hz, i) => note(hz * 1.06, 0.12 + i * 0.012, 0.75, 0.018, "triangle", hz * 0.8, 0.14));
    },
    zurueck() { note(600, 0, 0.5, 0.05, "sine", 190); },
    wirbel(dauer = 1.1) { for (let t = 0; t < dauer; t += 0.042) geraeusch(t, 0.05, 0.05 + 0.13 * (t / dauer), 260, 0.9); },
    pause() { note(523, 0, 0.1, 0.07); note(392, 0.09, 0.16, 0.07); },
    weiter() { note(392, 0, 0.1, 0.07); note(523, 0.09, 0.16, 0.07); },
    raus() { [294, 262, 220, 165].forEach((hz, i) => note(hz, i * 0.17, i === 3 ? 0.6 : 0.24, 0.09, "triangle")); },
    uhr() { note(1050, 0, 0.045, 0.05); },
    jubel() {
      [523, 659, 784, 1047].forEach((hz, i) => glocke(hz, i * 0.11, i === 3 ? 0.7 : 0.26, 0.1));
      applaus(0.25, 1.9, 0.11);
    },
    ende() { glocke(523, 0, 0.3, 0.08); glocke(392, 0.16, 0.5, 0.08); },
    /* Snake */
    fressen() { note(420, 0, 0.09, 0.08, "sine", 760); },
    aus() { note(260, 0, 0.32, 0.08, "triangle", 110); },
    rekord() { glocke(659, 0, 0.2, 0.08); glocke(988, 0.1, 0.4, 0.08); }
  };

  function spiele(name, wert) {
    if (!an || !kontext || document.hidden) return;
    try { KLAENGE[name](wert); } catch { /* ohne Ton geht das Spiel weiter */ }
  }

  /* ---------- Hintergrundmusik der Quizshow ---------- */
  // Vier Takte in a-Moll, die am Ende offen bleiben: das hält die Spannung. Zahlen sind Halbtöne über dem Grundton.
  const AKKORDE = [
    { bass: 0, toene: [0, 3, 7, 12] },    // a-Moll
    { bass: -4, toene: [0, 3, 8, 12] },   // F-Dur
    { bass: -7, toene: [0, 5, 8, 12] },   // d-Moll
    { bass: -5, toene: [-1, 2, 7, 11] }   // E-Dur
  ];
  // Takt 5 bis 8: [Schritt im Takt, Halbton]
  const MELODIE = [[[0, 7], [6, 8], [8, 7]], [[0, 3], [6, 5], [8, 0]], [[0, 5], [6, 7], [8, 8]], [[0, 7], [8, 11]]];
  const LAUFMUSTER = [0, 1, 2, 1, 3, 1, 2, 1];
  let modus = null;             // null, "lauf" (zum nächsten Tisch), "denk" (Zeit läuft), "knapp" (letzte Sekunden)
  let stufe = 1;                // Level 1 bis 10: Die Musik wird höher und dichter
  const TREIBT_AB = 5;          // ab diesem Level wird es spannend: Trommel, treibende Bässe, flirrende Geigen, mehr Tempo
  let schrittNr = 0, naechster = 0, musikUhr = null;
  const SCHRITT = 60 / 104 / 4; // Sechzehntel bei 104 Schlägen pro Minute
  // Musikstile. Weitere kommen über Ton.erweitere() dazu, siehe hoelle-ton.js.
  const STILE = { show: {
    // Ab TREIBT_AB 7 % schneller, dann mit jedem Level noch 1,5 %
    get schritt() { return stufe < TREIBT_AB ? SCHRITT : SCHRITT / (1.07 + (stufe - TREIBT_AB) * 0.015); },
    laut: MUSIK, spiele: spieleSchritt
  } };
  let stil = STILE.show;

  function spieleSchritt(nr, ab) {
    const takt = Math.floor(nr / 16) % 8;
    const i = nr % 16;
    const { bass, toene } = AKKORDE[takt % 4];
    const hoch = Math.floor((stufe - 1) / 2); // alle zwei Level einen Halbton höher
    const ton = (n) => hoeher(440, n + hoch);
    const puls = (laut) => { note(ton(bass - 24), ab, 0.24, laut, "triangle"); note(ton(bass - 12), ab, 0.16, laut * 0.55, "triangle"); };
    const treibt = stufe >= TREIBT_AB;
    const trommel = (laut) => note(150, ab, 0.13, laut, "sine", 52, 0.003);
    if (treibt) spieleSpannung(ab, i, takt, ton, bass, toene);
    if (modus === "lauf") {
      if (treibt && i % 8 === 0) trommel(0.13);
      if (treibt && i % 2 === 0) geraeusch(ab, 0.03, i % 4 ? 0.045 : 0.025, 6500, 1);
      if (i % 4 === 0) puls(0.09);
      if (i % 8 === 4) geraeusch(ab, 0.06, 0.09, 2100, 2.5); // Fingerschnippen
      if (i % 4 === 2) note(ton(toene[(i >> 2) % 4]), ab, 0.1, 0.03);
      return;
    }
    const knapp = modus === "knapp";
    // Herzschlag: bumm-bumm, am Ende doppelt so oft
    if (i % 8 === 0 || i % 8 === 2 || (knapp && i % 2 === 0)) puls(i % 8 === 0 ? 0.12 : 0.08);
    if (treibt && (i % 8 === 0 || i === 14)) trommel(i === 14 ? 0.07 : 0.13);
    // gezupftes Laufmuster, ab TREIBT_AB leise mit Zwischentönen
    if (i % 2 === 0 || knapp || treibt) note(ton(toene[LAUFMUSTER[(i >> 1) % 8]] + (i % 2 ? 12 : 0)), ab, 0.12, i % 2 ? (knapp || stufe >= 8 ? 0.018 : 0.012) : 0.036, "triangle");
    // liegende Streicher
    if (i === 0) toene.slice(0, 3).forEach((n) => note(ton(n - 12), ab, SCHRITT * 17, treibt ? 0.027 : 0.022, "sawtooth", undefined, SCHRITT * 7));
    if (stufe >= 4 && i % 4 === 2) geraeusch(ab, 0.03, 0.05, 6500, 1);
    if (treibt && i % 4 === 0) geraeusch(ab, 0.03, 0.025, 6500, 1);
    const m = takt >= 4 && MELODIE[takt - 4].find(([wann]) => wann === i);
    if (m) glocke(ton(m[1]), ab, 0.7, 0.045);
  }

  // Kommt ab TREIBT_AB über die normale Musik. Alle vier Takte steigert es sich und bricht dann ab.
  const TREIBT = [0, 3, 6, 8, 11, 14];
  function spieleSpannung(ab, i, takt, ton, bass, toene) {
    const viertel = takt % 4, mehr = (stufe - TREIBT_AB) / 5; // mehr: 0 bei Level 5, 1 bei Level 10
    const bogen = (viertel * 16 + i) / 64;                    // 0 bis 1 über vier Takte
    // kurze tiefe Streicher im versetzten Rhythmus
    if (TREIBT.includes(i)) { note(ton(bass - 12), ab, 0.13, 0.045 + mehr * 0.012, "sawtooth"); note(ton(bass - 24), ab, 0.15, 0.04, "sawtooth"); }
    if (modus === "lauf") return;
    // Uhr: tick, tack
    if (i % 4 === 0) note(i % 8 ? 1250 : 1670, ab, 0.035, 0.022, "square");
    // Geigen flirren zwischen zwei Nachbartönen und werden dabei lauter
    if (viertel >= 2 || mehr >= 0.6) note(ton(toene[3] + (i % 2)), ab, 0.09, 0.01 + bogen * (0.022 + mehr * 0.01), "sawtooth", undefined, 0.02);
    // Im vierten Takt schwillt ein Rauschen an, dazu ein Paukenwirbel
    if (viertel === 3) {
      geraeusch(ab, 0.13, 0.012 + 0.05 * (i / 15) ** 2, 700 + i * 330, 1.6);
      if (i >= 8) note(98, ab, 0.16, 0.05 + (i - 8) * 0.012, "sine", 62, 0.004);
    }
    // danach ein Schlag zum Neubeginn
    if (viertel === 0 && i === 0 && schrittNr > 1) { note(110, ab, 0.7, 0.2, "sine", 34, 0.003); geraeusch(ab, 0.5, 0.05, 3200, 0.4); }
  }

  function spieleVoraus() {
    if (!modus || !an || !kontext || kontext.state !== "running") return;
    const jetzt = kontext.currentTime;
    if (naechster < jetzt) naechster = jetzt + 0.03; // nach einer Unterbrechung
    senke = musikWeg;
    try {
      while (naechster < jetzt + 0.22) {
        stil.spiele(schrittNr++, naechster - jetzt, modus, stufe);
        naechster += stil.schritt;
      }
    } finally { senke = ausgang; }
  }

  // Ton.musik("denk", 3) spielt weiter oder startet, Ton.musik(null) hört sofort auf.
  function musik(neu, level, name = "show") {
    if (level) stufe = level;
    const neuerStil = STILE[name] || STILE.show;
    if (neu === modus && (!neu || neuerStil === stil)) return;
    const start = !modus || (neu && neuerStil !== stil);
    if (neu) stil = neuerStil;
    modus = neu;
    if (start) schrittNr = 0;
    blende(neu ? stil.laut : 0, neu ? (start && stil.sofort ? 0.01 : 0.25) : 0.05);
    clearInterval(musikUhr);
    if (neu) { musikUhr = setInterval(spieleVoraus, 50); spieleVoraus(); }
  }
  function blende(wert, tempo) {
    if (!kontext) return;
    musikWeg.gain.cancelScheduledValues(kontext.currentTime);
    musikWeg.gain.setTargetAtTime(wert, kontext.currentTime, tempo);
  }
  // Musik kurz zurücknehmen, damit ein Effekt gut zu hören ist
  function leiser(sekunden) {
    if (!modus || !kontext) return;
    blende(stil.laut * 0.3, 0.03);
    musikWeg.gain.setTargetAtTime(stil.laut, kontext.currentTime + sekunden, 0.25);
  }

  const BILD = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/>';
  function zeigeKnopf(b) {
    b.innerHTML = BILD + (an ? '<path d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.5a8 8 0 0 1 0 11"/>' : '<path d="M16 9.5l5 5M21 9.5l-5 5"/>') + "</svg><span>" + (an ? "Ton an" : "Ton aus") + "</span>";
    b.classList.toggle("stumm", !an);
    b.setAttribute("aria-label", an ? "Ton ausschalten" : "Ton einschalten");
  }
  function knopf() {
    const b = el("button", "ton-knopf");
    b.type = "button";
    b.addEventListener("click", () => {
      an = !an;
      try { localStorage.setItem("ton", an ? "an" : "aus"); } catch { /* gilt dann nur jetzt */ }
      alleKnoepfe.forEach(zeigeKnopf);
      if (an) { wecke(); spiele("frage"); } else kontext?.suspend?.().catch(() => {});
      b.blur(); // sonst löst die Leertaste im Spiel den Knopf aus
    });
    alleKnoepfe.push(b);
    zeigeKnopf(b);
    return b;
  }
  // Für weitere Klänge und Musikstile, siehe hoelle-ton.js. bau bekommt die Werkzeuge von hier.
  function erweitere(bau) {
    const mehr = bau({ note, geraeusch, glocke, applaus, hoeher, get kontext() { return kontext; }, get senke() { return senke; } });
    Object.assign(KLAENGE, mehr.klaenge);
    Object.assign(STILE, mehr.stile);
  }
  return { spiele, musik, leiser, knopf, wecke, erweitere };
})();
