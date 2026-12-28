/* KI-Prüfung einzelner Antworten: Aufgaben, Prüferfragen und Nachfragen. Eingeschaltet wird sie in ki.json.
   Der API-Schlüssel liegt nur in der Supabase-Function, nie hier. Das ganze Gespräch prüft gespraech.js. */
let KI = null;                  // Adresse der Function, wenn eingeschaltet
const kiErgebnisse = new Map(); // Frage-ID -> letztes Ergebnis, bis die Seite geschlossen wird

async function ladeKI() {
  try {
    const d = await (await fetch("/ki.json", { cache: "no-store" })).json();
    if (d.an !== true) return;
    KI = new URL(d.adresse).href;
    if (d.gespraech) KG = new URL(d.gespraech).href; // die KI-Prüfer, siehe gespraech.js
  } catch { /* dann ohne KI-Prüfung */ }
}

// Ohne Zustimmung geht nichts an die KI. Die Startseite fragt mit einem Haken, sonst fragt dieses Fenster.
function kiErlaubt() {
  if (!S.kiGespraech && confirm("Deine Antworten werden zur Prüfung über Supabase an die KI von Anthropic (USA) geschickt. Schreib keine echten Namen, Kundendaten oder Betriebsgeheimnisse hinein. Einverstanden?")) {
    S.kiGespraech = true;
    schreibe();
  }
  return S.kiGespraech;
}

// Prüft die Antwort auf eine gespeicherte Frage: { urteil, punkte, richtig, fehlt, tipp }
async function kiFrage(id, antwort) {
  kiUnterwegs++;
  try {
    const r = await fetch(KI, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ antworten: [{ id, antwort }] }), signal: AbortSignal.timeout(100000) });
    const d = await r.text().then((t) => JSON.parse(t, festeTexte)).catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error("KI " + r.status), { meldung: d.fehler });
    return d.ergebnisse[0];
  } finally { kiUnterwegs--; }
}

function kiKarte(e) {
  const wort = { richtig: "Richtig", teilweise: "Teilweise richtig", falsch: "Noch nicht richtig" }[e.urteil];
  const zeile = (name, t) => (t ? h("p", {}, h("b", {}, name + ": "), t) : "");
  return h("div", { className: "rueckmeldung ki " + (e.urteil === "falsch" ? "schlecht" : e.urteil === "richtig" ? "gut" : "halb") },
    h("p", {}, h("strong", {}, wort), ` ${e.punkte} von 100 Punkten, ${fgNote(e.punkte)}`),
    zeile("Stimmt", e.richtig), zeile("Fehlt oder falsch", e.fehlt), zeile("Tipp", e.tipp));
}

// Knopf und Ergebnis unter einer Aufgabe. Das Urteil zählt auch für die Wiederholung, danach() zeichnet die Einschätzung neu.
function kiPruefung(id, danach) {
  if (!KI) return "";
  const status = h("p", { className: "hinweis", role: "status" });
  const aus = h("div", {});
  const male = () => {
    const e = kiErgebnisse.get(id);
    if (e) aus.replaceChildren(kiKarte(e), h("p", { className: "hinweis" }, "Einschätzung einer KI, keine offizielle Bewertung. Sie kann sich irren, vergleiche mit der Musterlösung."));
  };
  const los = knopf("Von der KI prüfen lassen", async () => {
    const antwort = (S.text[id] || "").trim();
    if (!antwort) { status.textContent = "Schreib zuerst eine Antwort."; return; }
    if (!kiErlaubt()) return;
    los.disabled = true;
    status.textContent = "Die KI prüft. Das kann bis zu einer Minute dauern.";
    try {
      const e = await kiFrage(id, antwort);
      kiErgebnisse.set(id, e);
      S.status[id] = e.punkte >= KURS_SITZT ? "sicher" : "ueben";
      merkeWdh(id, e.punkte >= KURS_SITZT, true);
      schreibe();
      status.textContent = "Fertig geprüft.";
      danach();
      male();
    } catch (e) {
      console.warn(e);
      status.textContent = e.meldung || "Die KI-Prüfung ist gerade nicht erreichbar. Deine Antwort ist gespeichert, versuch es später noch einmal.";
    }
    los.disabled = false;
  });
  male();
  return h("div", { className: "ki-block" }, h("div", { className: "knoepfe" }, los), status, aus);
}
