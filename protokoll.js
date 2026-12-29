/* Protokoll eines Fachgesprächs als PDF: Ergebnis, Bereiche, Fehler und jede Frage mit Antwort und Urteil.
   Gut zum Ausdrucken oder für jemanden, der die Bewertung gegenliest. Entsteht im Browser, nichts wird übertragen.
   Wird in lernen.html vor lernen.js geladen, jsPDF und die Schriften erst beim ersten PDF. */
const PROTOKOLL_SCHRIFTEN = { text: "/pdf-text.ttf?v=2", fett: "/pdf-fett.ttf?v=2", titel: "/pdf-titel.ttf?v=2" };
let protokollTeile = null;
function ladeProtokoll() {
  return protokollTeile ||= Promise.all([ladeSkript("/jspdf.umd.min.js"), ...Object.values(PROTOKOLL_SCHRIFTEN).map(async (pfad) => {
    const r = await fetch(pfad);
    if (!r.ok) throw new Error(pfad + " fehlt");
    return zuB64(new Uint8Array(await r.arrayBuffer()));
  })]).then(([, ...schriften]) => schriften).catch((e) => { protokollTeile = null; throw e; });
}

function baueProtokoll(G, schriften) {
  const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4", compress: true });
  Object.keys(PROTOKOLL_SCHRIFTEN).forEach((name, i) => { doc.addFileToVFS(name + ".ttf", schriften[i]); doc.addFont(name + ".ttf", name, "normal"); });
  const L = 18, B = 174, OBEN = 18, UNTEN = 280, f = fgFall(G), e = G.ergebnis;
  const SCHWARZ = "#000000", LEISE = "#4a4a45", GRAU = "#efefea", LINIE = "#c4c4bc";
  let y = 0;
  // Zeichen, die es in der Schrift nicht gibt, zum Beispiel Emojis aus der Handytastatur, fallen weg.
  const sauber = (t) => [...String(t).normalize("NFC").replace(/[\u2011→]/g, "-").replace(/\u202f/g, " ")].filter((z) => z === "\n" || doc.getFont().metadata.characterToGlyph(z.codePointAt(0))).join("").replace(/ {2,}/g, " ");
  const setze = (schrift, g, farbe = SCHWARZ) => doc.setFont(schrift, "normal").setFontSize(g).setTextColor(farbe);
  const platz = (mm) => { if (y + mm > UNTEN) { doc.addPage(); y = OBEN; } };
  // Schreibt Text mit Umbruch. kasten: graue Fläche dahinter, halte: so viel Platz soll danach noch auf die Seite passen.
  const text = (t, { schrift = "text", g = 10.5, farbe = SCHWARZ, zeile = 1.42, ein = 0, breit = B, nach = 1.5, halte = 0, kasten = false, strich = false } = {}) => {
    setze(schrift, g, farbe);
    const rand = kasten ? 3.5 : 0, zh = g * 0.3528 * zeile;
    const zeilen = sauber(t).split("\n").flatMap((z) => (z.trim() ? doc.splitTextToSize(z.trim(), breit - ein - 2 * rand) : [""]));
    platz((zeilen.length > 8 ? 3 : zeilen.length) * zh + 2 * rand * 0.7 + halte); // kurze Absätze bleiben ganz
    zeilen.forEach((z, i) => {
      const erste = i === 0, letzte = i === zeilen.length - 1;
      if (y + zh + (letzte ? rand * 0.7 : 0) > UNTEN) { doc.addPage(); y = OBEN; }
      const h = zh + (erste ? rand * 0.7 : 0) + (letzte ? rand * 0.7 : 0);
      if (kasten) doc.setFillColor(GRAU).rect(L + ein, y, breit - ein, h + 0.1, "F");
      if (strich) doc.setFillColor(SCHWARZ).rect(L + ein - 3, y, 0.8, h + 0.1, "F");
      setze(schrift, g, farbe);
      doc.text(z, L + ein + rand, y + (erste ? rand * 0.7 : 0) + zh / 2 + g * 0.3528 * 0.35);
      y += h;
    });
    y += nach;
  };
  const kapitelkopf = (t) => { y += 6; platz(50); doc.setFillColor(SCHWARZ).rect(L, y, B, 0.8, "F"); y += 3.2; text(t, { schrift: "titel", g: 16, zeile: 1.15, nach: 2.5 }); };
  const linie = () => { doc.setDrawColor(LINIE).setLineWidth(0.25).line(L, y, L + B, y); y += 2.4; };

  /* Kopf */
  doc.setFillColor("#ffdd00").rect(0, 0, 210, 44, "F");
  y = 13;
  text("Protokoll eines Fachgesprächs", { g: 11, nach: 1 });
  text(f?.titel || "Eigener Fall", { schrift: "titel", g: 26, zeile: 1.05, nach: 1 });
  text(`${fgDatum(G.am, true)}, ${f ? fallTeil(f) : ""}, ${G.frueher ? "frühere Übung" : G.laenge === "echt" ? "Länge wie in echt" : "Kurzgespräch"}`, { g: 10.5 });
  y = 54;

  /* Ergebnis */
  if (e) {
    setze("titel", 44); doc.text(String(e.punkte), L, y + 12.5);
    const x = L + doc.getTextWidth(String(e.punkte)) + 5;
    setze("titel", 18); doc.text(fgNote(e.punkte), x, y + 5.6);
    setze("text", 10.5, LEISE); doc.text(`von 100 Punkten${fgAlt(G) ? " nach dem alten Maßstab" : ""}. Übungsnote einer KI, keine Bewertung der IHK.`, x, y + 11.8);
    y += 20;
    Object.entries(FG_BEREICHE).forEach(([b, [name, max]]) => {
      platz(14);
      setze("fett", 11); doc.text(name, L, y + 3.6);
      doc.text(`${e.bereiche[b]} von ${max}`, L + B, y + 3.6, { align: "right" });
      doc.setFillColor(GRAU).rect(L, y + 5.6, B, 1.7, "F").setFillColor(SCHWARZ).rect(L, y + 5.6, B * e.bereiche[b] / max, 1.7, "F");
      y += 9;
      Object.entries(FG_KRITERIEN).filter(([, k]) => k[0] === b).forEach(([k, [, wert, titel]]) => text(`${titel}, ${fgWert(k, e.kriterien[k].stufe, e.m)} von ${wert}: ${e.kriterien[k].grund}`, { g: 9.5, farbe: LEISE, nach: 0.4 }));
      y += 2.6;
    });
    if (e.eindruck) { kapitelkopf("Das sagt der Ausschuss"); text(e.eindruck); }
    if (e.stark.length) { kapitelkopf("Das war stark"); e.stark.forEach((s) => text(`${s.text} „${s.zitat}“`)); }
    const fehler = fgFehler(e);
    if (fehler.length) {
      kapitelkopf("Das hat Punkte gekostet");
      fehler.forEach((x, i) => {
        if (i) linie();
        text(`−${x.minus}  ${x.fehlt || FG_KRITERIEN[x.k][2]}`, { schrift: "fett", nach: 0.5, halte: 8 });
        text(`${x.richtig} Nachlesen in Kapitel ${x.kapitel} ${kapitel(x.kapitel)?.titel || ""}.`, { farbe: LEISE });
      });
    }
  }

  /* Gespräch */
  if (f) {
    kapitelkopf("Die Aufgabe");
    text(f.lage);
    f.auftraege.forEach((a, i) => text(`${i + 1}. ${a}`, { nach: 0.6 }));
  }
  kapitelkopf("Das Gespräch");
  [{ f: FG_BEGRUESSUNG, a: G.vorstellung }, ...G.fragen].forEach((q, nr) => {
    const u = e?.antworten[nr];
    if (nr) y += 3;
    text(`${nr ? `${nr}. ` : ""}${nr && !fgNeuesThema(q) ? "Nachfrage: " : ""}${q.f}`, { schrift: "fett", g: 11.5, zeile: 1.3, halte: 14 });
    text(q.weiss ? "Weiß ich nicht." : q.a || "Keine Antwort", { kasten: true, nach: 2 });
    if (!u) return;
    text(`${FG_URTEIL[u.urteil]}, ${u.punkte} von 10 Punkten${q.tipp ? ", mit Tipp beantwortet" : ""}${q.z === "helfen" ? ", mit Hilfe des Ausschusses" : ""}${u.fair === false ? ". Die Frage war unklar und zählt nicht" : ""}`, { schrift: "fett", nach: 0.4, halte: 5 });
    text(u.begruendung, { farbe: LEISE });
    if (u.besser) text(`Besser: ${u.besser}`, { ein: 4, strich: true, nach: 2 });
    (u.nochmal || []).forEach((x) => { text(`${x.nr}. Versuch, ${x.punkte} von 10 Punkten`, { schrift: "fett", nach: 1, halte: 10 }); text(x.a, { kasten: true, nach: 1.5 }); if (x.offen) text(`Noch offen: ${x.offen}`, { farbe: LEISE }); });
    if (u.einspruch) text(`Einspruch ${{ ja: "angenommen", teilweise: "teilweise angenommen", nein: "abgelehnt" }[u.einspruch.entscheidung]}: „${u.einspruch.grund}“ ${u.einspruch.begruendung}`, { farbe: LEISE });
  });
  if (f) { kapitelkopf("Lösungsskizze"); text(f.loesung); }

  const seiten = doc.getNumberOfPages();
  for (let i = 1; i <= seiten; i++) {
    doc.setPage(i);
    setze("text", 8.5, LEISE);
    doc.text(sauber(`bueni.info, Protokoll vom ${fgDatum(G.am, true)}`), L, 289).text(`Seite ${i} von ${seiten}`, L + B, 289, { align: "right" });
  }
  doc.setProperties({ title: `Fachgespräch ${f?.titel || ""}`.trim() }).setLanguage("de-DE");
  return doc.output("blob");
}

const protokollKnopf = (G) => {
  const stand = h("p", { className: "hinweis", role: "status" });
  const k = knopf("Protokoll als PDF", async () => {
    k.disabled = true;
    stand.textContent = "Das PDF wird erstellt.";
    try {
      const name = `Fachgespraech-${(fgFall(G)?.titel || "Protokoll").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^A-Za-z0-9]+/g, "-")}-${isoTag(new Date(G.am))}.pdf`;
      sichere(baueProtokoll(G, await ladeProtokoll()), name);
      stand.textContent = `Gespeichert als ${name}`;
    } catch (e) { console.warn(e); stand.textContent = "Das PDF konnte nicht erstellt werden. Prüfe deine Verbindung und versuch es noch einmal."; }
    k.disabled = false;
  });
  return [k, stand];
};
