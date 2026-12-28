/* KI-Prüfung im Prüfungstrainer. Eingeschaltet wird sie in ki.json.
   Der API-Schlüssel liegt nur in der Supabase-Function, nie hier. */
let KI = null;                 // Adresse der Function, wenn eingeschaltet
const kiErgebnisse = new Map(); // Frage-ID -> letztes Ergebnis, bis die Seite geschlossen wird
const kiFazit = new Map();      // Schlüssel des Blocks -> Fazit
const KI_MAX = 10;              // Antworten je Prüfung, wie in der Function

async function ladeKI() {
  try {
    const d = await (await fetch("/ki.json", { cache: "no-store" })).json();
    if (d.an !== true) return;
    KI = new URL(d.adresse).href;
    if (d.gespraech) KG = new URL(d.gespraech).href; // die KI-Prüfer, siehe gespraech.js
  } catch { /* dann ohne KI-Prüfung */ }
}

function kiKarte({ e, titel }) {
  const wort = { richtig: "Richtig", teilweise: "Teilweise richtig", falsch: "Noch nicht richtig" }[e.urteil];
  const zeile = (name, t) => (t ? h("p", {}, h("b", {}, name + ": "), t) : "");
  return h("div", { className: "rueckmeldung ki " + (e.urteil === "falsch" ? "schlecht" : e.urteil === "richtig" ? "gut" : "halb") },
    titel ? h("h3", {}, titel) : "",
    h("p", {}, h("strong", {}, wort), ` ${e.punkte} von 100 Punkten, ${note(e.punkte)}`),
    zeile("Stimmt", e.richtig), zeile("Fehlt oder falsch", e.fehlt), zeile("Tipp", e.tipp));
}

// schluessel: eindeutiger Name des Blocks. sammle: liefert [{ id, titel, antwort }] mit den beantworteten Fragen.
function kiPruefung(schluessel, sammle, beschriftung = "Antwort von der KI prüfen lassen") {
  if (!KI) return "";
  const status = h("p", { className: "hinweis", role: "status" });
  const aus = h("div", {});
  const male = () => {
    const da = sammle().map((x) => ({ titel: x.titel, e: kiErgebnisse.get(x.id) })).filter((x) => x.e);
    const fazit = kiFazit.get(schluessel);
    aus.replaceChildren(...(da.length ? [
      fazit && da.length > 1 ? h("p", { className: "ki-fazit" }, h("b", {}, "Fazit: "), fazit) : "",
      ...da.map(kiKarte),
      h("p", { className: "hinweis" }, "Einschätzung einer KI, keine offizielle Bewertung. Sie kann sich irren, vergleiche mit der Musterlösung.")] : []));
  };
  const los = knopf(beschriftung, async () => {
    const liste = sammle().filter((x) => x.antwort.trim()).slice(0, KI_MAX);
    if (!liste.length) { status.textContent = "Schreib zuerst eine Antwort."; return; }
    if (!S.kiOk) {
      if (!confirm("Deine Antworten werden zur Prüfung an Supabase und an die KI von Anthropic (USA) geschickt. Schreib keine Namen, Kundendaten oder Betriebsgeheimnisse hinein. Einverstanden?")) return;
      S.kiOk = true;
      schreibe();
    }
    los.disabled = true;
    status.textContent = "Die KI prüft. Das kann bis zu einer Minute dauern.";
    try {
      const r = await fetch(KI, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ antworten: liste.map(({ id, antwort }) => ({ id, antwort: antwort.trim() })) }),
        signal: AbortSignal.timeout(100000)
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error("KI " + r.status), { meldung: d.fehler });
      d.ergebnisse.forEach((e) => kiErgebnisse.set(e.id, e));
      kiFazit.set(schluessel, d.fazit);
      status.textContent = "Fertig geprüft.";
      male();
    } catch (e) {
      console.warn(e);
      status.textContent = e.meldung || "Die KI-Prüfung ist gerade nicht erreichbar. Deine Antworten sind gespeichert, versuch es später noch einmal.";
    }
    los.disabled = false;
  });
  male();
  return h("div", { className: "ki-block" }, h("div", { className: "knoepfe" }, los), status, aus);
}

// Ein ganzer Fall: Notizen und Vortrag zusammen, dazu jede beantwortete Nachfrage.
function kiFall(f, nachfragen = f.nachfragen) {
  const T = (id) => (S.text[id] || "").trim();
  return kiPruefung("fall-" + f.id, () => {
    const notizen = D.schritte.map(([t], i) => (T(`${f.id}.s${i + 1}`) ? `${t}: ${T(`${f.id}.s${i + 1}`)}` : "")).filter(Boolean).join("\n");
    const vortrag = [notizen && "Notizen:\n" + notizen, T(f.id + ".v") && "Vortrag:\n" + T(f.id + ".v")].filter(Boolean).join("\n\n");
    return [{ id: f.id + ".v", titel: "Lösung und Vortrag", antwort: vortrag }, ...nachfragen.map((n) => ({ id: n.id, titel: n.frage, antwort: T(n.id) }))];
  }, "Fall von der KI prüfen lassen");
}
