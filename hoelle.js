/* Die Hölle der Quizshow: Level 11 bis 20. Wird von quizshow.js benutzt, sobald jemand Tisch 10 schafft.
   Hier stehen das Aussehen (Welt, Tische, Dämonen), die Geräusche und die Metal-Musik.
   Den Ablauf und die Regeln regelt quizshow.js, die Fragen stehen in quizshow-fragen.json (Level 11 bis 20).
   Reihenfolge der Dämonen ändern: Einträge in DAEMONEN tauschen. */
const Hoelle = (() => {
  const VOLL = Math.PI * 2;
  let s;          // der Stift, mit dem gerade gezeichnet wird
  let uhr = 0;    // Spielzeit in Millisekunden
  const sin = Math.sin, cos = Math.cos;
  const klemme = (t) => Math.max(0, Math.min(1, t));
  const misch = (a, b, t) => a + (b - a) * t;
  const sanft = (t) => { t = klemme(t); return t * t * (3 - 2 * t); };
  const farbe = (a, b, t) => `rgb(${a.map((v, i) => Math.round(misch(v, b[i], klemme(t)))).join(",")})`;
  const zufall = (n) => Math.abs(sin(n * 12.9898) * 43758.5453) % 1; // immer gleich für dieselbe Zahl

  /* ---------- Grundformen ---------- */
  const oval = (x, y, rx, ry, farbe, dreh = 0) => { s.fillStyle = farbe; s.beginPath(); s.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), dreh, 0, VOLL); s.fill(); };
  const pfade = {};
  const form = (d, farbe) => { s.fillStyle = farbe; s.fill(pfade[d] ||= new Path2D(d)); };
  const linie = (d, farbe, dicke) => { s.strokeStyle = farbe; s.lineWidth = dicke; s.stroke(pfade[d] ||= new Path2D(d)); };
  const strich = (farbe, dicke, ...p) => {
    s.strokeStyle = farbe; s.lineWidth = dicke;
    s.beginPath(); s.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) s.lineTo(p[i], p[i + 1]);
    s.stroke();
  };
  const bogen = (farbe, dicke, ax, ay, bx, by, cx, cy) => { s.strokeStyle = farbe; s.lineWidth = dicke; s.beginPath(); s.moveTo(ax, ay); s.quadraticCurveTo(bx, by, cx, cy); s.stroke(); };
  // zeichnet fn einmal normal und einmal gespiegelt
  const paar = (fn) => { fn(1); s.save(); s.scale(-1, 1); fn(-1); s.restore(); };

  // Viele Flammen auf einmal: jede ist [x, y, halbe Breite, Höhe, Phase]
  function flammen(liste, farben = ["#d92a1c", "#ff8420", "#ffe070"]) {
    [1, 0.66, 0.36].forEach((k, i) => {
      s.fillStyle = farben[i];
      s.beginPath();
      for (const [x, y, breit, hoch, ph] of liste) {
        const b = breit * (i ? k + 0.08 : 1), h = hoch * k * (0.86 + 0.14 * sin(uhr / 105 + ph * 2.3));
        const w = sin(uhr / 160 + ph) * breit * 0.45 * k;
        s.moveTo(x - b, y);
        s.bezierCurveTo(x - b * 1.15, y - h * 0.45, x - b * 0.25 + w * 0.4, y - h * 0.5, x + w, y - h);
        s.bezierCurveTo(x + b * 0.35 + w * 0.5, y - h * 0.55, x + b * 1.2, y - h * 0.4, x + b, y);
      }
      s.fill();
    });
  }

  // Glühendes Auge. blick: -1 bis 1, schlitz: Katzenpupille
  function auge(x, y, rx, ry, farbe, { blick = 0, zu = false, schlitz = true, pupille = "#1a0305", dreh = 0 } = {}) {
    if (zu) return strich(pupille, 2, x - rx, y, x + rx, y);
    s.globalAlpha = 0.28;
    oval(x, y, rx * 1.9, ry * 1.9, farbe);
    s.globalAlpha = 1;
    oval(x, y, rx, ry, farbe, dreh);
    if (pupille) oval(x + blick * rx * 0.4, y, schlitz ? rx * 0.24 : rx * 0.45, schlitz ? ry * 0.82 : ry * 0.5, pupille);
  }

  // Maul mit Zähnen. auf: 0 = Grinsen, 1 = weit aufgerissen
  function maul(x, y, b, auf, { innen = "#3a0510", zahn = "#fff4dc", lippe = "#1a0305", spitz = true, zunge = "#c22a3f" } = {}) {
    if (auf < 0.06) {
      s.fillStyle = zahn;
      s.beginPath(); s.moveTo(x - b, y - 1); s.quadraticCurveTo(x, y + b * 0.75, x + b, y - 1); s.quadraticCurveTo(x, y + b * 0.18, x - b, y - 1); s.fill();
      s.strokeStyle = lippe; s.lineWidth = 1.3;
      s.beginPath(); s.moveTo(x - b, y - 1); s.quadraticCurveTo(x, y + b * 0.75, x + b, y - 1); s.quadraticCurveTo(x, y + b * 0.18, x - b, y - 1); s.stroke();
      s.lineWidth = 0.9;
      s.beginPath();
      for (let i = -2; i <= 2; i++) { const u = i / 3, d = 1 - u * u; s.moveTo(x + u * b, y - 1 + d * b * 0.1); s.lineTo(x + u * b, y - 1 + d * b * 0.37); }
      s.stroke();
      return;
    }
    const rx = b * (1 + auf * 0.22), ry = 1.5 + auf * b * 1.25, cy = y + ry * 0.45;
    oval(x, cy, rx + 1.6, ry + 1.6, lippe);
    oval(x, cy, rx, ry, innen);
    s.save();
    s.beginPath(); s.ellipse(x, cy, rx, ry, 0, 0, VOLL); s.clip();
    oval(x, cy + ry * 0.85, rx * 0.66, ry * 0.55, zunge);
    s.fillStyle = zahn;
    const n = 6, lang = Math.min(ry * 0.62, b * 0.5);
    s.beginPath();
    for (let i = 0; i < n; i++) {
      const x0 = x - rx + (i / n) * rx * 2, x1 = x0 + rx * 2 / n, m = (x0 + x1) / 2, u = (m - x) / rx;
      const kante = Math.sqrt(Math.max(0, 1 - u * u)) * ry;
      const l = lang * (i === 1 || i === n - 2 ? 1.35 : 0.85);
      if (spitz) {
        s.moveTo(x0, cy - ry - 2); s.lineTo(x0, cy - kante + 1); s.lineTo(m, cy - kante + l); s.lineTo(x1, cy - kante + 1); s.lineTo(x1, cy - ry - 2);
        s.moveTo(x0, cy + ry + 2); s.lineTo(x0, cy + kante - 1); s.lineTo(m, cy + kante - l * 0.8); s.lineTo(x1, cy + kante - 1); s.lineTo(x1, cy + ry + 2);
      } else {
        s.rect(x0 + 0.5, cy - ry - 2, x1 - x0 - 1, ry - kante + 2 + l * 0.7);
        s.rect(x0 + 0.5, cy + kante - l * 0.6, x1 - x0 - 1, ry);
      }
    }
    s.fill();
    s.restore();
  }

  /* ---------- Die zehn Dämonen, jeder bedrohlicher als der davor ----------
     Mitte des Kopfs ist 0/0, der Tisch beginnt bei y = 62. groesse vergrößert die ganze Figur.
     hinten: hinter dem Körper (Flügel, Beine). koerper. kopfHinten und kopf bewegen sich beim Fressen zusammen.
     o = { auf: Maul 0 bis 1, blick, zu: blinzelt, wut: 0 bis 1 } */
  const RUMPF = "M-43 80C-44 42-33 34-13 27L13 27C33 34 44 42 43 80L42 116L-42 116Z";
  const DAEMONEN = [
    {
      name: "Zwick", titel: "Kobold", groesse: 0.98, haut: "#ff6242", klaue: "#ffd9a0", stimme: 150, maul: [0, 9, 11],
      hinten() { bogen("#c93a22", 6, 30, 70, 74, 60, 58, 16 + sin(uhr / 300) * 5); form("M58 20L48 8L60-2L70 10Z", "#c93a22"); },
      koerper() { form(RUMPF, "#e04a2e"); oval(0, 62, 17, 24, "#ff9a6b"); },
      kopfHinten() { paar(() => { form("M14-4C30-20 44-20 50-14C44 2 30 10 16 10Z", "#e04a2e"); form("M20-2C32-12 40-14 45-12C40-1 30 5 20 6Z", "#ffb08a"); }); },
      kopf(o) {
        paar(() => form("M7-16C6-28 12-34 19-35C17-28 18-22 17-13Z", "#ffd9a0"));
        oval(0, 0, 22, 20, this.haut);
        paar(() => { auge(8.5, -3, 6, 6.5, "#ffe95c", { ...o, schlitz: false }); strich("#8c1e10", 3, 2.5, -9 + o.wut * 2, 15, -13); });
        oval(0, 4, 2.4, 1.8, "#b8341d");
        maul(...this.maul, o.auf);
      }
    },
    {
      name: "Glotz", titel: "Zyklop", groesse: 1.05, haut: "#9b5de5", klaue: "#4c2a86", stimme: 95, maul: [0, 15, 14],
      hinten() {},
      koerper() { form(RUMPF, "#7a3fc9"); [[-24, 58, 5], [22, 52, 4], [28, 66, 6], [-14, 70, 3]].forEach(([x, y, r]) => oval(x, y, r, r, "#5d2aa3")); },
      kopfHinten() { paar(() => form("M12-14C20-34 34-36 40-46C44-28 32-14 20-6Z", "#f3e3c3")); },
      kopf(o) {
        oval(0, 2, 25, 25, this.haut);
        oval(0, -23, 6, 4, "#5d2aa3");
        oval(0, -5, 15, 14, "#5d2aa3");
        if (o.zu) strich("#2a0f52", 3, -11, -5, 11, -5);
        else {
          oval(0, -5, 13, 12, "#fff7e6");
          [[-9, -8, -3, -6], [9, -1, 4, -3], [-8, 0, -3, -2]].forEach((p) => strich("#e8564a", 1, ...p));
          oval(o.blick * 4, -5, 6.5, 6.5, "#ff7a1f"); oval(o.blick * 4, -5, 3, 4.8, "#1a0305"); oval(o.blick * 4 - 2.5, -8, 1.6, 1.6, "#ffffff");
        }
        form(o.wut > 0.5 ? "M-15-12C-8-22 8-22 15-12L0-9Z" : "M-15-10C-8-21 8-21 15-10C6-16-6-16-15-10Z", "#7a3fc9");
        maul(...this.maul, o.auf);
      }
    },
    {
      name: "Gräfin Fledder", titel: "Vampirin", groesse: 1.1, haut: "#d8cbe8", klaue: "#c21f3a", stimme: 210, maul: [0, 11, 8],
      hinten() {
        const w = sin(uhr / 260) * 5;
        paar(() => {
          s.fillStyle = "#3a0d2a";
          s.beginPath(); s.moveTo(20, 44); s.quadraticCurveTo(48, -30 + w, 104, -22 + w);
          s.quadraticCurveTo(92, 4, 100, 26 + w); s.quadraticCurveTo(82, 18, 76, 46); s.quadraticCurveTo(62, 34, 50, 64); s.lineTo(20, 70); s.fill();
          [[104, -22], [100, 26], [76, 46]].forEach(([x, y]) => strich("#6d1c46", 2.4, 24, 42, x, y + (y < 40 ? w : 0)));
        });
      },
      koerper() { form(RUMPF, "#1d0a1c"); form("M-12 28L12 28L0 66Z", "#c21f3a"); paar(() => form("M10 32L38 4L30 46L6 60Z", "#8c1230")); },
      kopfHinten() { paar(() => { form("M8-12L22-46L25-6Z", "#1d0a1c"); form("M13-14L21-37L22-9Z", "#8c5a86"); }); oval(0, -4, 24, 25, "#1d0a1c"); },
      kopf(o) {
        form("M-19-4C-20-26 20-26 19-4C19 12 10 24 0 26C-10 24-19 12-19-4Z", this.haut);
        form("M-21 2C-25-32 25-32 21 2C19-8 12-14 0-4C-12-14-19-8-21 2Z", "#1d0a1c");
        paar(() => { auge(8, 1, 5, 3.6, "#ff2d3f", { ...o, dreh: -0.25 }); strich("#1d0a1c", 2.2, 3, -3 + o.wut, 14, -8); });
        maul(...this.maul, o.auf, { lippe: "#8c1230" });
        if (o.auf < 0.3) paar(() => form("M3.5 12L6.5 12L5 20Z", "#ffffff"));
      }
    },
    {
      name: "Knochen-Karl", titel: "Skelett", groesse: 1.14, haut: "#f1e8d2", klaue: "#f1e8d2", stimme: 120, maul: [0, 15, 11],
      hinten() {},
      koerper() {
        form("M-48 82C-50 40-34 26-16 24L16 24C34 26 50 40 48 82Z", "#241318");
        strich("#d9cdb2", 6, 0, 30, 0, 78);
        [40, 50, 60].forEach((y, i) => bogen("#d9cdb2", 4, -20 + i * 2, y - 2, 0, y + 8, 20 - i * 2, y - 2));
      },
      kopfHinten() { form("M-32 34C-40-22-22-44 0-46C22-44 40-22 32 34L18 40L-18 40Z", "#3a1e28"); form("M-26 32C-32-16-18-36 0-37C18-36 32-16 26 32Z", "#14080c"); },
      kopf(o) {
        oval(0, 12 + o.auf * 9, 12, 11, "#d9cdb2");
        oval(0, -5, 20, 19, this.haut);
        paar(() => {
          oval(8, -4, 6.6, 7.4, "#1a0a0c");
          if (!o.zu) flammen([[8 + o.blick * 2, 1, 3.6, 13 + o.wut * 5, 1]], ["#ff4a1f", "#ff9d2e", "#fff0a0"]);
          strich("#c9bb9c", 1.6, 13, -20, 9, -15, 12, -13);
        });
        form("M0 3L3.5 9L-3.5 9Z", "#1a0a0c");
        maul(...this.maul, Math.max(0.1, o.auf), { spitz: false, zahn: "#fffaf0", lippe: "#a8997a" });
      }
    },
    {
      name: "Grunzor", titel: "Schlächter", groesse: 1.2, haut: "#8a9a3c", klaue: "#e9dcb0", stimme: 80, maul: [0, 17, 15],
      hinten() { paar(() => [[34, 40, 58, 14], [42, 50, 74, 34]].forEach(([x, y, a, b]) => form(`M${x - 6} ${y}L${a} ${b}L${x + 6} ${y + 8}Z`, "#d8d2c4"))); },
      koerper() { form("M-52 82C-54 42-38 32-15 26L15 26C38 32 54 42 52 82L50 122L-50 122Z", "#66732a"); paar(() => { oval(37, 44, 17, 13, "#4a3a34"); oval(37, 42, 11, 8, "#6d5850"); }); form("M-10 30L10 30L4 80L-4 80Z", "#4a3a34"); },
      kopfHinten() { paar(() => { form("M16-8L40-22L30 6Z", "#66732a"); }); form("M-7-16L-4-40L2-24L7-42L9-15Z", "#3a1a12"); },
      kopf(o) {
        form("M-20-14C-16-26 16-26 20-14C24-2 30 14 22 26C12 36-12 36-22 26C-30 14-24-2-20-14Z", this.haut);
        paar(() => { auge(9, -7, 4.4, 4, "#ff5a2e", { ...o, schlitz: false }); form("M2-9L17-17L17-11L3-5Z", "#55611f"); });
        oval(0, 5, 9, 6.5, "#a9b85a"); paar(() => oval(3.6, 5, 2, 2.8, "#3f4817"));
        s.strokeStyle = "#ffcf4d"; s.lineWidth = 2; s.beginPath(); s.arc(0, 11, 4.2, 0.2, Math.PI - 0.2); s.stroke();
        maul(...this.maul, o.auf, { zahn: "#e9dcb0" });
        paar(() => form("M10 25C16 24 19 16 17 6C24 12 24 24 16 30Z", "#fff4d6"));
      }
    },
    {
      name: "Frau Achtbein", titel: "Spinnenkönigin", groesse: 1.22, haut: "#4b2f63", klaue: "#1d1028", stimme: 230, maul: [0, 14, 10],
      hinten() {
        paar((seite) => [0, 1, 2, 3].forEach((i) => {
          const w = sin(uhr / 230 + i * 1.4 + seite) * 5;
          const kx = 46 + i * 13, ky = -36 + i * 24 + w, fx = 72 + i * 11, fy = 20 + i * 18 - w;
          strich("#1d1028", 7 - i * 0.6, 14, 46 + i * 5, kx, ky, fx, fy);
          strich("#6d4590", 2, 14, 45 + i * 5, kx, ky - 1);
          oval(kx, ky, 4, 4, "#6d4590");
        }));
      },
      koerper() { form(RUMPF, "#2c1a3d"); form("M0 40L9 52L0 58L-9 52ZM0 58L11 74L0 70L-11 74Z", "#ff3b4e"); },
      kopfHinten() { for (let i = -3; i <= 3; i++) strich("#1d1028", 2.4, i * 5, -14, i * 8, -31 + Math.abs(i) * 3); },
      kopf(o) {
        oval(0, 0, 23, 22, this.haut);
        oval(0, 8, 16, 12, "#5f3d7c");
        paar(() => {
          auge(7.5, -2, 5, 5.5, "#ff3344", { ...o, schlitz: false });
          [[15, -9, 3], [6, -13, 2.6], [17, 1, 2.2]].forEach(([x, y, r]) => { oval(x, y, r, r, "#ff3344"); oval(x - 0.8, y - 0.8, r * 0.35, r * 0.35, "#ffd0d0"); });
        });
        maul(...this.maul, o.auf);
        paar(() => form("M9 12C17 14 18 24 9 32C12 25 10 20 5 18Z", "#1d1028"));
      }
    },
    {
      name: "Schlangella", titel: "Gorgone", groesse: 1.28, haut: "#5dae78", klaue: "#e8d35a", stimme: 170, maul: [0, 13, 10],
      hinten() {},
      koerper() { form(RUMPF, "#2c6b48"); for (let y = 0; y < 3; y++) for (let x = -2; x <= 2; x++) oval(x * 13 + (y % 2) * 6, 46 + y * 11, 6, 5, y % 2 ? "#3d8a5e" : "#357a52"); form("M-13 28C-6 38 6 38 13 28L18 34C8 46-8 46-18 34Z", "#e8c34a"); },
      kopfHinten() {
        for (let i = 0; i < 9; i++) {
          const w = Math.PI * (1.02 + i * 0.12), t = sin(uhr / 240 + i * 1.7);
          const x = cos(w) * 45 + t * 5, y = sin(w) * 44 - 4 + cos(uhr / 300 + i) * 4;
          const farbe = i % 2 ? "#3d8a5e" : "#8fbf3f";
          bogen(farbe, 7, cos(w) * 15, sin(w) * 14, cos(w + 0.4) * 34 - t * 7, sin(w + 0.4) * 32, x, y);
          oval(x, y, 5.6, 4.6, farbe);
          oval(x - 2, y - 1, 1.2, 1.2, "#ffe95c"); oval(x + 2, y - 1, 1.2, 1.2, "#ffe95c");
          if (sin(uhr / 150 + i * 2.1) > 0.6) strich("#ff3b4e", 1.1, x, y + 3, x + cos(w) * 6, y + 3 + sin(w) * 6);
        }
      },
      kopf(o) {
        form("M-20-6C-20-26 20-26 20-6C21 10 11 26 0 28C-11 26-21 10-20-6Z", this.haut);
        [[0, -17], [-7, -15], [7, -15], [-13, 8], [13, 8]].forEach(([x, y]) => oval(x, y, 3, 2.4, "#4a9665"));
        paar(() => { auge(8.5, -2, 5.6, 4.6, "#fff04a", { ...o, dreh: -0.2 }); strich("#1f4d33", 2.6, 3, -6 + o.wut * 1.5, 16, -11); });
        maul(...this.maul, o.auf, { lippe: "#1f4d33" });
        if (o.auf < 0.25 && sin(uhr / 420) > 0.2) { strich("#ff3b4e", 1.8, 0, 17, 0, 25); strich("#ff3b4e", 1.4, -3, 29, 0, 25, 3, 29); }
      }
    },
    {
      name: "Zerberus", titel: "Höllenhund", groesse: 1.32, haut: "#3a2c3a", klaue: "#f1e8d2", stimme: 65, maul: [0, 15, 12],
      hund(o) {
        paar(() => { form("M8-14L20-42L26-6Z", "#2a1e2b"); form("M13-15L20-33L22-9Z", "#8c2f3a"); });
        form("M-22-8C-20-24 20-24 22-8C24 4 16 14 13 24C8 32-8 32-13 24C-16 14-24 4-22-8Z", this.haut);
        form("M-9-2C-6-8 6-8 9-2L11 16L-11 16Z", "#54414f");
        paar(() => { auge(11, -7, 5, 4, "#ff3a24", { ...o, schlitz: false, dreh: -0.35, pupille: "#fff0a0" }); strich("#1a1019", 3.4, 4, -9, 19, -16); });
        oval(0, 5, 6, 4.2, "#0f080e"); oval(-2, 3.6, 1.6, 1, "#6d5a68");
        maul(...this.maul, o.auf);
      },
      hinten(o) { paar((seite) => { s.save(); s.translate(39, 16 + sin(uhr / 330 + seite) * 2.5); s.rotate(0.24); s.scale(0.74, 0.74); this.hund({ ...o, auf: 0.18 + 0.22 * Math.abs(sin(uhr / 190 + seite)), zu: false }); s.restore(); }); },
      koerper() { form("M-54 82C-56 44-40 30-16 25L16 25C40 30 56 44 54 82L50 118L-50 118Z", "#2a1e2b"); form("M-22 32C-8 42 8 42 22 32L24 41C8 52-8 52-24 41Z", "#8c1a20"); [-15, -5, 5, 15].forEach((x) => form(`M${x - 3.5} ${43 - Math.abs(x) * 0.3}L${x} ${56 - Math.abs(x) * 0.3}L${x + 3.5} ${43 - Math.abs(x) * 0.3}Z`, "#e8e0d0")); },
      kopfHinten() {},
      kopf(o) { this.hund(o); }
    },
    {
      name: "Baron Asche", titel: "Fürst der Flammen", groesse: 1.42, haut: "#2b1a1a", klaue: "#ff8a2e", stimme: 58, maul: [0, 13, 12],
      hinten() {
        paar(() => { form("M18 40L60-18L56 26L92 0L74 44L104 40L62 82Z", "#120a0c"); });
        flammen([[-46, 40, 13, 62, 0.4], [46, 40, 13, 62, 2.2], [-66, 58, 10, 44, 3.1], [66, 58, 10, 44, 4.8]]);
      },
      koerper(o) {
        form("M-52 82C-54 42-36 32-15 26L15 26C36 32 54 42 52 82L48 114L-48 114Z", "#1d1114");
        paar(() => { form("M20 32L58 20L50 52L26 50Z", "#3a2327"); form("M40 24L52 4L54 26Z", "#3a2327"); });
        s.globalAlpha = 0.75 + 0.25 * sin(uhr / 210);
        linie("M0 34L-6 46L4 56L-3 70M-6 46L-20 52M4 56L18 60L24 72", "#ff7a1f", 2.6);
        s.globalAlpha = 1;
      },
      kopfHinten(o) {
        flammen([[-10, -10, 11, 40 + o.wut * 12, 0.3], [0, -12, 13, 54 + o.wut * 16, 1.9], [11, -10, 11, 42 + o.wut * 12, 3.6]]);
      },
      kopf(o) {
        form("M-19-10C-16-24 16-24 19-10C22 4 13 20 0 30C-13 20-22 4-19-10Z", this.haut);
        paar(() => {
          // Widderhörner
          linie("M13-13C34-32 52-14 44 4C39 16 25 13 27 2", "#6d5848", 11);
          linie("M13-13C34-32 52-14 44 4C39 16 25 13 27 2", "#a08a70", 5);
          auge(8, -4, 6, 4, "#ffd23a", { ...o, dreh: -0.4, pupille: "#ffffff", schlitz: false });
        });
        s.globalAlpha = 0.7 + 0.3 * sin(uhr / 180);
        linie("M0-20L-3-12L2-8M-15 4L-10 9L-13 15M14 5L10 11", "#ff7a1f", 1.8);
        s.globalAlpha = 1;
        maul(...this.maul, Math.max(o.auf, 0.08), { innen: "#ff7a1f", zunge: "#ffe070", zahn: "#120a0c", lippe: "#120a0c" });
      }
    },
    {
      name: "Satan", titel: "Herr der Hölle", groesse: 1.62, haut: "#b5162b", klaue: "#120608", stimme: 48, maul: [0, 12, 12],
      hinten(o) {
        const w = sin(uhr / 420) * 4;
        paar(() => {
          s.fillStyle = "#22060c";
          s.beginPath(); s.moveTo(20, 46); s.quadraticCurveTo(44, -44 + w, 112, -46 + w);
          s.quadraticCurveTo(98, -14, 116, 6 + w); s.quadraticCurveTo(94, 4, 98, 40 + w); s.quadraticCurveTo(76, 28, 66, 68); s.lineTo(20, 80); s.fill();
          [[112, -46], [116, 6], [98, 40]].forEach(([x, y]) => bogen("#6d1220", 2.6, 24, 42, 60, y * 0.5 - 14, x, y + w));
        });
        // Dreizack
        s.save(); s.translate(64, 40); s.rotate(0.1 + sin(uhr / 600) * 0.03);
        strich("#3a2a20", 5, 0, 60, 0, -58);
        linie("M-13-84L-13-66C-13-56 13-56 13-66L13-84M0-90L0-56", "#ffb02e", 4.5);
        [[-13, -84], [13, -84], [0, -90]].forEach(([x, y]) => form(`M${x - 4.5} ${y + 3}L${x} ${y - 9}L${x + 4.5} ${y + 3}Z`, "#ffb02e"));
        s.restore();
      },
      koerper() {
        form("M-54 82C-56 42-40 30-16 25L16 25C40 30 56 42 54 82Z", "#8c0f20");
        form("M-54 80L-50 112L50 112L54 80Z", "#8c0f20");
        paar(() => { form("M2 44L28 40L34 52L26 62L3 60Z", "#a81328"); form("M3 63L20 64L18 73L3 72Z", "#a01226"); form("M30 32L52 18L50 34L62 34L52 50L34 44Z", "#1d0a0c"); });
        form("M-14 28C-5 36 5 36 14 28L0 48Z", "#120608");
        oval(0, 47, 5.5, 5.5, "#ffb02e"); oval(0, 47, 2.6, 2.6, "#120608");
      },
      kopfHinten(o) { flammen([[-13, -14, 8, 28 + o.wut * 14, 0.6], [-4, -16, 9, 40 + o.wut * 18, 2.4], [6, -16, 9, 38 + o.wut * 18, 3.9], [14, -14, 8, 27 + o.wut * 14, 5.2]]); paar(() => form("M16-4L40-14L22 9Z", "#8c0f20")); },
      kopf(o) {
        paar(() => {
          // große gebogene Hörner
          form("M8-13C10-34 34-36 36-62C50-38 38-14 19-6Z", "#1d0a0c");
          form("M33-48C35-54 36-58 36-62C41-52 42-43 40-36C37-39 34-43 33-48Z", "#ff8a2e");
        });
        form("M-20-8C-17-25 17-25 20-8C23 6 13 22 5 32L0 38L-5 32C-13 22-23 6-20-8Z", this.haut);
        form("M-7 28L7 28C6 40 4 48 0 58C-4 48-6 40-7 28Z", "#120608");
        form("M-20-6L-17-20L0-9L17-20L20-6C12-14 6-6 0-5C-6-6-12-14-20-6Z", "#5c0914");
        paar(() => { auge(8.5, -1, 6.4, 4.2, "#ffe23a", { ...o, dreh: -0.35 }); form(`M1 ${-2 + o.wut * 2}L18-13L18-8L3 ${2 + o.wut * 2}Z`, "#120608"); });
        form("M0 1L4 9L0 7.5L-4 9Z", "#6d0c1a");
        maul(...this.maul, Math.max(o.auf, 0.05), { zahn: "#fff4dc", innen: "#2a0307" });
      }
    }
  ];

  const RUHE = { auf: 0, blick: -0.6, wut: 0, zu: false };

  // Ganze Figur hinter dem Tisch. Tischkante bei y = 170, Boden bei 240.
  function maleDaemon(nr, o = RUHE) {
    const p = DAEMONEN[nr];
    s.save();
    s.translate(0, 170);
    s.scale(p.groesse, p.groesse);
    s.translate(0, -62);
    p.hinten(o);
    s.save();
    s.translate(0, sin(uhr / 500 + nr) * 1.1);
    p.kopfHinten(o);
    s.restore();
    p.koerper(o);
    form("M-8 12L8 12L10 32L-10 32Z", p.haut);
    s.translate(0, sin(uhr / 500 + nr) * 1.1);
    p.kopf(o);
    s.restore();
  }

  /* ---------- Tisch ---------- */
  // o: Zustand des Dämons, weg: 0 = steht da, 1 = zu Asche zerfallen, blitz: 1 = gerade getroffen
  function maleTisch(stift, zeit, nr, level, { o = RUHE, weg = 0, blitz = 0, rueck = 0, ohne = false, statt, BODEN = 240 } = {}) {
    s = stift; uhr = zeit;
    const p = DAEMONEN[nr];
    // brennender Torbogen
    const torB = 66 + nr * 2.2, torY = 100 - nr * 2;
    s.fillStyle = "#4a0a10";
    s.beginPath(); s.moveTo(-torB, BODEN); s.lineTo(-torB, torY); s.arc(0, torY, torB, Math.PI, 0); s.lineTo(torB, BODEN); s.fill();
    s.fillStyle = "#7d1414";
    s.beginPath(); s.moveTo(-torB + 9, BODEN); s.lineTo(-torB + 9, torY); s.arc(0, torY, torB - 9, Math.PI, 0); s.lineTo(torB - 9, BODEN); s.fill();
    const feuer = weg > 0.5 ? 0.35 : 1;
    const kranz = [];
    for (let i = 0; i <= 10; i++) { const w = Math.PI * (1 + i / 10); kranz.push([cos(w) * torB, torY + sin(w) * torB + 5, 8, (24 + nr * 1.6) * feuer, i * 1.7 + nr]); }
    [-1, 1].forEach((k) => [150, 195, 240].forEach((y, i) => kranz.push([k * torB, y, 7, 24 * feuer, i + k])));
    flammen(kranz);

    s.save(); // Körper enden am Boden
    s.beginPath(); s.rect(-500, -1200, 1000, 1200 + BODEN + 2); s.clip();
    if (statt) { statt(); s = stift; }
    if (!ohne && weg < 1) {
      s.save();
      if (weg) { // zerfällt: sackt zusammen und wird dunkel
        s.beginPath(); s.rect(-200, -200, 400, 372); s.clip();
        s.globalAlpha = 1 - weg * weg;
        s.translate(sin(uhr / 22) * 3 * (1 - weg), 172); s.scale(1 + weg * 0.25, 1 - weg * 0.8); s.translate(0, -172);
      }
      s.translate(rueck, 0);
      maleDaemon(nr, o);
      if (blitz > 0) { s.globalAlpha = blitz * 0.6; oval(0, 170 - 62 * p.groesse, 44 * p.groesse, 44 * p.groesse, "#ffffff"); s.globalAlpha = 1; }
      s.restore();
    }
    s.restore();
    if (weg > 0 && weg < 1) for (let i = 0; i < 26; i++) {
      const w = zufall(i) * VOLL, r = weg * (30 + zufall(i + 50) * 80);
      s.globalAlpha = 1 - weg;
      const g = 2 + zufall(i + 9) * 4;
      oval(cos(w) * r, 110 + sin(w) * r - weg * 40, g, g, i % 3 ? "#ff8420" : "#2a1015");
      s.globalAlpha = 1;
    }

    // besessener Tisch: Lavagestein mit Augen und glühender Zahl
    const bebt = weg ? 0 : sin(uhr / 45 + nr) * 0.5;
    s.save();
    s.translate(bebt, 0);
    oval(0, BODEN + 4, 74, 8, "rgba(0, 0, 0, 0.5)");
    form("M-56 178L56 178L50 246L30 243L12 247L-10 243L-32 247L-49 244Z", "#2b1216");
    form("M-56 178L-30 178L-36 246L-49 244Z", "#3b1a1e");
    form("M-65 172L-52 168L-30 171L-8 167L20 171L46 167L64 171L62 184L36 187L6 183L-24 187L-50 184L-63 186Z", "#4a2226");
    linie("M-44 192L-38 206L-46 218L-39 236M43 190L37 204L45 216L38 232", "#ff6a1f", 2);
    if (!weg && !(sin(uhr / 700 + nr * 3) > 0.97)) paar(() => form("M10 191L28 186L24 195L12 197Z", "#ffd23a"));
    s.textAlign = "center"; s.textBaseline = "alphabetic";
    s.font = '800 34px "Fira Sans Condensed", system-ui, sans-serif';
    s.lineWidth = 7; s.strokeStyle = weg ? "#4a2226" : "rgba(255, 90, 20, 0.45)";
    s.strokeText(String(level), 0, 231);
    s.fillStyle = weg ? "#8c5a50" : "#ffe070";
    s.fillText(String(level), 0, 231);
    // Klauen auf der Tischkante
    if (!ohne && !weg) paar(() => { oval(34, 169, 9, 6, p.haut); [-6, 0, 6].forEach((d) => form(`M${31.5 + d} 171L${34 + d} 181L${36.5 + d} 171Z`, p.klaue)); });
    s.restore();
  }

  /* ---------- Welt ---------- */
  // glut: 1 = es brennt normal, kleiner = das Feuer geht aus
  function maleHintergrund(stift, zeit, { breite, oben, unten, BODEN, kamera, glut = 1, ruhig }) {
    s = stift; uhr = ruhig ? 0 : zeit;
    const hoch = BODEN - oben;
    const himmel = s.createLinearGradient(0, Math.min(oben, -80), 0, BODEN);
    himmel.addColorStop(0, "#150306"); himmel.addColorStop(0.45, "#4a0a12"); himmel.addColorStop(0.8, farbe([74, 20, 26], [184, 48, 26], glut)); himmel.addColorStop(1, farbe([110, 48, 36], [255, 138, 46], glut));
    s.fillStyle = himmel;
    s.fillRect(0, oben, breite, hoch);

    // schwarze Sonne
    const sx = breite * 0.74 - kamera * 0.02 % 60, sy = Math.max(oben + 46, 40);
    const schein = s.createRadialGradient(sx, sy, 20, sx, sy, 90);
    schein.addColorStop(0, "rgba(255, 170, 60, 0.75)"); schein.addColorStop(1, "rgba(255, 120, 30, 0)");
    s.fillStyle = schein; s.fillRect(sx - 90, sy - 90, 180, 180);
    oval(sx, sy, 24, 24, "#1d0508");

    // Rauch
    s.globalAlpha = 0.3;
    for (let i = 0; i < 7; i++) { const x = ((zufall(i) * 700 + uhr / (60 + i * 9) - kamera * 0.05) % 700 + 700) % 700 - 100; oval(x, oben + 26 + zufall(i + 7) * 70, 74, 15, "#1a0508"); }
    s.globalAlpha = 1;

    // Berge, alle paar Gipfel ein Vulkan
    const fern = kamera * 0.22 - breite / 2;
    for (let i = Math.floor(fern / 88) - 1; i < (fern + breite) / 88 + 1; i++) {
      const x = i * 88 - fern, h = 60 + zufall(i) * 84, vulkan = ((i % 3) + 3) % 3 === 0;
      s.fillStyle = "#380a10";
      s.beginPath(); s.moveTo(x - 66, BODEN); s.lineTo(x - 24, BODEN - h * 0.62); s.lineTo(x - (vulkan ? 12 : 4), BODEN - h); s.lineTo(x + (vulkan ? 12 : 6), BODEN - h + (vulkan ? 0 : 6)); s.lineTo(x + 34, BODEN - h * 0.5); s.lineTo(x + 76, BODEN); s.fill();
      if (vulkan) {
        strich("#ff7a1f", 3, x - 2, BODEN - h, x + 4, BODEN - h * 0.8, x - 6, BODEN - h * 0.6, x + 2, BODEN - h * 0.42);
        flammen([[x, BODEN - h + 3, 11, 30 * glut, i]]);
        for (let k = 0; k < 5; k++) { const t = (uhr / 1500 + zufall(i + k * 7)) % 1, d = (zufall(k + i) - 0.5) * 70; oval(x + d * t, BODEN - h - 60 * t + 90 * t * t, 2.6, 2.6, "#ffb347"); }
      }
    }
    // brennende Reste der Lichterwand aus dem Studio
    const mitte = kamera * 0.55 - breite / 2, feuer = [];
    for (let i = Math.floor(mitte / 52) - 1; i < (mitte + breite) / 52 + 1; i++) {
      const x = i * 52 - mitte, h = 34 + zufall(i + 40) * 74, kipp = (zufall(i + 3) - 0.5) * 18;
      s.fillStyle = "#1f0709";
      s.beginPath(); s.moveTo(x - 6, BODEN); s.lineTo(x - 5 + kipp, BODEN - h); s.lineTo(x + kipp, BODEN - h + 7); s.lineTo(x + 5 + kipp, BODEN - h - 5); s.lineTo(x + 6, BODEN); s.fill();
      feuer.push([x + kipp, BODEN - h + 8, 9, 36 * glut, i]);
    }
    flammen(feuer, ["#a81c18", "#e8601c", "#ffb03a"]);
    // Feuerwand direkt hinter den Tischen
    const nah = kamera * 0.85 - breite / 2, wand = [];
    for (let i = Math.floor(nah / 30) - 1; i < (nah + breite) / 30 + 1; i++) wand.push([i * 30 - nah, BODEN + 4, 19, (34 + zufall(i + 11) * 46) * glut, i * 1.3]);
    flammen(wand);
    // Sternschnuppen aus Feuer
    if (!ruhig && glut > 0.95) for (let i = 0; i < 2; i++) {
      const takt = 2700 + i * 1100, n = Math.floor(uhr / takt), t = (uhr % takt) / 900;
      if (t > 1) continue;
      const x = zufall(n + i * 31) * breite * 1.2, y0 = oben - 20, y1 = BODEN - 70;
      const px = x - t * 120, py = misch(y0, y1, t);
      strich("rgba(255, 170, 70, 0.5)", 6, px + 34, py - (y1 - y0) * 0.16, px, py); oval(px, py, 6, 6, "#ffe9a0");
    }

    // Boden aus Lavagestein
    const boden = s.createLinearGradient(0, BODEN, 0, unten);
    boden.addColorStop(0, "#45151a"); boden.addColorStop(1, "#12050a");
    s.fillStyle = boden; s.fillRect(0, BODEN, breite, unten - BODEN);
    s.fillStyle = farbe([150, 62, 32], [255, 171, 61], glut); s.fillRect(0, BODEN, breite, 2.5);
    const vorn = kamera - breite / 2;
    s.strokeStyle = farbe([120, 44, 26], [255, 106, 31], glut); s.lineWidth = 2;
    s.beginPath();
    for (let i = Math.floor(vorn / 58) - 1; i < (vorn + breite) / 58 + 1; i++) {
      const x = i * 58 - vorn + zufall(i) * 20, y = BODEN + 6 + zufall(i + 5) * 12;
      s.moveTo(x, y); s.lineTo(x + 12, y + 6); s.lineTo(x + 9, y + 13); s.lineTo(x + 25, y + 19); s.moveTo(x + 12, y + 6); s.lineTo(x + 24, y + 3);
    }
    s.stroke();
  }

  // Lavaloch zwischen zwei Tischen, darüber springt man
  function maleGrube(stift, zeit, x, y) {
    s = stift; uhr = zeit;
    oval(x, y, 33, 9, "#1a0508"); oval(x, y + 1, 28, 6.5, "#ff6a1f"); oval(x - 5, y + 1, 15, 3.4, "#ffd04a");
    [0, 1, 2].forEach((i) => { const t = (uhr / 900 + i / 3) % 1; s.globalAlpha = 1 - t; oval(x - 14 + i * 14, y - t * 20, 3 * (1 - t * 0.5), 3 * (1 - t * 0.5), "#ffb347"); s.globalAlpha = 1; });
  }

  // Publikum aus Teufelchen, Flammen ganz vorn, Funken in der Luft
  function maleVorne(stift, zeit, { breite, oben, unten, kamera, glut = 1, tobt = 0, ruhig }) {
    s = stift; uhr = ruhig ? 0 : zeit;
    const nah = kamera * 1.2 - breite / 2;
    for (let i = Math.floor(nah / 36) - 1; i < (nah + breite) / 36 + 1; i++) {
      const wer = zufall(i + 0.5), huepft = tobt ? Math.abs(sin(uhr / 100 + wer * 6)) * 9 * tobt : 0;
      const x = i * 36 - nah + wer * 10, y = unten - 7 - wer * 6 - huepft;
      s.fillStyle = "#0d0306";
      s.beginPath(); s.moveTo(x - 9, y - 4); s.lineTo(x - 11, y - 18); s.lineTo(x - 3, y - 9); s.lineTo(x + 3, y - 9); s.lineTo(x + 11, y - 18); s.lineTo(x + 9, y - 4); s.fill();
      oval(x, y, 10, 10, "#0d0306"); oval(x, y + 18, 17, 12, "#0d0306");
      if (i % 3) paar2(x, y);
    }
    const feuer = [];
    for (let i = Math.floor(nah / 64) - 1; i < (nah + breite) / 64 + 1; i++) feuer.push([i * 64 - nah + 30, unten + 6, 15, (24 + zufall(i + 70) * 20) * glut, i * 2.1]);
    flammen(feuer);
    if (ruhig) return;
    const hoch = unten - oben;
    for (let i = 0; i < 34; i++) {
      const t = (uhr / (2600 + zufall(i) * 2600) + zufall(i + 20)) % 1;
      const x = ((zufall(i + 60) * breite + sin(uhr / 500 + i) * 14 - kamera * 0.9) % breite + breite) % breite;
      s.globalAlpha = (1 - t) * 0.9 * Math.min(1, glut + 0.1);
      const g = 1 + zufall(i + 80) * 1.8;
      s.fillStyle = i % 3 ? "#ffb347" : "#ff5a2e";
      s.fillRect(x, unten - t * hoch, g * 1.6, g * 1.6);
    }
    s.globalAlpha = 1;
  }
  function paar2(x, y) { s.fillStyle = "#ff5a2e"; s.beginPath(); s.ellipse(x - 3.6, y - 1, 2, 1.4, 0.4, 0, VOLL); s.ellipse(x + 3.6, y - 1, 2, 1.4, -0.4, 0, VOLL); s.fill(); }

  /* ---------- Loch im Studioboden und Sturz durch den Schacht ---------- */
  // auf: 0 bis 1
  function maleLoch(stift, zeit, x, y, auf) {
    s = stift; uhr = zeit;
    const r = 46 * auf;
    if (r < 1) return;
    const glut = s.createLinearGradient(0, y - 150 * auf, 0, y);
    glut.addColorStop(0, "rgba(255, 110, 30, 0)"); glut.addColorStop(1, "rgba(255, 130, 40, 0.6)");
    s.fillStyle = glut;
    s.beginPath(); s.moveTo(x - r, y); s.lineTo(x - r * 1.5, y - 150 * auf); s.lineTo(x + r * 1.5, y - 150 * auf); s.lineTo(x + r, y); s.fill();
    s.fillStyle = "#0b0c22";
    s.beginPath();
    for (let i = 0; i <= 18; i++) { const w = (i / 18) * VOLL, k = r * (1.06 + zufall(i % 18) * 0.2); s.lineTo(x + cos(w) * k, y + sin(w) * k * 0.3); }
    s.fill();
    oval(x, y + 1, r * 0.96, r * 0.27, "#5c0d10"); oval(x, y + r * 0.08, r * 0.8, r * 0.18, "#ff6a1f"); oval(x, y + r * 0.12, r * 0.5, r * 0.09, "#ffd04a");
  }
  function maleRisse(stift, x, y, stark) {
    s = stift;
    s.strokeStyle = "#ff6a1f"; s.lineWidth = 2.4;
    s.beginPath();
    for (let i = 0; i < 9; i++) {
      let w = (i / 9) * VOLL + zufall(i), px = x, py = y;
      s.moveTo(px, py);
      for (let k = 1; k <= 4; k++) { const l = 24 * stark * (0.6 + zufall(i * 5 + k)); w += (zufall(i + k * 3) - 0.5) * 1.1; px += cos(w) * l; py += sin(w) * l * 0.26; s.lineTo(px, py); }
    }
    s.stroke();
  }
  // t: 0 = gerade durchs Loch, 1 = gleich unten
  function maleSchacht(stift, zeit, { breite, oben, unten, t }) {
    s = stift; uhr = zeit;
    const g = s.createLinearGradient(0, oben, 0, unten);
    g.addColorStop(0, "#0b0205"); g.addColorStop(0.6, "#3a0810"); g.addColorStop(1, t > 0.5 ? "#ff6a1f" : "#8c1e14");
    s.fillStyle = g; s.fillRect(0, oben, breite, unten - oben);
    const lauf = uhr * 1.35;
    for (let i = 0; i < 22; i++) { // vorbeirasende Striche
      const x = breite * (0.16 + 0.68 * zufall(i)), l = 40 + zufall(i + 4) * 90, h = unten - oben + l;
      const y = unten - ((lauf * (0.7 + zufall(i + 8)) + zufall(i) * h) % h);
      strich(`rgba(255, 190, 120, ${0.12 + zufall(i + 2) * 0.2})`, 2, x, y, x, y + l);
    }
    [0, 1].forEach((seite) => [["#260a10", 74, 0.62], ["#14060a", 46, 1]].forEach(([farbe, tief, tempo], e) => {
      s.fillStyle = farbe;
      const rand = seite ? breite : 0, k = seite ? -1 : 1, schritt = 62, v = (lauf * tempo) % schritt, n0 = Math.floor((lauf * tempo) / schritt);
      s.beginPath(); s.moveTo(rand, oben - 80);
      for (let i = -1; i * schritt + oben - v < unten + 90; i++) {
        const n = i + n0 + e * 50 + seite * 90, y = oben + i * schritt - v;
        s.lineTo(rand + k * tief * (0.55 + zufall(n) * 0.75), y); s.lineTo(rand + k * tief * (0.35 + zufall(n + 0.5) * 0.4), y + schritt * 0.55);
      }
      s.lineTo(rand, unten + 90); s.fill();
    }));
    const feuer = [];
    for (let x = -10; x < breite + 30; x += 34) feuer.push([x, unten + 12, 22, 20 + 130 * t * t, x]);
    flammen(feuer);
  }

  /* ---------- Der Dämon wird groß und frisst den Kandidaten ---------- */
  // t: Millisekunden seit Beginn. ziel: wo der Kandidat steht (Mitte des Körpers), relativ zum Tisch.
  const FRISST = { wachsen: 1000, stoss: 1350, schnapp: 1660, kaut: 2100, schluckt: 2950, ruelpst: 3450, fertig: 4300 };
  // teil: "koerper" (hinter dem Tisch) oder "kopf" (davor)
  function maleRiese(stift, zeit, nr, t, ziel, teil) {
    s = stift; uhr = zeit;
    const p = DAEMONEN[nr];
    const w = sanft(t / FRISST.wachsen);
    const gK = misch(p.groesse, Math.min(2.5, p.groesse * 1.85), w);       // Körper
    const gH = misch(p.groesse, 3.3 + p.groesse * 0.75, w);                // Kopf
    const [mx, my, mb] = p.maul;
    const ruhe = { x: 0, y: misch(170 - 62 * p.groesse, 170 - 40 * gK - 20 * gH, w) };
    const biss = { x: ziel.x - mx * gH, y: ziel.y - (my + mb * 0.55) * gH };
    let k = 0;
    if (t > FRISST.stoss && t <= FRISST.schnapp) k = ((t - FRISST.stoss) / (FRISST.schnapp - FRISST.stoss)) ** 2;
    else if (t > FRISST.schnapp) k = 1 - sanft((t - FRISST.schnapp - 90) / 520);
    const x = misch(ruhe.x, biss.x, k), y = misch(ruhe.y, biss.y, k);
    let auf = 0.15 + 0.1 * sin(uhr / 90);
    if (t < FRISST.schnapp) auf = Math.max(auf, sanft((t - 700) / 700));
    else if (t < FRISST.schnapp + 300) auf = 0;
    else if (t < FRISST.schluckt) auf = 0.02 + 0.22 * Math.abs(sin((t - FRISST.kaut) / 95));
    else auf = t > FRISST.ruelpst && t < FRISST.ruelpst + 420 ? 0.55 : 0;
    const o = { auf, blick: -0.8, wut: 1, zu: t > FRISST.schluckt && t < FRISST.ruelpst };

    if (teil === "koerper") {
      s.save();
      s.translate(0, 172); s.scale(gK, gK); s.translate(0, -62);
      p.hinten(o);
      p.koerper(o);
      s.restore();
      return;
    }
    // Hals, der sich mitstreckt
    const hx = 0, hy = 172 - 30 * gK, kx = x, ky = y + 14 * gH;
    s.lineCap = "round";
    bogen(p.haut, 13 * gK, hx, hy, misch(hx, kx, 0.35), Math.min(hy, ky) - 30 * k, kx, ky);
    if (t > FRISST.schluckt && t < FRISST.ruelpst) { const u = (t - FRISST.schluckt) / (FRISST.ruelpst - FRISST.schluckt); oval(0, misch(ky, hy + 20, u), 13 * gK, 12 * gK, p.haut); }
    s.save();
    s.translate(x + (w < 1 ? sin(uhr / 24) * 3 : 0), y);
    s.rotate(-0.16 * k);
    s.scale(gH, gH);
    p.kopfHinten(o);
    p.kopf(o);
    s.restore();
    // Rülpser: ein Wölkchen und zwei Schuhe
    if (t > FRISST.ruelpst) {
      const u = klemme((t - FRISST.ruelpst) / 800);
      s.globalAlpha = 1 - u;
      [0, 1, 2, 3].forEach((i) => oval(x - 30 - u * 70 - i * 9, y + my * gH + 14 - u * 24 + (i % 2) * 14, 13 + u * 15, 11 + u * 12, "#b7c94a"));
      s.globalAlpha = 1;
      [0, 1].forEach((i) => { s.save(); s.translate(x - 14 - u * (100 + i * 46), y + my * gH + 14 - 78 * u + 250 * u * u); s.rotate(u * (7 + i * 3)); oval(0, 0, 9, 5, "#ffffff"); oval(-3, -4, 5, 4, "#e4e7ff"); s.restore(); });
    }
  }

  // Satan taumelt und stürzt um. t: 0 bis 1 Taumeln, 1 bis 2 Umfallen, ab 2 liegt er.
  function maleSatansFall(stift, zeit, t) {
    s = stift; uhr = zeit;
    const p = DAEMONEN[9], faellt = klemme(t - 1) ** 2.2;
    s.save();
    s.translate(74, 238 - faellt * 6);
    s.rotate((t < 1 ? sin(uhr / 95) * 0.09 * (0.4 + t) : 0) + faellt * 1.5);
    s.translate(-74, -238);
    s.translate(0, 172); s.scale(p.groesse, p.groesse); s.translate(0, -62);
    const o = { auf: t < 1.95 ? 0.75 + 0.2 * sin(uhr / 60) : 0.3, blick: 0, wut: 0, zu: t > 1.9 };
    p.hinten(o); p.kopfHinten(o); p.koerper(o); form("M-8 12L8 12L10 32L-10 32Z", p.haut); p.kopf(o);
    if (t < 2) { // Licht bricht aus ihm heraus
      s.globalAlpha = 0.35 + 0.4 * klemme(t);
      s.fillStyle = "#fff6c8";
      for (let i = 0; i < 9; i++) { const w = i * 0.698 + uhr / 900, l = (40 + zufall(i) * 70) * klemme(t); s.beginPath(); s.moveTo(0, 30); s.lineTo(cos(w) * l * 1.4, 30 + sin(w) * l * 1.4); s.lineTo(cos(w + 0.14) * l * 1.4, 30 + sin(w + 0.14) * l * 1.4); s.fill(); }
      s.globalAlpha = 1;
    }
    s.restore();
  }

  // Dämon zu Fuß, kommt dem Kandidaten entgegen. boden: wo seine Füße stehen
  function maleWanderer(stift, zeit, nr, x, boden, { phase, tempo, richtung, auf }) {
    s = stift; uhr = zeit;
    const p = DAEMONEN[nr], g = p.groesse * 0.86;
    const hebt = Math.abs(sin(phase)) * 5 * tempo;
    oval(x, boden, 40 * g, 7, "rgba(0, 0, 0, 0.45)");
    s.save();
    s.translate(x, boden - hebt);
    s.rotate(sin(phase) * 0.07 * tempo);
    s.scale(-richtung * g, g); // die Dämonen schauen von sich aus nach links
    paar((seite) => { const h = Math.max(0, sin(phase + (seite > 0 ? 0 : Math.PI))) * 9 * tempo; oval(20, -5 - h, 15, 8, p.haut); [-8, 0, 8].forEach((d) => form(`M${17 + d} ${-2}L${20 + d} 5L${23 + d} ${-2}Z`, p.klaue)); });
    s.translate(0, -106);
    const o = { auf, blick: -0.6, wut: 0.4, zu: sin(zeit / 700 + nr) > 0.985 };
    s.save();
    s.beginPath(); s.rect(-300, -400, 600, 500); s.clip();
    p.hinten(o);
    p.kopfHinten(o);
    p.koerper(o);
    form("M-8 12L8 12L10 32L-10 32Z", p.haut);
    p.kopf(o);
    s.restore();
    paar(() => { oval(41, 62, 9, 8, p.haut); [-5, 0, 5].forEach((d) => form(`M${38.5 + d} 66L${41 + d} 76L${43.5 + d} 66Z`, p.klaue)); });
    s.restore();
  }

  // Energieblitz vom Kandidaten zum Dämon, t von 0 bis 1
  function maleBlitz(stift, zeit, x0, y0, x1, y1, t) {
    s = stift; uhr = zeit;
    const x = misch(x0, x1, t), y = misch(y0, y1, t) - sin(t * Math.PI) * 22;
    [0.28, 0.2, 0.12, 0].forEach((d, i) => { const u = Math.max(0, t - d); s.globalAlpha = 0.35 + i * 0.2; oval(misch(x0, x1, u), misch(y0, y1, u) - sin(u * Math.PI) * 22, 4 + i * 2.4, 4 + i * 2.4, i > 2 ? "#ffffff" : "#8fe9ff"); });
    s.globalAlpha = 1;
    strich("#d8f7ff", 2, x - 12, y - 7, x - 3, y + 3, x + 2, y - 5, x + 12, y + 6);
  }

  return { DAEMONEN, FRISST, maleHintergrund, maleVorne, maleTisch, maleGrube, maleLoch, maleRisse, maleSchacht, maleRiese, maleSatansFall, maleWanderer, maleBlitz };
})();
