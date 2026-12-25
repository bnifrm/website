/* Snake für die Wartungsseite. Wird von seite.js nur bei Wartung geladen.
   Steuerung: überall auf dem Bildschirm wischen, Steuerkreuz, Pfeiltasten oder WASD.
   Leertaste = Pause, Escape = zurück zu den Einstellungen. Gespielt wird im Vollbild.
   Liegt eine kopf.png im Hauptordner, wird sie zum Kopf der Schlange.
   Ohne kopf.png bekommt die Schlange einen gezeichneten Kopf. */
function starteSnake(ziel, version) {
  const FELDER = 15;          // Spielfeld: 15 x 15
  const KOPF_GROESSE = 2;     // Bildkopf in Feldern

  /* ---------- Auswahl: hier kannst du Werte ändern oder Einträge ergänzen ---------- */
  const FRUECHTE = { 1: "1", 3: "3", 5: "5", 10: "10" };
  // start und max: Millisekunden pro Schritt am Anfang und höchstes Tempo (kleiner = schneller)
  const TEMPO = {
    langsam: { name: "Gemütlich", start: 260, max: 150 },
    normal: { name: "Normal", start: 190, max: 90 },
    schnell: { name: "Schnell", start: 130, max: 70 },
    turbo: { name: "Turbo", start: 90, max: 55 }
  };
  // mauer(x, y): true = Hindernis. reihe: Startreihe der Schlange. offen: Ränder ohne Wand.
  const luecke = (n) => (n >= 2 && n <= 4) || (n >= 10 && n <= 12);
  const MAPS = {
    klassisch: { name: "Klassisch", reihe: 7, mauer: () => false },
    endlos: { name: "Endlos", reihe: 7, offen: true, mauer: () => false },
    saeulen: { name: "Säulen", reihe: 7, mauer: (x, y) => [3, 7, 11].includes(x) && [3, 4, 10, 11].includes(y) },
    raeume: { name: "Vier Räume", reihe: 3, mauer: (x, y) => (x === 7 && !luecke(y)) || (y === 7 && !luecke(x)) },
    zickzack: { name: "Zickzack", reihe: 5, mauer: (x, y) => ((y === 3 || y === 11) && x <= 10) || (y === 7 && x >= 4) },
    burg: { name: "Burg", reihe: 1, mauer: (x, y) => { const a = Math.abs(x - 7), b = Math.abs(y - 7); return Math.max(a, b) === 3 && Math.min(a, b) >= 2; } }
  };
  // farbe(s, t): s = Abstand vom Kopf in Feldern, t = 0 (Kopf) bis 1 (Schwanz)
  const verlauf = (a, b) => (s, t) => `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * t)).join(",")})`;
  const streifen = (a, b) => (s) => (Math.floor(s / 0.6) % 2 ? b : a);
  const SKINS = {
    minze: { name: "Minze", kopf: "#86efc5", punkte: true, farbe: verlauf([134, 239, 197], [58, 69, 255]) },
    lava: { name: "Lava", kopf: "#ffe45c", punkte: true, farbe: verlauf([255, 214, 70], [226, 44, 60]) },
    neon: { name: "Neon", kopf: "#ff7ac6", farbe: verlauf([255, 110, 196], [60, 200, 255]) },
    biene: { name: "Biene", kopf: "#ffd43b", farbe: streifen("#ffd43b", "#6b4a00") },
    zucker: { name: "Zuckerstange", kopf: "#ff5c6c", farbe: streifen("#ff5c6c", "#ffffff") },
    regenbogen: { name: "Regenbogen", kopf: "#ff6b6b", farbe: (s) => `hsl(${(s * 32) % 360} 90% 66%)` }
  };
  const OBST = ["#f85149", "#ff9f43", "#b197fc", "#ffd43b"];

  const WEG = { hoch: [0, -1], runter: [0, 1], links: [-1, 0], rechts: [1, 0] };
  const TASTEN = {
    ArrowUp: "hoch", ArrowDown: "runter", ArrowLeft: "links", ArrowRight: "rechts",
    w: "hoch", s: "runter", a: "links", d: "rechts"
  };
  const stil = el("link");
  stil.rel = "stylesheet";
  stil.href = "/snake.css?v=" + version;
  document.head.append(stil);
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Aufbau ---------- */
  const box = el("section", "snake");
  box.setAttribute("aria-label", "Snake-Spiel");
  const leiste = el("div", "snake-leiste");
  const punkteText = el("span", "snake-punkte");
  const rekordText = el("span");
  const pauseKnopf = el("button", "snake-pause", "Pause");
  pauseKnopf.type = "button";
  const zurueckKnopf = el("button", "snake-pause", "Einstellungen");
  zurueckKnopf.type = "button";
  leiste.append(punkteText, rekordText, Ton.knopf(), pauseKnopf, zurueckKnopf);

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
  const kreuz = el("div", "snake-kreuz");
  [["hoch", "Nach oben"], ["links", "Nach links"], ["rechts", "Nach rechts"], ["runter", "Nach unten"]].forEach(([weg, name]) => {
    const b = el("button", "snake-taste " + weg);
    b.type = "button";
    b.setAttribute("aria-label", name);
    // pointerdown statt click: reagiert sofort beim Berühren
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); lenke(weg); });
    kreuz.append(b);
  });
  box.append(leiste, feld, kreuz);
  ziel.append(box);

  /* ---------- Einstellungen ---------- */
  const wahl = { fruechte: "1", tempo: "normal", map: "klassisch", skin: "minze", kopf: "foto", steuerung: "wischen" };
  try {
    const alt = JSON.parse(localStorage.getItem("snake-wahl")) || {};
    if (FRUECHTE[alt.fruechte]) wahl.fruechte = alt.fruechte;
    if (TEMPO[alt.tempo]) wahl.tempo = alt.tempo;
    if (MAPS[alt.map]) wahl.map = alt.map;
    if (SKINS[alt.skin]) wahl.skin = alt.skin;
    if (["foto", "schlange"].includes(alt.kopf)) wahl.kopf = alt.kopf;
    if (["wischen", "kreuz"].includes(alt.steuerung)) wahl.steuerung = alt.steuerung;
  } catch { /* dann gelten die Voreinstellungen */ }

  const optionen = el("div", "snake-optionen");
  box.append(optionen);

  // Eine Gruppe von Knöpfen. neueRunde: Änderung beginnt eine neue Runde.
  function gruppe(titel, schluessel, werte, neueRunde, bildchen) {
    const g = el("div", "snake-gruppe" + (bildchen ? " mit-bild" : ""));
    g.setAttribute("role", "group");
    g.setAttribute("aria-label", titel);
    const reihe = el("div", "snake-reihe");
    Object.entries(werte).forEach(([wert, eintrag]) => {
      const b = el("button", "snake-wahl");
      b.type = "button";
      if (bildchen) b.append(bildchen(eintrag));
      b.append(el("span", "", eintrag.name || eintrag));
      b.setAttribute("aria-pressed", String(wahl[schluessel] === wert));
      b.addEventListener("click", () => {
        if (wahl[schluessel] === wert) return;
        wahl[schluessel] = wert;
        [...reihe.children].forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        try { localStorage.setItem("snake-wahl", JSON.stringify(wahl)); } catch { /* wird nicht gemerkt */ }
        if (neueRunde) {
          zustand = "bereit";
          neu();
          ladeRekord();
        }
        zeigeTexte(startTitel.textContent);
        male();
      });
      reihe.append(b);
    });
    g.append(el("h2", "", titel), reihe);
    optionen.append(g);
    return g;
  }

  function mapBild(map) {
    const c = el("canvas");
    c.width = c.height = 90;
    const s = c.getContext("2d");
    s.fillStyle = "#86efc5";
    for (let y = 0; y < FELDER; y++) for (let x = 0; x < FELDER; x++) if (map.mauer(x, y)) s.fillRect(x * 6, y * 6, 6, 6);
    s.strokeStyle = "#86efc5";
    s.lineWidth = 6;
    if (map.offen) s.setLineDash([9, 9]);
    s.strokeRect(3, 3, 84, 84);
    return c;
  }

  function skinBild(skin) {
    const c = el("canvas");
    c.width = 180;
    c.height = 72;
    const s = c.getContext("2d");
    for (let i = 100; i >= 0; i--) {
      s.fillStyle = skin.farbe(i / 20, i / 100);
      s.beginPath();
      s.arc(154 - i * 1.3, 36 + Math.sin(i / 14) * 14, 13, 0, Math.PI * 2);
      s.fill();
    }
    s.fillStyle = skin.kopf;
    s.beginPath();
    s.arc(156, 36, 17, 0, Math.PI * 2);
    s.fill();
    s.fillStyle = "#14163a";
    [30, 42].forEach((y) => { s.beginPath(); s.arc(162, y, 3.5, 0, Math.PI * 2); s.fill(); });
    return c;
  }

  const stift = canvas.getContext("2d");
  const kopfBild = new Image();
  let hatBild = false;
  kopfBild.onload = () => {
    hatBild = true;
    startBild.src = kopfBild.src;
    kopfGruppe.hidden = false;
    zeigeTexte(startTitel.textContent);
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

  // Jede Kombination aus Map, Tempo und Früchten hat ihren eigenen Rekord.
  function rekordName() {
    const standard = wahl.map === "klassisch" && wahl.tempo === "normal" && wahl.fruechte === "1";
    return standard ? "snake-rekord" : `snake-rekord-${wahl.map}-${wahl.tempo}-${wahl.fruechte}`;
  }
  function ladeRekord() {
    try { rekord = Number(localStorage.getItem(rekordName())) || 0; } catch { rekord = 0; }
  }

  function neu() {
    const y = MAPS[wahl.map].reihe;
    schlange = [[4, y], [3, y], [2, y], [1, y]]; // Kopf zuerst
    schwanzAlt = [1, y];
    futter = [];
    richtung = "rechts";
    naechste = [];
    punkte = 0;
    anteil = 1;
    funken = [];
    legeFutter();
  }

  // Füllt auf, bis so viele Früchte liegen wie eingestellt.
  function legeFutter() {
    const frei = [];
    for (let y = 0; y < FELDER; y++)
      for (let x = 0; x < FELDER; x++)
        if (!MAPS[wahl.map].mauer(x, y) && ![...schlange, ...futter].some((t) => t[0] === x && t[1] === y)) frei.push([x, y]);
    while (futter.length < Number(wahl.fruechte) && frei.length) {
      const [feldFrei] = frei.splice(Math.floor(Math.random() * frei.length), 1);
      futter.push([...feldFrei, OBST[Math.floor(Math.random() * OBST.length)]]);
    }
  }

  // Ein Feld weiter. Gibt false zurück, wenn die Runde vorbei ist.
  function schritt() {
    if (naechste.length) richtung = naechste.shift();
    const kopf = [schlange[0][0] + WEG[richtung][0], schlange[0][1] + WEG[richtung][1]];
    const map = MAPS[wahl.map];
    if (map.offen) kopf.forEach((n, i) => { kopf[i] = (n + FELDER) % FELDER; });
    const frucht = futter.findIndex((t) => t[0] === kopf[0] && t[1] === kopf[1]);
    const frisst = frucht >= 0;
    const koerper = frisst ? schlange : schlange.slice(0, -1);
    const wand = kopf[0] < 0 || kopf[1] < 0 || kopf[0] >= FELDER || kopf[1] >= FELDER || map.mauer(kopf[0], kopf[1]);
    if (wand || koerper.some((t) => t[0] === kopf[0] && t[1] === kopf[1])) {
      ende(false);
      return false;
    }
    schwanzAlt = schlange[schlange.length - 1];
    schlange = [kopf, ...koerper];
    if (frisst) {
      punkte++;
      Ton.spiele("fressen");
      const [{ 2: saft }] = futter.splice(frucht, 1);
      gefressenZeit = performance.now();
      if (!ruhig) {
        for (let i = 0; i < 10; i++) {
          const w = (i / 10) * Math.PI * 2;
          funken.push({ x: kopf[0], y: kopf[1], dx: Math.cos(w), dy: Math.sin(w), zeit: gefressenZeit, farbe: saft });
        }
      }
      legeFutter();
      zeigeTexte();
      if (!futter.length) {
        ende(true);
        return false;
      }
    }
    return true;
  }

  function bild(jetzt) {
    if (zustand !== "laeuft") return;
    const dauer = Math.max(TEMPO[wahl.tempo].max, TEMPO[wahl.tempo].start - punkte * 3);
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
    vollbild(true);
    letztesBild = performance.now();
    zeigeTexte();
    requestAnimationFrame(bild);
  }

  // Im Vollbild liegt nur das Spiel auf dem Bildschirm, die Seite dahinter kann nicht scrollen.
  function vollbild(an) {
    if (box.classList.contains("spielt") === an) return;
    box.classList.toggle("spielt", an);
    document.documentElement.classList.toggle("snake-vollbild", an);
    passeGroesseAn();
    if (!an) box.scrollIntoView({ block: "nearest" });
  }

  function zuEinstellungen() {
    zustand = "bereit";
    neu();
    vollbild(false);
    zeigeTexte();
    male();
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
    Ton.spiele(neuerRekord || gewonnen ? "rekord" : "aus");
    if (neuerRekord) {
      rekord = punkte;
      try { localStorage.setItem(rekordName(), String(rekord)); } catch {}
    }
    zeigeTexte(gewonnen ? "Alles voll, gewonnen!" : neuerRekord ? "Neuer Rekord!" : "Game Over");
    male();
  }

  function lenke(neueRichtung) {
    if (zustand === "ende") return; // nach dem Ende nur per Tippen neu starten, nicht durch einen späten Wisch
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
    pauseKnopf.hidden = zustand !== "laeuft";
    zurueckKnopf.hidden = zustand !== "pause" && zustand !== "ende";
    box.dataset.steuerung = wahl.steuerung;
    start.hidden = zustand === "laeuft";
    startBild.hidden = !hatBild || wahl.kopf !== "foto";
    optionen.inert = zustand === "laeuft"; // während des Spiels nicht aus Versehen verstellen
    if (zustand === "bereit") {
      startTitel.textContent = "Runde Snake?";
      startHinweis.textContent = wahl.steuerung === "kreuz" ? "Lenken mit dem Steuerkreuz" : "Wisch irgendwo auf dem Bildschirm";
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

  // Feld und Hindernisse ändern sich nicht, deshalb werden sie nur einmal gezeichnet.
  const grund = document.createElement("canvas");
  function maleGrund(name, f) {
    grund.name = name;
    grund.width = grund.height = canvas.width;
    const g = grund.getContext("2d");
    // Schachbrett
    g.fillStyle = "rgba(255, 255, 255, 0.028)";
    for (let y = 0; y < FELDER; y++)
      for (let x = y % 2; x < FELDER; x += 2)
        g.fillRect((x + 0.5) * f, (y + 0.5) * f, f, f);
    g.strokeStyle = "rgba(255, 255, 255, 0.09)";
    g.lineWidth = Math.max(1, f * 0.04);
    if (MAPS[wahl.map].offen) g.setLineDash([f * 0.4, f * 0.4]);
    g.strokeRect(f / 2, f / 2, FELDER * f, FELDER * f);
    g.setLineDash([]);

    // Hindernisse
    const map = MAPS[wahl.map];
    for (let y = 0; y < FELDER; y++)
      for (let x = 0; x < FELDER; x++)
        if (map.mauer(x, y)) {
          g.fillStyle = "#4a52a8";
          g.fillRect((x + 0.5) * f, (y + 0.5) * f, f + 0.5, f + 0.5);
          g.fillStyle = "#6d76d6";
          g.fillRect((x + 0.5) * f, (y + 0.5) * f, f + 0.5, f * 0.22);
        }
  }

  function male(jetzt = performance.now()) {
    zellen = [schwanzAlt, ...[...schlange].reverse()];
    const f = canvas.width / (FELDER + 1);         // ein halbes Feld Rand ringsum
    const mitte = (n) => (n + 1) * f;              // Feldnummer -> Pixel
    stift.clearRect(0, 0, canvas.width, canvas.height);

    const name = canvas.width + wahl.map;
    if (grund.name !== name) maleGrund(name, f);
    stift.drawImage(grund, 0, 0);
    if (zustand === "bereit") return;

    futter.forEach((t) => maleObst(t, f, mitte, jetzt));
    maleKoerper(f, mitte);
    funken = funken.filter((s) => jetzt - s.zeit < 450);
    funken.forEach((s) => {
      const t = (jetzt - s.zeit) / 450;
      stift.globalAlpha = 1 - t;
      kreis(mitte(s.x + s.dx * (0.6 + t * 1.3)), mitte(s.y + s.dy * (0.6 + t * 1.3)), f * 0.13 * (1 - t * 0.5), s.farbe);
      stift.globalAlpha = 1;
    });
    maleKopf(f, mitte, jetzt);
  }

  function maleObst([fx, fy, farbe], f, mitte, jetzt) {
    const x = mitte(fx);
    const y = mitte(fy);
    const r = f * 0.36 * (ruhig ? 1 : 1 + Math.sin(jetzt / 220) * 0.06);
    kreis(x - r * 0.35, y + r * 0.1, r * 0.8, farbe);
    kreis(x + r * 0.35, y + r * 0.1, r * 0.8, farbe);
    kreis(x - r * 0.5, y - r * 0.2, r * 0.2, "rgba(255, 255, 255, 0.65)");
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

  // Punkte auf dem Weg der Schlange. u zählt vom alten Schwanzende (0) bis zum Kopf.
  // Beim Gang durch den offenen Rand liegt ein Punkt kurz auf beiden Seiten.
  let zellen = [];
  function wegPunkt(u) {
    const i = Math.min(Math.floor(u), zellen.length - 2);
    const t = u - i;
    const [a, b] = [zellen[i], zellen[i + 1]];
    const d = [0, 1].map((k) => { const n = b[k] - a[k]; return Math.abs(n) > 1 ? -Math.sign(n) : n; });
    const orte = [[a[0] + d[0] * t, a[1] + d[1] * t]];
    if (a[0] + d[0] !== b[0] || a[1] + d[1] !== b[1]) orte.push([b[0] - d[0] * (1 - t), b[1] - d[1] * (1 - t)]);
    return orte;
  }
  const kopfU = () => schlange.length - 1 + anteil;

  function maleKoerper(f, mitte) {
    const skin = SKINS[wahl.skin];
    const vorn = kopfU();
    const gewachsen = schwanzAlt === schlange[schlange.length - 1];
    const hinten = gewachsen ? 1 : anteil;
    const laenge = Math.max(0.01, vorn - hinten);
    // Von hinten nach vorn, damit der Kopf oben liegt.
    for (let s = laenge; s >= 0; s -= 0.12) {
      const farbe = skin.farbe(s, s / laenge);
      const r = f * Math.min(0.37, 0.2 + (laenge - s) * 0.1);
      wegPunkt(vorn - s).forEach(([x, y]) => kreis(mitte(x), mitte(y), r, farbe));
    }
    if (skin.punkte)
      for (let s = 1; s < laenge - 0.5; s++) wegPunkt(vorn - s).forEach(([x, y]) => kreis(mitte(x), mitte(y), f * 0.13, "rgba(255, 255, 255, 0.45)"));
  }

  function maleKopf(f, mitte, jetzt) {
    wegPunkt(kopfU()).forEach(([kx, ky]) => maleKopfBei(kx, ky, f, mitte, jetzt));
  }

  function maleKopfBei(kx, ky, f, mitte, jetzt) {
    const seit = (jetzt - gefressenZeit) / 260;
    const biss = seit < 1 && !ruhig ? 1 + Math.sin(seit * Math.PI) * 0.22 : 1;
    stift.save();
    stift.translate(mitte(kx), mitte(ky));
    stift.scale(biss, biss);

    if (hatBild && wahl.kopf === "foto") {
      // Das Gesicht bleibt aufrecht und wackelt nur leicht.
      if (!ruhig && zustand === "laeuft") stift.rotate(Math.sin(jetzt / 130) * 0.08);
      const g = f * KOPF_GROESSE;
      stift.drawImage(kopfBild, -g / 2, -g / 2, g, g);
    } else {
      stift.rotate(Math.atan2(WEG[richtung][1], WEG[richtung][0]));
      kreis(0, 0, f * 0.52, SKINS[wahl.skin].kopf);
      [-1, 1].forEach((seite) => {
        kreis(f * 0.16, seite * f * 0.24, f * 0.17, "#ffffff");
        kreis(f * 0.22, seite * f * 0.24, f * 0.085, "#14163a");
      });
    }
    stift.restore();
  }

  function passeGroesseAn() {
    const neueBreite = Math.round(feld.clientWidth * Math.min(window.devicePixelRatio || 1, 2)); // mehr als 2 sieht man nicht, kostet aber Akku
    if (!neueBreite) return;
    if (canvas.width !== neueBreite) canvas.width = canvas.height = neueBreite;
    stift.imageSmoothingQuality = "high";
    male();
  }

  /* ---------- Eingaben ---------- */
  start.addEventListener("click", los);
  pauseKnopf.addEventListener("click", pause);
  zurueckKnopf.addEventListener("click", zuEinstellungen);

  let beginn = null;
  // Im Vollbild zählt ein Wisch überall, so verdeckt der Daumen das Feld nicht.
  box.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".snake-kreuz, .snake-pause, .ton-knopf, .snake-optionen")) return;
    if (box.classList.contains("spielt") || feld.contains(e.target)) beginn = [e.clientX, e.clientY];
  });
  // Ältere iOS-Versionen scrollen sonst trotz touch-action.
  box.addEventListener("touchmove", (e) => { if (box.classList.contains("spielt")) e.preventDefault(); }, { passive: false });
  window.addEventListener("pointermove", (e) => {
    if (!beginn) return;
    const dx = e.clientX - beginn[0];
    const dy = e.clientY - beginn[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
    lenke(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "rechts" : "links") : (dy > 0 ? "runter" : "hoch"));
    beginn = [e.clientX, e.clientY]; // Finger darf liegen bleiben und weiterlenken
  });
  ["pointerup", "pointercancel"].forEach((n) => window.addEventListener(n, () => { beginn = null; }));

  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || box.closest("[hidden]")) return; // hidden: gerade ist ein anderes Spiel dran
    const r = TASTEN[e.key] || TASTEN[e.key.toLowerCase()];
    if (r) {
      e.preventDefault();
      if (!e.repeat) lenke(r);
    } else if (e.key === "Escape" && box.classList.contains("spielt")) {
      zuEinstellungen();
    } else if (e.key === " " && zustand === "laeuft") {
      e.preventDefault();
      pause();
    } else if (e.key === " " && document.activeElement?.tagName !== "BUTTON") {
      e.preventDefault();
      los();
    }
  });

  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("blur", pause);
  new ResizeObserver(passeGroesseAn).observe(feld); // Drehen, Split View, Safari-Leiste
  stil.addEventListener("load", passeGroesseAn);

  gruppe("Steuerung", "steuerung", { wischen: "Wischen", kreuz: "Steuerkreuz" }, false);
  gruppe("Früchte", "fruechte", FRUECHTE, true);
  gruppe("Tempo", "tempo", TEMPO, true);
  gruppe("Map", "map", MAPS, true, mapBild);
  gruppe("Skin", "skin", SKINS, false, skinBild);
  const kopfGruppe = gruppe("Kopf", "kopf", { foto: "Foto", schlange: "Schlange" }, false);
  kopfGruppe.hidden = true; // erscheint, sobald kopf.png geladen ist

  neu();
  ladeRekord();
  zeigeTexte();
  passeGroesseAn();
}
