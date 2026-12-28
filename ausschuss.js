/* Der Prüfungsausschuss: drei Prüfer aus der Quizshow sitzen an einem langen Tisch. Gezeichnet wird mit studio.js.
   ausschuss([0, 3, 6]) gibt ein Bild zurück, bild.zeige("fragt", 2) wechselt, was sie gerade tun:
     wartet, hoert (einer schreibt mit), denkt, fragt (redet, solange bild.redet true ist), beraet
   Bewegt sich nur, solange man es sieht. Wer weniger Bewegung eingestellt hat, sieht ein stehendes Bild. */
const AUSSCHUSS_ORTE = [-101, 0, 101]; // Mitte der drei Plätze, der Tisch reicht von -169 bis 169

function ausschuss(wer, { heft = false, start = "wartet" } = {}) {
  const bild = h("canvas", { className: "ausschuss" + (heft ? " heft" : ""), "aria-hidden": "true" });
  const s = bild.getContext("2d");
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)");
  let art = start, nr = -1, seit = 0, letzte = 0, sichtbar = false, laeuft = false, breite = 0, hoehe = 0;
  // Alles, was sich weich ändert: Blick, Kopf und die schreibende oder zeigende Hand
  const haltung = wer.map(() => ({ blick: 0, hoch: 0, neigt: 0, nickt: 0, lx: -25, ly: 63, rx: 25, ry: 63 }));

  function ziel(i, t) {
    const z = { blick: 0.22 * Math.sin(t / 2700 + i * 2.1), hoch: 0, neigt: 0, nickt: 0, lx: -25, ly: 63, rx: 25, ry: 63 };
    const mehr = { mund: 0, stimmung: "neutral", haelt: undefined };
    const nick = (takt) => Math.max(0, Math.sin(t / takt + i * 2.4)) ** 14 * 5;
    const schreibt = () => { mehr.haelt = "stift"; z.hoch = 0.8; z.blick = 0.25; z.rx = 15 + 3 * Math.sin(t / 95); z.ry = 60 + 1.4 * Math.sin(t / 63); };
    const redet = () => (ruhig.matches ? 0.5 : 0.2 + 0.8 * Math.abs(Math.sin(t / 88) * Math.sin(t / 37)));
    if (art === "wartet") { mehr.stimmung = i === 1 ? "neutral" : "froh"; z.nickt = nick(1500); }
    if (art === "hoert") { if (i === 0) schreibt(); else z.nickt = nick(1100); }
    if (art === "denkt") {
      if (i === nr) { schreibt(); if (Math.sin(t / 900) > 0.2) { z.hoch = -0.7; z.blick = -0.3; } } else z.blick = Math.sign(nr - i) * 0.35;
    }
    if (art === "fragt") {
      if (i === nr) {
        z.blick = -0.12 * Math.sign(AUSSCHUSS_ORTE[i]); z.neigt = -0.035 * Math.sign(AUSSCHUSS_ORTE[i] || 1);
        if (bild.redet) { mehr.mund = redet(); mehr.haelt = "finger"; z.rx = 37; z.ry = 27 + 2.5 * Math.sin(t / 240); } else z.nickt = nick(1700);
      } else if (bild.redet) z.blick = Math.sign(nr - i) * 0.6;
      else if ((i + 1) % 3 === nr) schreibt();
    }
    if (art === "beraet") {
      const spricht = ruhig.matches ? 1 : [0, 1, 2, 1][Math.floor(t / 1900) % 4];
      z.blick = i === spricht ? (i === 1 ? Math.sign(Math.sin(t / 1300)) * 0.8 : i ? -0.9 : 0.9) : Math.sign(spricht - i) * 0.85;
      z.neigt = i === 1 ? 0 : (i ? -1 : 1) * 0.05;
      if (i === spricht) mehr.mund = redet(); else z.nickt = nick(700);
    }
    return [z, mehr];
  }

  function male(t) {
    if (!breite || !window.Studio) return;
    const dt = Math.max(0, Math.min(80, t - letzte)); letzte = t; // Der erste Schritt nach einem Seitenwechsel kann verspätet ankommen.
    const k = ruhig.matches || !seit ? 1 : 1 - Math.exp(-dt / 130);
    s.setTransform(bild.width / breite, 0, 0, bild.height / hoehe, 0, 0);
    s.clearRect(0, 0, breite, hoehe);
    Studio.setze(s); Studio.licht(0);
    const m = Math.min(hoehe / 175, breite / 339);
    if (heft) { // Karopapier wie im Studio, im Dunkeln eine Schultafel
      s.fillStyle = Studio.farben().wand; s.fillRect(0, 0, breite, hoehe);
      s.save(); s.translate(0, hoehe - Studio.FUSS * m); s.scale(m, m); Studio.wand(ruhig.matches ? 0 : t, { breite: breite / m, oben: Studio.FUSS - Math.ceil(hoehe / m / Studio.K) * Studio.K, kamera: 40 }); s.restore();
    }
    s.save(); s.translate(breite / 2, hoehe - 231 * m); s.scale(m, m);
    const wie = wer.map((_, i) => {
      const [z, mehr] = ziel(i, t), jetzt = haltung[i];
      for (const x in z) jetzt[x] += (z[x] - jetzt[x]) * k;
      return { ...jetzt, ...mehr, links: [jetzt.lx, jetzt.ly], rechts: [jetzt.rx, jetzt.ry], zu: !ruhig.matches && (t + i * 1370) % 4100 < 130, atmet: ruhig.matches ? 0 : Math.sin(t / 900 + i * 1.7) * 0.8 };
    });
    const je = (tun) => wer.forEach((p, i) => { s.save(); s.translate(AUSSCHUSS_ORTE[i], 0); tun(Studio.PRUEFER[p], wie[i], i); s.restore(); });
    je((p, o) => Studio.pruefer(p, o));
    Studio.eck("#ffffff", -160, 165, 160, 165, 169, 177, -169, 177); Studio.eck("#e6e3d6", 96, 165, 160, 165, 169, 177, 110, 177); // Tischplatte
    Studio.eck("#000000", -169, 177, 169, 177, 167, 184, -167, 184);
    Studio.eck("#d9d6c8", -160, 184, 160, 184, 160, 260, -160, 260); Studio.eck("#ffffff", -157, 184, 157, 184, 157, 260, -157, 260);
    je(() => { Studio.eck("#cfccbe", -31, 174, -13, 174, -11, 169, -28, 169); Studio.eck("#f7f7f2", -31, 172.5, -13, 172.5, -11, 167.5, -28, 167.5); }); // Prüfungsbögen
    je((p, o) => Studio.arme(p, o));
    je((p, o, i) => { // Namensschilder, gelb bei dem, der gerade fragt
      const b = p.name.length * 6.1 + 14, dran = i === nr && (art === "fragt" || art === "denkt");
      s.fillStyle = "#000000"; s.fillRect(-b / 2 - 1.5, 194.5, b + 3, 21); s.fillStyle = dran ? "#ffdd00" : "#ffffff"; s.fillRect(-b / 2, 196, b, 18);
      Studio.schrift(p.name, 0, 209.6, 13.5, "#000000");
    });
    s.restore();
    seit = 1;
  }

  // Etwa 40 Bilder je Sekunde reichen.
  let zuletzt = 0;
  function schleife(t) {
    if (!sichtbar || document.hidden || !bild.isConnected || ruhig.matches) { laeuft = false; return; }
    if (t - zuletzt > 23) { zuletzt = t; male(t); }
    requestAnimationFrame(schleife);
  }
  function los() {
    if (!window.Studio) return;
    if (!laeuft && sichtbar && !ruhig.matches) { laeuft = true; requestAnimationFrame(schleife); } else if (ruhig.matches) male(1200);
  }
  new ResizeObserver(() => {
    const r = bild.getBoundingClientRect();
    if (!r.width) return;
    const fein = Math.min(2.5, devicePixelRatio || 1);
    breite = r.width; hoehe = r.height;
    bild.parentElement?.style.setProperty("--platz", `${101 * Math.min(hoehe / 175, breite / 339)}px`); // für die Spitze am Prüfungsbogen
    bild.width = Math.round(breite * fein); bild.height = Math.round(hoehe * fein);
    male(performance.now());
  }).observe(bild);
  new IntersectionObserver((e) => { sichtbar = e[e.length - 1].isIntersecting; los(); }).observe(bild);
  const wieder = () => { if (bild.isConnected) los(); else document.removeEventListener("visibilitychange", wieder); };
  document.addEventListener("visibilitychange", wieder);
  Promise.all([ladeSkript("/studio.js"), document.fonts?.load('800 14px "Fira Sans Condensed"')]).then(() => { male(performance.now()); los(); }, () => {});

  bild.redet = false;
  bild.zeige = (neu, wen = -1) => { art = neu; nr = wen; if (ruhig.matches) male(1200); };
  return bild;
}
