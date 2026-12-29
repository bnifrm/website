/* Der Lerncode bringt den Lernstand auf jedes Gerät, ohne Konto.
   Aus dem Code entstehen im Browser eine Kennung und ein Schlüssel. Auf dem Server liegen nur die Kennung und der verschlüsselte Stand,
   der Code selbst verlässt das Gerät nie. Wird in lernen.html vor lernen.js geladen.

   localStorage "fachgespraech-code" = AB: { code, nr: Fassung auf dem Server, sauber: seit dem letzten Abgleich nichts geändert, wann } */
const CODE_PLATZ = "fachgespraech-code";
const CODE_ZEICHEN = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // ohne 0, O, 1, I und L, die sehen sich zu ähnlich
let AB = null;
let abFehler = "";

/* ---------- Code und Verschlüsselung ---------- */
function codeNeu() {
  let s = "";
  while (s.length < 20) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 248 && s.length < 20) s += CODE_ZEICHEN[b % 31];
  return s.match(/.{5}/g).join("-");
}
// Findet den Code auch in kopiertem Text oder in einem Link, mit oder ohne Striche, groß oder klein.
function codeLies(text) {
  const m = text.toUpperCase().match(/(?:^|[^A-Z0-9])((?:[2-9A-HJKMNP-Z]{5}[\s–-]*){4})(?![A-Z0-9])/);
  return m ? m[1].replace(/[^A-Z0-9]/g, "").match(/.{5}/g).join("-") : "";
}
let abSchluessel = null;
async function codeSchluessel(code) {
  if (abSchluessel?.code === code) return abSchluessel;
  const hash = async (t) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
  const kennung = [...await hash("id|" + code)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return abSchluessel = { code, kennung, key: await crypto.subtle.importKey("raw", await hash("key|" + code), "AES-GCM", false, ["encrypt", "decrypt"]) };
}
const zuB64 = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
const ausB64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
const durch = async (bytes, strom) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(strom)).arrayBuffer());
// Erst kleiner machen, dann verschlüsseln. Das erste Zeichen sagt, ob das Kleinmachen ging: g ja, n nein.
async function packe(text, key) {
  const roh = new TextEncoder().encode(text), klein = "CompressionStream" in window;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const zu = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, klein ? await durch(roh, new CompressionStream("gzip")) : roh));
  const alles = new Uint8Array(12 + zu.length);
  alles.set(iv); alles.set(zu, 12);
  return (klein ? "g" : "n") + zuB64(alles);
}
async function entpacke(daten, key) {
  const alles = ausB64(daten.slice(1));
  const auf = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: alles.subarray(0, 12) }, key, alles.subarray(12)));
  return new TextDecoder().decode(daten[0] === "g" ? await durch(auf, new DecompressionStream("gzip")) : auf);
}

/* ---------- Zwei Stände zusammenführen ---------- */
// Haben zwei Geräte getrennt weitergelernt, geht nichts verloren: Listen und Ergebnisse werden vereint,
// einzelne Angaben kommen vom Gerät, das zuletzt dran war. S.weg merkt sich Gelöschtes, damit es nicht wiederkommt.
// S.geleert ist der Zeitpunkt, zu dem alles gelöscht oder durch eine Datei ersetzt wurde. Was davor war, zählt nicht mehr.
function vereine(a, b) {
  const geleert = Math.max(a.geleert, b.geleert);
  const [alt, neu] = (a.zuletzt < b.zuletzt ? [a, b] : [b, a]).map((x) => (x.geleert < geleert ? { ...x, gespraeche: x.gespraeche.filter((G) => +new Date(G.am) > geleert) } : x));
  if (neu.geleert > alt.zuletzt) return neu;
  const R = { ...alt, ...neu, termin: neu.termin || alt.termin, simTag: neu.simTag > alt.simTag ? neu.simTag : alt.simTag, kiGespraech: neu.kiGespraech ?? alt.kiGespraech, geleert };
  ["text", "status", "kann", "quiz", "karten", "haken", "noten", "wdh", "tage"].forEach((k) => { R[k] = { ...alt[k], ...neu[k] }; });
  // Je Aufgabe zählt, was zuletzt geübt wurde.
  Object.entries(alt.wdh).forEach(([id, x]) => {
    const y = neu.wdh[id];
    if (!y || x.r < y.r || (x.r === y.r && x.n <= y.n)) return;
    R.wdh[id] = x;
    ["status", "quiz", "karten"].forEach((k) => { if (id in alt[k]) R[k][id] = alt[k][id]; });
  });
  Object.entries(alt.tage).forEach(([tag, x]) => {
    const y = neu.tage[tag];
    if (y) R.tage[tag] = { n: Math.max(x.n, y.n), r: Math.max(x.r, y.r), f: Math.max(x.f, y.f), ...(x.sim || y.sim ? { sim: 1 } : {}) };
  });
  R.weg = [...new Set([...alt.weg, ...neu.weg])].slice(-200);
  const vereint = (k, id, besser = () => false) => {
    const m = new Map(alt[k].map((x) => [x[id], x]));
    neu[k].forEach((x) => { const y = m.get(x[id]); if (!y || !besser(y, x)) m.set(x[id], x); });
    return [...m.values()].filter((x) => !R.weg.includes(x[id]));
  };
  const reif = (G) => (G.ergebnis ? 1 + G.ergebnis.antworten.reduce((n, x) => n + (x.einspruch ? 1 : 0) + (x.nochmal?.length || 0), 0) : 0); // Note, Einsprüche und weitere Versuche behalten
  const nachZeit = (x, y) => (x.am < y.am ? -1 : 1);
  R.gespraeche = vereint("gespraeche", "id", (y, x) => reif(y) > reif(x)).sort(nachZeit);
  R.kurse = vereint("kurse", "am").sort(nachZeit);
  R.kursfragen = vereint("kursfragen", "id").slice(-40);
  R.eigene = vereint("eigene", "id").sort(nachZeit).slice(-12);
  R.rechnen = [...alt.rechnen.filter((x) => !neu.rechnen.some((y) => y.f === x.f && y.a === x.a)), ...neu.rechnen].slice(-100);
  const offen = (k, gilt) => [neu[k], alt[k]].find((x) => x && !R.weg.includes(x.id) && gilt(x)) || null;
  R.lauf = offen("lauf", (x) => !R.gespraeche.some((G) => G.id === x.id));
  R.kurs = offen("kurs", () => true);
  R.heute = [neu.heute, alt.heute].filter(Boolean).sort((x, y) => (y.t || 0) - (x.t || 0))[0] || null;
  return R;
}
// Merkt sich, was gelöscht wurde.
const merkeWeg = (id) => { S.weg = [...S.weg.filter((x) => x !== id), id].slice(-200); };

/* ---------- Abgleich ---------- */
function abMerke() {
  try { if (AB) localStorage.setItem(CODE_PLATZ, JSON.stringify(AB)); else localStorage.removeItem(CODE_PLATZ); } catch { /* dann gilt der Code nur, bis die Seite geschlossen wird */ }
}
let abUhr = 0, abLaeuft = null;
// Nach jeder Änderung: spätestens in zwölf Sekunden hochladen
function abGeaendert() {
  if (!AB) return;
  if (AB.sauber) { AB.sauber = false; abMerke(); }
  abUhr ||= setTimeout(() => { abUhr = 0; abgleiche(); }, 12000);
}
// Ein Abgleich nach dem anderen. holen: auch nachsehen, ob ein anderes Gerät etwas geändert hat.
function abgleiche(holen = false) {
  if (!AB || !KG) return Promise.resolve();
  if (abLaeuft) return holen ? abLaeuft.then(() => abgleiche(true)) : abLaeuft;
  const code = AB.code;
  return abLaeuft = abRunde(code, holen).then(() => { abFehler = ""; }, (e) => {
    console.warn(e);
    if (AB?.code !== code) return;
    if (e.art === "fehlt") { AB = null; abMerke(); }
    abFehler = e.art === "fehlt" ? "Unter deinem Lerncode ist nichts mehr gespeichert, vielleicht hast du ihn auf einem anderen Gerät ersetzt oder gelöscht. Dein Stand ist noch in diesem Browser."
      : e.name === "OperationError" || e.name === "TypeError" && /ompressionStream/.test(e.message) ? "Der Stand auf dem Server lässt sich in diesem Browser nicht lesen."
      : (e.art && e.meldung ? e.meldung : "Der Abgleich klappt gerade nicht.") + " Dein Stand ist in diesem Browser gespeichert und wird später abgeglichen.";
    if (AB && !AB.sauber) abUhr ||= setTimeout(() => { abUhr = 0; abgleiche(); }, 60000);
  }).then(() => { abLaeuft = null; abZeige(); });
}
async function abRunde(code, holen) {
  clearTimeout(abUhr); abUhr = 0;
  const { kennung, key } = await codeSchluessel(code);
  for (let i = 0; i < 4 && AB?.code === code; i++) {
    if (holen) {
      const fern = await fgSende("stand-lesen", { kennung });
      if (AB?.code !== code) return;
      if (fern.nr !== AB.nr) await abUebernimm(JSON.parse(await entpacke(fern.daten, key)), fern.nr);
      holen = false;
    }
    if (AB.sauber) break;
    const stand = gespeichert;
    const d = await fgSende("stand-schreiben", { kennung, nr: AB.nr, daten: await packe(stand, key) });
    if (AB?.code !== code) return;
    if (d.ok) { AB.nr = d.nr; AB.sauber = gespeichert === stand; break; }
    if (d.grund === "fehlt") throw Object.assign(new Error("weg"), { art: "fehlt" });
    if (d.grund === "voll") throw Object.assign(new Error("voll"), { art: "voll", meldung: "Gerade ist kein Platz für neue Lerncodes." });
    holen = true; // Ein anderes Gerät war schneller: erst dessen Stand holen und zusammenführen
  }
  if (AB?.code !== code) return;
  AB.wann = Date.now();
  abMerke();
}
// Tauscht den Stand erst aus, wenn keine KI-Antwort mehr unterwegs ist. Sonst landete sie in einem Stand, den es nicht mehr gibt.
async function abUebernimm(fern, nr) {
  do await new Promise((ja) => setTimeout(ja, kiUnterwegs ? 1000 : 0)); while (kiUnterwegs);
  schreibe(); // falls gerade getippt wurde
  fern = { ...LEER(), ...fern };
  const eigenes = !AB.sauber;
  S = eigenes ? vereine(S, fern) : fern;
  fgRechneNach();
  AB.nr = nr;
  speichere();
  AB.sauber = !eigenes;
  const y = scrollY;
  zeige();
  scrollTo({ top: y, behavior: "instant" });
}
function abStart() {
  try { AB = JSON.parse(localStorage.getItem(CODE_PLATZ)); } catch { AB = null; }
  if (AB) abgleiche(true);
  addEventListener("online", () => abgleiche(true));
  document.addEventListener("visibilitychange", () => {
    if (!AB) return;
    if (document.hidden) { if (!AB.sauber) abgleiche(); } else if (Date.now() - (AB.wann || 0) > 30000) abgleiche(true);
  });
}

/* ---------- Anzeige unter „Verlauf“ ---------- */
let abZeige = () => {};
let codeOffen = null; // Eingabefeld offen? Dann der Text darin, z. B. aus einem Link

function codeBlock() {
  const box = h("div", { className: "zeile", id: "lerncode" });
  const status = h("p", { className: "hinweis", role: "status" });
  const sage = (t) => { status.textContent = t; };
  // Führt etwas aus, das den Server braucht. Währenddessen sind die Knöpfe gesperrt.
  const tue = async (text, was) => {
    box.querySelectorAll("button, input").forEach((b) => { b.disabled = true; });
    sage(text);
    try { await was(); } catch (e) {
      console.warn(e);
      box.querySelectorAll("button, input").forEach((b) => { b.disabled = false; });
      sage(e.meldung && e.art ? e.meldung : "Das hat nicht geklappt. Prüfe deine Verbindung und versuch es noch einmal.");
    }
  };
  const male = () => {
    if (AB) box.replaceChildren(...mitCode()); else box.replaceChildren(...ohneCode());
  };
  const verbinde = async (code) => {
    const { kennung, key } = await codeSchluessel(code);
    const fern = await fgSende("stand-lesen", { kennung });
    const inhalt = JSON.parse(await entpacke(fern.daten, key));
    schreibe();
    // Was auf diesem Gerät schon da war, kommt dazu. Ein leerer Browser übernimmt einfach alles.
    const leer = !S.zuletzt;
    AB = { code, nr: -1, sauber: leer, wann: 0 };
    codeOffen = null;
    await abUebernimm(inhalt, fern.nr);
    abMerke();
    await abgleiche();
  };
  const neuerCode = async () => {
    const code = codeNeu(), { kennung, key } = await codeSchluessel(code);
    schreibe();
    const stand = gespeichert;
    const d = await fgSende("stand-schreiben", { kennung, nr: 0, daten: await packe(stand, key) });
    if (!d.ok) throw Object.assign(new Error(d.grund), { art: d.grund, meldung: "Gerade ist kein Platz für neue Lerncodes." });
    return { code, nr: d.nr, sauber: gespeichert === stand, wann: Date.now() };
  };
  const ohneCode = () => {
    const ein = h("input", { type: "text", autocomplete: "off", autocapitalize: "characters", placeholder: "XXXXX-XXXXX-XXXXX-XXXXX", value: codeOffen || "", oninput: () => { codeOffen = ein.value; } });
    ein.spellcheck = false;
    sage(abFehler);
    return [h("h3", {}, "Auf jedem Gerät weiterlernen"),
      h("p", {}, "Mit einem Lerncode ist dein Stand auch auf deinen anderen Geräten da, ohne Konto. Er liegt verschlüsselt beim Dienst Supabase, samt deinen Gesprächen. Lesen kann ihn nur, wer den Code hat."),
      codeOffen === null
        ? h("div", { className: "knoepfe" }, knopf("Lerncode erstellen", () => tue("Dein Lerncode wird erstellt.", async () => { AB = await neuerCode(); abFehler = ""; abMerke(); male(); }), "voll"), knopf("Lerncode eingeben", () => { codeOffen = ""; male(); box.querySelector("input").focus(); }))
        : h("form", { className: "codeform", onsubmit: (e) => {
          e.preventDefault();
          const code = codeLies(ein.value);
          if (!code) { sage("Das ist kein Lerncode. Er besteht aus viermal fünf Zeichen, ohne 0, O, 1, I und L."); ein.focus(); return; }
          tue("Dein Stand wird geholt.", () => verbinde(code));
        } }, h("label", { className: "eingabe" }, "Dein Lerncode", ein),
          h("div", { className: "knoepfe" }, h("button", { type: "submit", className: "knopf voll" }, "Stand holen"), knopf("Abbrechen", () => { codeOffen = null; male(); }))),
      status];
  };
  const mitCode = () => {
    const link = `https://bueni.info/lernen.html#code/${AB.code}`;
    const kopiere = async (text, danach) => { try { await navigator.clipboard.writeText(text); sage(danach); } catch { sage("Kopieren hat nicht geklappt. Schreib den Code ab."); } };
    sage(abLaeuft ? "Dein Stand wird abgeglichen." : abFehler || (AB.wann ? `Zuletzt abgeglichen ${isoTag(new Date(AB.wann)) === isoTag(new Date()) ? "heute" : "am " + fgDatum(AB.wann)} um ${new Date(AB.wann).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })} Uhr.` : ""));
    return [h("h3", {}, "Dein Lerncode"), h("p", { className: "lerncode" }, AB.code.match(/.{12}|.+/g).map((t) => h("span", {}, t))), // in zwei Hälften, damit er am Handy ordentlich umbricht
      h("p", {}, "Gib ihn auf deinem anderen Gerät hier unter „Verlauf“ ein oder öffne dort den Link. Wer den Code kennt, sieht deinen Stand, heb ihn also gut auf."),
      h("div", { className: "knoepfe" }, knopf("Code kopieren", () => kopiere(AB.code, "Der Code ist kopiert."), "voll"),
        navigator.share ? knopf("Link teilen", () => navigator.share({ title: "Mein Lernstand auf bueni.info", url: link }).catch(() => {})) : knopf("Link kopieren", () => kopiere(link, "Der Link ist kopiert."))),
      status,
      h("details", {}, h("summary", {}, "Code ersetzen, abmelden oder löschen"),
        h("p", {}, "Hat jemand deinen Code gesehen? Mit einem neuen wird der alte ungültig. Deine anderen Geräte brauchen dann den neuen."),
        h("div", { className: "knoepfe" }, knopf("Neuen Code erstellen", () => tue("Der neue Code wird erstellt.", async () => {
          await abgleiche(true);
          if (!AB) { male(); return; }
          const alt = await codeSchluessel(AB.code), neu = await neuerCode();
          AB = neu; abMerke();
          await fgSende("stand-loeschen", { kennung: alt.kennung });
          male(); sage("Fertig. Der alte Code gilt nicht mehr.");
        }))),
        h("p", {}, "An einem fremden Computer gelernt? Beim Abmelden verschwindet dein Stand aus diesem Browser. Unter dem Lerncode bleibt er gespeichert."),
        h("div", { className: "knoepfe" }, knopf("Hier abmelden", () => tue("Dein Stand wird noch einmal gesichert.", async () => {
          schreibe();
          await abgleiche();
          if (!AB?.sauber && !confirm("Deine letzten Änderungen sind noch nicht auf dem Server. Trotzdem abmelden? Dann gehen sie verloren.")) { male(); return; }
          AB = null; abFehler = ""; abMerke();
          uebernimm(LEER(), true);
        }))),
        h("p", {}, "Löschen entfernt den Stand vom Server. In diesem Browser bleibt er."),
        h("div", { className: "knoepfe" }, knopf("Vom Server löschen", () => { if (confirm("Den gespeicherten Stand vom Server löschen? Deine anderen Geräte werden dann nicht mehr abgeglichen.")) tue("Wird gelöscht.", async () => {
          await fgSende("stand-loeschen", { kennung: (await codeSchluessel(AB.code)).kennung });
          AB = null; abFehler = ""; abMerke(); male(); sage("Gelöscht. Der Lerncode gilt nicht mehr.");
        }); }, "warnung")))];
  };
  male();
  abZeige = () => { if (box.isConnected && !box.querySelector(":disabled") && !(codeOffen !== null && !AB)) { const auf = box.querySelector("details")?.open; male(); if (auf && AB) box.querySelector("details").open = true; } };
  return box;
}
