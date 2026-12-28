/* Vorschaubilder auf spiele.html und der Startseite und der Flug ins Spiel.
   Beim Antippen wächst das Bild auf den ganzen Bildschirm, die Kamera fliegt hinein,
   und das Bild landet genau dort, wo das Spiel erscheint. Geladen wird das Spiel schon während des Flugs.
   Das Studio der Quizshow kommt aus studio.js, diese Datei muss vorher geladen sein.
   Neues Spiel: Szene unten in SZENEN ergänzen und in spiele.html <span class="hub-bild" data-szene="..."> setzen. */
const FLUG = 1700;     // Millisekunden bis zum Ziel
const LANDUNG = 480;   // Millisekunden, bis das Bild auf dem Spielfeld liegt
const BLENDE = 220;    // danach wird es ausgeblendet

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
  const strich = (s, farbe, dicke, ...p) => {
    s.strokeStyle = farbe;
    s.lineWidth = dicke;
    s.beginPath();
    s.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) s.lineTo(p[i], p[i + 1]);
    s.stroke();
  };

  /* ---------- Quizshow: durch die Tore bis ans erste Pult ---------- */
  // Hinten steht dieselbe Bühne wie im Spiel, sie wird beim Flug nur immer größer. Davor stehen die Tore und das Publikum.
  const TORE = [[0.26, 432, "nacht"], [0.48, 322, "papier"], [0.7, 238, "tafel"], [0.9, 176, "nacht"]]; // [Tiefe, halbe Breite, Farbe]
  const AUGE = 150;    // Augenhöhe, auf diesen Punkt fliegt die Kamera zu
  const BALKEN = 60;   // Höhe des Startknopfs unter der Bühne in Pixeln, wie in quizshow.js

  function tor(s, halb, farbe) {
    const F = Studio.farben(), dick = halb * 0.085, oben = -150 - (halb - 176) * 0.42, unten = 98 + (halb - 176) * 0.36;
    const balken = (f, d) => {
      s.fillStyle = f;
      s.fillRect(-halb + d, oben + d, 2 * (halb - d), dick - 2 * d);
      [-halb + d, halb - dick + d].forEach((x) => s.fillRect(x, oben + d, dick - 2 * d, unten - oben - 2 * d));
    };
    balken(F.rahmen, 0);
    if (farbe !== "nacht") balken(farbe === "papier" ? "#ffffff" : F.tafel, dick * 0.11);
    // Lampen im Rahmen
    const g = dick * 0.38;
    s.fillStyle = farbe === "papier" ? "#d8342b" : farbe === "tafel" ? F.kreide : "#ffdd00";
    for (let i = 0; i <= 12; i++) s.fillRect(-halb + dick / 2 + i * (2 * halb - dick) / 12 - g / 2, oben + dick / 2 - g / 2, g, g);
    for (let i = 1; i <= 5; i++) [-1, 1].forEach((seite) => s.fillRect(seite * (halb - dick / 2) - g / 2, oben + dick / 2 + i * (unten - oben) / 5.6 - g / 2, g, g));
  }

  // feld: { x, y, b, h } in Pixeln, t: 0 = Vorschaubild, 1 = am Pult, l: 0 bis 1 Landung auf der Bühne im Spiel
  function quizshow(s, { x, y, b, h }, t, l) {
    const S = Studio, uhr = performance.now() * (t ? 1 : 0), e = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t); // sanft los, sanft am Pult ankommen
    const weit = Math.min(h / 380, b / 800), nah = Math.min(h / 300, b / 390), ende = Math.min((h - BALKEN) / 300, b / 390);
    const g = misch(1 / (1 / weit + (1 / nah - 1 / weit) * e), ende, l); // Pixel je Bühneneinheit
    const mx = misch(0, -60, Math.max(e, l)), my = misch(AUGE, 300 - (h / 2 - BALKEN) / ende, l); // was in der Bildmitte liegt
    const breite = b / g, oben = my - h / 2 / g, unten = my + h / 2 / g, welt = { breite, oben, unten, kamera: mx };
    s.save();
    s.translate(x, y); s.scale(g, g); s.translate(0, -oben);
    S.setze(s); S.licht(0);
    S.wand(uhr, welt); S.boden(welt);
    s.save();
    s.translate(breite / 2 - mx, 0);
    const lampen = Math.min(oben + 15, l ? misch(oben + 15, -18, l) : 999), spot = 1 - l;
    S.strahl(-218, lampen, -120, 264, 72, spot); S.strahl(84, lampen, -6, 258, 96, 0.85);
    if (l) for (let nr = 1; nr < 4; nr++) { s.save(); s.translate(nr * 360, 0); s.globalAlpha = l; S.stand(nr + 1, { blick: -1 }); s.restore(); } // die nächsten Tische, wenn sie im Spiel zu sehen sind
    S.stand(1, { blick: l ? -1 : 0, stimmung: l ? "neutral" : "froh" });
    S.lampe(-218, lampen, -120, 264, spot); S.lampe(84, lampen, -6, 258, 0.85);
    s.restore();
    if (l) { S.publikum(uhr, { breite, unten: 300 + (1 - l) * 70, kamera: mx }); s.fillStyle = S.farben().volk; s.fillRect(0, 300 + (1 - l) * 70, breite, 400); }
    s.restore();

    // Tore und Publikum stehen vor der Bühne und rasen am Betrachter vorbei
    const c = 1 - weit / g, c1 = 1 - weit / nah, vx = x + b / 2 - mx * g, vy = y + h / 2 + (AUGE - my) * g;
    [...TORE].reverse().forEach(([tiefe, halb, farbe]) => {
      const z = tiefe * c1 - c * (l ? 2 : 1);
      if (z < 0.006) return;
      const k = weit * tiefe * c1 / z;
      s.save(); s.translate(vx, vy); s.scale(k, k); s.globalAlpha = Math.min(1, z / 0.02); tor(s, halb, farbe); s.restore();
    });
    const z = 0.2 * c1 - c;
    if (z > 0.006) { const k = 0.2 * c1 / z, u = Math.max(0.62, Math.min(1.25, h / 300)); s.save(); s.translate(vx, vy); s.scale(k, k); s.translate(x - vx, y - vy); s.scale(u, u); S.setze(s); S.publikum(uhr, { breite: b / u, unten: h / u + 1, kamera: 0 }); s.restore(); }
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

  // sicht: wie viele Einheiten mindestens ins Bild passen, [breit, hoch]. frei: Die Szene rechnet selbst mit Pixeln und landet selbst.
  return { quizshow: { male: quizshow, frei: true }, snake: { male: snake, sicht: [205, 235] } };
})();

/* ---------- Zeichnen in einen Ausschnitt ---------- */
const flugDichte = () => Math.min(window.devicePixelRatio || 1, 2);

// feld: { x, y, b, h } in CSS-Pixeln. t: 0 = Vorschaubild, 1 = am Ziel. l: Landung, 0 bis 1.
function maleSzene(stift, name, feld, t, l = 0) {
  const { male, sicht, frei } = SZENEN[name], d = flugDichte();
  stift.save();
  stift.setTransform(d, 0, 0, d, 0, 0);
  stift.beginPath();
  stift.rect(feld.x, feld.y, feld.b, feld.h);
  stift.clip();
  stift.lineCap = stift.lineJoin = "round";
  if (frei) male(stift, feld, t, l);
  else {
    const g = Math.min(feld.b / sicht[0], feld.h / sicht[1]);
    stift.translate(feld.x + feld.b / 2, feld.y + feld.h / 2);
    stift.scale(g, g);
    male(stift, feld.b / g, feld.h / g, t);
  }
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
    maleSzene(canvas.getContext("2d"), platz.dataset.szene, { x: 0, y: 0, b, h }, 0);
  };
  new ResizeObserver(zeichne).observe(platz);
  Studio.nachts.addEventListener?.("change", zeichne); // hell oder dunkel umgestellt
  document.fonts?.load('800 46px "Fira Sans Condensed"').then(zeichne, () => {});
}

/* ---------- Flug ---------- */
let fliegt = false;

// Das Spielfeld, sobald das Spiel samt Gestaltung da ist.
function landeplatz() {
  const ziel = document.querySelector(".show-buehne, .snake-feld");
  if (!ziel || [...document.querySelectorAll('link[rel="stylesheet"]')].some((l) => !l.sheet)) return null;
  const r = ziel.getBoundingClientRect();
  return r.width && r.height ? { x: r.left, y: r.top, b: r.width, h: r.height } : null;
}

function fliege(kachel) {
  if (fliegt) return;
  fliegt = true;
  const platz = kachel.querySelector(".hub-bild");
  const name = platz.dataset.szene;
  const r = platz.getBoundingClientRect();
  const von = { x: r.left, y: r.top, b: r.width, h: r.height };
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
    seite.className = "spiele"; // auf der Startseite sieht main sonst anders aus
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
    const alles = { x: 0, y: 0, b, h };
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
    const feld = landet && ziel ? zwischen(alles, ziel, sanft(l)) : zwischen(von, alles, sanft(auf));
    maleSzene(stift, name, feld, t, sanft(l));
    const blende = landet ? Math.max(0, (jetzt - landet - LANDUNG) / BLENDE) : 0;
    canvas.style.opacity = String(Math.max(0, 1 - blende));
    if (blende < 1) return requestAnimationFrame(bild);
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
