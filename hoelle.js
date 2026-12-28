/* Die Hölle der Quizshow: Level 11 bis 20. Wird von quizshow.js benutzt, sobald jemand Tisch 10 schafft.
   Hier steht das Aussehen: die Welt, die Tische und die Dämonen. Die Hölle ist das verbrannte Studio, auch hier ist alles aus Kästchen.
   Geräusche und Metal-Musik stehen in hoelle-ton.js, Ablauf und Regeln in quizshow.js, die Fragen in quizshow-fragen.json (Level 11 bis 20).
   Reihenfolge der Dämonen ändern: Einträge in DAEMONEN tauschen. */
const Hoelle = (() => {
  const { VOLL, K, FUSS, FERN, BODEN, setze, oval, form, linie, strich, eck, schrift, klemme, misch, sanft, zufall, rest } = Studio; // Werkzeug aus studio.js
  let s;          // der Stift, mit dem gerade gezeichnet wird
  let uhr = 0;    // Spielzeit in Millisekunden
  const sin = Math.sin, cos = Math.cos;
  const beginne = (stift, zeit) => { s = stift; if (zeit !== undefined) uhr = zeit; setze(stift); };
  const mische = (a, b, t) => `rgb(${a.map((v, i) => Math.round(misch(v, b[i], klemme(t)))).join(",")})`;
  const bogen = (farbe, dicke, ax, ay, bx, by, cx, cy) => {
    const dunkel = dicke > 6 && Studio.schatten(farbe);
    [[dunkel || farbe, dicke, 0], ...(dunkel ? [[farbe, dicke * 0.72, dicke * 0.13]] : [])].forEach(([f, d, v]) => { s.strokeStyle = f; s.lineWidth = d; s.beginPath(); s.moveTo(ax - v, ay - v); s.quadraticCurveTo(bx - v, by - v, cx - v, cy - v); s.stroke(); });
  };
  // zeichnet fn einmal normal und einmal gespiegelt
  const paar = (fn) => { fn(1); s.save(); s.scale(-1, 1); fn(-1); s.restore(); };

  // Viele Flammen auf einmal, eckig wie aus Papier geschnitten: jede ist [x, y, halbe Breite, Höhe, Phase]
  function flammen(liste, farben = ["#d8321f", "#ff8420", "#ffdd00"]) {
    [1, 0.66, 0.34].forEach((k, i) => {
      s.fillStyle = farben[i];
      s.beginPath();
      for (const [x, y, breit, hoch, ph] of liste) {
        const b = breit * (i ? k + 0.06 : 1), h = hoch * k * (0.84 + 0.16 * sin(uhr / 105 + ph * 2.3));
        const w = sin(uhr / 160 + ph) * breit * 0.5 * k, v = sin(uhr / 120 + ph * 1.7) * 0.1;
        s.moveTo(x - b, y);
        s.lineTo(x - b * 1.02 + w * 0.15, y - h * (0.34 + v)); s.lineTo(x - b * 0.5 + w * 0.3, y - h * 0.26); s.lineTo(x - b * 0.42 + w * 0.6, y - h * (0.68 - v)); s.lineTo(x - b * 0.12 + w * 0.6, y - h * 0.56);
        s.lineTo(x + w, y - h); s.lineTo(x + b * 0.4 + w * 0.5, y - h * 0.46); s.lineTo(x + b * 0.62 + w * 0.5, y - h * (0.6 + v)); s.lineTo(x + b, y - h * 0.2); s.lineTo(x + b, y);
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
  // grund: Farbe der Tafel dahinter, dunkel hinter hellen Dämonen und glühend hinter dunklen
  const RUMPF = "M-43 80C-44 42-33 34-13 27L13 27C33 34 44 42 43 80L42 116L-42 116Z";
  const DAEMONEN = [
    {
      name: "Zwick", grund: "#2c0d12", titel: "Kobold", groesse: 0.98, haut: "#ff6242", klaue: "#ffd9a0", stimme: 150, maul: [0, 9, 11],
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
      name: "Glotz", grund: "#f0852c", titel: "Zyklop", groesse: 1.05, haut: "#9b5de5", klaue: "#4c2a86", stimme: 95, maul: [0, 15, 14],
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
      name: "Gräfin Fledder", grund: "#e0601f", titel: "Vampirin", groesse: 1.1, haut: "#d8cbe8", klaue: "#c21f3a", stimme: 210, maul: [0, 11, 8],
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
      name: "Knochen-Karl", grund: "#e8701f", titel: "Skelett", groesse: 1.14, haut: "#f1e8d2", klaue: "#f1e8d2", stimme: 120, maul: [0, 15, 11],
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
      name: "Grunzor", grund: "#5c1418", titel: "Schlächter", groesse: 1.2, haut: "#8a9a3c", klaue: "#e9dcb0", stimme: 80, maul: [0, 17, 15],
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
      name: "Frau Achtbein", grund: "#f0852c", titel: "Spinnenkönigin", groesse: 1.22, haut: "#4b2f63", klaue: "#1d1028", stimme: 230, maul: [0, 14, 10],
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
      name: "Schlangella", grund: "#5c1418", titel: "Gorgone", groesse: 1.28, haut: "#5dae78", klaue: "#e8d35a", stimme: 170, maul: [0, 13, 10],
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
      name: "Zerberus", grund: "#ef7d26", titel: "Höllenhund", groesse: 1.32, haut: "#3a2c3a", klaue: "#f1e8d2", stimme: 65, maul: [0, 15, 12],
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
      name: "Baron Asche", grund: "#f59a2c", titel: "Fürst der Flammen", groesse: 1.42, haut: "#2b1a1a", klaue: "#ff8a2e", stimme: 58, maul: [0, 13, 12],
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
      name: "Satan", grund: "#1a0608", titel: "Herr der Hölle", groesse: 1.62, haut: "#b5162b", klaue: "#120608", stimme: 48, maul: [0, 12, 12],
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
    const p = DAEMONEN[nr], atmet = sin(uhr / 620 + nr);
    s.save();
    s.translate(0, 170);
    s.scale(p.groesse * (1 - atmet * 0.006), p.groesse * (1 + atmet * 0.014));
    s.translate(0, -62);
    p.hinten(o);
    s.save();
    s.translate(0, sin(uhr / 500 + nr) * 1.4);
    p.kopfHinten(o);
    s.restore();
    p.koerper(o);
    form("M-8 12L8 12L10 32L-10 32Z", p.haut);
    s.translate(0, sin(uhr / 500 + nr) * 1.4 + o.auf * 1.5);
    s.rotate(sin(uhr / 900 + nr * 2) * 0.025);
    p.kopf(o);
    s.restore();
  }

  /* ---------- Tisch ---------- */
  // o: Zustand des Dämons, weg: 0 = steht da, 1 = zu Asche zerfallen, blitz: 1 = gerade getroffen
  function maleTisch(stift, zeit, nr, level, { o = RUHE, weg = 0, blitz = 0, rueck = 0, ohne = false, statt } = {}) {
    beginne(stift, zeit);
    const p = DAEMONEN[nr], feuer = weg > 0.5 ? 0.35 : 1, b = 80 + nr * 2, oben = 28 - nr * 1.5;
    // verkohlte Tafel aus dem Studio, der Rand brennt
    if (nr < DAEMONEN.length - 1) {
      flammen(Array.from({ length: 7 }, (_, i) => [-b + 8 + i * (b - 8) / 3, oben + 6, 13, (30 + zufall(i + nr) * 22) * feuer, i * 1.7 + nr]));
      eck("#0f0405", -b + 12, 200, -b + 18, 200, -b + 20, BODEN - 2, -b + 12, BODEN - 2); eck("#0f0405", b - 12, 200, b - 18, 200, b - 20, BODEN - 2, b - 12, BODEN - 2);
      eck("#0f0405", -b, oben + 5, -b + 22, oben - 1, -b * 0.4, oben + 4, 4, oben - 2, b * 0.5, oben + 3, b - 14, oben - 2, b, oben + 7, b - 3, 90, b + 1, 140, b - 2, 206, b * 0.3, 203, -b * 0.4, 206, -b + 2, 203, -b - 1, 150, -b + 3, 96);
      s.save(); s.beginPath(); s.rect(-b + 7, oben + 8, 2 * b - 14, 190 - oben); s.clip();
      s.fillStyle = Studio.mischFarbe(p.grund, "#150608", weg > 0.5 ? 0.6 : 0.28); s.fillRect(-b, oben, 2 * b, 200);
      s.fillStyle = Studio.mischFarbe(p.grund, "#150608", weg > 0.5 ? 0.5 : 0.04 + 0.05 * sin(uhr / 300 + nr)); s.beginPath(); s.ellipse(0, 112, 62, 72, 0, 0, VOLL); s.fill();
      s.restore();
    }

    s.save(); // Körper enden am Boden
    s.beginPath(); s.rect(-500, -1200, 1000, 1200 + BODEN + 2); s.clip();
    if (statt) { statt(); beginne(stift, zeit); }
    if (!ohne && weg < 1) {
      s.save();
      if (weg) { // zerfällt: sackt zusammen und wird durchsichtig
        s.beginPath(); s.rect(-200, -200, 400, 372); s.clip();
        s.globalAlpha = 1 - weg * weg;
        s.translate(sin(uhr / 22) * 3 * (1 - weg), 172); s.scale(1 + weg * 0.25, 1 - weg * 0.8); s.translate(0, -172);
      }
      s.translate(rueck, 0);
      maleDaemon(nr, o);
      if (blitz > 0) { s.globalAlpha = blitz * 0.6; s.fillStyle = "#ffffff"; s.beginPath(); s.ellipse(0, 170 - 62 * p.groesse, 44 * p.groesse, 44 * p.groesse, 0, 0, VOLL); s.fill(); s.globalAlpha = 1; }
      s.restore();
    }
    s.restore();
    if (weg > 0 && weg < 1) for (let i = 0; i < 40; i++) { // Asche und Glut in Kästchen
      const w = zufall(i) * VOLL, r = (1 - (1 - weg) ** 2) * (30 + zufall(i + 50) * 100), g = (4 + zufall(i + 9) * 8) * (1 - weg * 0.6);
      s.globalAlpha = 1 - weg * weg;
      s.save(); s.translate(cos(w) * r, 112 + sin(w) * r * 0.8 - weg * 46); s.rotate(w + weg * 4); s.fillStyle = i % 3 === 0 ? "#2a1015" : i % 3 === 1 ? "#ff8420" : "#ffdd00"; s.fillRect(-g / 2, -g / 2, g, g); s.restore();
      s.globalAlpha = 1;
    }
    if (nr < DAEMONEN.length - 1 || weg) { // Namensschild
      const l = p.name.length * 6.6 + 18, y = nr < DAEMONEN.length - 1 ? oben - 12 : 6;
      eck("#0f0405", -l / 2 - 2, y - 1, l / 2 + 1, y - 3, l / 2 + 3, y + 21, 4, y + 23, -l / 2, y + 21);
      schrift(p.name, 0, y + 15.5, 15.5, weg > 0.5 ? "#8c5a45" : "#ffb35c");
    }

    // besessener Tisch: verkohltes Pult mit Augen und glühender Zahl
    const bebt = weg ? 0 : sin(uhr / 45 + nr) * 0.5;
    s.save();
    s.translate(bebt, 0);
    eck("rgba(0, 0, 0, 0.45)", -58, BODEN + 3, 52, BODEN + 3, 92, BODEN + 13, -30, BODEN + 13);
    eck("#1c0a0c", -56, 180, 56, 180, 53, 246, 30, 243, 12, 247, -10, 243, -32, 247, -53, 244);
    eck("#321418", -52, 184, 52, 184, 49, 241, 28, 238, 10, 242, -12, 238, -30, 242, -49, 239);
    eck("#4a2024", -55, 165, 55, 165, 63, 176, -63, 176); eck("#1c0a0c", -63, 176, 63, 176, 62, 183, 34, 186, 8, 183, -22, 187, -62, 183);
    const glut = weg ? "#5a2a22" : "#ff7a1f";
    linie("M-46 190L-40 204L-47 216L-40 234M45 189L38 203L47 215L40 231M-40 204L-32 207M38 203L31 200", glut, 2.2);
    if (!weg && !(sin(uhr / 700 + nr * 3) > 0.97)) paar(() => form("M9 194L28 187L24 197L12 200Z", "#ffdd00"));
    s.font = '800 38px "Fira Sans Condensed", "Arial Narrow", system-ui, sans-serif';
    if (!weg) { s.lineWidth = 7; s.strokeStyle = "rgba(255, 90, 20, 0.5)"; s.strokeText(String(level), 0, 234); }
    schrift(String(level), 0, 234, 38, weg ? "#8c5a50" : "#ffdd00");
    // Klauen auf der Tischkante
    if (!ohne && !weg) paar(() => { oval(34, 170, 9, 6, p.haut); [-6, 0, 6].forEach((d) => form(`M${31.5 + d} 172L${34 + d} 182L${36.5 + d} 172Z`, p.klaue)); });
    s.restore();
  }

  /* ---------- Welt ---------- */
  // glut: 1 = es brennt normal, kleiner = das Feuer geht aus
  function maleHintergrund(stift, zeit, { breite, oben, unten, kamera, glut = 1, ruhig }) {
    beginne(stift, ruhig ? 0 : zeit);
    const links = kamera * FERN - breite / 2, x0 = Math.floor(links / K), spalten = Math.ceil(breite / K) + 1;
    // Der Himmel: jede Reihe Kästchen hat eine Farbe, unten glüht es
    const reihen = Math.ceil((FUSS - oben) / K);
    for (let j = 0; j < reihen; j++) {
      const t = klemme(j / Math.max(18, reihen * 0.8));
      s.fillStyle = t < 0.35 ? mische([255, 150, 40].map((v) => v * misch(0.4, 1, glut)), [226, 74, 30].map((v) => v * misch(0.4, 1, glut)), t / 0.35) : t < 0.7 ? mische([226, 74, 30].map((v) => v * misch(0.4, 1, glut)), [122, 22, 24], (t - 0.35) / 0.35) : mische([122, 22, 24], [40, 9, 14], (t - 0.7) / 0.3);
      s.fillRect(0, FUSS - (j + 1) * K, breite, K + 0.5);
    }
    // Schwarze Sonne aus Kästchen mit flackerndem Kranz, sie steht hinter dem Tisch, an dem man ist
    const stelle = kamera / 360 + 1 / 6, n = Math.floor(stelle), platz = (nr) => Math.round(((nr * 360 - 30) * FERN) / K) * K, mitte = misch(platz(n), platz(n + 1), stelle - n) - links, my = 11;
    const kranz = [[], [], []], sonne = [];
    for (let j = -12; j <= 12; j++) for (let i = -12; i <= 12; i++) {
      const d = Math.hypot(i + 0.5, j + 0.5), rand = 9.2 + 1.7 * sin(Math.atan2(j, i) * 7 + uhr / 700) * sin(uhr / 330 + i) + zufall(i * 31 + j * 17 + Math.floor(uhr / 160)) * 1.3;
      if (d < 7.9) sonne.push([i, j]); else if (d < rand) kranz[d < 8.7 ? 2 : d < 9.8 ? 1 : 0].push([i, j]);
    }
    const kaestchen = (liste, farbe) => { s.fillStyle = farbe; s.beginPath(); liste.forEach(([i, j]) => s.rect(mitte + i * K, FUSS - (my + j + 1) * K, K, K)); s.fill(); };
    s.globalAlpha = misch(0.25, 1, glut);
    kaestchen(kranz[0], "#d8321f"); kaestchen(kranz[1], "#ff8420"); kaestchen(kranz[2], "#ffdd00");
    s.globalAlpha = 1;
    kaestchen(sonne, "#120406");
    // Berge aus Säulen, manche sind Vulkane
    [[0, "#6d171b", 5, 7, 3], [40, "#38090f", 2, 5, 2]].forEach(([v, farbe, tief, hoch, weit], lage) => {
      s.fillStyle = farbe; s.beginPath();
      const lava = [];
      for (let i = Math.floor(x0 / weit) - 1; i <= (x0 + spalten) / weit; i++) {
        const n = Math.round(tief + hoch * (0.5 + 0.5 * sin(i * 0.9 + v)) * zufall(i + v + 1) + (rest(i, 7) === 3 ? 3 : 0));
        s.rect(i * weit * K - links, FUSS - n * K, weit * K, n * K);
        if (!lage && rest(i, 7) === 3) lava.push([i * weit + 1, n]);
      }
      s.fill();
      lava.forEach(([i, n]) => { // Lava läuft in Kästchen herunter, oben spritzt es
        for (let k = 0; k < n; k++) { const an = rest(k + Math.floor(uhr / 240) + i, 4); s.fillStyle = an < 2 ? "#ff8420" : an === 2 ? "#ffdd00" : "#d8321f"; if (k < 4 || an) s.fillRect((i + (k > 2 && k < 6 ? 1 : 0)) * K - links, FUSS - (n - k) * K, K, K); }
        for (let k = 0; k < 6; k++) { const t = (uhr / 1300 + zufall(i + k * 7)) % 1, g = 6 * (1 - t); s.fillStyle = k % 2 ? "#ffdd00" : "#ff8420"; s.fillRect((i + 0.5) * K - links + (zufall(k + i) - 0.5) * 90 * t - g / 2, FUSS - n * K - 90 * t + 110 * t * t, g, g); }
      });
    });
    // Karos und Glutkästchen
    s.strokeStyle = "rgba(20, 4, 8, 0.28)"; s.lineWidth = 1; s.beginPath();
    for (let x = -rest(links, K); x <= breite; x += K) { s.moveTo(x, oben); s.lineTo(x, FUSS); }
    for (let y = FUSS - K; y >= oben; y -= K) { s.moveTo(0, y); s.lineTo(breite, y); }
    s.stroke();
    for (let i = 0; i < breite / 34; i++) {
      const takt = uhr / 1500 + zufall(i) * 5, n = Math.floor(takt), hell = sin((takt - n) * Math.PI);
      s.globalAlpha = hell * 0.8 * glut; s.fillStyle = i % 3 ? "#ff8420" : "#ffdd00";
      s.fillRect((x0 + Math.floor(zufall(n * 3 + i) * spalten)) * K - links, FUSS - (1 + Math.floor(zufall(n + i * 7) * reihen)) * K, K, K);
    }
    s.globalAlpha = 1;
    // Feuerwand direkt hinter den Tischen
    const nah = kamera * 0.88 - breite / 2, wand = [];
    for (let i = Math.floor(nah / 34) - 1; i < (nah + breite) / 34 + 1; i++) wand.push([i * 34 - nah, FUSS + 5, 22, (26 + zufall(i + 11) * 42) * glut, i * 1.3]);
    flammen(wand);
    // Sternschnuppen aus Feuer
    if (!ruhig && glut > 0.95) for (let i = 0; i < 2; i++) {
      const takt = 2700 + i * 1100, n = Math.floor(uhr / takt), t = (uhr % takt) / 900;
      if (t > 1) continue;
      const x = zufall(n + i * 31) * breite * 1.2, y0 = oben - 20, y1 = FUSS - 40;
      for (let k = 6; k >= 0; k--) { const u = t - k * 0.035, g = 13 - k * 1.6; if (u < 0) continue; s.fillStyle = k < 2 ? "#ffffff" : k < 4 ? "#ffdd00" : "#ff8420"; s.save(); s.translate(x - u * 120, misch(y0, y1, u)); s.rotate(u * 9); s.fillRect(-g / 2, -g / 2, g, g); s.restore(); }
    }

    // Boden: verkohlte Fliesen mit glühenden Fugen
    const boden = s.createLinearGradient(0, FUSS, 0, unten);
    boden.addColorStop(0, "#4a1517"); boden.addColorStop(1, "#1c070a");
    s.fillStyle = boden; s.fillRect(0, FUSS, breite, unten - FUSS);
    s.save(); s.beginPath(); s.rect(0, FUSS, breite, unten - FUSS); s.clip();
    const weg = breite / 2, k = Studio.tiefe(unten) / FERN;
    [["#0f0405", 4], [mische([90, 30, 20], [255, 122, 31], glut * (0.72 + 0.12 * sin(uhr / 420))), 1.6]].forEach(([f, d]) => {
      s.strokeStyle = f; s.lineWidth = d; s.beginPath();
      for (let i = Math.floor((kamera * FERN - weg) / (K * 4)); i <= (kamera * FERN + weg) / (K * 4) + 1; i++) { const x = i * K * 4 - kamera * FERN; s.moveTo(weg + x, FUSS); s.lineTo(weg + x * k, unten); }
      [229, 254, 292, 340, 400, 480].forEach((y) => { if (y < unten) { s.moveTo(0, y); s.lineTo(breite, y); } });
      s.stroke();
    });
    s.restore();
    s.fillStyle = "#0f0405"; s.fillRect(0, FUSS - 1, breite, 3);
  }

  // Lavaloch zwischen zwei Tischen: Hier fehlt eine Fliese, darüber springt man
  function maleGrube(stift, zeit, x, y) {
    beginne(stift, zeit);
    eck("#0f0405", x - 30, y - 9, x + 30, y - 9, x + 38, y + 10, x - 38, y + 10);
    eck("#d8321f", x - 27, y - 5, x + 27, y - 5, x + 34, y + 8, x - 34, y + 8);
    eck("#ff8420", x - 25, y - 1, x + 25, y - 1, x + 32, y + 8, x - 32, y + 8);
    const w = sin(uhr / 400) * 6;
    eck("#ffdd00", x - 14 + w, y + 2, x + 12 + w, y + 2, x + 15 + w, y + 6, x - 17 + w, y + 6);
    [0, 1, 2, 3].forEach((i) => { const t = (uhr / 900 + i / 4) % 1, g = 6 * (1 - t); s.fillStyle = i % 2 ? "#ffdd00" : "#ff8420"; s.fillRect(x - 20 + i * 13 - g / 2, y - t * 26 - g / 2, g, g); });
  }

  // Publikum aus Teufelchen, Flammen ganz vorn, Funken in der Luft
  function maleVorne(stift, zeit, { breite, oben, unten, kamera, glut = 1, tobt = 0, ruhig }) {
    beginne(stift, ruhig ? 0 : zeit);
    const nah = kamera * 1.3 - breite / 2;
    for (let i = Math.floor(nah / 38) - 1; i < (nah + breite) / 38 + 1; i++) {
      const wer = zufall(i + 0.5), huepft = tobt ? Math.abs(sin(uhr / 100 + wer * 6)) * 9 * tobt : sin(uhr / 1200 + wer * 8) * 0.6;
      const x = i * 38 - nah + wer * 10, y = unten - 21 - wer * 6 - huepft;
      s.fillStyle = "#0a0203";
      s.beginPath(); s.moveTo(x - 9, y - 3); s.lineTo(x - 15, y - 11); s.lineTo(x - 13, y - 22); s.lineTo(x - 3, y - 9); s.lineTo(x + 3, y - 9); s.lineTo(x + 13, y - 22); s.lineTo(x + 15, y - 11); s.lineTo(x + 9, y - 3); s.fill(); // Hörner
      s.beginPath(); s.ellipse(x, y, 10.5, 10.5, 0, 0, VOLL); s.fill();
      s.beginPath(); s.moveTo(x - 21, y + 40); s.lineTo(x - 18, y + 17); s.lineTo(x - 7, y + 10); s.lineTo(x + 7, y + 10); s.lineTo(x + 18, y + 17); s.lineTo(x + 21, y + 40); s.fill();
      if (tobt && i % 2) { s.strokeStyle = "#0a0203"; s.lineWidth = 3.4; const w = sin(uhr / 110 + wer * 7) * 4; s.beginPath(); s.moveTo(x + 17, y + 22); s.lineTo(x + 19 + w, y - 26); s.moveTo(x + 12 + w, y - 34); s.lineTo(x + 12 + w, y - 26); s.lineTo(x + 26 + w, y - 26); s.lineTo(x + 26 + w, y - 34); s.moveTo(x + 19 + w, y - 26); s.lineTo(x + 19 + w, y - 37); s.stroke(); }
      if (i % 3) { s.fillStyle = "#ff5a2e"; s.beginPath(); s.moveTo(x - 7, y - 3); s.lineTo(x - 1.6, y); s.lineTo(x - 5.4, y + 2); s.moveTo(x + 7, y - 3); s.lineTo(x + 1.6, y); s.lineTo(x + 5.4, y + 2); s.fill(); }
    }
    const feuer = [];
    for (let i = Math.floor(nah / 76) - 1; i < (nah + breite) / 76 + 1; i++) feuer.push([i * 76 - nah + 30, unten + 2, 16, (30 + zufall(i + 70) * 22) * glut, i * 2.1]);
    flammen(feuer);
    if (ruhig) return;
    const hoch = unten - oben;
    for (let i = 0; i < Math.min(60, breite / 11); i++) {
      const t = (uhr / (2600 + zufall(i) * 2600) + zufall(i + 20)) % 1;
      const x = rest(zufall(i + 60) * breite + sin(uhr / 500 + i) * 14 - kamera * 0.9, breite);
      s.globalAlpha = (1 - t) * 0.9 * Math.min(1, glut + 0.1);
      const g = 2 + zufall(i + 80) * 3;
      s.fillStyle = i % 3 ? "#ffb347" : "#ff5a2e";
      s.fillRect(x, unten - t * hoch, g, g);
    }
    s.globalAlpha = 1;
  }

  /* ---------- Loch im Studioboden und Sturz durch den Schacht ---------- */
  // auf: 0 bis 1
  function maleLoch(stift, zeit, x, y, auf) {
    beginne(stift, zeit);
    const r = 48 * auf;
    if (r < 1) return;
    const glut = s.createLinearGradient(0, y - 170 * auf, 0, y);
    glut.addColorStop(0, "rgba(255, 110, 30, 0)"); glut.addColorStop(1, "rgba(255, 130, 40, 0.65)");
    s.fillStyle = glut;
    s.beginPath(); s.moveTo(x - r, y); s.lineTo(x - r * 1.5, y - 170 * auf); s.lineTo(x + r * 1.5, y - 170 * auf); s.lineTo(x + r, y); s.fill();
    [["#0a0305", 1.12, 0], ["#8c1a14", 0.96, 1], ["#ff7a1f", 0.8, 3], ["#ffdd00", 0.5, 5]].forEach(([f, k, tief], n) => {
      s.fillStyle = f; s.beginPath();
      for (let i = 0; i < 16; i++) { const w = (i / 16) * VOLL, q = r * k * (n ? 1 : 0.94 + zufall(i) * 0.26); s.lineTo(x + cos(w) * q, y + tief * auf + sin(w) * q * 0.29); }
      s.fill();
    });
  }
  function maleRisse(stift, x, y, stark) {
    beginne(stift);
    const wege = () => {
      s.beginPath();
      for (let i = 0; i < 9; i++) {
        let w = (i / 9) * VOLL + zufall(i), px = x, py = y;
        s.moveTo(px, py);
        for (let k = 1; k <= 4; k++) { const l = 26 * stark * (0.6 + zufall(i * 5 + k)); w += (zufall(i + k * 3) - 0.5) * 1.1; px += cos(w) * l; py += sin(w) * l * 0.26; s.lineTo(px, py); }
      }
      s.stroke();
    };
    s.strokeStyle = "#0a0305"; s.lineWidth = 6; wege();
    s.strokeStyle = "#ff7a1f"; s.lineWidth = 2.4; wege();
  }
  // t: 0 = gerade durchs Loch, 1 = gleich unten
  function maleSchacht(stift, zeit, { breite, oben, unten, t }) {
    beginne(stift, zeit);
    const hoch = unten - oben, reihen = Math.ceil(hoch / 24) + 1;
    for (let j = 0; j < reihen; j++) { // in Stufen heller, je näher der Grund kommt
      const u = j / reihen;
      s.fillStyle = u > 0.6 ? mische([96, 18, 18], [255, 122, 31], (u - 0.6) / 0.4 * (0.2 + 0.8 * t)) : mische([14, 4, 7], [96, 18, 18], u / 0.6);
      s.fillRect(0, oben + j * 24, breite, 25);
    }
    const lauf = uhr * 1.35;
    for (let i = 0; i < 30; i++) { // vorbeirasende Striche
      const x = breite * (0.14 + 0.72 * zufall(i)), l = 50 + zufall(i + 4) * 130, h = hoch + l;
      const y = unten - ((lauf * (0.7 + zufall(i + 8)) + zufall(i) * h) % h);
      s.fillStyle = `rgba(255, 214, 140, ${0.14 + zufall(i + 2) * 0.3})`; s.fillRect(x, y, 1.5 + zufall(i + 6) * 2.5, l);
    }
    // Brocken aus dem Studio fallen mit: Kästchen von der Wand, Prüfungsbögen, ein Pult
    for (let i = 0; i < 14; i++) {
      const tempo = 0.16 + zufall(i + 3) * 0.34, h = hoch + 160, y = unten + 80 - rest(uhr * tempo + zufall(i) * h, h), x = breite * (0.2 + 0.6 * zufall(i + 40)) + sin(uhr / 500 + i) * 12;
      s.save(); s.translate(x, y); s.rotate(uhr / 340 * (zufall(i + 9) - 0.5) * 2 + i);
      if (i % 3 === 0) { eck("#ffffff", -11, -15, 11, -15, 11, 15, -11, 15); s.fillStyle = "#b9b9b0"; [-8, -3, 2, 7].forEach((z) => s.fillRect(-7, z, z > 5 ? 8 : 14, 1.6)); } else { const g = 8 + zufall(i + 7) * 9; s.fillStyle = i % 3 === 1 ? "#ffdd00" : "#c9ae00"; s.fillRect(-g / 2, -g / 2, g, g); }
      s.restore();
    }
    // Felswände aus Stufen, vorn schneller als hinten
    [0, 1].forEach((seite) => [["#3a0d12", 74, 0.62], ["#16060a", 44, 1]].forEach(([farbe, tief, tempo], e) => {
      s.fillStyle = farbe;
      const kante = seite ? breite : 0, k = seite ? -1 : 1, stufe = 30, v = (lauf * tempo) % stufe, n0 = Math.floor((lauf * tempo) / stufe);
      s.beginPath(); s.moveTo(kante, oben - 80);
      for (let i = -1; i * stufe + oben - v < unten + 60; i++) {
        const n = i + n0 + e * 50 + seite * 90, y = oben + i * stufe - v, w = Math.round(tief * (0.3 + zufall(n) * 0.9) / 12) * 12;
        s.lineTo(kante + k * w, y); s.lineTo(kante + k * w, y + stufe);
      }
      s.lineTo(kante, unten + 90); s.fill();
    }));
    const feuer = [];
    for (let x = -10; x < breite + 30; x += 34) feuer.push([x, unten + 4, 22, 24 + 150 * t * t, x]);
    flammen(feuer);
  }

  /* ---------- Der Dämon wird groß und frisst den Kandidaten ---------- */
  // t: Millisekunden seit Beginn. ziel: wo der Kandidat steht (Mitte des Körpers), relativ zum Tisch.
  const FRISST = { wachsen: 1000, stoss: 1350, schnapp: 1660, kaut: 2100, schluckt: 2950, ruelpst: 3450, fertig: 4300 };
  // teil: "koerper" (hinter dem Tisch) oder "kopf" (davor). schuhe: ihre Farbe, sie fliegen am Ende wieder heraus
  function maleRiese(stift, zeit, nr, t, ziel, teil, schuhe = "#2b2b3a") {
    beginne(stift, zeit);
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
      [0, 1].forEach((i) => { s.save(); s.translate(x - 14 - u * (100 + i * 46), y + my * gH + 14 - 78 * u + 250 * u * u); s.rotate(u * (7 + i * 3)); s.scale(1.25, 1.25); form("M-6-7L5-7C6-3 13-3 14 2L14 4.5L-7 4.5Z", schuhe); s.restore(); });
    }
  }

  // Satan taumelt und stürzt um. t: 0 bis 1 Taumeln, 1 bis 2 Umfallen, ab 2 liegt er.
  function maleSatansFall(stift, zeit, t) {
    beginne(stift, zeit);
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
    beginne(stift, zeit);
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
    beginne(stift, zeit);
    // eine Kugel aus Zacken mit Schweif
    const ort = (u) => [misch(x0, x1, u), misch(y0, y1, u) - sin(u * Math.PI) * 22], [x, y] = ort(t), [vx, vy] = ort(Math.max(0, t - 0.34)), w = Math.atan2(y - vy, x - vx), nx = -sin(w), ny = cos(w);
    [["#2f9fd8", 14], ["#bfefff", 8]].forEach(([f, d]) => eck(f, vx, vy, x + nx * d, y + ny * d, x - nx * d, y - ny * d));
    [["#2f9fd8", 19, 9], ["#bfefff", 14, 7.5], ["#ffffff", 9, 5.5]].forEach(([f, a, b]) => { s.fillStyle = f; s.beginPath(); for (let i = 0; i < 16; i++) { const v = (i / 16) * VOLL + zeit / 70, r = i % 2 ? b : a; s.lineTo(x + cos(v) * r, y + sin(v) * r); } s.fill(); });
  }

  return { DAEMONEN, FRISST, maleHintergrund, maleVorne, maleTisch, maleGrube, maleLoch, maleRisse, maleSchacht, maleRiese, maleSatansFall, maleWanderer, maleBlitz };
})();
