/* Kleine, leise Töne für Quizshow und Snake. Alles wird im Browser erzeugt, es gibt keine Tondateien.
   Lautstärke insgesamt: LAUT (0 bis 1). Ein Klang ändern: Einträge in KLAENGE.
   Der Lautsprecher-Knopf schaltet den Ton für alle Spiele aus, das bleibt gespeichert. */
const Ton = (() => {
  const LAUT = 0.7;
  let kontext, ausgang, rausch;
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
    g.connect(ausgang);
    return g;
  }
  // hz: Tonhöhe, ab: Sekunden Verzögerung, bis: Tonhöhe am Ende
  function note(hz, ab, dauer, laut, art = "sine", bis) {
    const wann = kontext.currentTime + ab;
    const o = kontext.createOscillator();
    o.type = art;
    o.frequency.setValueAtTime(hz, wann);
    if (bis) o.frequency.exponentialRampToValueAtTime(bis, wann + dauer);
    o.connect(huelle(wann, dauer, laut, 0.008));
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
    start() { [392, 523, 659, 784].forEach((hz, i) => glocke(hz, i * 0.09, 0.32, 0.1)); },
    schritt() { geraeusch(0, 0.05, 0.16, 340, 1.2); },
    frage() { note(440, 0, 0.12, 0.07, "sine", 660); },
    richtig(serie = 1) {
      const n = TONLEITER[Math.min(serie, TONLEITER.length) - 1];
      glocke(hoeher(523, n), 0, 0.22, 0.12);
      glocke(hoeher(784, n), 0.09, 0.42, 0.12);
    },
    falsch() { note(247, 0, 0.2, 0.09, "triangle"); note(196, 0.16, 0.36, 0.09, "triangle", 185); },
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

  const BILD = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/>';
  function zeigeKnopf(b) {
    b.innerHTML = BILD + (an ? '<path d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.5a8 8 0 0 1 0 11"/>' : '<path d="M16 9.5l5 5M21 9.5l-5 5"/>') + "</svg>";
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
  return { spiele, knopf, wecke };
})();
