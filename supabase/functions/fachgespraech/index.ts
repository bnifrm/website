// Das simulierte Fachgespräch auf bueni.info: stellt Fragen, prüft Antworten, vergibt Punkte, plant den Lernkurs
// und bewahrt den verschlüsselten Lernstand zum Lerncode auf.
// Einrichten in Supabase: supabase/fachgespraech.sql einmal im SQL Editor ausführen, diese Datei als Function
// "fachgespraech" anlegen und dort "Verify JWT" ausschalten. Das Secret ANTHROPIC_API_KEY ist dasselbe wie bei ki-pruefung.
// Fälle, Lernstoff und die Aufträge an die KI (pruefer.json) kommen von der Website. Wer sie dort ändert, muss hier nichts
// neu einspielen. Die KI antwortet immer in einem festen Format.
// Als kostenloser Chatbot für andere Zwecke lässt sich die Function damit nicht benutzen.

const ERLAUBT = ["https://bueni.info", "https://www.bueni.info"];
const SEITE = "https://bueni.info/";
const ENTWURF = "https://raw.githubusercontent.com/bnifrm/website/"; // dahinter ein Branch, nur für den Notentest
const SCHNELL = "claude-haiku-5-5";  // plant den Kurs, prüft Übungen und zweite Versuche
const GENAU = "claude-sonnet-5-6";   // bohrt nach, prüft das Gespräch und vergibt die Punkte
const FASSUNG = 2;                   // sagt der Website, was diese Function kann

// [je Person, alle zusammen] am Tag, das begrenzt die Kosten. "muster..." (Notentest) gilt insgesamt, nicht am Tag.
const GRENZEN: Record<string, [number, number]> = {
  gespraech: [3, 15], frage: [50, 250], pruefen: [6, 18], benoten: [6, 18], einspruch: [8, 25], nochmal: [30, 200],
  kurs: [6, 30], uebung: [40, 250], nachfragen: [6, 30], nachpruefen: [6, 30], fall: [2, 6],
  muster3: [80, 80], muster4: [80, 80], musterfrage: [160, 160], neu: [5, 60], stand: [500, 6000],
};
const MAX_FRAGEN = 13; // höchstens so viele Fragen hat ein Gespräch, Nachfragen mitgezählt

class Fehler extends Error {
  constructor(public status: number, text: string, public art = "") { super(text); }
}
const UNGUELTIG = () => new Fehler(400, "Ungültige Anfrage.");
// Nach einer Änderung an pruefer.json dauert es bis zu 20 Minuten, bis sie hier ankommt.
const UMSTELLUNG = () => new Fehler(503, "Die KI-Prüfer werden gerade umgestellt. Versuch es in 20 Minuten noch einmal.");

/* ---------- Eingaben ---------- */
type Daten = Record<string, any>;
const text = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");
const zahl = (x: unknown, von: number, bis: number) => Math.max(von, Math.min(bis, Math.round(Number(x)) || 0));
function liste(x: unknown, max: number): Daten[] {
  if (!Array.isArray(x) || x.length > max) throw UNGUELTIG();
  return x.map((e) => (e && typeof e === "object" ? e : {}));
}

/* ---------- Fälle, Lernstoff und Aufträge von der Website ---------- */
type Fall = { titel: string; lage: string; auftraege: string[]; loesung: string; teil: string };
type Kapitel = { id: string; titel: string; wissen: string };
type Pruefer = {
  aufwand: string; // wie lange GENAU nachdenkt: low, medium oder high
  auftraege: Record<string, string[]>; massstab: string; regeln: string[]; kriterien: Record<string, string>;
  themen: Record<string, { platz: string; bereich: string; art: string; worum: string }>;
  fragen: { modell: "genau" | "schnell"; aufwand: string }; // wer nachbohrt und wie lange er dafür nachdenkt
  ablauf?: Record<string, Ablauf>; plan: Record<string, string[]>; // plan ist der alte, feste Ablauf
  teile: Record<string, { name: string; kapitel: string }>; // je Wahlqualifikation: Name und Anfangsbuchstabe ihrer Kapitel
};
// Ein Gespräch behandelt jedes Thema einmal. Das erste kommt aus "anfang", "schluss" zuletzt, dazu kommen höchstens so viele Nachfragen.
type Ablauf = { themen: string[]; anfang: string[]; schluss: string; nachfragen: number };
type Inhalte = { zeit: number; stand: string; faelle: Map<string, Fall>; kapitel: Map<string, Kapitel>; pruefer: Pruefer; muster: Daten[] };
const gemerkt = new Map<string, Inhalte>();

async function hole(quelle: string, datei: string) {
  const r = await fetch(quelle + datei, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(quelle + datei + ": " + r.status);
  return await r.json();
}
// Der Notentest darf die Aufträge und Muster aus einem Branch des eigenen Repos nehmen, bevor sie auf der Website gelten.
const quelleFuer = (d: Daten) => (d.muster !== undefined && typeof d.entwurf === "string" && /^[a-z0-9-]{3,40}$/.test(d.entwurf) ? ENTWURF + d.entwurf + "/" : SEITE);

async function ladeInhalte(quelle: string): Promise<Inhalte> {
  const da = gemerkt.get(quelle);
  if (da && Date.now() - da.zeit < (quelle === SEITE && da.pruefer.ablauf ? 10 : 2) * 60_000) return da;
  const [d, pruefer] = await Promise.all([hole(quelle, "lernen-daten.json"), hole(quelle, "pruefer.json")]);
  const faelle = new Map<string, Fall>();
  for (const f of d.faelle) {
    const fragen = f.nachfragen.map((n: Daten) => `- ${n.frage} ${n.loesung}`).join("\n");
    faelle.set(f.id, { titel: f.titel, lage: f.lage, auftraege: f.auftraege, teil: f.id[0], loesung: `${f.loesung}\nZu typischen Nachfragen:\n${fragen}` });
  }
  const kapitel = new Map<string, Kapitel>();
  for (const k of d.kapitel) kapitel.set(k.id, { id: k.id, titel: k.titel, wissen: k.wissen.map((w: Daten) => `${w.titel}: ${w.punkte.join(" ")}`).join("\n") });
  const neu = { zeit: Date.now(), stand: d.stand, faelle, kapitel, pruefer, muster: [] };
  if (gemerkt.size > 4) gemerkt.clear();
  gemerkt.set(quelle, neu);
  return neu;
}
// Notentest: Mustergespräche liegen auf der Website.
async function liesMuster(d: Daten, I: Inhalte): Promise<Daten> {
  if (!I.muster.length) I.muster = (await hole(quelleFuer(d), "notentest.json")).gespraeche;
  const m = I.muster[zahl(d.muster, 0, 99)];
  if (!m) throw UNGUELTIG();
  return m;
}
// Nur, was wirklich in der Liste steht.
const aus = <T>(o: Record<string, T>, k: unknown) => (typeof k === "string" && Object.hasOwn(o, k) ? o[k] : undefined);

// Baut den Auftrag an die KI: der Text aus pruefer.json, dahinter die Regeln, die immer gelten.
function auftrag(name: string, I: Inhalte, teil = "") {
  const p = I.pruefer;
  const werte: Record<string, string> = { stand: I.stand, teil, massstab: p.massstab, kriterien: Object.entries(p.kriterien).map(([k, t]) => `- ${k}: ${t}`).join("\n") };
  return [...p.auftraege[name], "", ...p.regeln].join("\n").replace(/\{(\w+)\}/g, (_, k) => werte[k]);
}

// Ein Fall der Website oder einer, den sich die KI ausgedacht hat. Der liegt nur im Browser und kommt deshalb mit.
function liesFall(d: Daten, I: Inhalte): Fall {
  const f = I.faelle.get(d.fall);
  if (f) return f;
  const e = d.eigener;
  if (!e || !aus(I.pruefer.teile, e.teil)) throw UNGUELTIG();
  return { titel: text(e.titel, 120), lage: text(e.lage, 900), auftraege: liste(e.auftraege?.map((t: unknown) => ({ t })), 4).map((x) => text(x.t, 250)), loesung: text(e.loesung, 6000), teil: e.teil };
}
// Zum Fall gehört eine Wahlqualifikation, dazu das Lösungsschema (A2).
const kapitelZu = (teil: string, I: Inhalte) => [...I.kapitel.values()].filter((k) => k.id === "A2" || k.id[0] === I.pruefer.teile[teil].kapitel);
const lernstoff = (ks: Kapitel[]) => ks.map((k) => `${k.id} ${k.titel}\n${k.wissen}`).join("\n\n");

/* ---------- Tagesgrenzen und Datenbank ---------- */
function geheimSchluessel(): string {
  try {
    const neu = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const s = neu.default ?? Object.values(neu)[0];
    if (typeof s === "string") return s;
  } catch { /* dann der alte Schlüssel */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}
async function datenbank(name: string, werte: Daten) {
  const schluessel = geheimSchluessel();
  const headers: Record<string, string> = { apikey: schluessel, "Content-Type": "application/json" };
  if (schluessel.startsWith("eyJ")) headers.Authorization = "Bearer " + schluessel;
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify(werte), signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`${name}: ${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
// Die IP-Adresse wird nie gespeichert, nur ein Prüfwert, der sich täglich ändert.
async function werFragt(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unbekannt";
  const roh = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${new Date().toISOString().slice(0, 10)}|${ip}|${geheimSchluessel()}`));
  return [...new Uint8Array(roh)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const zaehle = (art: string, wer: string, plus: number) =>
  datenbank("fg_zaehle", { p_art: art, p_wer: art.startsWith("muster") ? "test" : wer, p_person: GRENZEN[art][0], p_gesamt: GRENZEN[art][1], p_plus: plus });

function pruefeGrenze(art: string, e: Daten) {
  if (e.ok) return;
  if (art === "gespraech") throw new Fehler(429, e.grund === "person" ? `Du hast heute schon ${GRENZEN.gespraech[0]} Gespräche mit den KI-Prüfern geführt. Morgen geht es weiter.` : "Für heute sind alle Gespräche mit den KI-Prüfern vergeben. Morgen geht es weiter.", e.grund);
  if (art.startsWith("muster")) throw new Fehler(429, `Die ${GRENZEN[art][0]} erlaubten Testanfragen sind verbraucht.`, e.grund);
  if (art === "fall" && e.grund === "person") throw new Fehler(429, `Mehr als ${GRENZEN.fall[0]} neue Fälle am Tag schreibt die KI nicht. Morgen geht es weiter.`, e.grund);
  if (art === "neu") throw new Fehler(429, "Heute lassen sich keine weiteren Lerncodes erstellen. Morgen geht es wieder.", e.grund);
  if (art === "stand") throw new Fehler(429, "Der Lerncode hat für heute genug abgeglichen. Morgen geht es weiter.", e.grund);
  throw new Fehler(429, "Das Tageskontingent der KI ist aufgebraucht. Morgen geht es weiter.", e.grund);
}
// Zählt die Anfrage. Fällt die KI aus, wird sie wieder abgezogen.
async function mitGrenze<T>(arten: string[], wer: string, tun: () => Promise<T>): Promise<T> {
  const gezaehlt: string[] = [];
  const zurueck = () => Promise.all(gezaehlt.map((a) => zaehle(a, wer, -1).catch(() => {})));
  try {
    for (const a of arten) { pruefeGrenze(a, await zaehle(a, wer, 1)); gezaehlt.push(a); }
    return await tun();
  } catch (e) { await zurueck(); throw e; }
}

/* ---------- KI fragen ---------- */
// max: Obergrenze für Nachdenken und Antwort zusammen. Zu knapp, und die Antwort bricht ab. Bezahlt wird nur, was die KI wirklich schreibt.
// gleich: Text, der im ganzen Gespräch derselbe bleibt (Fall und Lernstoff). Die KI merkt ihn sich fünf Minuten lang, das spart den größten Teil der Kosten.
// verbrauch: Hier zählt der Notentest mit, was eine Anfrage gekostet hat.
type Auftrag = { modell: string; auftrag: string; gleich?: string; inhalt: unknown; schema: Daten; max: number; zeit: number; aufwand?: string; ohneDenken?: boolean; verbrauch?: Daten[] };
async function frageKI({ modell, auftrag, gleich, inhalt, schema, max, zeit, aufwand, ohneDenken, verbrauch }: Auftrag): Promise<Daten> {
  const ende = Date.now() + zeit;
  const koerper = JSON.stringify({
    model: modell,
    max_tokens: max,
    system: gleich ? [{ type: "text", text: auftrag + "\n\n" + gleich, cache_control: { type: "ephemeral" } }] : auftrag,
    messages: [{ role: "user", content: JSON.stringify(inhalt) }],
    ...(ohneDenken ? { thinking: { type: "disabled" } } : {}),
    output_config: { ...(aufwand ? { effort: aufwand } : {}), format: { type: "json_schema", schema } },
  });
  for (let versuch = 1; ; versuch++) {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { Authorization: "Bearer " + Deno.env.get("ANTHROPIC_API_KEY"), "anthropic-version": "2026-10-21", "content-type": "application/json" },
      body: koerper,
      signal: AbortSignal.timeout(Math.max(1000, ende - Date.now())),
    });
    if (!r.ok) {
      const grund = `KI ${modell}: ${r.status} ${(await r.text()).slice(0, 400)}`;
      // Kurz überlastet: einmal nachfassen, wenn noch genug Zeit ist.
      if (versuch === 1 && (r.status === 429 || r.status >= 500) && ende - Date.now() > 8000) { await new Promise((ja) => setTimeout(ja, 1500)); continue; }
      throw new Error(grund);
    }
    const d = await r.json();
    verbrauch?.push({ modell, ein: d.usage?.input_tokens ?? 0, neu: d.usage?.cache_creation_input_tokens ?? 0, alt: d.usage?.cache_read_input_tokens ?? 0, aus: d.usage?.output_tokens ?? 0 });
    // Selten passt die Antwort nicht ins Format oder wird zu lang: einmal neu fragen, wenn noch genug Zeit ist.
    if (["schema_enforcement_failed", "max_tokens"].includes(d.stop_reason) && versuch === 1 && ende - Date.now() > zeit / 2) continue;
    if (d.stop_reason !== "end_turn") throw new Error(`KI ${modell}: Abbruch ${d.stop_reason}`);
    return gleicheAn(JSON.parse(d.content.filter((b: Daten) => b.type === "text").at(-1)?.text ?? ""), schema);
  }
}
// Feste Werte wie "stark" oder "B9" schreibt Haiku manchmal anders groß oder klein als vorgegeben.
function gleicheAn(x: any, s: Daten): any {
  if (s.enum) return s.enum.find((e: string) => e.toLowerCase() === String(x).toLowerCase()) ?? x;
  if (s.items) return x.map((y: unknown) => gleicheAn(y, s.items));
  if (s.properties) return Object.fromEntries(Object.entries(s.properties).map(([k, t]) => [k, gleicheAn(x[k], t as Daten)]));
  return x;
}
const T = { type: "string" }, Z = { type: "integer" }, J = { type: "boolean" };
const eins = (...werte: string[]) => ({ type: "string", enum: werte });
const objekt = (properties: Daten) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const reihe = (items: Daten) => ({ type: "array", items });

/* ---------- Fragen stellen ---------- */
// Was bisher gesagt wurde, so wie es die KI zu lesen bekommt.
const ZUG_ART: Record<string, string> = { nachhaken: "Nachfrage zur Antwort davor", widerspruch: "Nachfrage zur Antwort davor", lage: "Nachfrage mit geänderter Lage", helfen: "zweite Chance mit Hilfe des Ausschusses" };
const ANTWORT = (x: Daten) => text(x.a, 2500) || (x.weiss ? "(weiß ich nicht)" : "(keine Antwort)");
function liesVerlauf(d: Daten, max: number) {
  return liste(d.verlauf ?? [], max).map((x, i) => ({
    nr: i + 1,
    ...(aus(ZUG_ART, x.z) ? { art: ZUG_ART[x.z] } : {}),
    frage: text(x.f, 500),
    ...(x.e ? { erwartet: text(x.e, 700) } : {}),
    antwort: ANTWORT(x),
    ...(x.tipp ? { hinweis: "mit Tipp beantwortet" } : {}),
  }));
}
const fallText = (f: Fall) => ({ titel: f.titel, lage: f.lage, auftraege: f.auftraege, musterloesung: f.loesung });

/* Nachbohren: Nach jeder Antwort entscheidet die KI, wie es weitergeht. Was überhaupt erlaubt ist, rechnet der Code aus,
   damit kein Thema ausfällt, niemand endlos nachbohrt und die Zeit reicht. */
const ZUEGE = ["nachhaken", "widerspruch", "lage", "helfen", "weiter", "fertig"];
type Schritt = { frage: string; erwartet: string; antwort: string; thema: string; zug: string; stumm: boolean };
const liesSchritte = (d: Daten, I: Inhalte): Schritt[] => liste(d.verlauf ?? [], MAX_FRAGEN).map((x) => ({
  frage: text(x.f, 500), erwartet: text(x.e, 700), antwort: ANTWORT(x), thema: aus(I.pruefer.themen, x.th) ? x.th : "",
  zug: ZUEGE.includes(x.z) ? x.z : "weiter", stumm: Boolean(x.weiss) || text(x.a, 2500).length < 2,
}));
const gemischt = <T>(a: T[]) => a.map((x) => ({ x, n: Math.random() })).sort((p, q) => p.n - q.n).map(({ x }) => x);

function planeZug(s: Schritt[], A: Ablauf, rest: unknown, platz: (thema: string) => string) {
  const letzte = s.at(-1);
  const begonnen = s.filter((x) => x.zug === "weiter").length; // Jedes neue Thema beginnt mit "weiter".
  const frei = Math.max(0, A.themen.length - begonnen);
  const imThema = s.length - 1 - s.findLastIndex((x) => x.zug === "weiter"); // Nachfragen zum laufenden Thema
  // Die Nachfragen verteilen sich über das Gespräch, je Thema höchstens zwei. Für jedes offene Thema bleibt eine Minute.
  const bisHier = Math.min(A.nachfragen, 1 + Math.floor(begonnen * A.nachfragen / A.themen.length));
  const zeitDa = typeof rest !== "number" || rest > (frei + 1) * 60;
  const darf = letzte?.thema && letzte.zug !== "helfen" && imThema < 2 && s.length - begonnen < bisHier && s.length < MAX_FRAGEN - frei && zeitDa;
  const danach = frei ? "weiter" : "fertig";
  const zuege = !letzte || !darf ? [danach]
    : letzte.stumm ? [letzte.zug === "weiter" ? "helfen" : danach]
    : ["nachhaken", "widerspruch", ...(s.some((x) => x.zug === "lage") ? [] : ["lage"]), danach];
  // Zur Wahl stehen höchstens drei offene Themen, gemischt und am liebsten von einer anderen Person am Tisch. So läuft kein Gespräch wie das vorige.
  const offen = A.themen.filter((t) => !s.some((x) => x.thema === t));
  const passend = !letzte ? offen.filter((t) => A.anfang.includes(t)) : frei > 1 ? offen.filter((t) => t !== A.schluss) : offen.includes(A.schluss) ? [A.schluss] : offen;
  const jetzt = letzte?.thema ? platz(letzte.thema) : "";
  const wahl = gemischt(passend.length ? passend : offen).sort((x, y) => Number(platz(x) === jetzt) - Number(platz(y) === jetzt)).slice(0, 3);
  return { letzte, zuege, wahl };
}

const WORTE = (t: string) => glatt(t).split(" ").filter(Boolean);
const FRAGEWORT = "(?:was|wie|wer|wen|wem|wann|warum|wieso|weshalb|wozu|woran|worauf|womit|wodurch|wofür|wo|woher|welche[nrsm]?)";
const FEHLT = "Die Frage fehlt.", SCHON = "Diese Frage kam schon. Frag nach etwas anderem.";
function kamSchon(frage: string, bisher: string[]) {
  const a = new Set(WORTE(frage));
  return a.size > 3 && bisher.some((x) => { const b = new Set(WORTE(x)), beide = [...a].filter((y) => b.has(y)).length; return beide / Math.max(1, a.size + b.size - beide) > 0.72; });
}
// Findet, was an einer Frage nicht stimmt. Die KI bekommt die Mängel genannt und schreibt die Frage einmal neu.
function pruefeFrage(frage: string, bisher: string[]): string[] {
  const m: string[] = [], w = WORTE(frage);
  if (frage.length < 8) return [FEHLT];
  if ((frage.match(/\?/g) ?? []).length > 1 || new RegExp(`\\b(?:und|oder|sowie)\\s+(?:zwar\\s+)?${FRAGEWORT}\\b`, "i").test(frage)) m.push("Das sind zwei Fragen in einer. Stell nur die wichtigere.");
  if (w.length > (/\d/.test(frage) || /^(?:angenommen|stellen sie sich|was wäre|nehmen wir)/i.test(frage) ? 45 : 32)) m.push("Die Frage ist zu lang. Höchstens 25 Wörter, mit Zahlen oder neuer Lage 40.");
  if (/^(?:gut|sehr gut|richtig|genau|stimmt|prima|schön|falsch|leider|okay)\b/i.test(frage)) m.push("Kein Lob und kein Urteil vor der Frage.");
  if (/\b(?:du|dich|dir|dein|deine[nmrs]?)\b/i.test(frage)) m.push("Sprich den Prüfling mit Sie an.");
  if (/^sie (?:sagen|sagten|haben gesagt|meinten|meinen)\b/i.test(frage) && bisher.some((x) => /^sie (?:sagen|sagten|haben gesagt|meinten|meinen)\b/i.test(x))) m.push("Fang nicht wieder mit „Sie sagen“ an.");
  if (kamSchon(frage, bisher)) m.push(SCHON);
  return m;
}

async function bohreNach(d: Daten, I: Inhalte) {
  const test = d.muster !== undefined;
  if (test) { const m = await liesMuster(d, I); d = { ...m, muster: d.muster, verlauf: m.verlauf.slice(0, zahl(d.bis, 0, MAX_FRAGEN)) }; }
  if (!I.pruefer.ablauf) throw UMSTELLUNG();
  const f = liesFall(d, I), A = aus(I.pruefer.ablauf, d.laenge), themen = I.pruefer.themen;
  if (!A) throw UNGUELTIG();
  const s = liesSchritte(d, I), { letzte, zuege, wahl } = planeZug(s, A, d.rest, (t) => themen[t].platz);
  if (zuege.length === 1 && zuege[0] === "fertig") return { fertig: true };
  const vermeide = liste((d.vermeide ?? []).map((t: unknown) => ({ t })), 30).map((x) => text(x.t, 400)).filter(Boolean);
  const stelle = (t: string) => ({ thema: t, wer_fragt: themen[t].platz, worum: themen[t].worum });
  const inhalt = {
    gespraech: {
      vorstellung: text(d.vorstellung, 6000) || "(nichts vorgestellt)",
      fragen: s.map((x, i) => ({ ...(x.thema ? { thema: x.thema } : {}), frage: x.frage, ...(i === s.length - 1 ? { erwartet: x.erwartet } : {}), antwort: x.antwort })),
    },
    moeglich: zuege,
    ...(letzte?.thema && zuege[0] !== "weiter" ? { laufendes_thema: stelle(letzte.thema) } : {}),
    ...(zuege.includes("weiter") ? { offene_themen: wahl.map(stelle) } : {}),
    ...(vermeide.length ? { schon_gestellt: vermeide } : {}),
  };
  const genau = I.pruefer.fragen.modell === "genau", verbrauch: Daten[] = [];
  const bisher = [...s.map((x) => x.frage), ...vermeide], imThema = s.slice(Math.max(0, s.findLastIndex((x) => x.zug === "weiter"))).map((x) => x.frage);
  let bester: Daten | null = null, entwurf: Daten | null = null, maengel: string[] = [], versuche = 0;
  // Zwei Anläufe: Hat der erste Entwurf Mängel, schreibt die KI ihn neu. Klappt das nicht, bleibt ein brauchbarer erster Entwurf stehen.
  while (versuche < 2 && (!versuche || maengel.length)) {
    versuche++;
    let x: Daten;
    try {
      x = await frageKI({
        modell: genau ? GENAU : SCHNELL, max: genau ? 6000 : 2000, zeit: 22_000, ...(genau ? { aufwand: I.pruefer.fragen.aufwand } : { ohneDenken: true }), verbrauch,
        auftrag: auftrag("nachbohren", I), gleich: `Der Fall:\n${JSON.stringify(fallText(f))}\n\nDer Lernstoff:\n${lernstoff(kapitelZu(f.teil, I))}`,
        inhalt: entwurf ? { ...inhalt, dein_entwurf: entwurf, maengel } : inhalt,
        schema: objekt({ fehlt: T, zug: eins(...ZUEGE), thema: eins(...Object.keys(themen)), frage: T, erwartet: T, tipp: T }),
      });
    } catch (fehler) { if (!bester) throw fehler; break; }
    if (x.zug === "fertig" && zuege.includes("fertig")) return { fertig: true, ...(test ? { zug: "fertig", moeglich: zuege, fehlt: x.fehlt, verbrauch, versuche } : {}) };
    const zug = zuege.includes(x.zug) ? x.zug : zuege.length === 1 ? zuege[0] : "";
    const thema = zug !== "weiter" ? letzte?.thema : wahl.includes(x.thema) ? x.thema : wahl.length === 1 ? wahl[0] : "";
    const frage = text(x.frage, 400);
    maengel = pruefeFrage(frage, bisher);
    if (!zug) maengel.push(`Erlaubt sind jetzt nur diese Züge: ${zuege.join(", ")}.`); else if (!thema) maengel.push("Nimm ein Thema aus offene_themen.");
    entwurf = { zug: x.zug, thema: x.thema, frage };
    // „Haben Sie dafür ein Beispiel?“ darf zur Not zweimal vorkommen, wenn es dabei um etwas anderes geht.
    if (zug && thema && !maengel.includes(FEHLT) && !kamSchon(frage, zug === "weiter" ? bisher : imThema)) bester = { zug, thema, frage, fehlt: text(x.fehlt, 200), erwartet: text(x.erwartet, 600), tipp: text(x.tipp, 200) };
  }
  if (!bester) throw new Error("KI: unbrauchbare Frage");
  const { platz, bereich } = themen[bester.thema];
  return {
    frage: bester.frage, erwartet: bester.erwartet, tipp: bester.zug === "helfen" ? "" : bester.tipp, platz: ["links", "mitte", "rechts"].indexOf(platz), bereich, thema: bester.thema, zug: bester.zug,
    ...(test ? { fehlt: bester.fehlt, moeglich: zuege, maengel, versuche, verbrauch } : {}),
  };
}

// Der alte, feste Ablauf für Seiten, die noch von vor dem Nachbohren offen sind
async function stelleFrage(d: Daten, I: Inhalte) {
  const f = liesFall(d, I);
  const plan = aus(I.pruefer.plan, d.laenge);
  const verlauf = liesVerlauf(d, 9);
  if (!plan || verlauf.length >= plan.length) throw UNGUELTIG();
  const { platz, bereich, art, worum } = I.pruefer.themen[plan[verlauf.length]];
  const e = await frageKI({
    modell: SCHNELL, max: 1500, zeit: 25_000, ohneDenken: true, auftrag: auftrag("fragen", I),
    inhalt: {
      fall: fallText(f), lernstoff: lernstoff(kapitelZu(f.teil, I)),
      gespraech: { vorstellung: text(d.vorstellung, 6000) || "(nichts vorgestellt)", fragen: verlauf.map(({ frage, antwort }) => ({ frage, antwort })) },
      auftrag: { wer_fragt: platz, thema: worum, nummer: verlauf.length + 1, von: plan.length },
    },
    schema: objekt({ frage: T, erwartet: T, tipp: T }),
  });
  const frage = text(e.frage, 400);
  if (frage.length < 10 || verlauf.some((x) => x.frage === frage)) throw new Error("KI: unbrauchbare Frage");
  return { frage, erwartet: text(e.erwartet, 600), tipp: text(e.tipp, 200), platz: ["links", "mitte", "rechts"].indexOf(platz), bereich, art };
}

/* ---------- Gespräch prüfen und benoten ---------- */
// Die KI vergibt nur Stufen von 0 bis 4 für die Kriterien aus pruefer.json. Ihre Punkte stehen in gespraech.js, gerechnet wird im Browser.
const URTEILE = ["stark", "richtig", "teilweise", "falsch", "offen"];
// Urteil und Punkte passen immer zusammen. Mit Tipp gibt es höchstens 7 Punkte, nach einer Hilfe des Ausschusses höchstens 6.
function stimmig(urteil: string, punkte: unknown, x: Daten = {}) {
  if (urteil === "offen") return { urteil, punkte: 0 };
  const p = Math.min(zahl(punkte, 0, 10), x.art === ZUG_ART.helfen ? 6 : x.hinweis ? 7 : 10);
  return { urteil: p > 8 ? "stark" : p > 6 ? "richtig" : p > 2 ? "teilweise" : "falsch", punkte: p };
}

const glatt = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// Zitate, die so nicht in den Antworten stehen, fallen weg.
const echtesZitat = (z: unknown, quelle: string) => { const t = text(z, 200); return t && glatt(quelle).includes(glatt(t)) ? t : ""; };

type Gespraech = { fall: Fall; vorstellung: string; verlauf: ReturnType<typeof liesVerlauf> };
async function liesGespraech(d: Daten, I: Inhalte): Promise<Gespraech> {
  if (d.muster !== undefined) d = await liesMuster(d, I);
  return { fall: liesFall(d, I), vorstellung: text(d.vorstellung, 6000), verlauf: liesVerlauf(d, MAX_FRAGEN) };
}
const zumLesen = (g: Gespraech) => [{ nr: 0, frage: "Stellen Sie uns bitte Ihre Aufgabe und Ihre Lösung vor.", antwort: g.vorstellung || "(nichts vorgestellt)" }, ...g.verlauf];

async function pruefeAntworten(d: Daten, I: Inhalte) {
  const g = await liesGespraech(d, I);
  const alles = zumLesen(g), verbrauch: Daten[] = [];
  const e = await frageKI({
    modell: GENAU, max: 16_000, zeit: 120_000, aufwand: d.schnell ? "low" : I.pruefer.aufwand, auftrag: auftrag("pruefen", I), verbrauch,
    inhalt: { fall: fallText(g.fall), lernstoff: lernstoff(kapitelZu(g.fall.teil, I)), gespraech: alles },
    schema: objekt({ antworten: reihe(objekt({ nr: Z, frage_fair: J, urteil: eins(...URTEILE), zitat: T, begruendung: T, punkte: Z, besser: T })) }),
  });
  return {
    antworten: alles.map((g) => {
      const { nr, antwort } = g, x = e.antworten.find((y: Daten) => y.nr === nr);
      if (!x) throw new Error("KI: Urteil fehlt für Nr. " + nr);
      return { ...stimmig(x.urteil, x.punkte, g), fair: nr === 0 || x.frage_fair, zitat: echtesZitat(x.zitat, antwort), begruendung: text(x.begruendung, 600), besser: text(x.besser, 600) };
    }),
    ...(d.muster !== undefined ? { verbrauch } : {}),
  };
}

const liesUrteile = (x: unknown) => liste(x, MAX_FRAGEN + 1).map((y, nr) => ({ nr, urteil: URTEILE.includes(y.urteil) ? y.urteil : "offen", punkte: zahl(y.punkte, 0, 10), frage_fair: y.fair !== false, begruendung: text(y.begruendung, 600) }));

async function benote(d: Daten, I: Inhalte) {
  const g = await liesGespraech(d, I);
  const alles = zumLesen(g);
  const urteile = liesUrteile(d.antworten);
  if (urteile.length !== alles.length) throw UNGUELTIG();
  const ks = kapitelZu(g.fall.teil, I), verbrauch: Daten[] = [];
  const e = await frageKI({
    modell: GENAU, max: 16_000, zeit: 120_000, aufwand: d.schnell ? "low" : I.pruefer.aufwand, auftrag: auftrag("benoten", I), verbrauch,
    inhalt: { fall: fallText(g.fall), kapitel: ks.map((k) => `${k.id} ${k.titel}`), gespraech: alles.map((x, i) => ({ ...x, pruefung: urteile[i] })) },
    schema: objekt({
      kriterien: objekt(Object.fromEntries(Object.keys(I.pruefer.kriterien).map((k) => [k, objekt({ grund: T, stufe: Z, fehlt: T, richtig: T, kapitel: eins(...ks.map((x) => x.id)), nr: Z })]))),
      stark: reihe(objekt({ text: T, zitat: T })),
      eindruck: T,
    }),
  });
  const gesagt = alles.map((x) => x.antwort).join(" \n ");
  return {
    kriterien: Object.fromEntries(Object.keys(I.pruefer.kriterien).map((k) => {
      const x = e.kriterien[k];
      return [k, { stufe: zahl(x.stufe, 0, 4), grund: text(x.grund, 400), fehlt: text(x.fehlt, 120), richtig: text(x.richtig, 500), kapitel: x.kapitel, nr: zahl(x.nr, 0, alles.length - 1) }];
    })),
    // Eine Stärke ohne echtes Zitat ist keine.
    stark: e.stark.map((x: Daten) => ({ text: text(x.text, 200), zitat: echtesZitat(x.zitat, gesagt) })).filter((x: Daten) => x.text && x.zitat).slice(0, 3),
    eindruck: text(e.eindruck, 900),
    ...(d.muster !== undefined ? { verbrauch } : {}),
  };
}

// Eine Frage aus dem Gespräch noch einmal beantworten. Die Note bleibt, es zählt nur der Vergleich mit dem ersten Versuch.
async function pruefeNochmal(d: Daten, I: Inhalte) {
  const f = liesFall(d, I), frage = text(d.frage, 500), antwort = text(d.antwort, 2500), alt = d.alt && typeof d.alt === "object" ? d.alt : {};
  if (!frage || antwort.length < 2) throw UNGUELTIG();
  if (!I.pruefer.auftraege.nochmal) throw UMSTELLUNG();
  const e = await frageKI({
    modell: SCHNELL, max: 12_000, zeit: 60_000, aufwand: "medium", auftrag: auftrag("nochmal", I),
    inhalt: {
      fall: fallText(f), lernstoff: lernstoff(kapitelZu(f.teil, I)), ...(d.davor && typeof d.davor === "object" ? { davor: { frage: text(d.davor.f, 500), antwort: ANTWORT(d.davor) } } : {}), frage, erwartet: text(d.erwartet, 700),
      erster_versuch: { antwort: ANTWORT(alt), punkte: zahl(alt.punkte, 0, 10), begruendung: text(alt.begruendung, 600) }, zweiter_versuch: antwort,
    },
    schema: objekt({ urteil: eins(...URTEILE), geschlossen: T, offen: T, punkte: Z, besser: T }),
  });
  return { ...stimmig(e.urteil, e.punkte), geschlossen: text(e.geschlossen, 300), offen: text(e.offen, 300), besser: text(e.besser, 600) };
}

async function pruefeEinspruch(d: Daten, I: Inhalte) {
  const g = await liesGespraech({ ...d, muster: undefined }, I);
  const alles = zumLesen(g);
  const nr = zahl(d.nr, 0, alles.length - 1);
  const urteil = liesUrteile([d.urteil])[0];
  const stufen = Object.fromEntries(Object.keys(I.pruefer.kriterien).map((k) => [k, zahl(d.stufen?.[k], 0, 4)]));
  const grund = text(d.grund, 800);
  if (!grund) throw UNGUELTIG();
  const e = await frageKI({
    modell: GENAU, max: 12_000, zeit: 100_000, aufwand: I.pruefer.aufwand, auftrag: auftrag("einspruch", I),
    inhalt: { fall: fallText(g.fall), lernstoff: lernstoff(kapitelZu(g.fall.teil, I)), gespraech: alles, strittig: { nr, bisheriges_urteil: { ...urteil, nr } }, kriterien: I.pruefer.kriterien, bisherige_stufen: stufen, einspruch: grund },
    schema: objekt({ entscheidung: eins("ja", "teilweise", "nein"), begruendung: T, urteil: eins(...URTEILE), punkte: Z, kriterien: reihe(objekt({ id: eins(...Object.keys(I.pruefer.kriterien)), stufe: Z, grund: T })) }),
  });
  const nein = e.entscheidung === "nein";
  return {
    entscheidung: e.entscheidung, begruendung: text(e.begruendung, 800),
    ...(nein ? { urteil: urteil.urteil, punkte: urteil.punkte } : stimmig(e.urteil === "offen" ? "falsch" : e.urteil, Math.max(urteil.punkte, zahl(e.punkte, 0, 10)), alles[nr])),
    kriterien: nein ? [] : e.kriterien.map((x: Daten) => ({ id: x.id, stufe: zahl(x.stufe, 0, 4), grund: text(x.grund, 400) })).filter((x: Daten) => x.stufe > stufen[x.id]).slice(0, 3),
  };
}

/* ---------- Lernkurs ---------- */
function liesThemen(d: Daten, I: Inhalte) {
  const themen = liste(d.themen, 3).map((t) => {
    const k = I.kapitel.get(t.kapitel);
    if (!k) throw UNGUELTIG();
    return { kapitel: k.id, titel: k.titel, lernstoff: k.wissen, fehler: liste(t.fehler ?? [], 6).map((x) => ({ fehlte: text(x.fehlt, 160), richtig: text(x.richtig, 500), seine_antwort: text(x.antwort, 900) })) };
  });
  if (!themen.length) throw UNGUELTIG();
  return themen;
}
async function planeKurs(d: Daten, I: Inhalte) {
  const themen = liesThemen(d, I);
  const e = await frageKI({
    modell: SCHNELL, max: 12_000, zeit: 60_000, aufwand: "low", auftrag: auftrag("kurs", I), inhalt: { themen },
    schema: objekt({ themen: reihe(objekt({ kapitel: eins(...themen.map((t) => t.kapitel)), erklaerung: T, merksatz: T, frage: T, erwartet: T })) }),
  });
  return { themen: themen.map((t) => {
    const x = e.themen.find((y: Daten) => y.kapitel === t.kapitel);
    if (!x) throw new Error("KI: Thema fehlt");
    return { kapitel: t.kapitel, erklaerung: text(x.erklaerung, 1000), merksatz: text(x.merksatz, 200), frage: text(x.frage, 400), erwartet: text(x.erwartet, 600) };
  }) };
}

async function pruefeUebungen(aufgaben: { kapitel: string; frage: string; erwartet: string; antwort: string }[], I: Inhalte) {
  if (!aufgaben.length || aufgaben.some((a) => !a.frage || !I.kapitel.has(a.kapitel))) throw UNGUELTIG();
  const ks = [...new Set(aufgaben.map((a) => a.kapitel))].map((k) => I.kapitel.get(k)!);
  const e = await frageKI({
    modell: SCHNELL, max: 12_000, zeit: 60_000, aufwand: "medium", auftrag: auftrag("uebung", I),
    inhalt: { lernstoff: lernstoff(ks), aufgaben: aufgaben.map(({ frage, erwartet, antwort }, nr) => ({ nr, frage, erwartet, antwort: antwort || "(keine Antwort)" })) },
    schema: objekt({ ergebnisse: reihe(objekt({ nr: Z, urteil: eins(...URTEILE), begruendung: T, punkte: Z, besser: T })) }),
  });
  return aufgaben.map((a, nr) => {
    const x = e.ergebnisse.find((y: Daten) => y.nr === nr);
    if (!x) throw new Error("KI: Ergebnis fehlt");
    return { urteil: a.antwort ? x.urteil : "offen", punkte: a.antwort ? zahl(x.punkte, 0, 100) : 0, begruendung: text(x.begruendung, 600), besser: text(x.besser, 600) };
  });
}
const liesAufgabe = (x: Daten) => ({ kapitel: text(x.kapitel, 4), frage: text(x.frage, 500), erwartet: text(x.erwartet, 900), antwort: text(x.antwort, 2500) });

async function stelleNachpruefung(d: Daten, I: Inhalte) {
  const themen = liesThemen(d, I);
  const e = await frageKI({
    modell: SCHNELL, max: 12_000, zeit: 60_000, aufwand: "low", auftrag: auftrag("nachfragen", I),
    inhalt: { themen, schon_gefragt: liste((d.gefragt ?? []).map((t: unknown) => ({ t })), 40).map((x) => text(x.t, 400)) },
    schema: objekt({ fragen: reihe(objekt({ kapitel: eins(...themen.map((t) => t.kapitel)), frage: T, erwartet: T })) }),
  });
  const fragen = e.fragen.map((x: Daten) => ({ kapitel: x.kapitel, frage: text(x.frage, 400), erwartet: text(x.erwartet, 600) })).filter((x: Daten) => x.frage).slice(0, 5);
  if (fragen.length < 5) throw new Error("KI: zu wenige Fragen");
  return { fragen };
}

/* ---------- Neue Fälle ---------- */
async function erfindeFall(d: Daten, I: Inhalte) {
  const teil = aus(I.pruefer.teile, d.teil);
  if (!teil) throw UNGUELTIG();
  const stoff = lernstoff(kapitelZu(d.teil, I));
  const schon = [...[...I.faelle.values()].filter((f) => f.teil === d.teil).map((f) => f.titel), ...liste((d.schon ?? []).map((t: unknown) => ({ t })), 40).map((x) => text(x.t, 120))];
  const f = await frageKI({
    modell: GENAU, max: 9000, zeit: 80_000, aufwand: "low", auftrag: auftrag("fall", I, teil.name), inhalt: { lernstoff: stoff, gibt_es_schon: schon },
    schema: objekt({ titel: T, lage: T, auftraege: reihe(T), loesung: T, nachfragen: reihe(objekt({ frage: T, loesung: T })) }),
  });
  if (f.auftraege.length < 2 || f.nachfragen.length < 3) throw new Error("KI: Fall unvollständig");
  const p = await frageKI({
    modell: SCHNELL, max: 12_000, zeit: 45_000, aufwand: "medium", auftrag: auftrag("fallpruefung", I), inhalt: { lernstoff: stoff, fall: f },
    schema: objekt({ brauchbar: J, loesung: T }),
  });
  if (!p.brauchbar) throw new Error("KI: Fall nicht brauchbar");
  return { fall: {
    teil: d.teil, titel: text(f.titel, 120), lage: text(f.lage, 900), auftraege: f.auftraege.slice(0, 3).map((t: string) => text(t, 250)),
    loesung: text(p.loesung, 2500) || text(f.loesung, 2500), nachfragen: f.nachfragen.slice(0, 5).map((n: Daten) => ({ frage: text(n.frage, 400), loesung: text(n.loesung, 600) })),
  } };
}

/* ---------- Lerncode ---------- */
// Der Stand kommt verschlüsselt an. Der Lerncode selbst wird nie geschickt, nur ein Prüfwert davon.
function liesKennung(d: Daten) {
  if (typeof d.kennung !== "string" || !/^[0-9a-f]{64}$/.test(d.kennung)) throw UNGUELTIG();
  return d.kennung;
}
async function stand(was: string, d: Daten, wer: string) {
  const kennung = liesKennung(d);
  pruefeGrenze("stand", await zaehle("stand", wer, 1));
  if (was === "stand-lesen") {
    const s = await datenbank("fg_stand_lese", { p_kennung: kennung });
    if (!s) throw new Fehler(404, "Zu diesem Lerncode gibt es keinen Lernstand.", "fehlt");
    return s;
  }
  if (was === "stand-loeschen") { await datenbank("fg_stand_loesche", { p_kennung: kennung }); return { ok: true }; }
  if (typeof d.daten !== "string" || !d.daten || d.daten.length > 1_500_000) throw new Fehler(413, "Dein Lernstand ist zu groß.");
  const nr = zahl(d.nr, 0, 1e9);
  if (nr === 0) pruefeGrenze("neu", await zaehle("neu", wer, 1));
  return await datenbank("fg_stand_schreibe", { p_kennung: kennung, p_nr: nr, p_daten: d.daten });
}

/* ---------- Einstieg ---------- */
async function bearbeite(d: Daten, wer: string) {
  const was = d.was;
  if (typeof was === "string" && was.startsWith("stand-")) return await stand(was, d, wer);
  if (was === "bereit") { const e = await zaehle("gespraech", wer, 0); pruefeGrenze("gespraech", e); return { uebrig: e.uebrig, fassung: FASSUNG }; }
  const I = await ladeInhalte(quelleFuer(d));
  const muster = d.muster !== undefined;
  switch (was) {
    // Ein Gespräch zählt mit der ersten Frage. Wer vorher abbricht, verliert nichts.
    case "frage": return await mitGrenze<unknown>(muster ? ["musterfrage"] : d.verlauf?.length ? ["frage"] : ["gespraech", "frage"], wer, () => (muster || (d.fassung >= 2 && I.pruefer.ablauf) ? bohreNach(d, I) : stelleFrage(d, I)));
    case "pruefen": return await mitGrenze([muster ? "muster3" : "pruefen"], wer, () => pruefeAntworten(d, I));
    case "benoten": return await mitGrenze([muster ? "muster4" : "benoten"], wer, () => benote(d, I));
    case "nochmal": return await mitGrenze(["nochmal"], wer, () => pruefeNochmal(d, I));
    case "einspruch": return await mitGrenze(["einspruch"], wer, () => pruefeEinspruch(d, I));
    case "kurs": return await mitGrenze(["kurs"], wer, () => planeKurs(d, I));
    case "uebung": return await mitGrenze(["uebung"], wer, async () => (await pruefeUebungen([liesAufgabe(d)], I))[0]);
    case "nachfragen": return await mitGrenze(["nachfragen"], wer, () => stelleNachpruefung(d, I));
    case "nachpruefen": return await mitGrenze(["nachpruefen"], wer, async () => ({ ergebnisse: await pruefeUebungen(liste(d.fragen, 5).map(liesAufgabe), I) }));
    case "fall": return await mitGrenze(["fall"], wer, () => erfindeFall(d, I));
  }
  throw UNGUELTIG();
}

Deno.serve(async (req) => {
  const herkunft = req.headers.get("origin") ?? "";
  const erlaubt = ERLAUBT.includes(herkunft);
  const headers = {
    "Access-Control-Allow-Origin": erlaubt ? herkunft : ERLAUBT[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
  const sende = (status: number, daten: unknown) => new Response(JSON.stringify(daten), { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return sende(405, { fehler: "Nur POST." });
  if (!erlaubt) return sende(403, { fehler: "Nicht erlaubt." });
  try {
    const roh = await req.text();
    let d: Daten;
    try { d = JSON.parse(roh); } catch { throw UNGUELTIG(); }
    if (!d || typeof d !== "object") throw UNGUELTIG();
    if (roh.length > (d.was === "stand-schreiben" ? 1_600_000 : 120_000)) throw new Fehler(413, "Das ist zu viel Text auf einmal.");
    return sende(200, await bearbeite(d, await werFragt(req)));
  } catch (e) {
    if (e instanceof Fehler) return sende(e.status, { fehler: e.message, art: e.art });
    console.error(e); // steht in Supabase unter Edge Functions > Logs, ohne die Antworten der Nutzer
    return sende(502, { fehler: "Die KI-Prüfer sind gerade nicht erreichbar. Versuch es gleich noch einmal." });
  }
});
