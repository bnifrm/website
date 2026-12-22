/* Gemeinsamer Code für alle Seiten: Wartungsmodus, Kopf- und Fußzeile.
   Name und Menü hier ändern, dann gilt es überall. */
// Nach Änderungen an seite.js, style.css oder snake.js hochzählen, auch das ?v=... in den
// HTML-Dateien. Sonst zeigen Geräte bis zu 10 Minuten lang noch die alte Version.
const VERSION = "7";

const SEITE = {
  name: "bueni.info",
  menue: [
    { text: "Start", ziel: "/index.html" },
    { text: "Projekte", ziel: "/index.html#projekte" },
    { text: "Lernen", ziel: "/lernen.html" }
  ],
  fuss: [
    { text: "Impressum", ziel: "/impressum.html" },
    { text: "Datenschutz", ziel: "/datenschutz.html" },
    { text: "Lebenslauf", ziel: "/lebenslauf.html" },
    { text: "GitHub", ziel: "https://github.com/bnifrm" }
  ]
};

// Seite kurz verstecken, bis klar ist, ob der Wartungsmodus an ist.
document.documentElement.classList.add("wird-geprueft");

/* ---------- Hilfsfunktionen ---------- */
function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text) e.textContent = text;
  return e;
}

function link(text, ziel, klasse) {
  const a = el("a", klasse, text);
  a.href = ziel;
  return a;
}

function datum(iso) {
  const t = (iso || "").split("-");
  return t.length === 3 ? `${t[2]}.${t[1]}.${t[0]}` : iso || "";
}

// Projekte und Einträge mit "versteckt": true bleiben in der Datei, erscheinen aber nicht.
async function ladeProjekte() {
  const antwort = await fetch("/projekte.json", { cache: "no-store" });
  if (!antwort.ok) throw new Error("projekte.json fehlt");
  const sichtbar = (liste) => (liste || []).filter((x) => !x.versteckt);
  return sichtbar(await antwort.json()).map((p) => ({ ...p, eintraege: sichtbar(p.eintraege) }));
}

/* ---------- Wartungsmodus ---------- */
// ?vorschau=an  -> dieser Browser sieht die Seite trotz Wartung
// ?vorschau=aus -> wieder normal
function vorschauAktiv() {
  const wunsch = new URLSearchParams(location.search).get("vorschau");
  try {
    if (wunsch === "an") localStorage.setItem("vorschau", "an");
    if (wunsch === "aus") localStorage.removeItem("vorschau");
    return localStorage.getItem("vorschau") === "an";
  } catch {
    return wunsch === "an";
  }
}

async function ladeWartung() {
  const abbruch = new AbortController();
  const uhr = setTimeout(() => abbruch.abort(), 3000);
  try {
    const antwort = await fetch("/wartung.json", { cache: "no-store", signal: abbruch.signal });
    if (!antwort.ok) return { aktiv: false };
    const text = await antwort.text();
    try {
      return JSON.parse(text);
    } catch {
      // Tippfehler in der Datei (z. B. fehlendes Komma): Schalter trotzdem erkennen.
      return { aktiv: /"aktiv"\s*:\s*"?true/i.test(text) };
    }
  } catch {
    return { aktiv: false }; // Im Zweifel bleibt die Seite online.
  } finally {
    clearTimeout(uhr);
  }
}

function zeigeWartung(w) {
  document.title = "Wartungsarbeiten – " + SEITE.name;
  const karte = el("main", "wartung");
  karte.append(
    el("p", "wartung-name", SEITE.name),
    el("h1", "", "Wartungsarbeiten"),
    el("p", "", w.nachricht || "Die Seite ist bald wieder erreichbar.")
  );
  if (w.bis) karte.append(el("p", "wartung-bis", "Voraussichtlich wieder da: " + w.bis));
  document.body.replaceChildren(karte);

  // Snake zum Zeitvertreib. Fehlt snake.js, bleibt einfach nur der Hinweis stehen.
  const spiel = el("script");
  spiel.src = "/snake.js?v=" + VERSION;
  spiel.onload = () => starteSnake(karte, VERSION);
  document.head.append(spiel);
}

/* ---------- Kopf- und Fußzeile ---------- */
function baueRahmen() {
  const kopf = el("header", "kopf");
  const nav = el("nav");
  nav.setAttribute("aria-label", "Hauptmenü");
  const pfad = location.pathname === "/" ? "/index.html" : location.pathname;
  SEITE.menue.forEach((m) => {
    const a = link(m.text, m.ziel);
    if (m.ziel === pfad) a.setAttribute("aria-current", "page");
    nav.append(a);
  });
  kopf.append(link(SEITE.name, "/index.html", "marke"), nav);
  document.body.prepend(kopf);

  const fuss = el("footer", "fuss");
  SEITE.fuss.forEach((f) => fuss.append(link(f.text, f.ziel)));
  document.body.append(fuss);
}

/* ---------- Start ---------- */
// Seiten rufen starte(funktion) auf. Die Funktion läuft nur, wenn keine Wartung ist.
async function starte(inhalt) {
  const w = await ladeWartung();
  const vorschau = vorschauAktiv();
  const an = w.aktiv === true || w.aktiv === "true";

  if (an && !vorschau) {
    zeigeWartung(w);
  } else {
    baueRahmen();
    if (an) document.body.prepend(el("p", "vorschau-hinweis", "Wartungsmodus ist an. Nur du siehst diese Vorschau."));
    if (inhalt) inhalt();
  }
  document.documentElement.classList.remove("wird-geprueft");
}
