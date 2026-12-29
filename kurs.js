/* Der Lernkurs: Aus den Fehlern eines Fachgesprächs entsteht ein Kurs mit höchstens drei Themen.
   Jedes Thema hat vier Schritte: Fehler erklärt, Wissen, Üben, offene Frage mit KI-Prüfung. Danach kommt die Nachprüfung.
   Wird in lernen.html vor lernen.js geladen und benutzt dessen Helfer und die aus gespraech.js und heute.js.

   S.kurs ist der offene Kurs: { id, aus (Gespräch), am, runde, gefragt[], pruefung, themen[{ k Kapitel, minus, fehler[], erklaerung, merksatz,
     frage, erwartet, schritt 0 bis 3, ueben[], versuche[], fertig, punkte }] }.
   S.kurse sind die geschafften Themen: { aus, am, themen[{ k, punkte }] }.
   S.kursfragen kommen in der täglichen Wiederholung wieder: { id, k, frage, loesung } */
const KURS_SITZT = 67; // Punkte, ab denen ein Thema geschafft ist: befriedigend
const KURS_SCHRITTE = ["Dein Fehler, erklärt", "Das Wissen dazu", "Karten und Quiz", "Offene Frage, die KI prüft"];
// Rechenaufgaben, die zu einem Kapitel passen
const KURS_RECHNEN = { B1: ["marktanteil"], B3: ["werberendite"], B5: ["kritisch", "vertreter"], B6: ["verkauf"], B7: ["zinsen"], C1: ["minijob"], C3: ["netto", "kosten"], C4: ["teilzeit", "teilurlaub"], C5: ["krank", "fluktuation"], C8: ["bedarf"] };

/* ---------- Kurs aus einem Gespräch ---------- */
// Die drei Kapitel, die am meisten Punkte gekostet haben, jedes mit seinen Fehlern
function kursThemen(G) {
  const je = new Map();
  fgFehler(G.ergebnis).forEach((x) => {
    if (!kapitel(x.kapitel)) return;
    const t = je.get(x.kapitel) || { k: x.kapitel, minus: 0, fehler: [], schritt: 0 };
    const q = x.nr ? G.fragen[x.nr - 1] : null, fehlt = x.fehlt || FG_KRITERIEN[x.k][2];
    t.minus += x.minus;
    // Die drei teuersten Fehler reichen, jeden nur einmal
    if (t.fehler.length < 3 && !t.fehler.some((y) => y.fehlt === fehlt || y.richtig === x.richtig)) t.fehler.push({ fehlt, richtig: x.richtig, antwort: ((q ? q.a : G.vorstellung) || "").slice(0, 900) });
    je.set(x.kapitel, t);
  });
  // Das Lösungsschema (A2) passt auf fast jeden Fehler. Wer es schon einmal geschafft hat, lernt lieber den Fachstoff.
  const alle = [...je.values()].sort((a, b) => b.minus - a.minus), fach = alle.filter((t) => t.k !== "A2");
  return (fach.length && S.kurse.some((k) => k.themen.some((t) => t.k === "A2")) ? fach : alle).slice(0, 3);
}
const kursGemacht = (G) => S.kurse.some((k) => k.aus === G.id);
// Ein offener Kurs, in dem noch etwas zu tun ist
const kursLaeuft = () => Boolean(S.kurs && !(S.kurs.pruefung?.ergebnisse && kursJeThema(S.kurs).every((x) => x.sitzt)));
function kursStarte(G) {
  if (kursLaeuft() && !confirm("Du hast noch einen offenen Kurs. Der neue ersetzt ihn. Fortfahren?")) return;
  if (S.kurs) merkeWeg(S.kurs.id);
  S.kurs = { id: "k" + Date.now().toString(36), aus: G.id, am: G.am, runde: 1, gefragt: G.fragen.map((q) => q.f), pruefung: null, themen: kursThemen(G) };
  schreibe();
  location.hash = "#kurs";
}
// Knopf unter einem Ergebnis. zweit: Es gibt schon einen wichtigeren daneben.
function kursKnopf(G, zweit) {
  if (!kursThemen(G).length) return "";
  if (S.kurs?.aus === G.id && kursLaeuft()) return h("a", { className: "knopf" + (zweit ? "" : " voll"), href: "#kurs" }, "Weiter im Lernkurs");
  return kursGemacht(G) ? knopf("Lernkurs wiederholen", () => kursStarte(G)) : knopf("Lernkurs starten", () => kursStarte(G), zweit ? "" : "voll");
}

// Erklärung und offene Frage schreibt die KI. Fällt sie aus, reichen die Angaben aus der Bewertung und eine Aufgabe aus dem Kapitel.
let kursLaedt = null;
function kursFuelle() {
  const K = S.kurs, offen = K.themen.filter((t) => !t.frage && !t.fertig);
  if (kursLaedt || !offen.length) return;
  kursLaedt = fgSende("kurs", { themen: offen.map(({ k, fehler }) => ({ kapitel: k, fehler })) }, 65000).then((d) => {
    d.themen.forEach(({ kapitel: k, ...rest }) => Object.assign(offen.find((t) => t.k === k) || {}, rest));
  }).catch((e) => console.warn(e)).then(() => {
    offen.filter((t) => !t.frage).forEach(kursErsatzfrage);
    kursLaedt = null;
    if (S.kurs !== K) return;
    schreibe();
    // Neu gezeichnet wird nur, wo darauf gewartet wird, nicht mitten in einer Übung.
    const t = offen.find((x) => location.hash === "#kurs/" + x.k);
    if (t && (t.schritt === 0 || t.schritt === 3)) { const y = scrollY; zeige(); scrollTo({ top: y, behavior: "instant" }); }
  });
}
// Eine Aufgabe aus dem Kapitel, die in diesem Kurs noch nicht dran war
function kursErsatzfrage(t) {
  const a = mische(kapitel(t.k).aufgaben);
  const x = a.find((y) => !S.kurs.gefragt.includes(y.frage)) || a[0];
  t.frage = x.frage; t.erwartet = x.loesung;
}

/* ---------- Übersicht ---------- */
const kursOffen = () => S.kurs.themen.filter((t) => !t.fertig);
const kursTitel = () => ["Bereit für die Nachprüfung", "Noch ein Thema", "Noch zwei Themen", "Drei Themen"][kursOffen().length];
function seiteKurs(ziel, id) {
  const K = S.kurs;
  if (K && id === "pruefung" && (K.pruefung || !kursOffen().length)) return kursPruefung(ziel);
  const t = K?.themen.find((x) => x.k === id);
  if (t) { kursFuelle(); return kursThema(ziel, t); }
  if (!kursLaeuft()) { kursLeer(ziel); heuteStart(ziel); return kursBilanz(ziel); }
  kursFuelle();
  const offen = kursOffen(), dran = offen[0];
  ziel.append(h("h2", { className: "gross" }, K.pruefung?.ergebnisse ? "Nachprüfung ausgewertet" : kursTitel()),
    h("p", { className: "unterzeile" }, K.runde > 1 ? `Das saß in der Nachprüfung noch nicht. Runde ${K.runde} mit neuer Erklärung und neuen Fragen.` : `Aus deinem Gespräch vom ${fgDatum(K.am)}`),
    h("div", { className: "kursliste" }, K.themen.map((x) => (x === dran ? kursTafel(x) : h("a", { className: "thema", href: "#kurs/" + x.k },
      h("span", { className: "kasten" + (x.fertig ? " ja" : ""), "aria-hidden": "true" }),
      h("span", {}, h("b", {}, kapitel(x.k).titel), h("span", {}, x.fertig ? `Geschafft mit ${x.punkte} Punkten` : "Etwa 10 Minuten"))))),
      offen.length ? h("div", { className: "thema zu" }, h("span", { className: "kasten", "aria-hidden": "true" }), h("span", {}, h("b", {}, "Nachprüfung"), h("span", {}, "Fünf neue Fragen, sobald alle Haken sitzen")))
        : h("section", { className: "dran" }, h("h3", {}, "Nachprüfung"), h("p", {}, K.pruefung?.ergebnisse ? "Was noch nicht sitzt, übst du in der nächsten Runde." : K.pruefung ? "Du hast schon angefangen." : `Fünf neue Fragen zu deinen Themen, ohne Zeitdruck. Ab ${KURS_SITZT} Punkten sitzt ein Thema.`), h("a", { className: "knopf", href: "#kurs/pruefung", onclick: weckeStimme }, K.pruefung?.ergebnisse ? "Ergebnis ansehen" : K.pruefung ? "Weitermachen" : "Nachprüfung starten"))),
    h("button", { type: "button", className: "textknopf verwerfen", onclick: () => { if (confirm("Diesen Kurs löschen? Deine Gespräche bleiben erhalten.")) { merkeWeg(K.id); S.kurs = null; schreibe(); zeige(); } } }, "Kurs verwerfen"));
  heuteStart(ziel);
  kursBilanz(ziel);
}
function kursTafel(t) {
  const u = t.ueben?.filter((x) => !x.w) || [];
  return h("section", { className: "dran" }, h("h3", {}, kapitel(t.k).titel),
    h("ol", {}, KURS_SCHRITTE.map((name, i) => h("li", { className: i < t.schritt ? "ja" : i === t.schritt ? "jetzt" : "" }, h("span", {}, name),
      h("span", {}, i < t.schritt ? "fertig" : i === 2 && i === t.schritt && u.length ? `${u.filter((x) => x.e !== undefined).length} von ${u.length}` : "")))),
    h("a", { className: "knopf", href: "#kurs/" + t.k }, t.schritt ? "Weiter üben" : "Anfangen"));
}
function kursLeer(ziel) {
  const G = [...S.gespraeche].reverse().find((x) => x.ergebnis);
  const kurs = G && !kursGemacht(G) && kursThemen(G).length;
  ziel.append(h("h2", { className: "gross" }, "Mein Kurs"),
    h("p", { className: "unterzeile" }, "Aus den Fehlern in einem Fachgespräch entsteht hier dein Lernkurs: höchstens drei Themen mit Erklärung, Übungen und einer Nachprüfung."),
    h("div", { className: "knoepfe" }, kurs ? knopf(`Kurs aus dem Gespräch vom ${fgDatum(G.am)}`, () => kursStarte(G), "voll") : h("a", { className: "knopf voll", href: "#gespraech" }, "Fachgespräch führen")));
}
function kursBilanz(ziel) {
  if (S.kurse.length) ziel.append(abschnitt("Das hast du geschafft", h("div", { className: "kursliste" }, [...S.kurse].reverse().slice(0, 8).flatMap((k) => k.themen.map((t) => h("a", { className: "thema", href: "#lernen/" + t.k },
    h("span", { className: "kasten ja", "aria-hidden": "true" }), h("span", {}, h("b", {}, kapitel(t.k)?.titel || t.k), h("span", {}, `Nachprüfung mit ${t.punkte} Punkten, ${fgDatum(k.am)}`))))))));
}

/* ---------- Ein Thema, Schritt für Schritt ---------- */
function kursThema(ziel, t) {
  const k = kapitel(t.k), s = t.fertig ? 4 : t.schritt;
  const weiter = (schritt) => { t.schritt = schritt; schreibe(); zeige(); nachOben(); };
  ziel.append(h("div", { className: "quizkopf" }, h("span", {}, s < 4 ? `Schritt ${s + 1} von 4` : "Geschafft"), h("span", {}, k.titel), h("a", { className: "textknopf", href: "#kurs" }, "Zum Kurs")),
    h("div", { className: "weg", "aria-hidden": "true" }, KURS_SCHRITTE.map((_, i) => h("span", {}, h("span", { style: `width:${i < s ? 100 : 0}%` })))));
  if (s === 4) return kursGeschafft(ziel, t);
  if (s !== 2) ziel.append(h("h2", { className: "gross" }, KURS_SCHRITTE[s]));

  if (s === 0) {
    ziel.append(h("div", { className: "fehlerliste" }, t.fehler.map((x) => h("section", {}, h("h3", {}, x.fehlt),
        x.antwort ? h("details", {}, h("summary", {}, "Das hast du gesagt"), h("p", { className: "gesagt" }, x.antwort)) : "", h("p", {}, x.richtig)))),
      t.erklaerung ? h("div", { className: "eindruck" }, h("h3", {}, "Noch einmal erklärt"), h("p", {}, t.erklaerung)) : kursLaedt ? h("p", { className: "hinweis", role: "status" }, "Die KI schreibt dir gerade eine Erklärung dazu.") : "",
      t.merksatz ? h("p", { className: "merksatz" }, t.merksatz) : "",
      h("div", { className: "knoepfe" }, knopf("Verstanden, weiter", () => weiter(1), "voll")));
  } else if (s === 1) {
    ziel.append(h("p", { className: "unterzeile" }, `Kapitel ${k.id} ${k.titel}. Lies es einmal ganz und erklär dir den wichtigsten Punkt laut.`),
      h("div", { className: "wissen" }, k.wissen.map((w) => [h("h3", {}, w.titel), h("ul", { className: "punkte" }, w.punkte.map((p) => h("li", {}, p)))])),
      h("div", { className: "knoepfe" }, knopf("Gelesen, jetzt üben", () => weiter(2), "voll")));
  } else if (s === 2) kursUeben(ziel, t, () => weiter(3));
  else kursFrage(ziel, t);
}

// Drei Quizfragen, zwei Karten und eine Rechenaufgabe zum Kapitel, zuerst was falsch war oder neu ist
function kursStelleUebungen(k) {
  const wert = (id) => (S.wdh[id] ? S.wdh[id].s + 1 : 0.5);
  const nimm = (a, liste, n) => mische(liste).sort((x, y) => wert(x) - wert(y)).slice(0, n).map((id) => ({ a, id }));
  return [...nimm("quiz", D.quiz.filter((q) => q.k === k).map((q) => q.id), 3), ...nimm("karte", D.karten.filter((c) => c.k === k).map((c) => c.id), 2), ...nimm("rechnen", (KURS_RECHNEN[k] || []).map((r) => "r:" + r), 1)];
}
function kursUeben(ziel, t, danach) {
  t.ueben ||= kursStelleUebungen(t.k);
  t.ueben = t.ueben.filter(inhaltVon);
  const s = t.ueben.find((x) => x.e === undefined);
  if (!s) return danach();
  const x = inhaltVon(s), nr = t.ueben.indexOf(s) + 1;
  // Falsche Karten und Quizfragen kommen am Ende noch einmal dran.
  const fertig = (ok) => { s.e = ok; if (!ok && !s.w && s.a !== "rechnen") t.ueben.push({ a: s.a, id: s.id, w: true }); schreibe(); };
  const weiter = () => { zeige(); nachOben(); };
  const weiterKnopf = () => knopf(t.ueben.some((y) => y.e === undefined) ? "Weiter" : "Zur offenen Frage", weiter, "voll");
  ziel.append(h("p", { className: "hinweis" }, `${s.w ? "Noch einmal: " : ""}Übung ${nr} von ${t.ueben.length}`));
  if (s.a === "karte") ziel.append(...karteZumDrehen(x, (gut) => { S.karten[x.id] = gut ? Math.min(3, (S.karten[x.id] || 0) + 1) : 0; merkeWdh(x.id, gut); fertig(gut); weiter(); }, "Nicht gewusst"));
  else if (s.a === "quiz") {
    const [antworten, rueck] = quizAufgabe(x, (ok) => { fertig(ok); return weiterKnopf(); });
    ziel.append(h("h2", { className: "frage" }, fest(x.f)), antworten, rueck);
  } else {
    if (!s.q) { s.q = { typ: s.id.slice(2), ...x[1]() }; merke(); } // Die Zahlen bleiben gleich, auch wenn man die Seite neu lädt.
    const [form, rueck] = rechenFrage(s.q, (ok) => { delete s.q; fertig(ok); return weiterKnopf(); });
    ziel.append(h("h2", { className: "frage" }, fest(s.q.f)), form, rueck, h("p", { className: "hinweis" }, "Rechne mit dem Taschenrechner. Die Formeln findest du unter ", h("a", { href: "#nachschlagen" }, "Nachschlagen"), "."));
  }
}

// Ergebnis einer offenen Frage: Punkte, Begründung und bessere Fassung
const kursUrteil = (e) => h("div", { className: "rueckmeldung " + (e.punkte >= KURS_SITZT ? "gut" : "schlecht") },
  h("p", {}, h("strong", {}, e.punkte >= KURS_SITZT ? "Das sitzt." : "Noch nicht ganz."), e.selbst ? "" : ` ${e.punkte} von 100 Punkten, ${fgNote(e.punkte)}`),
  e.begruendung ? h("p", {}, e.begruendung) : "", !e.besser ? "" : e.punkte >= KURS_SITZT ? h("div", { className: "besser" }, h("h3", {}, "Noch besser"), h("p", {}, e.besser)) : h("details", {}, h("summary", {}, "So könntest du es sagen"), h("p", { className: "gesagt" }, e.besser)));
// Ohne KI vergleicht man selbst.
const kursSelbst = (erwartet, danach) => [h("h3", {}, "Das gehört in eine gute Antwort"), h("p", {}, erwartet), h("p", { className: "tage" }, "Hattest du das Wichtigste dabei?"),
  h("div", { className: "knoepfe" }, knopf("Ja, sicher", () => danach({ punkte: KURS_SITZT, selbst: true }), "voll"), knopf("Nein", () => danach({ punkte: 0, selbst: true })))];

function kursFrage(ziel, t) {
  if (!t.frage) {
    ziel.append(h("p", { className: "unterzeile", role: "status" }, "Die KI schreibt gerade eine Frage für dich. Das dauert ein paar Sekunden."));
    return kursFuelle();
  }
  const letzter = t.versuche?.at(-1);
  const stand = h("p", { className: "hinweis", role: "status" });
  const antwort = { a: letzter?.neu ?? t.entwurf ?? "" };
  const feldchen = fgFeld(antwort, "a", { zeilen: 6, platz: "Aussage, Begründung, Beispiel", name: "Deine Antwort", tippt: () => { t.entwurf = antwort.a; } });
  const werte = (e) => {
    (t.versuche ||= []).push({ a: antwort.a.trim(), ...e });
    delete t.entwurf;
    if (e.punkte >= KURS_SITZT) { t.fertig = true; t.punkte = e.punkte; }
    schreibe();
    if (feldchen.isConnected) { zeige(); nachOben(); }
  };
  const los = knopf("Antwort prüfen lassen", async () => {
    if (antwort.a.trim().length < 2) { stand.textContent = "Schreib zuerst eine Antwort."; feldchen.focus(); return; }
    kiErlaubt();
    los.disabled = feldchen.disabled = true;
    stand.textContent = "Die KI prüft deine Antwort. Das dauert bis zu einer halben Minute.";
    try { werte(await fgSende("uebung", { kapitel: t.k, frage: t.frage, erwartet: t.erwartet, antwort: antwort.a.trim() }, 65000)); } catch (e) {
      console.warn(e);
      if (!los.isConnected) return;
      los.disabled = feldchen.disabled = false;
      stand.textContent = (e.meldung || "Die KI ist gerade nicht erreichbar.") + " Vergleich deine Antwort solange selbst.";
      if (!stand.nextElementSibling?.matches(".vergleich")) stand.after(h("div", { className: "vergleich" }, kursSelbst(t.erwartet, werte)));
    }
  }, "voll");
  ziel.append(h("div", { className: "bogen ohne" }, h("p", {}, kapitel(t.k).titel), h("strong", {}, fest(t.frage))),
    letzter ? h("div", {}, h("p", { className: "gesagt" }, letzter.a), kursUrteil(letzter)) : "",
    h("div", { className: "antwortteil" }, fgEingabe(letzter ? "Versuch es noch einmal" : "Deine Antwort", feldchen, stand), los, stand,
      letzter ? h("div", { className: "zwei" }, knopf("Andere Frage", () => { S.kurs.gefragt.push(t.frage); kursErsatzfrage(t); t.versuche = []; schreibe(); zeige(); nachOben(); }), knopf("Nachlesen", () => { t.schritt = 1; schreibe(); zeige(); nachOben(); })) : "",
      h("p", { className: "hinweis" }, `Ab ${KURS_SITZT} Punkten ist das Thema geschafft. ${mikroHinweis()}`.trim())));
}

function kursGeschafft(ziel, t) {
  const naechstes = kursOffen()[0], letzter = t.versuche?.at(-1);
  ziel.append(h("h2", { className: "gross" }, "Thema geschafft"),
    letzter ? [h("div", { className: "bogen ohne" }, h("p", {}, kapitel(t.k).titel), h("strong", {}, fest(t.frage))), h("p", { className: "gesagt" }, letzter.a), kursUrteil(letzter)] : "",
    t.merksatz ? h("p", { className: "merksatz" }, t.merksatz) : "",
    h("div", { className: "knoepfe" }, naechstes ? h("a", { className: "knopf voll", href: "#kurs/" + naechstes.k }, "Nächstes Thema") : h("a", { className: "knopf voll", href: "#kurs/pruefung" }, "Zur Nachprüfung"), h("a", { className: "knopf", href: "#kurs" }, "Zum Kurs")));
}

/* ---------- Nachprüfung ---------- */
// Fünf neue Fragen am Prüfungstisch, ohne Uhr. Was danach nicht sitzt, bleibt im Kurs.
const kursImGespraech = () => Boolean(S?.kurs?.pruefung?.fragen.some((q) => !q.fertig) && location.hash === "#kurs/pruefung");
let kursHolt = null;
function kursHoleFragen(K) {
  kursHolt ||= fgSende("nachfragen", { themen: K.themen.map(({ k, fehler }) => ({ kapitel: k, fehler })), gefragt: [...K.gefragt, ...K.themen.map((t) => t.frage)].slice(-40) }, 65000)
    .then((d) => d.fragen.map((q) => ({ k: q.kapitel, f: q.frage, e: q.erwartet })))
    .catch((e) => { // Ersatz: Aufgaben aus den Kapiteln, das schwächste Thema zuerst
      console.warn(e);
      return reissverschluss(K.themen.map((t) => mische(kapitel(t.k).aufgaben.filter((a) => a.frage !== t.frage)).map((a) => ({ k: t.k, f: a.frage, e: a.loesung })))).slice(0, 5);
    })
    .then((fragen) => {
      kursHolt = null;
      if (S.kurs !== K || K.pruefung) return;
      const wer = S.gespraeche.find((G) => G.id === K.aus)?.wer || [0, 3, 6];
      K.pruefung = { wer, fragen: fragen.map((q, i) => ({ ...q, p: [2, 1, 0][i % 3], a: "" })), ergebnisse: null };
      kursNeu = K.pruefung.fragen[0];
      schreibe();
      if (location.hash === "#kurs/pruefung") { zeige(); scrollTo({ top: 0, behavior: "instant" }); }
    });
}
let kursNeu = null, kursWertet = null, kursFehler = "";

function kursPruefung(ziel) {
  const K = S.kurs, P = K.pruefung;
  if (!P) {
    kursHoleFragen(K);
    ziel.append(h("h2", { className: "gross" }, "Nachprüfung"), h("p", { className: "unterzeile", role: "status" }, "Die Prüfer stellen fünf neue Fragen zusammen. Das dauert ein paar Sekunden."), h("div", { className: "buehne" }, ausschuss([0, 3, 6], { heft: true, start: "beraet" })));
    return;
  }
  const q = P.fragen.find((x) => !x.fertig);
  if (!q) return P.ergebnisse ? kursErgebnis(ziel) : P.eigen ? kursVergleiche(ziel, P) : kursWerte(ziel);
  const nr = P.fragen.indexOf(q) + 1, bild = ausschuss(P.wer, { heft: true, start: "fragt" });
  const bogen = fgBogen(bild, q.p, `${fgName(P, q.p)} fragt`, fest(q.f));
  bild.zeige("fragt", q.p);
  const weiter = () => { q.fertig = true; kursNeu = P.fragen.find((x) => !x.fertig) || null; schreibe(); zeige(); scrollTo({ top: 0, behavior: "instant" }); };
  const ab = knopf("Antworten", () => { if (q.a.trim().length > 1) weiter(); }, "voll breit");
  const stand = h("p", { className: "hinweis", role: "status" });
  const feldchen = fgFeld(q, "a", { zeilen: 5, platz: "Aussage, Begründung, Beispiel", name: "Deine Antwort", tippt: () => { ab.disabled = q.a.trim().length < 2; } });
  ab.disabled = q.a.trim().length < 2;
  ziel.append(fgLeiste(`Nachprüfung ${nr} von ${P.fragen.length}`, { uhr: false, zurueck: "#kurs" }), bild, bogen,
    h("div", { className: "antwortteil" }, fgEingabe("Deine Antwort", feldchen, stand), stand, ab, knopf("Weiß ich nicht", () => { q.a = ""; weiter(); }), h("p", { className: "hinweis" }, ("Ohne Uhr und ohne Tipp. " + mikroHinweis()).trim())));
  if (kursNeu === q) { kursNeu = null; bogen.sage(); }
  if (matchMedia("(pointer: fine)").matches) feldchen.focus({ preventScroll: true }); else bogen.satz.focus({ preventScroll: true });
}

function kursWerte(ziel) {
  const K = S.kurs, P = K.pruefung;
  if (!P.fragen.some((q) => q.a.trim())) { kursVerbuche(K, P.fragen.map(() => KURS_OFFEN)); return kursErgebnis(ziel); }
  if (!kursWertet && !kursFehler) kursWertet = fgSende("nachpruefen", { fragen: P.fragen.map((q) => ({ kapitel: q.k, frage: q.f, erwartet: q.e, antwort: q.a.trim() })) }, 65000)
    .then((d) => kursVerbuche(K, d.ergebnisse), (e) => { console.warn(e); kursFehler = e.meldung || "Die Verbindung zur KI ist abgebrochen."; })
    .then(() => { kursWertet = null; if (location.hash === "#kurs/pruefung") zeige(); });
  ziel.append(h("a", { className: "zurueck", href: "#kurs" }, "Zum Kurs"), h("h2", { className: "gross" }, kursFehler ? "Bewertung fehlt noch" : "Der Ausschuss berät sich"),
    h("p", { className: "unterzeile", role: "status" }, kursFehler ? kursFehler + " Deine Antworten sind gespeichert." : "Deine fünf Antworten werden geprüft. Das dauert bis zu einer halben Minute."),
    kursFehler ? h("div", { className: "knoepfe" }, knopf("Noch einmal versuchen", () => { kiErlaubt(); kursFehler = ""; zeige(); }, "voll"), knopf("Selbst vergleichen", () => { kursFehler = ""; P.eigen = []; schreibe(); zeige(); nachOben(); })) : h("div", { className: "buehne" }, ausschuss(P.wer, { heft: true, start: "beraet" })));
}

const KURS_OFFEN = { urteil: "offen", punkte: 0, begruendung: "Dazu hast du nichts gesagt.", besser: "" };
// Ist die KI nicht erreichbar, geht man die fünf Antworten selbst durch.
function kursVergleiche(ziel, P) {
  while (P.eigen.length < P.fragen.length && !P.fragen[P.eigen.length].a.trim()) P.eigen.push(KURS_OFFEN);
  const nr = P.eigen.length, q = P.fragen[nr];
  if (!q) { kursVerbuche(S.kurs, P.eigen); return kursErgebnis(ziel); }
  ziel.append(h("p", { className: "hinweis" }, `Antwort ${nr + 1} von ${P.fragen.length} vergleichen`), h("div", { className: "bogen ohne" }, h("p", {}, kapitel(q.k).titel), h("strong", {}, fest(q.f))), h("p", { className: "gesagt" }, q.a),
    h("div", { className: "vergleich" }, kursSelbst(q.e, (e) => { P.eigen.push({ ...e, urteil: e.punkte ? "richtig" : "falsch", begruendung: q.e, besser: "" }); schreibe(); zeige(); nachOben(); })));
}

// Punkte je Thema: der Schnitt seiner Fragen. Kam ein Thema nicht dran, zählt die offene Frage aus dem Kurs.
function kursJeThema(K) {
  const P = K.pruefung;
  return K.themen.map((t) => {
    const p = P.fragen.map((q, i) => (q.k === t.k ? P.ergebnisse[i].punkte : null)).filter((x) => x !== null);
    const punkte = p.length ? Math.round(p.reduce((a, b) => a + b, 0) / p.length) : t.punkte;
    return { t, punkte, sitzt: punkte >= KURS_SITZT };
  });
}
function kursErgebnis(ziel) {
  const K = S.kurs, P = K.pruefung, je = kursJeThema(K), offen = je.filter((x) => !x.sitzt);
  const gesamt = Math.round(P.ergebnisse.reduce((n, e) => n + e.punkte, 0) / P.ergebnisse.length);
  ziel.append(h("h2", { className: "gross" }, offen.length ? (offen.length === je.length ? "Das sitzt noch nicht" : "Fast geschafft") : "Der Kurs sitzt"),
    h("p", { className: "unterzeile" }, `${gesamt} Punkte im Schnitt, ${fgNote(gesamt)}. ` + (offen.length ? "Was noch nicht sitzt, bleibt im Kurs und kommt mit neuer Erklärung und neuen Fragen wieder." : "Damit es so bleibt, kommen die Fragen nach 1, 3, 7, 14 und 30 Tagen unter „Heute lernen“ wieder.")),
    h("div", { className: "kursliste" }, je.map(({ t, punkte, sitzt }) => h("div", { className: "thema" }, h("span", { className: "kasten " + (sitzt ? "ja" : "nein"), "aria-hidden": "true" }), h("span", {}, h("b", {}, kapitel(t.k).titel), h("span", {}, `${punkte} Punkte, ${sitzt ? "sitzt" : "noch einmal üben"}`))))),
    h("div", { className: "knoepfe" }, offen.length ? knopf("Weiter üben", () => kursNeueRunde(K, je), "voll") : h("a", { className: "knopf voll", href: "#gespraech" }, "Nächstes Gespräch"), h("a", { className: "knopf", href: "#verlauf" }, "Zum Verlauf")),
    h("h2", { className: "zwischen" }, "Frage für Frage"),
    h("div", { className: "blaetter" }, P.fragen.map((q, i) => { const e = P.ergebnisse[i]; return h("details", { className: "blatt" }, h("summary", {}, h("span", {}, fest(q.f)), h("b", {}, `${e.punkte} Punkte`)),
      h("div", {}, h("p", { className: "gesagt" }, q.a || "Weiß ich nicht."), h("p", {}, h("b", { className: "urteil " + e.urteil }, FG_URTEIL[e.urteil])), h("p", {}, e.begruendung), e.besser ? h("div", { className: "besser" }, h("h3", {}, "So hättest du es sagen können"), h("p", {}, e.besser)) : "")); })));
}

// Das Ergebnis der Nachprüfung zählt sofort, auch wenn man danach nichts mehr antippt.
function kursVerbuche(K, ergebnisse) {
  K.pruefung.ergebnisse = ergebnisse;
  const sitzt = kursJeThema(K).filter((x) => x.sitzt);
  if (sitzt.length) S.kurse.push({ aus: K.aus, am: new Date().toISOString(), themen: sitzt.map(({ t, punkte }) => ({ k: t.k, punkte })) });
  sitzt.forEach(({ t }) => kursWiederhole(K, t));
  schreibe();
}
// Zwei Fragen je Thema kommen ab morgen unter „Heute lernen“ wieder, danach in wachsenden Abständen: die aus dem Kurs und die schwerste aus der Nachprüfung.
function kursWiederhole(K, t) {
  const tag = bezugstag(), P = K.pruefung;
  const schwerste = P.fragen.map((q, i) => ({ k: q.k, frage: q.f, loesung: q.e, punkte: P.ergebnisse[i].punkte })).filter((q) => q.k === t.k).sort((a, b) => a.punkte - b.punkte)[0];
  [t.frage && { frage: t.frage, loesung: t.erwartet }, schwerste].filter(Boolean).forEach(({ frage, loesung }, i) => {
    const id = `kf.${Date.now().toString(36)}.${t.k}.${i}`;
    S.kursfragen.push({ id, k: t.k, frage, loesung });
    S.wdh[id] = { s: 0, r: tag, d: plusTage(tag, 1), n: 1, f: 0 };
  });
  S.kursfragen.splice(0, S.kursfragen.length - 40).forEach(({ id }) => { delete S.wdh[id]; delete S.status[id]; });
}
function kursNeueRunde(K, je) {
  K.gefragt.push(...K.pruefung.fragen.map((q) => q.f), ...K.themen.map((t) => t.frage));
  K.themen = je.filter((x) => !x.sitzt).map(({ t }) => {
    // Die Fehler aus der Nachprüfung sind jetzt das, worum es geht.
    const neue = K.pruefung.fragen.map((q, i) => ({ q, e: K.pruefung.ergebnisse[i] })).filter(({ q, e }) => q.k === t.k && e.punkte < KURS_SITZT).map(({ q, e }) => ({ fehlt: q.f, richtig: e === KURS_OFFEN || e.urteil === "offen" ? q.e : e.begruendung, antwort: q.a.slice(0, 900) }));
    return { k: t.k, minus: t.minus, fehler: neue.length ? neue : t.fehler, schritt: 0 };
  });
  K.runde++;
  K.pruefung = null;
  schreibe();
  location.hash = "#kurs";
}
