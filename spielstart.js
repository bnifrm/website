/* Vorschaubilder auf spiele.html und der Startseite und der Flug ins Spiel.
   Beim Antippen wächst das Bild auf den ganzen Bildschirm, die Kamera fliegt hinein,
   und das Bild landet genau dort, wo das Spiel erscheint. Geladen wird das Spiel schon während des Flugs.
   Neues Spiel: Szene unten in SZENEN ergänzen und in spiele.html <span class="hub-bild" data-szene="..."> setzen. */
const FLUG = 1700;     // Millisekunden bis zum Ziel
const LANDUNG = 480;   // Millisekunden, bis das Bild auf dem Spielfeld liegt

const SZENEN = (() => {
  const VOLL = Math.PI * 2;
  const NACHT = "#14163a";
  const TIEFE = 300;   // ein Ding in diesem Abstand ist so groß wie gezeichnet
  const misch = (a, b, t) => a + (b - a) * t;
  const mischFarbe = (a, b, t) => `rgb(${a.map((v, i) => Math.round(misch(v, b[i], t))).join(",")})`;

  // Zeichnet fn so, als stünde es im Abstand z vor der Kamera. Was hinter der Kamera liegt, fällt weg.
  function steht(s, z, kamera, fn) {
    const abstand = z - kamera;
    if (abstand < 4) return;
    s.save();
    s.scale(TIEFE / abstand, TIEFE / abstand);
    s.globalAlpha = Math.min(1, (abstand - 4) / 30); // kurz vor der Linse ausblenden
    fn();
    s.restore();
  }
  const oval = (s, x, y, rx, ry, farbe) => { s.fillStyle = farbe; s.beginPath(); s.ellipse(x, y, rx, ry, 0, 0, VOLL); s.fill(); };
  const kasten = (s, x, y, b, h, r, farbe) => {
    s.fillStyle = farbe;
    s.beginPath();
    s.moveTo(x + r, y);
    s.arcTo(x + b, y, x + b, y + h, r);
    s.arcTo(x + b, y + h, x, y + h, r);
    s.arcTo(x, y + h, x, y, r);
    s.arcTo(x, y, x + b, y, r);
    s.fill();
  };
  const strich = (s, farbe, dicke, ...p) => {
    s.strokeStyle = farbe;
    s.lineWidth = dicke;
    s.beginPath();
    s.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) s.lineTo(p[i], p[i + 1]);
    s.stroke();
  };

  /* ---------- Quizshow: durch die Bögen bis an den ersten Tisch ---------- */
  const BODEN = 112;
  const TISCH = 900;
  const BOEGEN = [[185, "#ffb3d9"], [275, "#ffc085"], [365, "#ffe45c"], [450, "#add6ff"]];
  const HAAR = new Path2D("M-20 2C-26-35 26-35 20 2C18-8 12-13 0-12S-18-8-20 2Z");
  const KOERPER = new Path2D("M-43 78C-44 42-33 34-13 28L13 28C33 34 44 42 43 78Z");
  const HEMD = new Path2D("M-10 27L10 27L0 52Z");
  const KRAGEN = new Path2D("M-10 26L-17 32L-3 56L0 50ZM10 26L17 32L3 56L0 50Z");
  const bogen = (s, b, oben, unten) => { s.beginPath(); s.moveTo(-b, unten); s.lineTo(-b, oben + b); s.arc(0, oben + b, b, Math.PI, 0); s.lineTo(b, unten); };

  // Frau Linde an Tisch 1, wie im Spiel. Der Boden liegt bei 240.
  function tischEins(s) {
    s.fillStyle = "#86efc5";
    bogen(s, 74, 34, 240);
    s.fill();
    s.save();
    s.translate(0, 108);
    oval(s, 0, -30, 11, 10, "#9aa0c0");
    [[KOERPER, "#5b3fd1"], [HEMD, "#ffffff"], [KRAGEN, "#4731a3"]].forEach(([pfad, farbe]) => { s.fillStyle = farbe; s.fill(pfad); });
    kasten(s, -7, 10, 14, 22, 6, "#ccac8e");
    [[-19, 2, 4, 5], [19, 2, 4, 5], [0, 0, 19, 21]].forEach((o) => oval(s, ...o, "#f3cda9"));
    s.fillStyle = "#9aa0c0";
    s.fill(HAAR);
    [-7.5, 7.5].forEach((x) => {
      oval(s, x, 0, 2.3, 3, NACHT);
      strich(s, "#747890", 2, x - 3.6, -9, x + 3.6, -9);
      s.strokeStyle = "#2b2f66"; s.lineWidth = 1.8;
      s.beginPath(); s.arc(x, 0, 6.2, 0, VOLL); s.stroke();
    });
    strich(s, "#2b2f66", 1.8, -1.4, -0.5, 1.4, -0.5);
    s.fillStyle = "#8c2f3f";
    s.beginPath(); s.moveTo(-6, 8.5); s.quadraticCurveTo(0, 18, 6, 8.5); s.fill();
    s.restore();
    oval(s, 0, 243, 70, 8, "rgba(8, 9, 28, 0.5)");
    s.fillStyle = "#3a45ff";
    s.beginPath(); s.moveTo(-54, 178); s.lineTo(54, 178); s.lineTo(46, 244); s.lineTo(-46, 244); s.fill();
    kasten(s, -61, 170, 122, 13, 6, "#6a74ff");
    s.fillStyle = "#ffffff";
    s.font = '800 46px "Funnel Display", system-ui, sans-serif';
    s.textAlign = "center";
    s.fillText("1", 0, 228);
    [-26, 26].forEach((x) => oval(s, x, 169, 7, 5.5, "#f3cda9"));
  }

  function quizshow(s, b, h, t) {
    // Sanft los, sanft am Tisch ankommen
    const kamera = 450 * (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));
    const hinten = BODEN * TIEFE / (TISCH + 160 - kamera);
    const wand = s.createLinearGradient(0, -h / 2, 0, hinten);
    wand.addColorStop(0, "#101231");
    wand.addColorStop(1, "#2f3588");
    s.fillStyle = wand;
    s.fillRect(-b / 2, -h / 2, b, h);

    // Lichterwand
    steht(s, TISCH + 160, kamera, () => {
      const weit = b / 2 * (TISCH + 160 - kamera) / TIEFE;
      for (let i = -Math.ceil(weit / 52); i <= weit / 52; i++) {
        const hoch = Math.max(14, 80 + 54 * Math.sin(i * 1.7) + 26 * Math.sin(i * 0.6));
        kasten(s, i * 52 - 8, -70 - hoch, 16, hoch * 2, 8, i % 5 ? "rgba(151, 162, 255, 0.13)" : "rgba(151, 162, 255, 0.28)");
      }
    });
    s.fillStyle = "#1a1e4a";
    s.fillRect(-b / 2, hinten, b, h);
    s.fillStyle = "#4650d8";
    s.fillRect(-b / 2, hinten, b, 1.6);

    // Laufweg zum Tisch
    for (let z = 860; z > kamera + 30; z -= 34) steht(s, z, kamera, () => oval(s, 0, BODEN, 5, 1.6, "rgba(173, 214, 255, 0.6)"));

    steht(s, TISCH, kamera, () => {
      const licht = s.createLinearGradient(0, -420, 0, BODEN);
      licht.addColorStop(0, "rgba(255, 255, 255, 0.4)");
      licht.addColorStop(1, "rgba(255, 255, 255, 0.05)");
      s.fillStyle = licht;
      s.beginPath(); s.moveTo(-40, -900); s.lineTo(40, -900); s.lineTo(230, BODEN + 26); s.lineTo(-230, BODEN + 26); s.fill();
      s.translate(0, BODEN - 240 * 1.5);
      s.scale(1.5, 1.5);
      tischEins(s);
    });

    // Bögen und Publikum, von hinten nach vorn
    [...BOEGEN].reverse().forEach(([z, farbe]) => steht(s, z, kamera, () => {
      s.lineWidth = 9;
      s.strokeStyle = farbe;
      bogen(s, 112, -136, BODEN);
      s.stroke();
      for (let i = 0; i <= 10; i++) {
        const w = Math.PI * (1 + i / 10);
        oval(s, Math.cos(w) * 112, -24 + Math.sin(w) * 112, 1.9, 1.9, "#ffffff");
      }
    }));
    [[172, 57, 7], [140, 52, 0]].forEach(([z, y, versatz]) => steht(s, z, kamera, () => {
      const k = TIEFE / (z - kamera);
      const weit = b / 2 / k;
      for (let i = -Math.ceil(weit / 19) - 1; i <= weit / 19 + 1; i++) {
        const wer = Math.abs(Math.sin((i + z) * 12.9898) * 43758.5) % 1;
        const x = i * 19 + versatz + wer * 5;
        oval(s, x, y - wer * 4, 5.6, 6.3, "#090a1e");
        oval(s, x, y + 11 - wer * 4, 9.5, 7.5, "#090a1e");
      }
      s.fillStyle = "#090a1e";
      s.fillRect(-weit, y + 9, weit * 2, h);
    }));
  }

  /* ---------- Snake: ins Maul und durch den Schlund aufs Spielfeld ---------- */
  const KOPF = 520;
  const SCHLUND = 9;   // Ringe im Schlund
  const RING = 62;     // Abstand der Ringe
  const maul = (s, r) => { s.beginPath(); s.ellipse(0, 26 * r, 66 * r, 54 * r, 0, 0, VOLL); };

  function schachbrett(s, b, h) {
    s.fillStyle = "#1a1d3e";
    s.fillRect(-b / 2, -h / 2, b, h);
    s.fillStyle = "rgba(255, 255, 255, 0.04)";
    const f = 24;
    for (let y = -Math.ceil(h / 2 / f); y < h / 2 / f; y++)
      for (let x = -Math.ceil(b / 2 / f); x < b / 2 / f; x++) if ((x + y) & 1) s.fillRect(x * f, y * f, f, f);
  }

  function obst(s, r) {
    oval(s, -r * 0.35, r * 0.1, r * 0.8, r * 0.8, "#f85149");
    oval(s, r * 0.35, r * 0.1, r * 0.8, r * 0.8, "#f85149");
    oval(s, -r * 0.5, -r * 0.2, r * 0.2, r * 0.2, "rgba(255, 255, 255, 0.65)");
    strich(s, "#a57b52", r * 0.2, 0, -r * 0.5, r * 0.12, -r * 1.15);
    s.fillStyle = "#56d364";
    s.beginPath(); s.ellipse(r * 0.55, -r, r * 0.42, r * 0.2, -0.45, 0, VOLL); s.fill();
  }

  function schlund(s, b, h, kamera) {
    s.save();
    for (let i = 0; i <= SCHLUND; i++) {
      const z = KOPF + 20 + i * RING;
      const abstand = z - kamera;
      const farbe = i % 2 ? mischFarbe([176, 40, 84], [46, 28, 92], i / SCHLUND) : mischFarbe([142, 28, 70], [34, 24, 80], i / SCHLUND);
      if (abstand < 4) { // schon durchflogen: füllt das ganze Bild
        if (i === SCHLUND) schachbrett(s, b, h);
        else { s.fillStyle = farbe; s.fillRect(-b / 2, -h / 2, b, h); }
        continue;
      }
      const k = TIEFE / abstand;
      const r = (i ? 64 - i * 2.4 : 200) * k;
      const y = 26 * k * (1 - i / SCHLUND);
      if (i === SCHLUND) {
        s.beginPath(); s.arc(0, y, r, 0, VOLL); s.clip();
        schachbrett(s, b, h);
      } else oval(s, 0, y, r, r * 0.88, farbe);
    }
    s.restore();
  }

  function snake(s, b, h, t) {
    // Erst zögern, dann immer schneller hinein
    const ende = KOPF + 20 + SCHLUND * RING;
    const kamera = misch(0, ende + 6, t * t * (1.9 - 0.9 * t));
    const biss = Math.min(1, t / 0.45); // der Apfel fliegt voraus ins Maul
    const apfel = biss < 1 && { z: misch(430, KOPF + 260, biss * biss), x: misch(-112, 0, biss), y: misch(104, 24, biss) - Math.sin(biss * Math.PI) * 30, r: 20 };
    if (kamera > KOPF - 36) return schlund(s, b, h, kamera); // das Maul ist jetzt größer als das Bild

    const horizont = -34;
    const wand = s.createLinearGradient(0, -h / 2, 0, horizont);
    wand.addColorStop(0, "#101231");
    wand.addColorStop(1, "#3a3f9c");
    s.fillStyle = wand;
    s.fillRect(-b / 2, -h / 2, b, h);
    // Spielfeld in Fluchtperspektive
    s.fillStyle = "#1d2150";
    s.fillRect(-b / 2, horizont, b, h);
    const f = 78, tief = 262;
    s.fillStyle = "#272c68";
    for (let j = Math.floor(kamera / f); j < 34; j++) {
      const z1 = Math.max(j * f, kamera + 40), z2 = (j + 1) * f;
      if (z2 <= z1) continue;
      const k1 = TIEFE / (z1 - kamera), k2 = TIEFE / (z2 - kamera);
      const weit = Math.min(26, Math.ceil(b / 2 / k2 / f) + 1);
      s.beginPath();
      for (let i = -weit; i < weit; i++) if ((i + j) & 1) {
        s.moveTo(i * f * k1, horizont + tief * k1); s.lineTo((i + 1) * f * k1, horizont + tief * k1);
        s.lineTo((i + 1) * f * k2, horizont + tief * k2); s.lineTo(i * f * k2, horizont + tief * k2);
      }
      s.fill();
    }

    steht(s, KOPF + 2, kamera, () => {
      // Zusammengerollter Körper: zwei Windungen, der Schwanz ragt rechts heraus
      oval(s, 0, 196, 190, 34, "rgba(8, 9, 28, 0.45)");
      const teile = [];
      for (let i = 0; i <= 150; i++) {
        const n = i / 150, w = n * VOLL * 2.12 + 0.3; // n: 0 = Hals, 1 = Schwanzspitze
        const spitze = Math.max(0, (n - 0.86) / 0.14);
        teile.push({ n, x: Math.cos(w) * (92 + n * 50) + spitze * 46, y: 104 + n * 62 + Math.sin(w) * 26 - spitze * spitze * 92, r: 33 * (1 - spitze * 0.78), vorn: Math.sin(w) + (n < 0.5 ? 2 : 0) + spitze * 1.5, i });
      }
      teile.sort((p, q) => p.vorn - q.vorn);
      // Je halbe Windung erst den Schatten, dann den Körper, sonst entstehen Rillen
      [-1, 0, 1, 2, 3].forEach((lage) => {
        const stueck = teile.filter((p) => Math.floor(p.vorn) === lage);
        stueck.forEach((p) => oval(s, p.x, p.y + 4, p.r, p.r, mischFarbe([70, 170, 150], [34, 42, 170], p.n)));
        stueck.forEach((p) => oval(s, p.x, p.y - 2, p.r * 0.96, p.r * 0.9, mischFarbe([134, 239, 197], [74, 88, 255], p.n)));
      });
      teile.filter((p) => p.i % 9 === 4 && p.vorn > 0 && p.n < 0.9).forEach((p) => oval(s, p.x, p.y - p.r * 0.45, 7, 4.5, "rgba(255, 255, 255, 0.5)"));
    });

    steht(s, KOPF, kamera, () => {
      const auf = 0.86 + 0.24 * Math.min(1, t * 3); // das Maul geht weiter auf
      // Kopf: oben schmal, am Kiefer breit
      s.fillStyle = "#86efc5";
      s.beginPath();
      s.moveTo(0, -112);
      s.bezierCurveTo(58, -112, 66, -62, 88, -14);
      s.bezierCurveTo(122, 62, 70, 106, 0, 106);
      s.bezierCurveTo(-70, 106, -122, 62, -88, -14);
      s.bezierCurveTo(-66, -62, -58, -112, 0, -112);
      s.fill();
      [[0, -92, 12, 7], [-20, -80, 7, 5], [20, -80, 7, 5]].forEach((o) => oval(s, ...o, "#5fcfa3"));
      [-1, 1].forEach((seite) => {
        s.save();
        s.translate(seite * 47, -62);
        s.rotate(seite * 0.35);
        oval(s, 0, 0, 19, 22, "#ffe45c");
        oval(s, -seite * 2, 1, 5, 16, NACHT); // Schlitzpupille
        oval(s, -seite * 2 - 4, -8, 3.6, 3.6, "#ffffff");
        s.restore();
        strich(s, "#3fae85", 7, seite * 24, -72, seite * 66, -88);
        oval(s, seite * 9, -46, 3, 4, "#3fae85");
      });
      oval(s, 0, 26 * auf, 74 * auf, 62 * auf, "#5fcfa3");
      s.save();
      maul(s, auf);
      s.clip();
      s.save();
      s.scale((KOPF - kamera) / TIEFE, (KOPF - kamera) / TIEFE); // der Schlund rechnet selbst mit der Tiefe
      schlund(s, b, h, kamera);
      s.restore();
      s.fillStyle = "#ffffff";
      [-1, 1].forEach((seite) => { s.beginPath(); s.moveTo(seite * 46 * auf, -34 * auf); s.lineTo(seite * 22 * auf, -34 * auf); s.lineTo(seite * 32 * auf, 14 * auf); s.fill(); });
      s.restore();
      // gespaltene Zunge hängt aus dem Maul
      const z = 70 * auf;
      strich(s, "#ff5c7f", 11, 0, z - 22, 0, z + 34);
      strich(s, "#ff5c7f", 7, -17, z + 60, 0, z + 34, 17, z + 60);
    });
    if (apfel) steht(s, apfel.z, kamera, () => { s.translate(apfel.x, apfel.y); obst(s, apfel.r); });
  }

  // sicht: wie viele Einheiten mindestens ins Bild passen, [breit, hoch]
  // landung: Maßstab und Verschiebung am Ende, damit der Tisch genau auf dem Tisch im Spiel liegt.
  // Die Werte 300, 390, 48 und 60 kommen aus der Bühne in quizshow.js.
  const landung = (b, h) => {
    const g = Math.min((h - 48) / 300, b / 390);
    return { g, dx: 60 * g, dy: h / 2 - 48 - 60 * g - BODEN * TIEFE / 450 * g };
  };
  return { quizshow: { male: quizshow, sicht: [290, 300], landung }, snake: { male: snake, sicht: [205, 235] } };
})();

/* ---------- Zeichnen in einen Ausschnitt ---------- */
const flugDichte = () => Math.min(window.devicePixelRatio || 1, 2);

// feld: { x, y, b, h, r } in CSS-Pixeln. t: 0 = Vorschaubild, 1 = am Ziel. l: Landung, 0 bis 1.
function maleSzene(stift, name, feld, t, l = 0) {
  const { male, sicht, landung } = SZENEN[name];
  let g = Math.min(feld.b / sicht[0], feld.h / sicht[1]), dx = 0, dy = 0;
  if (l && landung) {
    const ende = landung(feld.b, feld.h);
    g += (ende.g - g) * l;
    dx = ende.dx * l;
    dy = ende.dy * l;
  }
  const d = flugDichte();
  stift.save();
  stift.setTransform(d, 0, 0, d, 0, 0);
  if (feld.r > 0.5) {
    const { x, y, b, h } = feld, r = Math.min(feld.r, b / 2, h / 2);
    stift.beginPath();
    stift.moveTo(x + r, y);
    stift.arcTo(x + b, y, x + b, y + h, r);
    stift.arcTo(x + b, y + h, x, y + h, r);
    stift.arcTo(x, y + h, x, y, r);
    stift.arcTo(x, y, x + b, y, r);
  } else {
    stift.beginPath();
    stift.rect(feld.x, feld.y, feld.b, feld.h);
  }
  stift.clip();
  stift.translate(feld.x + feld.b / 2, feld.y + feld.h / 2);
  stift.scale(g, g);
  stift.lineCap = stift.lineJoin = "round";
  // Mitte verschieben, aber weiter das ganze Feld füllen
  stift.translate(dx / g, dy / g);
  male(stift, (feld.b + 2 * Math.abs(dx)) / g, (feld.h + 2 * Math.abs(dy)) / g, t);
  stift.restore();
}

/* ---------- Vorschaubilder ---------- */
function baueVorschau(platz) {
  const canvas = el("canvas");
  platz.append(canvas);
  const zeichne = () => {
    const b = platz.clientWidth, h = platz.clientHeight;
    if (!b || !h) return;
    canvas.width = Math.round(b * flugDichte());
    canvas.height = Math.round(h * flugDichte());
    maleSzene(canvas.getContext("2d"), platz.dataset.szene, { x: 0, y: 0, b, h, r: 0 }, 0);
  };
  new ResizeObserver(zeichne).observe(platz);
  document.fonts?.load('800 46px "Funnel Display"').then(zeichne, () => {});
}

/* ---------- Flug ---------- */
let fliegt = false;

// Das Spielfeld, sobald das Spiel samt Gestaltung da ist.
function landeplatz() {
  const ziel = document.querySelector(".show-buehne, .snake-feld");
  if (!ziel || [...document.querySelectorAll('link[rel="stylesheet"]')].some((l) => !l.sheet)) return null;
  const r = ziel.getBoundingClientRect();
  return r.width && r.height ? { x: r.left, y: r.top, b: r.width, h: r.height, r: 24 } : null;
}

function fliege(kachel) {
  if (fliegt) return;
  fliegt = true;
  const platz = kachel.querySelector(".hub-bild");
  const name = platz.dataset.szene;
  const r = platz.getBoundingClientRect();
  const von = { x: r.left, y: r.top, b: r.width, h: r.height, r: 0 };
  const canvas = el("canvas", "flug");
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const stift = canvas.getContext("2d");
  const seite = document.querySelector("main");

  const sanft = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
  const zwischen = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] - a[k]) * t]));
  const beginn = performance.now();
  let gewechselt = false, landet = 0, ziel = null;

  // Sobald das Bild alles verdeckt, wird dahinter die Übersicht gegen das Spiel getauscht.
  function wechsle() {
    gewechselt = true;
    history.pushState(null, "", kachel.href);
    window.scrollTo({ top: 0, behavior: "instant" });
    seite.classList.add("spiele"); // auf der Startseite sieht main sonst anders aus
    document.querySelector(".kopf [aria-current]")?.removeAttribute("aria-current");
    zeigeSpiele(seite);
    const titel = seite.querySelector("h1");
    if (titel) { titel.tabIndex = -1; titel.style.outline = "none"; titel.focus({ preventScroll: true }); }
  }

  function bild(jetzt) {
    const b = innerWidth, h = innerHeight, d = flugDichte();
    if (canvas.width !== Math.round(b * d) || canvas.height !== Math.round(h * d)) {
      canvas.width = Math.round(b * d);
      canvas.height = Math.round(h * d);
    }
    const alles = { x: 0, y: 0, b, h, r: 0 };
    const zeit = Math.max(0, jetzt - beginn);
    const auf = Math.min(1, zeit / 520);
    const t = Math.min(1, zeit / FLUG);
    if (auf === 1 && !gewechselt) wechsle();

    if (t === 1 && !landet) {
      ziel = landeplatz();
      if (ziel || zeit > FLUG + 6000) landet = jetzt; // lädt das Spiel sehr lange, wird nur ausgeblendet
    }
    const l = landet ? Math.min(1, (jetzt - landet) / LANDUNG) : 0;
    if (landet) ziel = landeplatz() || ziel;
    stift.setTransform(1, 0, 0, 1, 0, 0);
    stift.clearRect(0, 0, canvas.width, canvas.height);
    const feld = landet && ziel ? zwischen(alles, ziel, sanft(l)) : zwischen({ ...von, r: von.r || 24 }, alles, sanft(auf));
    maleSzene(stift, name, feld, t, sanft(l));
    canvas.style.opacity = l > 0.55 ? String(1 - (l - 0.55) / 0.45) : "1";
    if (l < 1) return requestAnimationFrame(bild);
    canvas.remove();
    fliegt = false;
  }
  // Skripte schon beim Antippen holen, dann ist das Spiel meist vor der Landung fertig.
  SPIELE.find((spiel) => spiel.link === name)?.dateien.forEach((datei) => ladeSkript(datei).catch(() => {}));
  requestAnimationFrame(bild);
}

function baueHub() {
  document.querySelectorAll(".hub-bild").forEach(baueVorschau);
  [...document.querySelectorAll(".hub-bild")].map((platz) => platz.closest("a")).forEach((kachel) => kachel.addEventListener("click", (e) => {
    // Neuer Tab oder „Bewegung reduzieren“: ganz normaler Link
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    e.preventDefault();
    fliege(kachel);
  }));
  // Zurück-Taste nach dem Flug: Übersicht neu laden
  window.addEventListener("popstate", () => location.reload());
}
