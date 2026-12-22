/* Gemeinsamer Code für alle Seiten: Wartungsmodus, Kopf- und Fußzeile.
   Name und Menü hier ändern, dann gilt es überall. */
// Nach Änderungen an seite.js, style.css, ton.js, snake.js, quizshow.js, figuren.js, hoelle.js, hoelle-ton.js oder gta-quiz.js hochzählen, auch das ?v=... in den
// HTML-Dateien. Sonst zeigen Geräte bis zu 10 Minuten lang noch die alte Version.
const VERSION = "29";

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
    { text: "Spiele", ziel: "/spiele.html" }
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

  baueSpielwahl(karte);
}

/* ---------- Spiele: auf der Wartungsseite und auf spiele.html ---------- */
// Das erste Spiel ist beim ersten Besuch ausgewählt. Reihenfolge tauschen: Zeilen tauschen.
const SPIELE = [
  { name: "Snake", link: "snake", dateien: ["/ton.js", "/snake.js"], starte: (ziel) => starteSnake(ziel, VERSION) },
  { name: "Quizshow", link: "quizshow", dateien: ["/ton.js", "/figuren.js", "/hoelle.js", "/quizshow.js", "/hoelle-ton.js"], starte: (ziel) => starteQuizshow(ziel, VERSION) },
  // Versteckt: steht in keiner Auswahl und öffnet sich nur über /spiele.html?spiel=gta
  { name: "GTA-6-Quiz", link: "gta", versteckt: true, dateien: ["/ton.js", "/quizshow.js", "/gta-quiz.js"], starte: (ziel) => starteQuizshow(ziel, VERSION, GTA_QUIZ) }
];

// Das Spiel aus der Adresse, z. B. /spiele.html?spiel=quizshow
const spielAusLink = () => SPIELE.find((spiel) => spiel.link === new URLSearchParams(location.search).get("spiel"));

// spiele.html: ohne ?spiel=... bleibt die Übersicht stehen, sonst erscheint nur das eine Spiel.
function zeigeSpiele(seite) {
  const spiel = spielAusLink();
  if (!spiel) return;
  document.title = spiel.name + " – " + SEITE.name;
  seite.classList.add("wartung");
  seite.replaceChildren(link("Alle Spiele", "/spiele.html", "alle-spiele"), el("h1", "", spiel.name));
  baueSpielwahl(seite, [spiel]);
}

// Lädt ein Skript nur einmal, auch wenn zwei Spiele es brauchen.
const skripte = {};
function ladeSkript(datei) {
  return skripte[datei] ||= new Promise((fertig, fehler) => {
    const s = el("script");
    s.src = datei + "?v=" + VERSION;
    s.async = false; // in der Reihenfolge ausführen, in der sie angefordert wurden
    s.onload = fertig;
    s.onerror = fehler;
    document.head.append(s);
  });
}

function baueSpielwahl(karte, spiele) {
  const ausLink = spielAusLink();
  spiele ||= ausLink?.versteckt ? [ausLink] : SPIELE.filter((spiel) => !spiel.versteckt);
  const einzeln = spiele.length === 1;
  const wahl = el("div", "spielwahl");
  wahl.setAttribute("role", "group");
  wahl.setAttribute("aria-label", "Spiel auswählen");
  const felder = spiele.map(() => el("div", "spiel"));

  // Jedes Spiel wird erst geladen, wenn es jemand auswählt.
  function zeige(nr) {
    spiele.forEach((spiel, i) => {
      felder[i].hidden = i !== nr;
      wahl.children[i].setAttribute("aria-pressed", String(i === nr));
    });
    if (!einzeln) try { localStorage.setItem("spiel", spiele[nr].name); } catch { /* wird nicht gemerkt */ }
    if (felder[nr].geladen) return;
    felder[nr].geladen = true;
    Promise.all(spiele[nr].dateien.map(ladeSkript)).then(
      () => spiele[nr].starte(felder[nr]),
      () => felder[nr].append(el("p", "spiel-fehlt", "Das Spiel konnte nicht geladen werden. Lade die Seite neu."))
    );
  }

  spiele.forEach((spiel, i) => {
    const knopf = el("button", "", spiel.name);
    knopf.type = "button";
    knopf.addEventListener("click", () => zeige(i));
    wahl.append(knopf);
  });
  if (!einzeln) karte.append(wahl);
  karte.append(...felder);
  let zuletzt = null;
  try { zuletzt = localStorage.getItem("spiel"); } catch { /* dann das erste */ }
  zeige(Math.max(0, spiele.findIndex((spiel) => (ausLink ? spiel === ausLink : spiel.name === zuletzt))));
}

/* ---------- Abschnitte, die noch nicht fertig sind ---------- */
// In abschnitte.json steht für jeden Abschnitt true (für alle sichtbar) oder false (nur mit PIN).
// Es gelten dieselben PINs wie für den Lebenslauf. Die Freigabe gilt, bis der Tab geschlossen wird.
let FERTIG = { lernen: true };

async function ladeAbschnitte() {
  try {
    const antwort = await fetch("/abschnitte.json", { cache: "no-store" });
    if (!antwort.ok) return;
    const text = await antwort.text();
    try {
      FERTIG = JSON.parse(text);
    } catch {
      // Tippfehler in der Datei: Schalter trotzdem erkennen.
      FERTIG = Object.fromEntries([...text.matchAll(/"(\w+)"\s*:\s*"?(true|false)/gi)].map((t) => [t[1], t[2].toLowerCase() === "true"]));
    }
  } catch { /* Dann gilt die Voreinstellung oben. */ }
}

function merkeFreigabe() {
  try { sessionStorage.setItem("abschnitte-offen", "ja"); } catch { /* gilt dann nur für diese Seite */ }
}
function istOffen(name) {
  if (FERTIG[name] === true || FERTIG[name] === "true") return true;
  try { return sessionStorage.getItem("abschnitte-offen") === "ja"; } catch { return false; }
}

let tresorGeladen;
function ladeTresor() {
  if (typeof pinFormular === "function") return Promise.resolve();
  return tresorGeladen ||= new Promise((fertig, fehler) => {
    const s = el("script");
    s.src = "/tresor.js?v=" + VERSION;
    s.onload = fertig;
    s.onerror = fehler;
    document.head.append(s);
  });
}

// Zeigt den Abschnitt oder, solange er nicht fertig ist, den Hinweis mit PIN-Feld.
function zeigeAbschnitt(name, ziel, inhalt) {
  if (istOffen(name)) return inhalt();
  const vorher = [...ziel.childNodes];
  const seite = ziel.tagName === "MAIN";
  const box = el("div", seite ? "" : "zeile");
  const form = el("form", "felder oben");
  const label = el("label", "eingabe", "PIN");
  const eingabe = el("input");
  eingabe.type = "text";
  eingabe.autocomplete = "off";
  eingabe.spellcheck = false;
  eingabe.setAttribute("autocapitalize", "off");
  label.append(eingabe);
  const knopf = el("button", "knopf", "Mit PIN ansehen");
  knopf.type = "submit";
  const meldung = el("p", "hinweis");
  meldung.setAttribute("role", "status");
  form.append(label, knopf, meldung);
  box.append(el(seite ? "h1" : "h3", "", "Noch nicht veröffentlicht"), el("p", seite ? "unterzeile" : "", "Dieser Abschnitt ist noch in Arbeit. Mit einer PIN kannst du ihn schon ansehen."), form);
  ziel.replaceChildren(box);
  ladeTresor().then(() => pinFormular(form, () => {
    merkeFreigabe();
    ziel.replaceChildren(...vorher);
    inhalt();
  })).catch(() => { meldung.textContent = "Die PIN-Prüfung konnte nicht geladen werden. Lade die Seite neu."; });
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
  const [w] = await Promise.all([ladeWartung(), ladeAbschnitte()]);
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
