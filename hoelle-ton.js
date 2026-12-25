/* Geräusche und Heavy Metal für die Hölle der Quizshow. Braucht ton.js.
   E-Gitarre: Eine gezupfte Saite wird berechnet und dann durch einen Verzerrer und einen Lautsprecherfilter geschickt,
   genau wie bei einem echten Verstärker. Riffs und Solo sind selbst geschrieben, siehe RIFF, RIFF_SATAN und SOLO.
   Lautstärke der Metal-Musik: LAUT_METAL. */
const LAUT_METAL = 0.4;

function baueHoellenton(w) {
  const { note, geraeusch, glocke, hoeher } = w;
  const E = 82.41;                 // tiefe E-Saite
  const SCHRITT = 60 / 168 / 4;    // Sechzehntel bei 168 Schlägen pro Minute
  let anlage = null;               // Verstärker, wird beim ersten Ton aufgebaut

  /* ---------- Gitarre ---------- */
  // Karplus-Strong: Ein kurzes Rauschen läuft im Kreis und wird dabei dumpfer, das klingt wie eine Saite.
  function saite(hz, sekunden, haelt, hell) {
    const k = w.kontext, n = Math.round(k.sampleRate / hz);
    const puffer = k.createBuffer(1, Math.round(k.sampleRate * sekunden), k.sampleRate);
    const d = puffer.getChannelData(0);
    let l = 0, summe = 0;
    for (let i = 0; i < n; i++) { l += (Math.random() * 2 - 1 - l) * hell; d[i] = l; summe += l; }
    for (let i = 0; i < n; i++) d[i] -= summe / n;
    for (let i = n; i < d.length; i++) d[i] = haelt * 0.5 * (d[i - n] + d[Math.max(0, i - n - 1)]);
    return { puffer, hz: k.sampleRate / (n + 0.5) };
  }
  const kurve = (staerke) => { const c = new Float32Array(2048); for (let i = 0; i < 2048; i++) { const x = i / 1024 - 1; c[i] = Math.tanh(x * staerke + 0.12) - Math.tanh(0.12); } return c; };
  const filter = (art, hz, guete = 0.7, db = 0) => { const f = w.kontext.createBiquadFilter(); f.type = art; f.frequency.value = hz; f.Q.value = guete; f.gain.value = db; return f; };
  const kette = (...teile) => { teile.reduce((a, b) => { a.connect(b); return b; }); return teile[0]; };

  function verstaerker(tiefen, staerke, laut, seite) {
    const k = w.kontext, eingang = k.createGain(), zerre = k.createWaveShaper(), pegel = k.createGain();
    zerre.curve = kurve(staerke);
    zerre.oversample = "2x";
    pegel.gain.value = laut;
    const teile = [eingang, filter("highpass", tiefen), zerre, filter("lowshelf", 240, 0.7, 5), filter("peaking", 620, 0.9, -3), filter("lowpass", 3300, 0.8), filter("lowpass", 4200), pegel];
    if (k.createStereoPanner) { const p = k.createStereoPanner(); p.pan.value = seite; teile.push(p); }
    kette(...teile);
    return { eingang, ende: teile[teile.length - 1] };
  }
  function baue() {
    if (anlage && anlage.kontext === w.kontext) return anlage;
    const k = w.kontext;
    const links = verstaerker(80, 13, 0.105, -0.55), rechts = verstaerker(80, 11, 0.105, 0.55), solo = verstaerker(260, 20, 0.115, 0.1);
    const ziel = k.createGain();
    [links, rechts, solo].forEach((v) => v.ende.connect(ziel));
    // Echo auf dem Solo
    const echo = k.createDelay(1), zurueck = k.createGain(), anteil = k.createGain();
    echo.delayTime.value = SCHRITT * 3; zurueck.gain.value = 0.32; anteil.gain.value = 0.3;
    solo.ende.connect(echo); echo.connect(zurueck); zurueck.connect(echo); echo.connect(anteil); anteil.connect(ziel);
    anlage = {
      kontext: k, links, rechts, solo, ziel,
      offen: [saite(E, 2.2, 0.996, 0.75), saite(E, 2.2, 0.996, 0.7)],
      dumpf: [saite(E, 0.5, 0.955, 0.34), saite(E, 0.5, 0.95, 0.38)],
      hoch: saite(E * 4, 2.6, 0.9985, 0.85)
    };
    return anlage;
  }
  // Spielt eine Saite in einen Verstärker. zieh: Halbtöne, um die der Ton hochgezogen wird
  function zupfe(quelle, hz, ab, dauer, laut, eingang, zieh = 0, bebt = false) {
    const k = w.kontext, wann = k.currentTime + ab;
    const q = k.createBufferSource(), g = k.createGain();
    q.buffer = quelle.puffer;
    const tempo = hz / quelle.hz;
    q.playbackRate.setValueAtTime(tempo, wann);
    if (zieh) { q.playbackRate.setValueAtTime(tempo * 2 ** (-zieh / 12), wann); q.playbackRate.linearRampToValueAtTime(tempo, wann + Math.min(0.16, dauer * 0.5)); }
    if (bebt) for (let t = 0.14; t < dauer; t += 0.045) q.playbackRate.linearRampToValueAtTime(tempo * (1 + 0.012 * Math.sin(t * 36)), wann + t);
    g.gain.setValueAtTime(laut, wann);
    g.gain.setValueAtTime(laut, wann + Math.max(0.01, dauer - 0.02));
    g.gain.linearRampToValueAtTime(0, wann + dauer);
    q.connect(g); g.connect(eingang);
    q.start(wann); q.stop(wann + dauer + 0.02);
  }
  // Powerchord: Grundton, Quinte, Oktave. Zwei Gitarren, leicht versetzt, machen den Klang breit.
  function akkord(halbton, ab, dauer, laut = 0.5) {
    const a = baue();
    [[a.links, a.offen[0], 0], [a.rechts, a.offen[1], 0.009]].forEach(([v, q, spaet], i) =>
      [0, 7, 12].forEach((n) => zupfe(q, hoeher(E, halbton + n) * (1 + i * 0.0016), ab + spaet, dauer, laut * (n === 12 ? 0.6 : 1), v.eingang)));
  }
  function chug(halbton, ab, laut = 0.6) { // mit dem Handballen gedämpft
    const a = baue();
    [[a.links, a.dumpf[0], 0], [a.rechts, a.dumpf[1], 0.007]].forEach(([v, q, spaet]) => [0, 7].forEach((n) => zupfe(q, hoeher(E, halbton + n), ab + spaet, SCHRITT * 0.92, laut * (n ? 0.6 : 1), v.eingang)));
  }

  /* ---------- Schlagzeug ---------- */
  const bass = (ab, laut = 0.34) => { note(155, ab, 0.13, laut, "sine", 46, 0.002); geraeusch(ab, 0.018, laut * 0.45, 3200, 0.8); };
  const snare = (ab, laut = 0.2) => { geraeusch(ab, 0.15, laut, 1900, 0.5); note(215, ab, 0.1, laut * 0.6, "triangle", 150, 0.002); };
  const hihat = (ab, laut = 0.05) => geraeusch(ab, 0.035, laut, 9000, 0.9);
  const becken = (ab, laut = 0.1) => { geraeusch(ab, 0.68, laut, 6200, 0.4); geraeusch(ab, 0.5, laut * 0.6, 9500, 0.6); };

  /* ---------- Noten ----------
     Riff: Zahl = Halbtöne über dem tiefen E. ["x", …] gedämpft, sonst [Schritt, Halbton, Länge] als Powerchord. */
  const galopp = [0, 2, 3, 4, 6, 7];
  const RIFF = [
    { dumpf: galopp.concat(10, 11), klang: [[8, 1, 2], [12, 3, 2], [14, 1, 2]] },
    { dumpf: galopp, klang: [[8, 6, 3], [11, 5, 3], [14, 3, 2]] },
    { dumpf: galopp.concat(10, 11), klang: [[8, 1, 2], [12, 3, 2], [14, 5, 2]] },
    { dumpf: galopp, klang: [[8, 8, 2], [10, 7, 2], [12, 1, 4]] }
  ];
  const RIFF_SATAN = [
    { dumpf: [6, 7], klang: [[0, 0, 5], [8, 6, 4], [12, 5, 4]] },
    { dumpf: [4, 5, 6, 7], klang: [[0, 0, 4], [8, 3, 4], [12, 1, 2], [14, -2, 2]] },
    { dumpf: [6, 7], klang: [[0, 0, 5], [8, 6, 4], [12, 8, 4]] },
    { dumpf: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], klang: [[12, 6, 2], [14, 1, 2]] }
  ];
  // Solo über Takt 5 bis 8: [Schritt, Halbton über dem e der hohen Saite, Länge, ziehen, beben]
  const SOLO = [
    [[0, 12, 4, 2, 1], [4, 13, 2], [6, 12, 2], [8, 10, 2], [10, 8, 2], [12, 7, 4, 0, 1]],
    [[0, 8, 2], [2, 7, 2], [4, 5, 2], [6, 4, 2], [8, 5, 4, 2], [12, 4, 4, 0, 1]],
    [[0, 0, 1], [1, 1, 1], [2, 4, 1], [3, 5, 1], [4, 7, 1], [5, 8, 1], [6, 10, 1], [7, 12, 1], [8, 13, 4, 1, 1], [12, 16, 4, 0, 1]],
    [[0, 17, 6, 1, 1], [6, 16, 2], [8, 13, 2], [10, 12, 6, 0, 1]]
  ];

  function spieleMetal(nr, ab, modus, level) {
    const a = baue();
    if (a.am !== w.senke) { a.ziel.disconnect(); a.ziel.connect(w.senke); a.am = w.senke; }
    const satan = level >= 20, takt = Math.floor(nr / 16), i = nr % 16;
    const teil = (satan ? RIFF_SATAN : RIFF)[takt % 4];
    const hoch = Math.floor((Math.min(level, 19) - 11) / 3); // alle drei Level einen Halbton höher
    if (teil.dumpf.includes(i)) chug(hoch, ab);
    teil.klang.filter(([wann]) => wann === i).forEach(([, halbton, lang]) => akkord(halbton + hoch, ab, SCHRITT * lang * 0.96));

    const knapp = modus === "knapp";
    const tritt = knapp || modus === "lauf" ? i % 2 === 0 || i % 4 === 3 : satan ? [0, 3, 6, 10, 11, 14].includes(i) : [0, 2, 3, 6, 8, 10, 11, 14].includes(i);
    if (tritt) bass(ab);
    if (satan && !knapp ? i === 8 : i % 8 === 4) snare(ab);
    if (knapp && i % 8 === 6) snare(ab, 0.12);
    if (i % (satan ? 4 : 2) === 0) hihat(ab, i % 4 ? 0.03 : 0.05);
    if (nr % 64 === 0) becken(ab, 0.12);
    if (takt % 4 === 3 && i >= 12) snare(ab, 0.1 + (i - 12) * 0.03); // Wirbel zum Taktende

    if (modus !== "lauf" && takt % 8 >= 4) SOLO[takt % 8 - 4].filter(([wann]) => wann === i).forEach(([, halbton, lang, zieh, bebt]) =>
      zupfe(a.hoch, hoeher(E * 4, halbton + hoch), ab, SCHRITT * lang * 0.98, 0.7, a.solo.eingang, zieh, bebt));
    else if (knapp) zupfe(a.hoch, hoeher(E * 4, (i % 4 < 2 ? 12 : 13) + hoch), ab, SCHRITT * 0.9, 0.55, a.solo.eingang); // drängendes Tremolo
  }

  /* ---------- Geräusche ---------- */
  // Raues Brüllen: tiefer Sägezahn, der schnell flattert und verzerrt wird
  function bruell(ab, dauer, hz, laut, bis = hz * 0.6) {
    const k = w.kontext, wann = k.currentTime + ab;
    const zerre = k.createWaveShaper(), flattert = k.createGain(), welle = k.createOscillator(), tiefe = k.createGain(), huelle = k.createGain(), roh = k.createGain();
    zerre.curve = kurve(7);
    roh.gain.value = 0.5;
    [1, 1.03, 1.5].forEach((m) => { const o = k.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(hz * m, wann); o.frequency.linearRampToValueAtTime(hz * m * 1.25, wann + dauer * 0.25); o.frequency.exponentialRampToValueAtTime(bis * m, wann + dauer); o.connect(roh); o.start(wann); o.stop(wann + dauer + 0.05); });
    welle.frequency.value = 27; tiefe.gain.value = 0.45; flattert.gain.value = 0.55;
    welle.connect(tiefe); tiefe.connect(flattert.gain); welle.start(wann); welle.stop(wann + dauer + 0.05);
    laut *= 0.42; // der Verzerrer macht es schon laut genug
    huelle.gain.setValueAtTime(0.0001, wann);
    huelle.gain.exponentialRampToValueAtTime(laut, wann + Math.min(0.09, dauer * 0.2));
    huelle.gain.setValueAtTime(laut, wann + dauer * 0.55);
    huelle.gain.exponentialRampToValueAtTime(0.0001, wann + dauer);
    kette(roh, flattert, zerre, filter("peaking", 520, 1.2, 9), filter("lowpass", 1700), huelle, w.senke);
    geraeusch(ab, Math.min(0.66, dauer), laut * 0.6, 700, 0.7);
  }
  const stimme = (nr) => (typeof Hoelle !== "undefined" && Hoelle.DAEMONEN[nr] ? Hoelle.DAEMONEN[nr].stimme : 90);
  const grollen = (ab, dauer, laut) => { for (let t = 0; t < dauer; t += 0.11) { const h = Math.sin(Math.PI * (t + 0.1) / (dauer + 0.2)); note(44 + Math.random() * 16, ab + t, 0.24, laut * h, "triangle", 38, 0.04); geraeusch(ab + t, 0.2, laut * 0.8 * h, 130 + Math.random() * 120, 0.7); } };

  const klaenge = {
    beben() { if (w.kontext) baue(); grollen(0, 2.1, 0.3); [0.35, 0.9, 1.3].forEach((t) => geraeusch(t, 0.12, 0.14, 900, 0.7)); },
    riss() { [0, 0.06, 0.13, 0.24].forEach((t, i) => geraeusch(t, 0.1, 0.3 - i * 0.05, 700 + i * 380, 0.6)); note(90, 0, 0.5, 0.3, "triangle", 36); },
    sturz() { note(980, 0, 1.9, 0.07, "sine", 150); note(988, 0, 1.9, 0.03, "triangle", 152); for (let t = 0.3; t < 2.3; t += 0.12) geraeusch(t, 0.3, 0.05 + t * 0.04, 380 + t * 260, 0.6); },
    aufschlag() { note(120, 0, 0.55, 0.4, "sine", 30, 0.003); geraeusch(0, 0.45, 0.3, 240, 0.5); geraeusch(0.02, 0.6, 0.12, 2600, 0.4); },
    sprung() { note(260, 0, 0.16, 0.06, "sine", 520); },
    blitz() { note(1900, 0, 0.2, 0.05, "sawtooth", 320); note(2600, 0, 0.16, 0.05, "sine", 700); },
    // drei Blitze kurz nacheinander, Einschlag nach 0,22 Sekunden mit hellem Nachklang
    kritisch() {
      [0.05, 0.1].forEach((t) => note(2200, t, 0.18, 0.05, "sawtooth", 380));
      geraeusch(0.22, 0.55, 0.3, 900, 0.4); geraeusch(0.22, 0.12, 0.22, 4200, 0.6);
      note(210, 0.22, 0.6, 0.38, "sine", 28, 0.002);
      [1047, 1568, 2093].forEach((hz, i) => glocke(hz, 0.26 + i * 0.07, 0.6, 0.075));
    },
    daemonTod(nr = 0) { geraeusch(0, 0.3, 0.26, 520, 0.5); note(150, 0, 0.3, 0.3, "sine", 40, 0.003); bruell(0.04, 0.6, stimme(nr) * 1.35, 0.16, stimme(nr) * 0.5); },
    satanTreffer() { geraeusch(0, 0.3, 0.32, 420, 0.5); note(130, 0, 0.4, 0.36, "sine", 34, 0.003); bruell(0.05, 0.85, 62, 0.2, 44); },
    lachen(nr = 0) { [0, 0.17, 0.34, 0.51, 0.68].forEach((t, i) => bruell(t, 0.14, stimme(nr) * (1.5 - i * 0.12), 0.13)); },
    wachsen(nr = 0) { note(48, 0, 1.3, 0.26, "sawtooth", 130, 0.3); grollen(0, 1.2, 0.2); note(stimme(nr) * 2, 0.1, 1.2, 0.04, "sawtooth", stimme(nr) * 5, 0.4); },
    bruell(nr = 0) { bruell(0, 0.75, Math.max(52, stimme(nr) * 0.8), 0.27); },
    biss() { [0, 0.035, 0.08].forEach((t, i) => geraeusch(t, 0.07, 0.4 - i * 0.09, 1500 + i * 800, 0.7)); note(170, 0, 0.16, 0.42, "square", 50, 0.002); },
    kauen() { [0, 0.2, 0.4, 0.6].forEach((t) => { geraeusch(t, 0.08, 0.13, 900 + Math.random() * 500, 0.8); note(120, t, 0.06, 0.1, "triangle", 80); }); },
    schluck() { note(170, 0, 0.14, 0.2, "sine", 420); note(330, 0.16, 0.22, 0.2, "sine", 90); },
    ruelps() { bruell(0, 0.5, 92, 0.2, 64); },
    satanTod() { bruell(0, 1.5, 70, 0.3, 58); bruell(1.45, 1.0, 88, 0.3, 28); grollen(0, 2.3, 0.22); [0.3, 0.7, 1.05, 1.35].forEach((t) => geraeusch(t, 0.2, 0.16, 1200, 0.5)); },
    erloesung() { [262, 330, 392, 523, 659, 784, 1047, 1319].forEach((hz, i) => glocke(hz, i * 0.13, 1.3, 0.07)); [262, 392, 523].forEach((hz) => note(hz, 0.2, 2.2, 0.05, "triangle", undefined, 0.8)); }
  };
  return { klaenge, stile: { metal: { schritt: SCHRITT, laut: LAUT_METAL, spiele: spieleMetal, sofort: true } } };
}
Ton.erweitere(baueHoellenton); // seite.js lädt ton.js immer vorher
