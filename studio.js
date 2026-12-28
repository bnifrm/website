/* Das Studio der Quizshow: Farben, Kulisse, Prüfer, Kandidaten und Publikum.
   Benutzt von quizshow.js, hoelle.js, vom Vorschaubild in spielstart.js und vom Prüfungsausschuss in ausschuss.js. Hier wird nur gezeichnet, der Ablauf steht in quizshow.js.
   Die Wand ist ein riesiges Blatt Karopapier: Säulen und Zeichen sind ausgemalte Kästchen. Im dunklen Design wird daraus eine Schultafel.
   Maße in Bühneneinheiten: Die Tische stehen bei y = 240, ein Kandidat ist etwa 130 hoch. */
var Studio = window.Studio || (() => {
  const VOLL = Math.PI * 2;
  const sin = Math.sin, cos = Math.cos;
  const klemme = (t, von = 0, bis = 1) => Math.max(von, Math.min(bis, t));
  const misch = (a, b, t) => a + (b - a) * t;
  const sanft = (t) => { t = klemme(t); return t * t * (3 - 2 * t); };
  const feder = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2); // schießt kurz über das Ziel hinaus
  const zufall = (n) => Math.abs(sin(n * 12.9898) * 43758.5453) % 1; // immer gleich für dieselbe Zahl
  const rest = (a, b) => ((a % b) + b) % b;
  let s; // der Stift, mit dem gerade gezeichnet wird

  /* ---------- Farben ---------- */
  const zerlege = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mischFarbe = (a, b, t) => { const p = zerlege(a), q = zerlege(b); return "#" + p.map((v, i) => Math.round(misch(v, q[i], klemme(t))).toString(16).padStart(2, "0")).join(""); };
  const dunkler = (hex, wie = 0.16) => mischFarbe(hex, "#000000", wie);
  const toene = {};
  // Schattenseite einer Farbe, etwas kühler. Durchsichtige Farben haben keine.
  const schatten = (farbe) => (toene[farbe] ??= /^#[0-9a-f]{6}$/i.test(farbe) ? mischFarbe(farbe, "#2a1238", 0.17) : "");

  // Je Farbe zwei Werte: [Licht an, Licht aus]. Am letzten Tisch und nach einem Fehler geht das Licht aus.
  const HEFT = {
    wand: ["#ffdd00", "#14120a"], karo: ["#f2cc00", "#2b2712"], saeule: ["#f7d200", "#242010"], strahl: ["#ffffff", "#fff3c4"], stark: [0.5, 0.2],
    boden: ["#f3ca00", "#0d0c07"], fliese: ["#deb600", "#29250f"], schatten: ["#b98f00", "#000000"], saum: ["#d2a900", "#37310f"],
    volk: ["#000000", "#000000"], volkHinten: ["#4a3b00", "#1c190b"], volkRand: ["#000000", "#6d5f16"], zeichen: ["#000000", "#ffdd00"],
    tafel: ["#24493c", "#24493c"], tafelHell: ["#35614f", "#35614f"], kreide: ["#f5f5ed", "#f5f5ed"], rahmen: ["#000000", "#000000"], gut: ["#00753a", "#35c274"], schlecht: ["#c4122f", "#ff4a5e"]
  };
  const TAFEL = {
    wand: ["#234d40", "#0a1411"], karo: ["#2d5b4c", "#16251f"], saeule: ["#295546", "#11201a"], strahl: ["#f5f5ed", "#f5f5ed"], stark: [0.2, 0.15],
    boden: ["#1b3d33", "#060d0b"], fliese: ["#2a5144", "#152820"], schatten: ["#0f2820", "#000000"], saum: ["#3b6b5a", "#1d342b"],
    volk: ["#050d0a", "#000000"], volkHinten: ["#122c24", "#0d1a15"], volkRand: ["#050d0a", "#3d6354"], zeichen: ["#f5f5ed", "#ffdd00"],
    tafel: ["#ffdd00", "#ffdd00"], tafelHell: ["#ffe95c", "#ffe95c"], kreide: ["#5c4b00", "#5c4b00"], rahmen: ["#050d0a", "#000000"], gut: ["#7fdc9f", "#7fdc9f"], schlecht: ["#ff9d92", "#ff7a70"]
  };
  const nachts = matchMedia("(prefers-color-scheme: dark)");
  let F = {}; // die Farben, die gerade gelten
  const gemischt = new Map();
  function licht(aus = 0) {
    const n = Math.round(klemme(aus) * 40), art = nachts.matches ? TAFEL : HEFT, name = (nachts.matches ? "t" : "h") + n;
    if (!gemischt.has(name)) gemischt.set(name, Object.fromEntries(Object.entries(art).map(([k, [a, b]]) => [k, typeof a === "number" ? misch(a, b, n / 40) : mischFarbe(a, b, n / 40)])));
    F = gemischt.get(name);
    return F;
  }
  licht();
  const durch = (hex, a) => { const [r, g, b] = zerlege(hex); return `rgba(${r}, ${g}, ${b}, ${a})`; };

  /* ---------- Grundformen, jede mit einer Schattenseite rechts unten ---------- */
  function setze(stift) { s = stift; s.lineCap = s.lineJoin = "round"; s.textAlign = "center"; s.textBaseline = "alphabetic"; }
  let lager = new Map();
  function hole(d) { // berechnete Formen
    let p = lager.get(d);
    if (!p) {
      if (lager.size > 3000) lager = new Map(); // Umhänge und Schwänze haben immer neue Maße
      const z = d.match(/-?\d*\.?\d+/g).map(Number), xs = z.filter((_, i) => i % 2 === 0), ys = z.filter((_, i) => i % 2);
      const l = Math.min(...xs), o = Math.min(...ys), r = Math.max(...xs), u = Math.max(...ys);
      p = { pfad: new Path2D(d), l, o, r, u, gross: Math.min(r - l, u - o) > 9 };
      lager.set(d, p);
    }
    return p;
  }
  // ab: ab hier beginnt rechts die Schattenseite, 0 = links, 1 = rechts
  function form(d, farbe, ab = 0.8) {
    const p = hole(d), dunkel = p.gross && schatten(farbe);
    s.fillStyle = farbe; s.fill(p.pfad);
    if (!dunkel) return;
    const b = p.r - p.l;
    s.save(); s.clip(p.pfad); s.fillStyle = dunkel;
    s.beginPath(); s.moveTo(p.l + b * ab, p.o - 1); s.lineTo(p.r + 2, p.o - 1); s.lineTo(p.r + 2, p.u + 1); s.lineTo(p.l + b * (ab - 0.18), p.u + 1); s.fill();
    s.restore();
  }
  const flach = (d, farbe) => { s.fillStyle = farbe; s.fill(hole(d).pfad); };
  const linie = (d, farbe, dicke) => { s.strokeStyle = farbe; s.lineWidth = dicke; s.stroke(hole(d).pfad); };
  const eck = (farbe, ...p) => { s.fillStyle = farbe; s.beginPath(); s.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) s.lineTo(p[i], p[i + 1]); s.closePath(); s.fill(); };
  const zug = (p) => { s.beginPath(); s.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) s.lineTo(p[i], p[i + 1]); s.stroke(); };
  function strich(farbe, dicke, ...p) {
    const dunkel = dicke > 6 && schatten(farbe); // dicke Striche sind Arme, Beine und Stiele
    s.strokeStyle = dunkel || farbe; s.lineWidth = dicke; zug(p);
    if (dunkel) { s.strokeStyle = farbe; s.lineWidth = dicke * 0.74; zug(p.map((v, i) => v - dicke * (i % 2 ? 0.05 : 0.13))); }
  }
  function oval(x, y, rx, ry, farbe, dreh = 0) {
    if (rx <= 0 || ry <= 0) return;
    s.fillStyle = farbe; s.beginPath(); s.ellipse(x, y, rx, ry, dreh, 0, VOLL); s.fill();
    if (Math.min(rx, ry) < 4.4 || !schatten(farbe)) return;
    s.save(); s.translate(x, y); if (dreh) s.rotate(dreh); s.scale(rx, ry);
    s.fillStyle = schatten(farbe); s.beginPath(); s.arc(0, 0, 1, -0.65, 2.36); s.ellipse(0, 0, 1, 0.66, -0.72, Math.PI, 0, true); s.fill();
    s.restore();
  }
  function kasten(x, y, b, h, r, farbe) {
    r = Math.min(r, b / 2, h / 2);
    s.fillStyle = farbe; s.beginPath(); s.moveTo(x + r, y); s.arcTo(x + b, y, x + b, y + h, r); s.arcTo(x + b, y + h, x, y + h, r); s.arcTo(x, y + h, x, y, r); s.arcTo(x, y, x + b, y, r); s.fill();
    if (Math.min(b, h) < 10 || !schatten(farbe)) return;
    s.fillStyle = schatten(farbe); s.beginPath(); s.moveTo(x + Math.min(b * 0.84, b - r), y); s.arcTo(x + b, y, x + b, y + h, r); s.arcTo(x + b, y + h, x, y + h, r); s.lineTo(x + Math.min(b * 0.68, b - r), y + h); s.fill();
  }
  const schrift = (text, x, y, groesse, farbe) => { s.font = `800 ${groesse}px "Fira Sans Condensed", "Arial Narrow", system-ui, sans-serif`; s.fillStyle = farbe; s.fillText(text, x, y); };

  /* ---------- Kulisse ---------- */
  const BODEN = 240;     // hier stehen die Tische
  const FUSS = 212;      // hier geht die Wand in den Boden über
  const K = 12;          // ein Kästchen
  const FERN = 0.72;     // so schnell zieht die Wand vorbei, verglichen mit den Tischen
  const tiefe = (y) => FERN + (y - FUSS) / 135.7;                 // wie nah eine Stelle am Boden ist
  const REIHEN = Array.from({ length: 14 }, (_, n) => 114.3 + 135.7 * 400 / (555.6 - n * 33.3)); // Querlinien am Boden

  // welt: { breite, oben, unten, kamera }. tanz: 0 = Säulen stehen still, 1 = sie tanzen
  function wand(uhr, { breite, oben, kamera }, tanz = 0) {
    s.fillStyle = F.wand; s.fillRect(0, oben, breite, FUSS - oben);
    const links = kamera * FERN - breite / 2, spalte = K * 3;
    s.fillStyle = F.saeule; s.beginPath();
    for (let i = Math.floor(links / spalte); i <= (links + breite) / spalte; i++) {
      const ruhe = 2.5 + 5 * zufall(i + 3) + 1.6 * sin(i * 0.7) + 0.7 * sin(uhr / 1500 + i * 1.9), laut = 3 + 9 * Math.abs(sin(uhr / 170 + i * 1.3) * sin(uhr / 290 + i * 0.7));
      const n = Math.max(1, Math.round(misch(ruhe, laut, tanz)));
      s.rect(i * spalte - links, FUSS - n * K, K * 2, n * K);
    }
    s.fill();
    if (tanz > 0.3) { // einzelne Kästchen blitzen auf
      s.fillStyle = F.strahl; s.beginPath();
      const takt = Math.floor(uhr / 110), reihen = Math.ceil((FUSS - oben) / K);
      for (let i = 0; i < breite / 26; i++) if (zufall(takt + i * 7) > 0.4) s.rect((Math.floor(zufall(takt * 3 + i) * (breite / K + 1)) + Math.floor(links / K)) * K - links, FUSS - (1 + Math.floor(zufall(takt + i * 13 + 5) * reihen)) * K, K, K);
      s.fill();
    }
    s.strokeStyle = F.karo; s.lineWidth = 1; s.beginPath();
    for (let x = -rest(links, K); x <= breite; x += K) { s.moveTo(x, oben); s.lineTo(x, FUSS); }
    for (let y = FUSS - K; y >= oben; y -= K) { s.moveTo(0, y); s.lineTo(breite, y); }
    s.stroke();
  }
  function boden({ breite, unten, kamera }) {
    s.fillStyle = F.boden; s.fillRect(0, FUSS, breite, unten - FUSS);
    s.save(); s.beginPath(); s.rect(0, FUSS, breite, unten - FUSS); s.clip();
    s.strokeStyle = F.fliese; s.lineWidth = 1; s.beginPath();
    const k = tiefe(unten) / FERN, weit = breite / 2;
    for (let i = Math.floor((kamera * FERN - weit) / (K * 2)); i <= (kamera * FERN + weit) / (K * 2) + 1; i++) { const x = i * K * 2 - kamera * FERN; s.moveTo(weit + x, FUSS); s.lineTo(weit + x * k, unten); }
    REIHEN.forEach((y) => { if (y > FUSS + 1 && y < unten) { s.moveTo(0, y); s.lineTo(breite, y); } });
    s.stroke(); s.restore();
    s.fillStyle = F.saum; s.fillRect(0, FUSS - 1, breite, 2);
  }

  /* Zeichen aus Kästchen: Haken, Kreuz, Ziffern … Beim Wechsel klappen die Kästchen in einer Welle um. */
  const ZIFFERN = ["01110110111101111011110110111001110", "00110011100011000110001100011001111", "01110110110001100110011001100011111", "11110000110001101110000110001111110", "00110011101101011010111110001000010", "11111110001111000011000111101101110", "01110110001111011011110111101101110", "11111000110001100110001100110001100", "01110110111101101110110111101101110", "01110110111101101111000111101101110"]
    .map((z) => Array.from({ length: 7 }, (_, y) => z.slice(y * 5, y * 5 + 5).replace(/0/g, ".").replace(/1/g, "#")));
  const BILDER = {
    haken: ["........#", ".......##", "......###", "#....###.", "##..###..", "######...", ".####....", "..##....."],
    kreuz: ["##....##", "###..###", ".######.", "..####..", "..####..", ".######.", "###..###", "##....##"],
    frage: [".####.", "##..##", "....##", "...##.", "..##..", "..##..", "......", "..##.."],
    krone: ["#....#....#", "##..###..##", "###########", "###########", ".#########.", "...........", ".#########."],
    pfeil: ["##....##....##...", ".##....##....##..", "..##....##....##.", "...##....##....##", "..##....##....##.", ".##....##....##..", "##....##....##..."]
  };
  const zahlbild = (n) => String(n).split("").reduce((zeilen, z) => ZIFFERN[z].map((zeile, y) => (zeilen ? zeilen[y] + "." : "") + zeile), null);
  // bild: { art, x, y, farbe, spiegel }, x ist die Mitte und y die Oberkante. farbe: Name aus der Palette. seit: Millisekunden seit dem Wechsel, zu: klappt weg
  function zeichen({ art, x = 0, y = 0, farbe = "zeichen", spiegel = false }, seit, { breite, kamera }, zu = false) {
    const bild = art === null ? null : typeof art === "number" ? zahlbild(art) : BILDER[art];
    if (!bild) return;
    const b = bild[0].length, x0 = Math.round((x * FERN) / K - b / 2) * K - (kamera * FERN - breite / 2), y0 = FUSS - Math.round((FUSS - y) / K) * K;
    s.fillStyle = F[farbe]; s.beginPath();
    bild.forEach((zeile, j) => { for (let i = 0; i < b; i++) {
      if (zeile[spiegel ? b - 1 - i : i] !== "#") continue;
      const t = klemme((seit - (i * 22 + j * 14) - (zu ? 0 : 90)) / 170), g = zu ? 1 - t : feder(t);
      if (g <= 0.02) continue;
      const w = (K - 1) * Math.min(1, g * 1.4), h = (K - 1) * Math.min(1.12, g);
      s.rect(x0 + i * K + 0.5 + (K - 1 - w) / 2, y0 + j * K + 0.5 + (K - 1 - h) / 2, w, h);
    } });
    s.fill();
  }

  /* Scheinwerfer: Kasten an der Decke und ein Strahl bis zum Ziel. stark: 0 bis 1 */
  function strahl(x, y, zx, zy, weite, stark, farbe = F.strahl) {
    if (stark <= 0.01) return;
    const g = s.createLinearGradient(x, y, zx, zy);
    g.addColorStop(0, durch(farbe, F.stark * stark)); g.addColorStop(1, durch(farbe, F.stark * 0.34 * stark));
    s.fillStyle = g; s.beginPath(); s.moveTo(x - 7, y); s.lineTo(x + 7, y); s.lineTo(zx + weite, zy); s.lineTo(zx - weite, zy); s.fill();
    s.fillStyle = durch(farbe, F.stark * 0.75 * stark); s.beginPath(); s.ellipse(zx, zy, weite, weite * 0.17, 0, 0, VOLL); s.fill();
  }
  function lampe(x, y, zx, zy, an = 1, farbe = F.strahl) {
    s.fillStyle = F.rahmen; s.fillRect(x - 1.5, y - 40, 3, 40);
    s.save(); s.translate(x, y); s.rotate(-Math.atan2(zx - x, zy - y));
    s.fillStyle = F.rahmen; s.beginPath(); s.moveTo(-9, -7); s.lineTo(9, -7); s.lineTo(12, 11); s.lineTo(-12, 11); s.fill();
    s.fillStyle = an > 0.05 ? farbe : "#3a3a34"; s.fillRect(-10, 9, 20, 4);
    s.restore();
  }

  /* ---------- Tafel und Pult ---------- */
  // Kreidezeichnungen, für jedes Level eine. Der Platz liegt links und rechts vom Kopf, die Mitte bleibt frei.
  const KREIDE = [
    "M-64 74L-56 50L-48 74M-61 66L-51 66M42 52L52 52C60 52 60 62 52 62L42 62M42 52L42 74L53 74C62 74 62 62 53 62",
    "M-66 50L-66 78L-34 78M-60 78L-60 70M-52 78L-52 63M-44 78L-44 56M38 72L48 62L54 67L66 52M66 52L58 53M66 52L65 60",
    "M-56 66C-64 58-60 46-51 46C-42 46-38 58-46 66L-46 71L-56 71ZM-55 76L-47 76M-51 40L-51 35M-66 54L-71 53M-36 54L-31 53M40 50L64 50L64 70L52 70L46 77L46 70L40 70ZM46 57L58 57M46 63L54 63",
    "M-46 52C-50 45-62 47-60 54C-58 60-46 58-46 66C-46 71-56 72-60 67M-57 56C-62 59-62 64-56 66C-50 69-48 72-50 76C-53 82-62 80-63 75M52 46L52 76M44 76L60 76M38 52L66 52M38 52L33 64L43 64ZM66 52L61 64L71 64Z",
    "M-42 52C-50 44-62 50-62 62C-62 74-50 80-42 72M-68 59L-50 59M-68 65L-50 65M38 70C38 66 62 66 62 70L62 76C62 80 38 80 38 76ZM38 63C38 59 62 59 62 63L62 69M38 63L38 70M38 56C38 52 62 52 62 56L62 62M38 56L38 63",
    "M-50 62L-50 46C-60 46-66 54-66 62C-66 72-58 78-50 78C-42 78-36 72-36 64ZM-45 57L-45 41C-36 42-30 48-30 57ZM40 74L62 48M44 50C48 50 48 57 44 57C40 57 40 50 44 50M58 66C62 66 62 73 58 73C54 73 54 66 58 66",
    "M-50 46C-60 46-66 53-66 62C-66 71-60 78-50 78C-40 78-34 71-34 62C-34 53-40 46-50 46ZM-50 53L-50 63L-43 67M38 52L66 52L66 78L38 78ZM38 59L66 59M44 48L44 55M60 48L60 55M44 66L48 66M55 66L59 66M44 72L48 72",
    "M-66 76L-38 76L-38 50ZM-43 76L-43 71L-38 71M42 50L50 58M50 50L42 58M56 54L66 54M42 66L66 66M42 74C46 68 50 80 54 74C58 68 62 80 66 74",
    "M-58 44L-42 44L-42 53L-58 53ZM-50 53L-50 61M-64 69L-64 61L-36 61L-36 69M-70 69L-58 69L-58 77L-70 77ZM-42 69L-30 69L-30 77L-42 77ZM40 48L66 48L66 68L40 68ZM40 48L53 59L66 48",
    "M-62 46L-40 46C-40 60-44 66-51 67C-58 66-62 60-62 46ZM-62 49C-70 49-69 59-60 59M-40 49C-32 49-33 59-42 59M-51 67L-51 74M-59 75L-43 75M52 42L56 53L68 54L59 61L62 73L52 66L42 73L45 61L36 54L48 53Z"
  ];
  // Rollbare Schultafel hinter dem Prüfer. finale: mit Lichterkette
  function tafel(nr, name, { finale = false, uhr = 0, tobt = 0 } = {}) {
    const f = F.rahmen;
    eck(f, -70, 200, -63, 200, -60, BODEN - 4, -68, BODEN - 4); eck(f, 70, 200, 63, 200, 60, BODEN - 4, 68, BODEN - 4);
    eck(f, -82, 26, 82, 26, 82, 204, -82, 204);
    s.fillStyle = F.tafel; s.fillRect(-77, 31, 154, 166);
    s.save(); s.beginPath(); s.rect(-77, 31, 154, 166); s.clip(); // Lichtkreis hinter dem Kopf
    s.fillStyle = F.tafelHell; s.beginPath(); s.ellipse(0, 112, 58, 66, 0, 0, VOLL); s.fill(); s.restore();
    s.lineCap = s.lineJoin = "round"; linie(KREIDE[(nr - 1) % 10], F.kreide, 2);
    eck("#8a6a3a", -82, 197, 82, 197, 82, 203, -82, 203);
    if (finale) for (let i = 0; i < 34; i++) { // Lampen am Rahmen, das Licht läuft herum
      const u = i / 34 * 664, [x, y] = u < 164 ? [-82 + u, 26] : u < 338 ? [82, 26 + u - 164] : u < 502 ? [82 - (u - 338), 200] : [-82, 200 - (u - 502)];
      const an = (i + Math.floor(uhr / (tobt ? 60 : 130))) % 4 < 2;
      s.fillStyle = an ? "#ffdd00" : "#5c5000"; s.fillRect(x - 3.5, y - 3.5, 7, 7);
    }
    const b = name.length * 6.6 + 16; // Namensschild
    s.fillStyle = "#000000"; s.fillRect(-b / 2 - 1.5, 14.5, b + 3, 23); s.fillStyle = "#ffffff"; s.fillRect(-b / 2, 16, b, 20);
    schrift(name, 0, 31.5, 15.5, "#000000");
  }
  const HAKEN = "M-19 1L-6 14L20-16";
  // gewendet: 0 = Zahl, 1 = Haken. Dazwischen klappt die Vorderseite um.
  function pult(nr, { gewendet = 0, wackelt = 0 } = {}) {
    eck(durch(F.schatten, 0.5), -58, BODEN + 3, 52, BODEN + 3, 92, BODEN + 13, -30, BODEN + 13);
    s.save(); if (wackelt) { s.translate(0, BODEN); s.scale(1 + wackelt * 0.05, 1 - wackelt * 0.07); s.translate(0, -BODEN); }
    eck("#d9d6c8", -56, 180, 56, 180, 53, BODEN + 5, -53, BODEN + 5);
    s.save(); s.translate(0, 213); s.scale(1, Math.max(0.02, Math.abs(cos(Math.PI * gewendet))));
    eck("#ffffff", -52, -29, 52, -29, 49.5, 28, -49.5, 28);
    if (gewendet < 0.5) schrift(String(nr), 0, 17, 50, "#000000");
    else { const l = 62 * klemme((gewendet - 0.62) / 0.38); s.setLineDash([l, 200]); linie(HAKEN, "#00753a", 9); s.setLineDash([]); }
    s.restore();
    eck("#ffffff", -55, 165, 55, 165, 63, 176, -63, 176); eck("#e6e3d6", 20, 165, 55, 165, 63, 176, 30, 176);
    eck("#000000", -63, 176, 63, 176, 62, 183, -62, 183);
    // Prüfungsbögen und ein Glas Wasser
    eck("#cfccbe", -51, 172, -34, 172, -31, 167, -47, 167); eck("#ffffff", -51, 170, -34, 170, -31, 165, -47, 165);
    eck("rgba(150, 205, 230, 0.85)", 41, 160, 50, 160, 49, 172, 42, 172); eck("rgba(255, 255, 255, 0.9)", 40.5, 155, 50.5, 155, 50, 160, 41, 160);
    s.restore();
  }

  /* ---------- Köpfe ---------- */
  // Alle Köpfe sind gleich groß: Mitte bei 0/0, 19 breit und 21 hoch in jede Richtung.
  const PFAD = {
    kurz: "M-20 3L-22-10C-22-30-8-31 0-31C12-32 23-28 22-10L20 3L17-7L10-12L-3-13L-13-11L-17-6Z",
    scheitel: "M-20 3L-22-8C-23-27-9-32 3-31C17-31 25-22 21 1L18-7L12-13C2-9-7-11-13-16L-17-6Z",
    pony: "M-22 4L-23-12C-22-30-10-32 0-32C10-32 22-30 23-12L22 4L18-5C8-3-8-3-18-5Z",
    lang: "M-22 9L-23-10C-22-29-10-32 0-32C10-32 22-29 23-10L22 9C20-5 9-13 0-19C-9-13-20-5-22 9Z",
    bart: "M-19-1C-19 14-15 21-8 25L8 25C15 21 19 14 19-1C16 6 12 7 7 5.5C3 4.5-3 4.5-7 5.5C-12 7-16 6-19-1Z",
    kopf: "M-19-6C-20-28 20-28 19-6C20 8 14 16 8 20C4 22-4 22-8 20C-14 16-20 8-19-6Z",
    schultern: "M-45 82L-44 54C-43 43-37 38-26 34L-12 28L12 28L26 34C37 38 43 43 44 54L45 82Z",
    hemd: "M-10 27L10 27L0 54Z",
    kragen: "M-10 26L-19 33L-12 40L-14 44L-2 58L0 51ZM10 26L19 33L12 40L14 44L2 58L0 51Z",
    krawatte: "M-4 32L4 32L2.5 36L5.5 48L0 54L-5.5 48L-2.5 36Z"
  };
  function haarHinten(p) {
    if (p.frisur === "bob" || p.frisur === "pony") kasten(-26, -25, 52, 49, 13, p.haar);
    if (p.frisur === "lang") kasten(-27, -25, 54, 78, 15, p.haar);
    if (p.frisur === "dutt") oval(0, -33, 11, 10, p.haar);
    if (p.frisur === "locken") for (let i = 0; i < 11; i++) { const w = Math.PI * (0.9 + i * 0.12); oval(cos(w) * 22, sin(w) * 21 - 3, 10, 10, p.haar); }
  }
  function haarVorn(p) {
    if (p.frisur === "kranz") { oval(-19, -2, 5.5, 10, p.haar); oval(19, -2, 5.5, 10, p.haar); }
    if (p.frisur === "wellen" || p.frisur === "locken") { const g = p.frisur === "locken" ? 9 : 8; [[-16, -12], [15, -12], [-9, -19], [10, -19], [1, -21]].forEach(([x, y]) => oval(x, y, g, g, p.haar)); }
    const pfad = { kurz: "kurz", scheitel: "scheitel", pony: "pony", lang: "lang", dutt: "kurz", bob: "scheitel" }[p.frisur];
    if (pfad) form(PFAD[pfad], p.haar);
  }
  // blick: -1 links bis 1 rechts, hoch: -1 oben bis 1 unten, mund: 0 zu bis 1 offen, stimmung: neutral, froh, streng, traurig
  function kopf(p, { blick = 0, hoch = 0, mund = 0, stimmung = "neutral", zu = false } = {}) {
    const b = blick * 3.8, y = hoch * 2.4, haut = p.haut, fein = mischFarbe(haut, "#7a2c1c", 0.34);
    strich(dunkler(haut, 0.2), 13, 0, 14, 0, 28);
    oval(-19, 2, 4, 5.4, haut); oval(19, 2, 4, 5.4, haut);
    form(PFAD.kopf, haut, 0.98);
    if (p.bart) form(PFAD.bart, p.haar);
    haarVorn(p);
    const braue = { neutral: 0, froh: -2, streng: 2.6, traurig: -2.8 }[stimmung];
    [-1, 1].forEach((k) => {
      const x = k * 7.8 + b;
      if (stimmung === "froh" && !p.brille) linie(`M${(x - 3.6).toFixed(1)} ${(y + 1.4).toFixed(1)}Q${x.toFixed(1)} ${(y - 5).toFixed(1)} ${(x + 3.6).toFixed(1)} ${(y + 1.4).toFixed(1)}`, "#1b1420", 2.3);
      else if (zu) strich("#1b1420", 2, x - 3, y + 0.6, x + 3, y + 0.6);
      else { s.fillStyle = "#1b1420"; s.beginPath(); s.ellipse(x, y, 2.7, 3.5, 0, 0, VOLL); s.fill(); s.fillStyle = "#ffffff"; s.beginPath(); s.arc(x - 0.9, y - 1.3, 1, 0, VOLL); s.fill(); }
      if (p.frisur !== "pony") strich(dunkler(p.haar, 0.3), 2.3, x - 4 * k, y - 8 + braue, x + 4 * k, y - 8.4 - braue * 0.45);
      if (p.brille) { s.strokeStyle = "#000000"; s.lineWidth = 2; s.beginPath(); s.arc(x, y * 0.6, 6.6, 0, VOLL); s.stroke(); s.fillStyle = "rgba(255, 255, 255, 0.28)"; s.fill(); }
    });
    if (p.brille) strich("#000000", 2, b - 1.4, y * 0.6 - 0.5, b + 1.4, y * 0.6 - 0.5);
    linie(`M${(b * 1.35 + 0.4).toFixed(1)} ${(y + 1.5).toFixed(1)}L${(b * 1.35 + 2.4 * (blick < 0 ? -1 : 1)).toFixed(1)} ${(y + 6.4).toFixed(1)}L${(b * 1.35 - 0.6).toFixed(1)} ${(y + 6.8).toFixed(1)}`, fein, 1.7); // Nase
    const lippe = p.bart ? "#ffd9cf" : "#8c2f3f", m = y * 0.6;
    if (mund > 0.05) { s.fillStyle = "#5e1626"; s.beginPath(); s.ellipse(b, m + 12.4, 4.2 + mund * 1.6, 1 + mund * 4, 0, 0, VOLL); s.fill(); if (mund > 0.35) { s.fillStyle = "#ffffff"; s.fillRect(b - 3.4, m + 12.4 - mund * 3.6, 6.8, 1.8); } }
    else if (stimmung === "froh") { flach(`M${(b - 7).toFixed(1)} ${(m + 9.6).toFixed(1)}L${(b + 7).toFixed(1)} ${(m + 9.6).toFixed(1)}Q${b.toFixed(1)} ${(m + 21).toFixed(1)} ${(b - 7).toFixed(1)} ${(m + 9.6).toFixed(1)}Z`, "#5e1626"); s.fillStyle = "#ffffff"; s.fillRect(b - 5, m + 9.6, 10, 2.2); }
    else { const h = stimmung === "neutral" ? 13.8 : 9.4; linie(`M${(b - 4.6).toFixed(1)} ${(m + 11.6).toFixed(1)}Q${b.toFixed(1)} ${(m + h).toFixed(1)} ${(b + 4.6).toFixed(1)} ${(m + 11.6).toFixed(1)}`, lippe, 2.1); }
  }

  /* ---------- Die zehn Prüfer ---------- */
  const PRUEFER = [
    { name: "Frau Linde", haut: "#f3cda9", haar: "#9aa0c0", frisur: "dutt", jacke: "#5b3fd1", brille: true },
    { name: "Herr Kaya", haut: "#dba57c", haar: "#2b2333", frisur: "kurz", jacke: "#e8476f", bart: true },
    { name: "Frau Okoye", haut: "#8a5a3c", haar: "#2b1c20", frisur: "locken", jacke: "#ff8f3f" },
    { name: "Herr Brand", haut: "#f6d3b3", haar: "#c9683a", frisur: "scheitel", jacke: "#2f7de0", krawatte: "#ffe45c" },
    { name: "Frau Nowak", haut: "#f9dcc2", haar: "#b8472f", frisur: "bob", jacke: "#1ba39c" },
    { name: "Herr Silva", haut: "#c68a5e", haar: "#3a2a24", frisur: "wellen", jacke: "#7a3fb8", bart: true },
    { name: "Frau Demir", haut: "#e8b890", haar: "#4b2c20", frisur: "lang", jacke: "#d8342b", brille: true },
    { name: "Herr Petersen", haut: "#f4cfae", haar: "#e9ebf5", frisur: "kranz", jacke: "#4553b8", brille: true, krawatte: "#ff9ccf" },
    { name: "Frau Tran", haut: "#f0c9a0", haar: "#1d1b26", frisur: "pony", jacke: "#f08a24" },
    { name: "Herr Dr. Falk", haut: "#a8714b", haar: "#f1f0f6", frisur: "kurz", jacke: "#23265c", bart: true, krawatte: "#ffe45c" }
  ];
  // Ellbogen zwischen Schulter und Hand, l1 und l2 sind Ober- und Unterarm. seite: wohin er zeigt
  function knick(ax, ay, bx, by, l1, l2, seite) {
    const dx = bx - ax, dy = by - ay, d = klemme(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.5, l1 + l2 - 0.2), w = Math.atan2(dy, dx), a = Math.acos(klemme((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)) * seite;
    return [ax + cos(w + a) * l1, ay + sin(w + a) * l1, ax + cos(w) * d, ay + sin(w) * d];
  }
  const TISCHHAND = { l: [-25, 63], r: [25, 63] };
  /* Oberkörper hinter dem Pult. Kopfmitte bei 0/108, die Tischkante liegt bei 170.
     links, rechts: wo die Hände sind, gemessen von der Kopfmitte. haelt: "karte" (mit farbe), "finger", "daumen" oder "stift" */
  function pruefer(p, { blick = 0, hoch = 0, mund = 0, stimmung = "neutral", zu = false, atmet = 0, nickt = 0, schuettelt = 0, neigt = 0 } = {}) {
    s.save(); s.translate(0, 108 + atmet * 0.8);
    const oben = () => { s.translate(schuettelt, nickt + atmet * 0.5); if (neigt) { s.translate(0, 22); s.rotate(neigt); s.translate(0, -22); } };
    s.save(); oben(); haarHinten(p); s.restore();
    form(PFAD.schultern, p.jacke); flach(PFAD.hemd, "#ffffff"); if (p.krawatte) flach(PFAD.krawatte, p.krawatte); flach(PFAD.kragen, dunkler(p.jacke, 0.26));
    s.save(); oben(); kopf(p, { blick, hoch, mund, stimmung, zu }); s.restore();
    s.restore();
  }
  // Die Arme liegen auf dem Pult, deshalb kommen sie erst danach.
  function arme(p, { atmet = 0, links = TISCHHAND.l, rechts = TISCHHAND.r, haelt, farbe } = {}) {
    s.save(); s.translate(0, 108 + atmet * 0.8);
    [[-1, links], [1, rechts]].forEach(([k, hand]) => {
      const [ex, ey, hx, hy] = knick(k * 35, 48, hand[0], hand[1] - atmet * 0.8, 21, 21, k * (hand[1] < 40 ? 1 : -1));
      strich(dunkler(p.jacke, 0.1), 13, k * 35, 50, ex, ey, misch(ex, hx, 0.8), misch(ey, hy, 0.8));
      if (k > 0 && haelt) gegenstand(haelt, hx, hy, p, farbe);
      oval(hx, hy, 6.8, 6, p.haut);
      if (k > 0 && haelt === "karte") [-3, 0, 3].forEach((d) => strich(schatten(p.haut), 1.2, hx + d, hy - 4, hx + d, hy - 1));
    });
    s.restore();
  }
  function gegenstand(was, x, y, p, farbe) {
    if (was === "karte") { s.save(); s.translate(x, y); s.rotate(0.12); eck("#000000", -11.5, -33.5, 11.5, -33.5, 11.5, 2, -11.5, 2); eck(farbe, -10, -32, 10, -32, 10, 0, -10, 0); eck("rgba(255, 255, 255, 0.4)", -10, -32, 0, -32, -10, -10); s.restore(); }
    if (was === "finger") strich(p.haut, 4.4, x, y - 2, x + 0.5, y - 13);
    if (was === "daumen") strich(p.haut, 5, x - 1.5, y - 2, x - 2.5, y - 11);
    if (was === "stift") { strich("#ffffff", 3.4, x - 5, y + 3, x + 4, y - 13); strich("#c4122f", 3.4, x - 5, y + 3, x - 3.5, y); }
  }

  // Ein ganzer Prüfungstisch: Tafel, Prüfer, Pult. o: Zustand des Prüfers, dazu gewendet und wackelt fürs Pult. ohne: Er ist gerade unterwegs.
  function stand(nr, { uhr = 0, ohne = false, tobt = 0, ...o } = {}) {
    const p = PRUEFER[nr - 1];
    tafel(nr, p.name, { finale: nr === 10, uhr, tobt });
    if (!ohne) pruefer(p, o);
    pult(nr, o);
    if (!ohne) arme(p, o);
  }

  /* ---------- Kandidaten von Kopf bis Fuß ---------- */
  // Figuren mit eigenem Kopf (kopf) oder Körper (koerper) zeichnen sich mit diesem Werkzeug selbst, siehe figuren.js.
  const PINSEL = { oval, strich, kasten, form: (d, farbe) => form(d, farbe), linie, dunkler };

  /* Eine Haltung sind lauter Zahlen, zwischen denen weich gewechselt wird:
     neigt: Oberkörper vor (+) oder zurück (-), hocke: so weit sinkt die Hüfte, kopf: Kopf geneigt, kopfY: Kopf eingezogen
     av, bv / ah, bh: Oberarm und Unterarm vorn und hinten, 0 = hängt gerade, + = nach vorn
     fv, fh: Füße [x, Höhe, Winkel], dehnt: gestreckt (+) oder gestaucht (-) */
  const STEHT = { neigt: 0, hocke: 0.4, kopf: 0, kopfY: 0, av: -0.12, bv: 0.22, ah: 0.12, bh: 0.16, fvx: -5.5, fvy: 0, fvw: 0, fhx: 5.5, fhy: 0, fhw: 0, dehnt: 0 };
  const HALTUNGEN = {
    steht: {},
    denkt: { av: 1.4, bv: 1.42, ah: 0.2, bh: 0.35, kopf: -0.1, neigt: -0.03 },
    bangt: { av: -0.5, bv: 2.75, ah: 0.6, bh: -2.75, kopf: 0.05, hocke: 3.5, kopfY: 1.5, fvx: -8, fhx: 7 },
    jubelt: { av: -2.4, bv: -0.22, ah: 2.4, bh: 0.22, kopf: -0.14, neigt: -0.04 },
    traurig: { av: 0.16, bv: 0.12, ah: 0.2, bh: 0.1, kopf: 0.3, kopfY: 4, neigt: 0.13, hocke: 2.5 },
    winkt: { av: -0.12, bv: 0.22, ah: 2.3, bh: 0.5, kopf: -0.05 },
    zappelt: { av: -2.3, bv: -0.5, ah: 2.3, bh: 0.5, kopf: -0.1, hocke: 4 },
    faellt: { av: -2.7, bv: -0.1, ah: 2.7, bh: 0.1, kopf: -0.2, hocke: 6 },
    schreckt: { av: -1.5, bv: -0.9, ah: 1.5, bh: 0.9, kopf: -0.22, neigt: -0.16, kopfY: -1, fvx: -9, fhx: 3 },
    wirft: { av: 1.45, bv: 0.1, ah: -0.9, bh: 0.5, neigt: 0.2, kopf: -0.1, hocke: 3, fvx: 12, fhx: -13 },
    kniet: { av: 0.35, bv: 0.4, ah: 0.5, bh: 0.3, neigt: 0.42, kopf: -0.1, hocke: 15, kopfY: 2, fvx: -9, fhx: 11 }
  };
  const neueHaltung = () => ({ ...STEHT });
  const schrittlaenge = (tempo) => misch(60, 128, tempo); // so weit kommt er, bis dasselbe Bein wieder vorn ist
  // Fuß beim Laufen. u: Stelle im Schritt von 0 bis 1, f: Anteil am Boden, weit: Schrittlänge nach vorn und hinten, hub: wie hoch er kommt
  function schritt(u, f, weit, hub) {
    if (u < f) { const k = u / f; return [misch(weit, -weit, k), 0, k < 0.18 ? (1 - k / 0.18) * 0.35 : k > 0.72 ? -(k - 0.72) / 0.28 * 0.75 : 0]; }
    const k = (u - f) / (1 - f);
    return [misch(-weit, weit, sanft(k)), hub * sin(Math.PI * k ** 0.72), misch(-0.95, 0.35, sanft(k * 1.15))];
  }
  /* Bringt h näher an die gewünschte Haltung. name: aus HALTUNGEN, tempo: 0 bis 1, phase: Schritte (1 = jedes Bein einmal),
     schub: 1 = läuft an, -1 = bremst, flott: wie schnell gewechselt wird, in Millisekunden */
  function bewege(h, dt, { name = "steht", uhr = 0, tempo = 0, phase = 0, schub = 0, flott = 85, extra } = {}) {
    const ziel = { ...STEHT, ...HALTUNGEN[name], ...extra };
    if (name === "steht" || name === "denkt") { ziel.hocke += 0.35 + 0.35 * sin(uhr / 620); ziel.av += 0.03 * sin(uhr / 900); ziel.ah += 0.03 * sin(uhr / 760); ziel.neigt += 0.012 * sin(uhr / 1700); }
    if (name === "winkt") { ziel.ah += 0.1 * sin(uhr / 190); ziel.bh += 0.5 * sin(uhr / 95); }
    if (name === "bangt") { ziel.av += 0.05 * sin(uhr / 45); ziel.kopf += 0.03 * sin(uhr / 38); ziel.fhw = Math.max(0, sin(uhr / 75)) * 0.3; }
    if (name === "zappelt") { ["av", "ah"].forEach((k, i) => { ziel[k] += 0.55 * sin(uhr / 58 + i * 2); }); ziel.fvx = -6 + 9 * sin(uhr / 62); ziel.fhx = 6 - 9 * sin(uhr / 62); ziel.fvy = 7 + 7 * sin(uhr / 62 + 1); ziel.fhy = 7 - 7 * sin(uhr / 62 + 1); }
    if (tempo > 0.01) {
      // Solange ein Fuß am Boden ist, bleibt er stehen, wo er ist. Deshalb hängt der Schritt an der Schrittlänge.
      const p = phase * VOLL, t = klemme(tempo * 1.6), bodenzeit = misch(0.62, 0.38, tempo), weit = schrittlaenge(tempo) * bodenzeit / 2;
      const [vx, vy, vw] = schritt(rest(phase, 1), bodenzeit, weit, 7 + 17 * tempo), [hx, hy, hw] = schritt(rest(phase + 0.5, 1), bodenzeit, weit, 7 + 17 * tempo);
      const lauf = { neigt: 0.04 + 0.13 * tempo + 0.13 * schub, hocke: 2.2 + 3 * (0.5 + 0.5 * cos(2 * p - bodenzeit * VOLL)) * tempo, kopf: -0.04 - 0.03 * cos(2 * p), kopfY: 0, av: -0.95 * tempo * cos(p) - 0.15, bv: 0.4 + 1.15 * tempo, ah: 0.95 * tempo * cos(p) - 0.15, bh: 0.4 + 1.15 * tempo, fvx: vx, fvy: vy, fvw: vw, fhx: hx, fhy: hy, fhw: hw };
      Object.keys(lauf).forEach((k) => { ziel[k] = misch(ziel[k], lauf[k], t); });
    }
    const f = 1 - Math.exp(-dt / flott), schnell = 1 - Math.exp(-dt / (tempo > 0.05 || name === "zappelt" ? 22 : flott)); // Beine folgen dem Schritt genau
    for (const k in ziel) h[k] += (ziel[k] - h[k]) * (k[0] === "f" || tempo > 0.05 ? schnell : f);
    return h;
  }

  function schuh(x, y, w, farbe) {
    s.save(); s.translate(x, y); if (w) s.rotate(-w);
    form("M-6-7L5-7C6-3 13-3 14 2L14 4.5L-7 4.5Z", farbe); eck(schatten(farbe) || farbe, -7, 2.6, 14, 2.6, 14, 4.6, -7, 4.6);
    s.restore();
  }
  /* p: Kandidat aus figuren.js. h: Haltung. x, y: wo er steht. flug: so hoch über dem Boden, dreh: gedreht um die Körpermitte
     schwung: -1 bis 1 für Umhang und Schwanz, blick/hoch: wohin er schaut */
  function figur(p, h, { x = 0, y = BODEN + 24, richtung = 1, flug = 0, dreh = 0, schwung = 0, stimmung = "neutral", mund = 0, zu = false, blick = 1, hoch = 0, schattig = true, schwitzt = 0, uhr = 0 } = {}) {
    if (schattig) { const g = klemme(1 - flug / 160, 0.25, 1); s.fillStyle = durch(F.schatten, 0.55 * g); s.beginPath(); s.ellipse(x + 5, y + 2, 30 * g, 6 * g, 0, 0, VOLL); s.fill(); }
    s.save(); s.translate(x, y - flug);
    if (dreh) { s.translate(0, -62); s.rotate(dreh); s.translate(0, 62); }
    s.scale(richtung * (1 - h.dehnt * 0.5), 1 + h.dehnt);
    const hy = -42 + h.hocke;
    const bein = (fx, fy, fw, farbe, seite) => {
      const [kx, ky, ax, ay] = knick(seite, hy, fx, -6 - fy, 18.2, 17.6, -1);
      strich(farbe, 11.5, seite, hy, kx, ky, ax, ay);
      schuh(ax, ay + 1.5, fw, p.schuhe || "#2b2b3a");
    };
    const wackel = (h.fvy + h.fhy) * 0.02;
    s.save(); s.translate(0, h.hocke); s.translate(0, -42); s.rotate(h.neigt); s.translate(0, 42);
    p.ruecken?.(PINSEL, schwung);
    s.save(); s.translate(1, -109 + h.kopfY); s.translate(0, 22); s.rotate(h.kopf); s.translate(0, -22); p.hinterKopf?.(PINSEL); haarHinten(p); s.restore();
    const aermel = p.aermel || p.jacke;
    const arm = (a, b, sx, farbe, vorn) => {
      const lang = 1 + 0.4 * Math.max(0, -cos(a)); // Der Kopf ist groß: Erhobene Arme sind etwas länger, sonst verschwinden sie dahinter.
      const sy = -80, ex = sx + sin(a) * 16 * lang, ey = sy + cos(a) * 16 * lang, hx = ex + sin(a + b) * 15 * lang, hyy = ey + cos(a + b) * 15 * lang;
      if (vorn) p.inHand?.(PINSEL, hx, hyy);
      strich(farbe, 10, sx, sy, ex, ey, hx, hyy);
      oval(hx, hyy, 5.2, 5.2, p.haut);
    };
    const eng = 1 - Math.min(0.62, Math.abs(h.neigt) * 4.2); // von der Seite liegen die Schultern enger zusammen
    arm(h.ah, h.bh, 14 * eng, dunkler(aermel, 0.24), false);
    s.restore();
    bein(h.fhx, h.fhy, h.fhw, p.beine?.[0] || "#39406b", 5 * eng);
    bein(h.fvx, h.fvy, h.fvw, p.beine?.[1] || "#4a5385", -5 * eng);
    s.save(); s.translate(0, h.hocke); s.translate(0, -42); s.rotate(h.neigt); s.translate(0, 42);
    if (p.koerper) p.koerper(PINSEL); else kasten(-17, -90, 34, 53, 9, p.jacke);
    p.brust?.(PINSEL);
    s.save(); s.translate(1, -109 + h.kopfY); s.translate(0, 22); s.rotate(h.kopf); s.translate(0, -22);
    if (p.kopf) p.kopf(PINSEL, stimmung, zu); else { kopf(p, { blick, hoch, mund, stimmung, zu }); p.zusatz?.(PINSEL, stimmung, zu); }
    if (schwitzt) [[-25, -14, 0], [27, -20, 0.5]].forEach(([tx, ty, ph]) => { const t = rest(uhr / 700 + ph, 1), g = schwitzt * (1 - t * 0.4); s.save(); s.translate(tx + Math.sign(tx) * t * 8, ty + t * 18); s.scale(g, g); flach("M0-6C3-1 4 1 4 3C4 6 2 7 0 7C-2 7-4 6-4 3C-4 1-3-1 0-6Z", "#2f9fd8"); flach("M-1.500-1C-2.500 1-2.500 3-1.500 4.500L-0.500 1Z", "#ffffff"); s.restore(); });
    s.restore();
    arm(h.av, h.bv, -14 * eng, dunkler(aermel, 0.08), true);
    s.restore();
    s.restore();
  }
  // Ein Prüfer, der hinter seinem Pult hervorkommt
  const zuFuss = (p) => (p.gehend ??= { ...p, beine: [dunkler(p.jacke, 0.5), dunkler(p.jacke, 0.36)], schuhe: "#17141f", brust() { s.save(); s.translate(1, -116); s.scale(0.78, 0.9); flach(PFAD.hemd, "#ffffff"); if (p.krawatte) flach(PFAD.krawatte, p.krawatte); flach(PFAD.kragen, dunkler(p.jacke, 0.26)); s.restore(); } });

  // Die Wand bröckelt: Kästchen fallen heraus und hinterlassen glühende Löcher. t: Millisekunden seit dem ersten Riss
  function broeckelt(t, { breite, oben, kamera }) {
    const links = kamera * FERN - breite / 2, spalten = Math.ceil(breite / K) + 2, reihen = Math.ceil((FUSS - oben) / K), n = Math.round(spalten * reihen * 0.16), teile = [];
    for (let i = 0; i < n; i++) {
      const fort = t - 200 - zufall(i + 0.3) ** 0.6 * 2600;
      if (fort < 0) continue;
      const x = (Math.floor(zufall(i + 11) * spalten) + Math.floor(links / K)) * K - links, y = FUSS - (1 + Math.floor(zufall(i + 71) * reihen)) * K;
      s.fillStyle = fort < 260 ? "#ffb347" : zufall(i) > 0.5 ? "#5a1410" : "#2a0a0a"; s.fillRect(x, y, K, K);
      if (fort < 900) teile.push([x + K / 2, y + K / 2 + 0.0011 * fort * fort, fort * 0.004 * (zufall(i + 5) - 0.5)]);
    }
    s.fillStyle = F.wand;
    teile.forEach(([x, y, w]) => { s.save(); s.translate(x, y); s.rotate(w); s.fillRect(-K / 2, -K / 2, K, K); s.restore(); });
  }

  /* ---------- Publikum ---------- */
  function kopfVonHinten(art, x, y, g, farbe) {
    s.fillStyle = farbe; s.beginPath(); s.ellipse(x, y, 9.5 * g, 10.5 * g, 0, 0, VOLL); s.fill();
    s.beginPath(); s.moveTo(x - 19 * g, y + 34 * g); s.lineTo(x - 17 * g, y + 17 * g); s.lineTo(x - 7 * g, y + 11 * g); s.lineTo(x + 7 * g, y + 11 * g); s.lineTo(x + 17 * g, y + 17 * g); s.lineTo(x + 19 * g, y + 34 * g); s.fill();
    s.beginPath();
    if (art === 0) s.ellipse(x, y - 12 * g, 5 * g, 4.5 * g, 0, 0, VOLL); // Dutt
    if (art === 1) { s.moveTo(x - 10 * g, y - 3 * g); s.lineTo(x - 9 * g, y - 11 * g); s.lineTo(x + 9 * g, y - 11 * g); s.lineTo(x + 10 * g, y - 3 * g); s.lineTo(x + 17 * g, y - 1 * g); s.lineTo(x + 16 * g, y + 1 * g); } // Mütze
    if (art === 2) { s.rect(x - 11.5 * g, y - 8 * g, 23 * g, 22 * g); } // lange Haare
    if (art === 3) for (let i = 0; i < 6; i++) { const w = Math.PI * (1 + i / 5); s.moveTo(x + cos(w) * 9 * g, y + sin(w) * 9 * g); s.ellipse(x + cos(w) * 9 * g, y + sin(w) * 9 * g, 5 * g, 5 * g, 0, 0, VOLL); } // Locken
    if (art === 4) [[-13, -3], [-13, -12], [-6, -17], [2, -17], [9, -15], [14, -6]].forEach(([px, py], i, l) => { s[i ? "lineTo" : "moveTo"](x + px * g, y + py * g); const n = l[i + 1]; s.lineTo(x + (n ? (px + n[0]) / 2 * 0.72 : 8) * g, y + (n ? (py + n[1]) / 2 * 0.72 : 0) * g); }); // stachelig
    s.fill();
  }
  // jubel: 0 = schaut zu, 1 = klatscht, 2 = reißt die Arme hoch, dazwischen gehen die Arme hoch. schreck: 0 bis 1, das Publikum duckt sich
  function publikum(uhr, { breite, unten, kamera }, { jubel = 0, schreck = 0 } = {}) {
    const tobt = jubel > 1.05, heb = 1 - Math.min(1, tobt ? (jubel - 1) * 1.6 : jubel * 1.3); // heb: 1 = Arme noch unten
    [[1.12, 40, 9, 0.86, F.volkHinten, 40], [1.32, 35, 0, 1.05, F.volk, 0]].forEach(([tempo, abstand, hoeher, g, farbe, versatz], reihe) => {
      const links = kamera * tempo - breite / 2;
      for (let i = Math.floor(links / abstand) - 1; i < (links + breite) / abstand + 1; i++) {
        const wer = zufall(i + versatz), x = i * abstand - links + wer * 9;
        const huepft = jubel ? Math.abs(sin(uhr / (tobt ? 105 : 150) + wer * 6)) * (tobt ? 11 : 4) * Math.min(1, jubel) : sin(uhr / 1300 + wer * 9) * 0.6;
        const y = unten - 6 - hoeher - wer * 5 - huepft + schreck * (5 + wer * 5);
        if (reihe && F.volkRand !== F.volk) kopfVonHinten(Math.floor(wer * 50) % 6, x, y - 1.6, g * 1.04, F.volkRand);
        kopfVonHinten(Math.floor(wer * 50) % 6, x, y, g, farbe);
        if (jubel > 0.05) {
          s.strokeStyle = farbe; s.lineWidth = 5.4 * g; s.lineCap = "round"; s.beginPath();
          const klatscht = Math.abs(sin(uhr / 95 + wer * 9)); // 0 = Hände zusammen
          const ab = heb * 34 * g;
          [-1, 1].forEach((k) => {
            if (tobt) { const w = sin(uhr / 95 + wer * 9 + k) * 3; s.moveTo(x + k * 14 * g, y + 18 * g); s.lineTo(x + (k * 17 + w) * g, y - 3 * g + ab * 0.6); s.lineTo(x + (k * 14 + w * 1.6) * g, y - 21 * g + ab); }
            else if (wer > 0.35) { s.moveTo(x + k * 14 * g, y + 18 * g); s.lineTo(x + k * 17 * g, y + 4 * g + ab * 0.6); s.lineTo(x + k * (3 + 7 * klatscht) * g, y - 13 * g + ab); }
          });
          s.stroke();
        }
      }
    });
  }

  return { pruefer, arme, tiefe, setze, licht, farben: () => F, nachts, wand, boden, zeichen, strahl, lampe, stand, figur, bewege, neueHaltung, schrittlaenge, zuFuss, broeckelt, publikum, schrift, eck, oval, strich, form, linie, mischFarbe, schatten, zufall, klemme, misch, sanft, feder, rest, PRUEFER, BODEN, FUSS, FERN, K, VOLL };
})();
