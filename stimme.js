/* Stimme im Gespräch: Fragen vorlesen (Sprachausgabe des Geräts) und Antworten einsprechen (Spracherkennung des Browsers).
   Beides erscheint nur, wo der Browser es kann. Wird in lernen.html vor lernen.js geladen. */

/* ---------- Vorlesen ---------- */
// Nur Stimmen, die auf dem Gerät liegen. Bei anderen ginge der Text an den Anbieter des Browsers.
const STIMMEN_WEG = /eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|eloquence/i; // klingen blechern
function stimmen() {
  const alle = window.speechSynthesis?.getVoices().filter((v) => /^de/i.test(v.lang) && v.localService) || [];
  const gute = alle.filter((v) => !STIMMEN_WEG.test(v.name));
  return gute.length ? gute : alle;
}
window.speechSynthesis?.getVoices(); // Manche Browser laden die Stimmen erst nach der ersten Nachfrage.
const FRAUENSTIMME = /anna|petra|helena|hedda|katja|marlene|vicki|female|weiblich/i, MAENNERSTIMME = /martin|markus|viktor|yannick|stefan|hans|\bmale|männlich/i;

let spricht = null; // was gerade vorgelesen wird
function stumm() {
  if (!spricht) return;
  const ende = spricht;
  spricht = null;
  speechSynthesis.cancel();
  ende();
}
// Liest einen Text mit der Stimme eines Prüfers vor. ende() kommt genau einmal, auch wenn abgebrochen wird.
function liesVor(text, wer, ende = () => {}) {
  stumm();
  const frau = !/^Herr /.test(wer), da = stimmen();
  const passend = da.find((v) => (frau ? FRAUENSTIMME : MAENNERSTIMME).test(v.name));
  const u = new SpeechSynthesisUtterance(text.replace(/\u00a0/g, " ").replace(/z\. B\./g, "zum Beispiel").replace(/€/g, "Euro").replace(/§§/g, "Paragrafen").replace(/§/g, "Paragraf").replace(/Abs\./g, "Absatz").replace(/Nr\./g, "Nummer"));
  u.lang = "de-DE";
  u.voice = passend || da.find((v) => v.default) || da[0] || null;
  u.pitch = passend ? 1 : frau ? 1.15 : 0.7; // Gibt es nur eine Stimme, macht die Tonhöhe den Unterschied.
  const fertig = () => { if (spricht === ende) { spricht = null; ende(); } };
  u.onend = u.onerror = fertig;
  spricht = ende;
  speechSynthesis.speak(u);
}
// iPhones erlauben das Vorlesen erst nach einem Tipp. Die nächste Frage kommt aber ein paar Sekunden später, deshalb wird hier vorher geweckt.
function weckeStimme() {
  if (!S.vorlesen || !stimmen().length) return;
  const u = new SpeechSynthesisUtterance(" ");
  u.volume = 0;
  speechSynthesis.speak(u);
}

/* ---------- Einsprechen ---------- */
// Auf iPhone und iPad liefert die Spracherkennung von Safari nach der ersten Aufnahme oft nichts mehr (WebKit-Fehler 321436, Stand Dezember 2026).
// Das Diktieren über die Tastatur gehört zum Gerät und nicht zum Browser. Deshalb gibt es dort keinen eigenen Knopf, sondern den Weg zur Tastatur.
const IOS = /iP(?:hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const Spracherkennung = IOS ? null : window.SpeechRecognition || window.webkitSpeechRecognition;
// lang: mit dem Weg in die Einstellungen
const mikroHinweis = (lang) => (Spracherkennung ? "Einsprechen geht mit dem Mikrofonknopf oder über deine Tastatur."
  : !IOS ? "Diktieren geht über deine Tastatur."
  : lang ? "Zum Sprechen tippst du ins Feld und dann unten auf der Tastatur auf das Mikrofon. Fehlt es dort, schalte in den Einstellungen unter „Allgemein“ und „Tastatur“ die Diktierfunktion ein." : "");
let hoertZu = null; // laufende Erkennung

function mikroAus() { hoertZu?.abort(); hoertZu = null; }

// Legt den Mikrofonknopf in die Ecke eines Textfelds. Gesprochenes kommt hinter das, was schon dasteht.
function mitMikro(eingabe, feld, stand) {
  // Der Hinweis steht über dem Feld, weil die Tastatur alles darunter verdeckt.
  if (IOS) { feld.before(h("span", { className: "tastatur" }, h("i", { "aria-hidden": "true" }), "Sprich mit dem Mikrofon auf der Tastatur")); return eingabe; }
  if (!Spracherkennung) return eingabe;
  const knopf = h("button", { type: "button", className: "mikro", "aria-label": "Antwort einsprechen", "aria-pressed": "false" }, h("span", { "aria-hidden": "true" }));
  feld.rows = Math.max(2, feld.rows - 2); // der Knopf braucht zwei Zeilen
  const sage = (t) => { stand.textContent = t; };
  const male = (an) => { knopf.setAttribute("aria-pressed", String(an)); knopf.setAttribute("aria-label", an ? "Einsprechen beenden" : "Antwort einsprechen"); };
  knopf.onclick = () => {
    if (hoertZu) { hoertZu.stop(); return; }
    if (!S.mikroOk) {
      if (!confirm("Dein Browser wandelt deine Sprache in Text um. Dabei kann die Aufnahme an den Hersteller des Browsers gehen, zum Beispiel an Google oder Apple. Diese Seite speichert keine Aufnahme. Einverstanden?")) return;
      S.mikroOk = true;
      schreibe();
    }
    stumm(); // sonst schreibt das Mikrofon die vorgelesene Frage mit
    const r = new Spracherkennung(), vorher = feld.value.trimEnd();
    hoertZu = r;
    r.lang = "de-DE"; r.continuous = true; r.interimResults = true;
    r.onstart = () => { male(true); sage("Sprich jetzt. Zum Beenden tippst du noch einmal auf das Mikrofon."); };
    r.onresult = (e) => {
      if (!feld.isConnected || hoertZu !== r) { r.abort(); return; } // Die Frage ist schon beantwortet.
      // Chrome auf Android liefert Zwischenstände doppelt, zu erkennen an der Sicherheit 0.
      const teile = [...e.results].filter((x) => !(x.isFinal && x[0].confidence === 0 && /Android/.test(navigator.userAgent))).map((x) => x[0].transcript.trim()).filter(Boolean);
      const neu = teile.join(" ");
      feld.value = (vorher ? vorher + " " : "") + neu.charAt(0).toUpperCase() + neu.slice(1);
      if (feld.maxLength > 0) feld.value = feld.value.slice(0, feld.maxLength);
      feld.dispatchEvent(new Event("input"));
    };
    r.onerror = (e) => sage({ "not-allowed": "Kein Zugriff auf das Mikrofon. Erlaube ihn in den Einstellungen deines Browsers.", "service-not-allowed": "Die Spracherkennung ist auf diesem Gerät ausgeschaltet.", "audio-capture": "Kein Mikrofon gefunden.", "network": "Die Spracherkennung braucht eine Verbindung.", "no-speech": "Ich habe nichts gehört. Versuch es noch einmal." }[e.error] || "");
    r.onend = () => { if (hoertZu === r) hoertZu = null; male(false); if (/^Sprich jetzt/.test(stand.textContent)) sage(""); };
    try { r.start(); } catch { hoertZu = null; male(false); }
  };
  return h("div", { className: "mitmikro" }, eingabe, knopf);
}
