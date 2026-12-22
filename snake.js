/* Snake für die Wartungsseite. Wird von seite.js nur bei Wartung geladen.
   Steuerung: wischen, Pfeiltasten oder WASD. Leertaste = Pause.
   Liegt eine kopf.png im Hauptordner, wird sie zum Kopf der Schlange.
   Ohne kopf.png bekommt die Schlange einen gezeichneten Kopf. */
function starteSnake(ziel, version) {
  const FELDER = 15;          // Spielfeld: 15 x 15
  const TEMPO_START = 190;    // Millisekunden pro Schritt (kleiner = schneller)
  const TEMPO_MAX = 90;       // schneller wird es nicht
  const KOPF_GROESSE = 2;     // Bildkopf in Feldern
  const FARBE_VORN = [108, 214, 155];
  const FARBE_HINTEN = [28, 122, 80];
  const WEG = { hoch: [0, -1], runter: [0, 1], links: [-1, 0], rechts: [1, 0] };
  const TASTEN = {
    ArrowUp: "hoch", ArrowDown: "runter", ArrowLeft: "links", ArrowRight: "rechts",
    w: "hoch", s: "runter", a: "links", d: "rechts"
  };
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Aufbau ---------- */
  const box = el("section", "snake");
  box.setAttribute("aria-label", "Snake-Spiel");
  const leiste = el("div", "snake-leiste");
  const punkteText = el("span", "snake-punkte");
  const rekordText = el("span");
  const pauseKnopf = el("button", "snake-pause", "Pause");
  pauseKnopf.type = "button";
  leiste.append(punkteText, rekordText, pauseKnopf);

  const feld = el("div", "snake-feld");
  const canvas = el("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const start = el("button", "snake-start");
  start.type = "button";
  const startBild = el("img");
  startBild.alt = "";
  startBild.hidden = true;
  const startTitel = el("strong");
  const startHinweis = el("span");
  const startKnopf = el("span", "snake-los");
  start.append(startBild, startTitel, startHinweis, startKnopf);
  feld.append(canvas, start);
  box.append(leiste, feld);
  ziel.append(box);

  const stift = canvas.getContext("2d");
  const kopfBild = new Image();
  let hatBild = false;
  kopfBild.onload = () => {
    hatBild = true;
    startBild.src = kopfBild.src;
    startBild.hidden = false;
    male();
  };
  kopfBild.src = "/kopf.png?v=" + version;

  /* ---------- Spielstand ---------- */
  let schlange, richtung, naechste, futter, punkte;
  let schwanzAlt;             // wo das Schwanzende im letzten Schritt war
  let zustand = "bereit";     // bereit, laeuft, pause, ende
  let anteil = 1;             // 0 bis 1: wie weit der aktuelle Schritt schon ist
  let letztesBild = 0;
  let endeZeit = 0;
  let gefressenZeit = -9999;
  let funken = [];
  let rekord = 0;
  try { rekord = Number(localStorage.getItem("snake-rekord")) || 0; } catch {}

  function neu() {
    schlange = [[5, 7], [4, 7], [3, 7], [2, 7]]; // Kopf zuerst
    schwanzAlt = [2, 7];
    richtung = "rechts";
    naechste = [];
    punkte = 0;
    anteil = 1;
    funken = [];
    legeFutter();
  }

  function legeFutter() {
    const frei = [];
    for (let y = 0; y < FELDER; y++)
      for (let x = 0; x < FELDER; x++)
        if (!schlange.some((t) => t[0] === x && t[1] === y)) frei.push([x, y]);
    futter = frei.length ? frei[Math.floor(Math.random() * frei.length)] : null;
  }

  // Ein Feld weiter. Gibt false zurück, wenn die Runde vorbei ist.
  function schritt() {
    if (naechste.length) richtung = naechste.shift();
    const kopf = [schlange[0][0] + WEG[richtung][0], schlange[0][1] + WEG[richtung][1]];
    const frisst = futter && kopf[0] === futter[0] && kopf[1] === futter[1];
    const koerper = frisst ? schlange : schlange.slice(0, -1);
    const wand = kopf[0] < 0 || kopf[1] < 0 || kopf[0] >= FELDER || kopf[1] >= FELDER;
    if (wand || koerper.some((t) => t[0] === kopf[0] && t[1] === kopf[1])) {
      ende(false);
      return false;
    }
    schwanzAlt = schlange[schlange.length - 1];
    schlange = [kopf, ...koerper];
    if (frisst) {
      punkte++;
      gefressenZeit = performance.now();
      if (!ruhig) {
        for (let i = 0; i < 10; i++) {
          const w = (i / 10) * Math.PI * 2;
          funken.push({ x: kopf[0], y: kopf[1], dx: Math.cos(w), dy: Math.sin(w), zeit: gefressenZeit });
        }
      }
      legeFutter();
      zeigeTexte();
      if (!futter) {
        ende(true);
        return false;
      }
    }
    return true;
  }

  function bild(jetzt) {
    if (zustand !== "laeuft") return;
    const dauer = Math.max(TEMPO_MAX, TEMPO_START - punkte * 4);
    anteil += Math.min(jetzt - letztesBild, 100) / dauer;
    letztesBild = jetzt;
    while (anteil >= 1) {
      if (!schritt()) return;
      anteil -= 1;
    }
    male(jetzt);
    requestAnimationFrame(bild);
  }

  /* ---------- Zustände ---------- */
  function los() {
    if (zustand === "laeuft" || (zustand === "ende" && Date.now() - endeZeit < 500)) return;
    if (zustand === "ende") neu();
    zustand = "laeuft";
    letztesBild = performance.now();
    zeigeTexte();
    requestAnimationFrame(bild);
  }

  function pause() {
    if (zustand !== "laeuft") return;
    zustand = "pause";
    zeigeTexte();
  }

  function ende(gewonnen) {
    zustand = "ende";
    endeZeit = Date.now();
    anteil = 1;
    const neuerRekord = punkte > rekord;
    if (neuerRekord) {
      rekord = punkte;
      try { localStorage.setItem("snake-rekord", String(rekord)); } catch {}
    }
    zeigeTexte(gewonnen ? "Alles voll, gewonnen!" : neuerRekord ? "Neuer Rekord!" : "Game Over");
    male();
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

  function zeigeTexte(endeText) {
    punkteText.textContent = "Punkte: " + punkte;
    rekordText.textContent = "Rekord: " + rekord;
    pauseKnopf.style.visibility = zustand === "laeuft" ? "visible" : "hidden";
    start.hidden = zustand === "laeuft";
    if (zustand === "bereit") {
      startTitel.textContent = "Runde Snake?";
      startHinweis.textContent = "Wischen oder Pfeiltasten zum Lenken";
      startKnopf.textContent = "Starten";
    } else if (zustand === "pause") {
      startTitel.textContent = "Pause";
      startHinweis.textContent = "";
      startKnopf.textContent = "Weiterspielen";
    } else if (zustand === "ende") {
      startTitel.textContent = endeText;
      startHinweis.textContent = `${punkte} ${punkte === 1 ? "Punkt" : "Punkte"}`;
      startKnopf.textContent = "Neue Runde";
    }
  }

  /* ---------- Zeichnen ---------- */
  const misch = (a, b, t) => a + (b - a) * t;

  function kreis(x, y, r, farbe) {
    stift.fillStyle = farbe;
    stift.beginPath();
    stift.arc(x, y, r, 0, Math.PI * 2);
    stift.fill();
  }

  function male(jetzt = performance.now()) {
    const f = canvas.width / (FELDER + 1);         // ein halbes Feld Rand ringsum
    const mitte = (n) => (n + 1) * f;              // Feldnummer -> Pixel
    stift.clearRect(0, 0, canvas.width, canvas.height);

    // Schachbrett
    stift.fillStyle = "rgba(255, 255, 255, 0.028)";
    for (let y = 0; y < FELDER; y++)
      for (let x = y % 2; x < FELDER; x += 2)
        stift.fillRect((x + 0.5) * f, (y + 0.5) * f, f, f);
    stift.strokeStyle = "rgba(255, 255, 255, 0.09)";
    stift.lineWidth = Math.max(1, f * 0.04);
    stift.strokeRect(f / 2, f / 2, FELDER * f, FELDER * f);
    if (zustand === "bereit") return;

    maleApfel(f, mitte, jetzt);
    maleKoerper(f, mitte);
    funken = funken.filter((s) => jetzt - s.zeit < 450);
    funken.forEach((s) => {
      const t = (jetzt - s.zeit) / 450;
      stift.globalAlpha = 1 - t;
      kreis(mitte(s.x + s.dx * (0.6 + t * 1.3)), mitte(s.y + s.dy * (0.6 + t * 1.3)), f * 0.13 * (1 - t * 0.5), "#ffb3ab");
      stift.globalAlpha = 1;
    });
    maleKopf(f, mitte, jetzt);
  }

  function maleApfel(f, mitte, jetzt) {
    if (!futter) return;
    const x = mitte(futter[0]);
    const y = mitte(futter[1]);
    const r = f * 0.36 * (ruhig ? 1 : 1 + Math.sin(jetzt / 220) * 0.06);
    kreis(x - r * 0.35, y + r * 0.1, r * 0.8, "#f85149");
    kreis(x + r * 0.35, y + r * 0.1, r * 0.8, "#f85149");
    kreis(x - r * 0.5, y - r * 0.2, r * 0.2, "#ffc4be");
    stift.strokeStyle = "#a57b52";
    stift.lineWidth = f * 0.08;
    stift.lineCap = "round";
    stift.beginPath();
    stift.moveTo(x, y - r * 0.5);
    stift.lineTo(x + r * 0.12, y - r * 1.15);
    stift.stroke();
    stift.fillStyle = "#56d364";
    stift.beginPath();
    stift.ellipse(x + r * 0.55, y - r * 1.0, r * 0.42, r * 0.2, -0.45, 0, Math.PI * 2);
    stift.fill();
  }

  function kopfPunkt() {
    return [misch(schlange[1][0], schlange[0][0], anteil), misch(schlange[1][1], schlange[0][1], anteil)];
  }

  function maleKoerper(f, mitte) {
    const letztes = schlange[schlange.length - 1];
    const punkteListe = [
      kopfPunkt(),
      ...schlange.slice(1),
      [misch(schwanzAlt[0], letztes[0], anteil), misch(schwanzAlt[1], letztes[1], anteil)]
    ];
    const anzahl = punkteListe.length - 1;
    const ton = (i) => {
      const t = i / anzahl;
      return `rgb(${FARBE_VORN.map((v, k) => Math.round(misch(v, FARBE_HINTEN[k], t))).join(",")})`;
    };
    stift.lineCap = "round";
    // Von hinten nach vorn, damit der Kopf oben liegt.
    for (let i = anzahl; i > 0; i--) {
      const [a, b] = [punkteListe[i], punkteListe[i - 1]];
      const vomEnde = anzahl - i;
      stift.strokeStyle = ton(i);
      stift.lineWidth = f * (vomEnde === 0 ? 0.42 : vomEnde === 1 ? 0.58 : 0.74);
      stift.beginPath();
      stift.moveTo(mitte(a[0]), mitte(a[1]));
      stift.lineTo(mitte(b[0]), mitte(b[1]));
      stift.stroke();
    }
    // Helle Punkte auf dem Rücken
    schlange.slice(1, -1).forEach((t) => kreis(mitte(t[0]), mitte(t[1]), f * 0.13, "rgba(255, 255, 255, 0.4)"));
  }

  function maleKopf(f, mitte, jetzt) {
    const [kx, ky] = kopfPunkt();
    const seit = (jetzt - gefressenZeit) / 260;
    const biss = seit < 1 && !ruhig ? 1 + Math.sin(seit * Math.PI) * 0.22 : 1;
    stift.save();
    stift.translate(mitte(kx), mitte(ky));
    stift.scale(biss, biss);

    if (hatBild) {
      // Das Gesicht bleibt aufrecht und wackelt nur leicht.
      if (!ruhig && zustand === "laeuft") stift.rotate(Math.sin(jetzt / 130) * 0.08);
      const g = f * KOPF_GROESSE;
      stift.drawImage(kopfBild, -g / 2, -g / 2, g, g);
    } else {
      stift.rotate(Math.atan2(WEG[richtung][1], WEG[richtung][0]));
      kreis(0, 0, f * 0.52, "#8be0b2");
      [-1, 1].forEach((seite) => {
        kreis(f * 0.16, seite * f * 0.24, f * 0.17, "#ffffff");
        kreis(f * 0.22, seite * f * 0.24, f * 0.085, "#0b1a13");
      });
    }
    stift.restore();
  }

  function passeGroesseAn() {
    canvas.width = canvas.height = Math.round(feld.clientWidth * Math.min(window.devicePixelRatio || 1, 3));
    stift.imageSmoothingQuality = "high";
    male();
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
  zeigeTexte();
  passeGroesseAn();
}
