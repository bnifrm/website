/* Baut aus dem geöffneten Lebenslauf eine PDF-Datei in A4, ohne den Druckdialog des Browsers.
   So sieht sie auf jedem Gerät gleich aus. Alles passiert im Browser, nichts wird übertragen.
   Gelesen wird der Inhalt über die Klassen aus style.css: cv-kopf, abschnitt, station, zeile, paare, chips. */
const PDF_FARBE = { tinte: "#000000", leise: "#3a3a36", linie: "#c4c4bc" };
const PDF_SCHRIFT = { text: "/pdf-text.ttf?v=2", fett: "/pdf-fett.ttf?v=2", titel: "/pdf-titel.ttf?v=2" };

let pdfTeile;
function ladePdfTeile() {
  return pdfTeile ||= (async () => {
    const [, ...dateien] = await Promise.all([ladeSkript("/jspdf.umd.min.js"), ...Object.values(PDF_SCHRIFT).map(async (pfad) => {
      const antwort = await fetch(pfad);
      if (!antwort.ok) throw new Error(pfad + " fehlt");
      return b64(await antwort.arrayBuffer());
    })]);
    return dateien;
  })().catch((fehler) => { pdfTeile = null; throw fehler; });
}

// Foto wie auf der Seite auf 3:4 zuschneiden.
async function pdfFoto(bild) {
  if (!bild) return null;
  try {
    await bild.decode();
    const c = document.createElement("canvas");
    c.width = 600;
    c.height = 800;
    const x = c.getContext("2d");
    x.fillStyle = "#fff"; // falls das Foto durchsichtige Stellen hat
    x.fillRect(0, 0, 600, 800);
    const m = Math.max(600 / bild.naturalWidth, 800 / bild.naturalHeight);
    const [b, h] = [bild.naturalWidth * m, bild.naturalHeight * m];
    x.drawImage(bild, (600 - b) / 2, (800 - h) / 2, b, h);
    return c.toDataURL("image/jpeg", 0.92);
  } catch {
    return null; // dann ohne Foto
  }
}

// Zerlegt ein Element in Wörter. Ein Wort kann aus mehreren Teilen bestehen, z. B. halb fett.
function pdfWoerter(element) {
  const woerter = [];
  let offen = null;
  const lauf = (knoten, stil) => {
    if (knoten.nodeType === 3) {
      (knoten.data.match(/\s+|\S+/g) || []).forEach((t) => {
        // Geschützte Leerzeichen halten Wörter zusammen, alle anderen trennen sie.
        if (/^\s+$/.test(t) && !/\u00a0/.test(t)) { offen = null; return; }
        if (!offen) woerter.push(offen = []);
        offen.push({ t: t.replace(/\s/g, " "), ...stil });
      });
    } else if (knoten.nodeType === 1) {
      if (knoten.matches(".knoepfe, script, style")) return;
      if (knoten.tagName === "BR") { offen = null; woerter.push("umbruch"); return; }
      const neu = { ...stil };
      if (/^(STRONG|B)$/.test(knoten.tagName)) neu.fett = true;
      if (knoten.tagName === "A") neu.link = knoten.href;
      knoten.childNodes.forEach((k) => lauf(k, neu));
    }
  };
  element.childNodes.forEach((k) => lauf(k, {}));
  return woerter;
}

function bauePdfSeiten(main, dateien, foto, f) {
  const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4", compress: true });
  Object.keys(PDF_SCHRIFT).forEach((name, i) => {
    doc.addFileToVFS(name + ".ttf", dateien[i]);
    doc.addFont(name + ".ttf", name, "normal");
  });
  const L = 16, B = 178, OBEN = 14, UNTEN = 279, SPALTE = 38; // Spalte: Breite der Zeitangaben samt Abstand
  let geschrieben = "";

  /* ---- Text ---- */
  const setze = (schrift, g) => doc.setFont(schrift, "normal").setFontSize(g);
  const ERSATZ = { "→": "–", "✓": "•", "\u2011": "-", "\u202f": " ", "\u00ad": "", "\u200b": "" };
  const sauber = (t) => [...t.normalize("NFC")].map((z) => {
    if (doc.getFont().metadata.characterToGlyph(z.codePointAt(0))) return z;
    return ERSATZ[z] ?? "";
  }).join("");
  const teilSchrift = (t, stil) => (stil.schrift === "titel" ? "titel" : t.fett || stil.schrift === "fett" ? "fett" : "text");
  const breiteVon = (t, stil) => {
    setze(teilSchrift(t, stil), stil.g);
    return doc.getTextWidth(sauber(t.t));
  };
  // Verteilt die Wörter auf Zeilen, die in die Breite passen.
  const zeilenAus = (woerter, breite, stil) => {
    setze(stil.schrift || "text", stil.g);
    const leer = doc.getTextWidth(" ");
    const zeilen = [[]];
    let x = 0;
    woerter.forEach((w) => {
      if (w === "umbruch") { zeilen.push([]); x = 0; return; }
      let teile = w.map((t) => ({ ...t, b: breiteVon(t, stil) }));
      const b = teile.reduce((s, t) => s + t.b, 0);
      if (x && x + leer + b > breite) { zeilen.push([]); x = 0; }
      if (b > breite) teile = teile.flatMap((t) => [...t.t].map((z) => ({ ...t, t: z, b: breiteVon({ ...t, t: z }, stil) }))); // sehr lange Wörter
      if (x) x += leer;
      teile.forEach((t) => {
        if (x + t.b > breite && x) { zeilen.push([]); x = 0; }
        zeilen[zeilen.length - 1].push({ ...t, x });
        x += t.b;
      });
    });
    return zeilen;
  };
  // Ein fertiger Textblock mit Höhe, der sich an jeder Stelle zeichnen lässt.
  const text = (quelle, breite, stil) => {
    const woerter = typeof quelle === "string" ? quelle.split(/\s+/).filter(Boolean).map((t) => [{ t }]) : pdfWoerter(quelle);
    const s = { g: 10.5 * f, zeile: 1.42, farbe: PDF_FARBE.leise, ...stil };
    const zeilen = woerter.length ? zeilenAus(woerter, breite, s) : [];
    const zh = s.g * 0.3528 * s.zeile;
    return {
      h: zeilen.length * zh,
      male: (x, y) => zeilen.forEach((z, i) => {
        const grund = y + i * zh + zh / 2 + s.g * 0.3528 * 0.34;
        z.forEach((t, j) => {
          setze(teilSchrift(t, s), s.g);
          // Unsichtbares Leerzeichen nach jedem Wort, damit Bewerbungsportale die Wörter beim Einlesen nicht zusammenkleben.
          const wortende = !z[j + 1] || z[j + 1].x > t.x + t.b + 0.01;
          doc.setTextColor(t.fett || t.link ? PDF_FARBE.tinte : s.farbe).text(sauber(t.t) + (wortende ? " " : ""), x + t.x, grund);
          geschrieben += t.t;
          if (!/^(https?|mailto|tel):/.test(t.link || "")) return;
          doc.link(x + t.x, y + i * zh, t.b, zh, { url: t.link });
          if (!s.linkSchlicht) doc.setDrawColor(PDF_FARBE.tinte).setLineWidth(0.15).line(x + t.x, grund + 0.6, x + t.x + t.b, grund + 0.6);
        });
      })
    };
  };

  /* ---- Bausteine: { h, male(y), vor und nach: Abstände, haft: nicht vom nächsten trennen, linie: Linie darüber und Abstand zu ihr,
     kopfzeile: Überschrift eines Abschnitts, die Linie darüber ist dick und die nächste Zeile hat keine } ---- */
  const teile = [];
  const dazu = (h, male, eig = {}) => teile.push({ h, male, vor: 0, ...eig });
  const mm = (n) => n * f;

  const punkt = (li, x, breite) => {
    const t = text(li, breite - 4, {});
    return { h: t.h, male: (y) => {
      doc.setFillColor(PDF_FARBE.leise).rect(x, y + 10.5 * f * 0.3528 * 0.72, 1.9, 0.27, "F"); // Spiegelstrich
      t.male(x + 4, y);
    } };
  };
  const chips = (liste, x, breite) => {
    const g = 9.8 * f, hoch = 5.7 * f, reihen = [[]];
    let nx = 0;
    [...liste.children].forEach((li) => {
      const t = text(li, breite - 4.8, { g, farbe: PDF_FARBE.tinte });
      setze("text", g);
      const b = Math.min(breite, pdfWoerter(li).reduce((s, w, i) => s + (i ? doc.getTextWidth(" ") : 0) + (w === "umbruch" ? 0 : w.reduce((q, p) => q + breiteVon(p, { g }), 0)), 0) + 4.8);
      if (nx && nx + b > breite) { reihen.push([]); nx = 0; }
      reihen[reihen.length - 1].push({ t, b, x: nx });
      nx += b + 1.5;
    });
    return reihen.map((reihe) => {
      const h = Math.max(hoch, ...reihe.map((c) => c.t.h + 1));
      return { h: h + 1.3 * f, male: (y) => reihe.forEach((c) => {
        doc.setDrawColor(PDF_FARBE.linie).setLineWidth(0.25).rect(x + c.x, y, c.b, h);
        c.t.male(x + c.x + 2.4, y + (h - c.t.h) / 2);
      }) };
    });
  };

  // Zerlegt den Inhalt einer Spalte in Bausteine. Unbekanntes wird als normaler Absatz übernommen.
  const spalte = (elemente, x, breite) => elemente.flatMap((e) => {
    if (e.matches(".knoepfe, script, style")) return [];
    if (e.matches(".chips")) return chips(e, x, breite);
    if (e.matches("ul, ol")) return [...e.children].map((li, i) => ({ ...punkt(li, x, breite), vor: i ? mm(0.7) : mm(1.2) }));
    if (e.matches("h2, h3, h4")) { const t = text(e, breite, { schrift: "titel", g: 12.5 * f, farbe: PDF_FARBE.tinte, zeile: 1.2 }); return [{ h: t.h, male: (y) => t.male(x, y), haft: true }]; }
    if (e.children.length && [...e.children].some((k) => k.matches("div, p, ul, ol, h2, h3, h4, dl, section"))) return spalte([...e.children], x, breite);
    const t = text(e, breite, { farbe: e.matches(".ort, .profil") ? PDF_FARBE.tinte : PDF_FARBE.leise });
    return t.h ? [{ h: t.h, male: (y) => t.male(x, y), vor: mm(0.3) }] : [];
  });

  // Links Zeit oder Stichwort, rechts der Inhalt, darüber eine Linie.
  const reihe = (links, rechts) => {
    const r = spalte(rechts, L + SPALTE, B - SPALTE);
    if (!r.length) r.push({ h: 0, male: () => {} });
    const erste = r[0];
    const male = erste.male;
    r[0] = { ...erste, h: Math.max(erste.h, links.h), vor: 0, linie: mm(2.4), male: (y) => { links.male(L, y + (links.dy || 0)); male(y); } };
    const hoehe = r.reduce((s, b) => s + b.h + b.vor, 0);
    r.forEach((b, i) => {
      const letzter = i === r.length - 1;
      // Kurze Einträge bleiben ganz, lange dürfen zwischen zwei Punkten umbrechen, aber nie mit einem einzelnen Punkt.
      if (!letzter && (hoehe < 70 || i < 3 || i === r.length - 2)) b.haft = true;
    });
    r[r.length - 1].nach = mm(2.4);
    teile.push(...r);
  };

  const inhalt = (elemente) => elemente.forEach((e) => {
    if (e.matches(".knoepfe, script, style")) return;
    if (e.matches(".station")) {
      const zeit = e.querySelector(".zeit");
      const l = zeit ? text(zeit, SPALTE - 4, { schrift: "fett", g: 10 * f }) : { h: 0, male: () => {} };
      l.dy = 0.25;
      reihe(l, [...e.children].filter((k) => k !== zeit));
    } else if (e.matches(".zeile")) {
      const kopf = e.querySelector(":scope > h3");
      const l = kopf ? text(kopf, SPALTE - 4, { schrift: "titel", g: 12 * f, farbe: PDF_FARBE.tinte, zeile: 1.25 }) : { h: 0, male: () => {} };
      reihe(l, [...e.children].filter((k) => k !== kopf));
    } else if (e.matches(".paare")) {
      const [dt, dd] = ["dt", "dd"].map((x) => [...e.querySelectorAll(x)]);
      dt.forEach((k, i) => {
        const l = text(k, SPALTE - 4, { schrift: "fett", farbe: PDF_FARBE.tinte });
        const r = dd[i] ? text(dd[i], B - SPALTE, {}) : { h: 0, male: () => {} };
        dazu(Math.max(l.h, r.h), (y) => { l.male(L, y); r.male(L + SPALTE, y); }, { vor: i ? mm(1.3) : 0, linie: i ? 0 : mm(2.4), haft: i < dt.length - 1 && dt.length < 9 });
      });
    } else if (e.children.length && !e.matches("p, ul, ol, h2, h3, h4")) inhalt([...e.children]);
    else spalte([e], L, B).forEach((b) => teile.push({ ...b, vor: Math.max(b.vor || 0, mm(0.8)) }));
  });

  /* ---- Kopf ---- */
  const kopf = main.querySelector(".cv-kopf");
  if (kopf) {
    const fotoB = 27, fotoH = 36, tb = B - (foto ? fotoB + 6 : 0);
    const stuecke = [];
    const sammle = (e) => {
      if (e.matches("img, .knoepfe, script, style")) return;
      if (e.matches("h1")) stuecke.push([text(e, tb, { schrift: "titel", g: 30, farbe: PDF_FARBE.tinte, zeile: 1 }), 0]);
      else if (e.matches(".rolle")) stuecke.push([text(e, tb, { g: 12, farbe: PDF_FARBE.tinte, zeile: 1.35 }), 1]);
      else if (e.matches(".kontaktliste") && e.children.length) {
        const stil = { g: 10.5, farbe: PDF_FARBE.tinte, linkSchlicht: true };
        const k = [...e.children].map((x) => {
          const huelle = document.createElement("div"); // damit auch ein Link selbst als Link erkannt wird
          huelle.append(x.cloneNode(true));
          setze("text", stil.g);
          const leer = doc.getTextWidth(" ");
          return { t: text(huelle, tb, stil), b: pdfWoerter(huelle).reduce((s, w, i) => s + (i ? leer : 0) + (w === "umbruch" ? 0 : w.reduce((q, p) => q + breiteVon(p, stil), 0)), 0) };
        });
        let x = 0, y = 0;
        k.forEach((c) => { if (x && x + c.b > tb) { x = 0; y += c.t.h + 0.6; } c.x = x; c.y = y; x += c.b + 6; });
        stuecke.push([{ h: y + k[k.length - 1].t.h, male: (px, py) => k.forEach((c) => c.t.male(px + c.x, py + c.y)) }, 3]);
      } else if (e.children.length && !e.matches("p")) [...e.children].forEach(sammle);
      else { const t = text(e, tb, { farbe: PDF_FARBE.tinte }); if (t.h) stuecke.push([t, 1]); }
    };
    [...kopf.children].forEach(sammle);
    const th = stuecke.reduce((s, [t, vor], i) => s + t.h + (i ? vor : 0), 0);
    dazu(Math.max(th, foto ? fotoH : 0), (y) => {
      if (foto) doc.addImage(foto, "JPEG", L + B - fotoB, y, fotoB, fotoH);
      let ty = y - 1.4; // die großen Buchstaben beginnen auf Höhe der Fotokante
      stuecke.forEach(([t, vor], i) => { ty += i ? vor : 0; t.male(L, ty); ty += t.h; });
    });
  }

  /* ---- Abschnitte ---- */
  [...main.children].filter((e) => e !== kopf).forEach((e) => {
    if (!e.matches(".abschnitt")) { inhalt([e]); return; }
    [...e.children].forEach((k) => {
      if (!k.matches("h2")) { inhalt([k]); return; }
      const t = text(k, B, { schrift: "titel", g: 15.5 * f, farbe: PDF_FARBE.tinte, zeile: 1.15 });
      dazu(t.h, (y) => t.male(L, y), { vor: mm(5.5), haft: true, nach: mm(1.6), linie: mm(1.9), kopfzeile: true });
    });
  });

  /* ---- Auf Seiten verteilen ---- */
  // Abstand über einem Baustein. Ganz oben auf einer Seite entfallen Abstand und Linie.
  const linieUeber = (i) => (teile[i - 1]?.kopfzeile ? 0 : teile[i].linie || 0);
  const abstand = (i) => (teile[i - 1]?.nach || 0) + teile[i].vor + linieUeber(i);
  let y = OBEN, leer = true;
  teile.forEach((b, i) => {
    // So viel Platz brauchen dieser Baustein und alle, die an ihm hängen.
    let gruppe = b.h;
    for (let j = i; teile[j].haft && j + 1 < teile.length; j++) gruppe += abstand(j + 1) + teile[j + 1].h;
    const inGruppe = i > 0 && teile[i - 1].haft; // Gruppen, die höher als eine Seite sind, brechen notfalls überall um
    if (!leer && y + abstand(i) + (inGruppe ? b.h : gruppe) > UNTEN) {
      doc.addPage();
      y = OBEN;
      leer = true;
    }
    if (!leer) {
      y += abstand(i);
      if (linieUeber(i)) doc.setDrawColor(b.kopfzeile ? PDF_FARBE.tinte : PDF_FARBE.linie).setLineWidth(b.kopfzeile ? 0.6 : 0.25).line(L, y - b.linie, L + B, y - b.linie);
    }
    b.male(y);
    y += b.h;
    leer = false;
  });

  const seiten = doc.getNumberOfPages();
  const name = kopf?.querySelector("h1")?.textContent.trim() || "";
  if (seiten > 1) for (let i = 1; i <= seiten; i++) {
    doc.setPage(i);
    setze("text", 8.5);
    doc.setTextColor(PDF_FARBE.leise).text(sauber(name), L, 288).text(`Seite ${i} von ${seiten}`, L + B, 288, { align: "right" });
  }
  doc.setProperties({ title: ("Lebenslauf " + name).trim(), author: name }).setLanguage("de-DE");
  return { doc, seiten, rest: (y - OBEN) / (UNTEN - OBEN), geschrieben, name };
}

async function baueLebenslaufPdf(main) {
  const [dateien, foto] = await Promise.all([ladePdfTeile(), pdfFoto(main.querySelector(".cv-kopf img"))]);
  let pdf = bauePdfSeiten(main, dateien, foto, 1);
  // Steht auf der letzten Seite nur ein Rest, wird die Schrift minimal kleiner, aber nie unter 10 Punkt.
  if (pdf.seiten > 1 && pdf.rest < 0.3) {
    for (const f of [0.985, 0.97, 0.955]) {
      const enger = bauePdfSeiten(main, dateien, foto, f);
      if (enger.seiten < pdf.seiten) { pdf = enger; break; }
    }
  }
  // Sicherheitsnetz: Fehlt irgendein Text, lieber den Druckdialog nehmen als ein unvollständiges PDF.
  const soll = main.cloneNode(true);
  soll.querySelectorAll(".knoepfe, script, style").forEach((e) => e.remove());
  const laenge = (t) => t.replace(/\s/g, "").length;
  if (laenge(pdf.geschrieben) < laenge(soll.textContent)) throw new Error("Im PDF fehlt Text");
  return pdf;
}

// Hängt sich an den Knopf „Als PDF speichern“ im Lebenslauf, der sonst den Druckdialog öffnet.
function verbindePdfKnopf(main) {
  const knopf = main.querySelector('button[onclick*="print"]');
  if (!knopf) return;
  knopf.removeAttribute("onclick");
  ladePdfTeile().catch(() => {}); // schon laden, damit es beim Tippen schnell geht
  knopf.addEventListener("click", async () => {
    const aufschrift = knopf.textContent;
    knopf.disabled = true;
    knopf.textContent = "PDF wird erstellt";
    try {
      const { doc, name } = await baueLebenslaufPdf(main);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(doc.output("blob"));
      a.download = `Lebenslauf ${name}`.trim() + ".pdf";
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    } catch (fehler) {
      console.error(fehler);
      window.print();
    }
    knopf.textContent = aufschrift;
    knopf.disabled = false;
  });
}
