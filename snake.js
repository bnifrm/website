/* Kleines Snake-Spiel für die Wartungsseite. Wird von seite.js nur bei Wartung geladen.
   Steuerung: wischen, Pfeiltasten oder WASD. Leertaste = Pause. */
function starteSnake(ziel) {
  const FELDER = 17;          // Spielfeld: 17 x 17
  const TEMPO_START = 170;    // Millisekunden pro Schritt (kleiner = schneller)
  const TEMPO_MAX = 80;
  const WEG = { hoch: [0, -1], runter: [0, 1], links: [-1, 0], rechts: [1, 0] };
  const TASTEN = {
    ArrowUp: "hoch", ArrowDown: "runter", ArrowLeft: "links", ArrowRight: "rechts",
    w: "hoch", s: "runter", a: "links", d: "rechts"
  };

  /* ---------- Aufbau ---------- */
  const box = el("section", "snake");
  box.setAttribute("aria-label", "Snake-Spiel");
  const leiste = el("div", "snake-leiste");
  const punkteText = el("span");
  const rekordText = el("span");
  const pauseKnopf = el("button", "snake-pause", "Pause");
  pauseKnopf.type = "button";
  leiste.append(punkteText, rekordText, pauseKnopf);

  const feld = el("div", "snake-feld");
  const canvas = el("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const start = el("button", "snake-start");
  start.type = "button";
  const startTitel = el("strong");
  const startHinweis = el("span");
  start.append(startTitel, startHinweis);
  feld.append(canvas, start);
  box.append(leiste, feld);
  ziel.append(box);

  const stift = canvas.getContext("2d");
  const farben = getComputedStyle(document.documentElement);
  const farbe = (name) => farben.getPropertyValue(name).trim();

  /* ---------- Spielstand ---------- */
  let schlange, richtung, naechste, futter, punkte, uhr;
  let zustand = "bereit";     // bereit, laeuft, pause, ende
  let endeZeit = 0;
  let rekord = 0;
  try { rekord = Number(localStorage.getItem("snake-rekord")) || 0; } catch {}

  function neu() {
    schlange = [[6, 8], [5, 8], [4, 8]]; // Kopf zuerst
    richtung = "rechts";
    naechste = [];
    punkte = 0;
    legeFutter();
  }

  function legeFutter() {
    const frei = [];
    for (let y = 0; y < FELDER; y++)
      for (let x = 0; x < FELDER; x++)
        if (!schlange.some((t) => t[0] === x && t[1] === y)) frei.push([x, y]);
    futter = frei.length ? frei[Math.floor(Math.random() * frei.length)] : null;
  }

  function schritt() {
    if (naechste.length) richtung = naechste.shift();
    const kopf = [schlange[0][0] + WEG[richtung][0], schlange[0][1] + WEG[richtung][1]];
    const frisst = futter && kopf[0] === futter[0] && kopf[1] === futter[1];
    const koerper = frisst ? schlange : schlange.slice(0, -1);
    const wand = kopf[0] < 0 || kopf[1] < 0 || kopf[0] >= FELDER || kopf[1] >= FELDER;
    if (wand || koerper.some((t) => t[0] === kopf[0] && t[1] === kopf[1])) return ende(false);

    schlange = [kopf, ...koerper];
    if (frisst) {
      punkte++;
      legeFutter();
      if (!futter) return ende(true);
    }
    zeichne();
    plane();
  }

  function plane() {
    clearTimeout(uhr);
    uhr = setTimeout(schritt, Math.max(TEMPO_MAX, TEMPO_START - punkte * 4));
  }

  /* ---------- Zustände ---------- */
  function los() {
    if (zustand === "laeuft" || (zustand === "ende" && Date.now() - endeZeit < 500)) return;
    if (zustand === "ende") neu();
    zustand = "laeuft";
    zeichne();
    plane();
  }

  function pause() {
    if (zustand !== "laeuft") return;
    clearTimeout(uhr);
    zustand = "pause";
    zeichne();
  }

  function ende(gewonnen) {
    clearTimeout(uhr);
    zustand = "ende";
    endeZeit = Date.now();
    const neuerRekord = punkte > rekord;
    if (neuerRekord) {
      rekord = punkte;
      try { localStorage.setItem("snake-rekord", String(rekord)); } catch {}
    }
    zeichne();
    const zahl = `${punkte} ${punkte === 1 ? "Punkt" : "Punkte"}`;
    startTitel.textContent = gewonnen ? "Alles voll, gewonnen!" : neuerRekord ? "Neuer Rekord!" : "Game Over";
    startHinweis.textContent = `${zahl}. Tippen für eine neue Runde`;
  }

  function lenke(neueRichtung) {
    if (zustand !== "laeuft") {
      los();
      if (zustand !== "laeuft") return;
    }
    // Zwei schnelle Eingaben merken, aber nie direkt umdrehen.
    const letzte = naechste.length ? naechste[naechste.length - 1] : richtung;
    const gleicheAchse = (WEG[letzte][0] === 0) === (WEG[neueRichtung][0] === 0);
    if (!gleicheAchse && naechste.length < 2) naechste.push(neueRichtung);
  }

  /* ---------- Zeichnen ---------- */
  function zeichne() {
    const f = canvas.width / FELDER;
    stift.clearRect(0, 0, canvas.width, canvas.height);
    if (futter) {
      stift.fillStyle = "#ff7b72";
      stift.beginPath();
      stift.arc((futter[0] + 0.5) * f, (futter[1] + 0.5) * f, f * 0.34, 0, Math.PI * 2);
      stift.fill();
    }
    schlange.forEach((t, i) => {
      stift.fillStyle = i === 0 ? farbe("--text") : farbe("--accent");
      stift.fillRect(t[0] * f + f * 0.06, t[1] * f + f * 0.06, f * 0.88, f * 0.88);
    });

    punkteText.textContent = "Punkte: " + punkte;
    rekordText.textContent = "Rekord: " + rekord;
    pauseKnopf.style.visibility = zustand === "laeuft" ? "visible" : "hidden";
    start.hidden = zustand === "laeuft";
    if (zustand === "bereit") {
      startTitel.textContent = "Runde Snake?";
      startHinweis.textContent = "Tippen zum Starten, dann wischen oder Pfeiltasten";
    }
    if (zustand === "pause") {
      startTitel.textContent = "Pause";
      startHinweis.textContent = "Tippen zum Weiterspielen";
    }
  }

  function passeGroesseAn() {
    canvas.width = canvas.height = Math.round(feld.clientWidth * (window.devicePixelRatio || 1));
    // Text auf dem Startknopf bleibt beim Drehen des Geräts stehen.
    const [titel, hinweis] = [startTitel.textContent, startHinweis.textContent];
    zeichne();
    if (zustand === "ende") [startTitel.textContent, startHinweis.textContent] = [titel, hinweis];
  }

  /* ---------- Eingaben ---------- */
  start.addEventListener("click", los);
  pauseKnopf.addEventListener("click", pause);

  let beginn = null;
  feld.addEventListener("pointerdown", (e) => { beginn = [e.clientX, e.clientY]; });
  window.addEventListener("pointermove", (e) => {
    if (!beginn) return;
    const dx = e.clientX - beginn[0];
    const dy = e.clientY - beginn[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    lenke(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "rechts" : "links") : (dy > 0 ? "runter" : "hoch"));
    beginn = [e.clientX, e.clientY]; // Finger darf liegen bleiben und weiterlenken
  });
  ["pointerup", "pointercancel"].forEach((n) => window.addEventListener(n, () => { beginn = null; }));

  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const r = TASTEN[e.key] || TASTEN[e.key.toLowerCase()];
    if (r) {
      e.preventDefault();
      if (!e.repeat) lenke(r);
    } else if (e.key === " " && zustand === "laeuft") {
      e.preventDefault();
      pause();
    } else if (e.key === " " && document.activeElement !== start) {
      e.preventDefault();
      los();
    }
  });

  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("blur", pause);
  window.addEventListener("resize", passeGroesseAn);

  neu();
  passeGroesseAn();
}
