/* Verschlüsselung für den Lebenslauf (AES-GCM, Schlüssel aus der PIN per PBKDF2).
   In lebenslauf.json steht nur verschlüsselter Inhalt, keine PIN und kein Klartext. */
const RUNDEN = 2000000; // viele Runden machen das Durchprobieren von PINs langsamer
const b64 = (puffer) => { let s = ""; new Uint8Array(puffer).forEach((b) => { s += String.fromCharCode(b); }); return btoa(s); };
const bytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const zufall = (n) => crypto.getRandomValues(new Uint8Array(n));

async function schluesselAus(pin, salz, runden) {
  const roh = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: salz, iterations: runden }, roh, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function zu(schluessel, daten) {
  const iv = zufall(12);
  return { iv: b64(iv), d: b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, schluessel, daten)) };
}
const auf = (schluessel, x) => crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(x.iv) }, schluessel, bytes(x.d));

// Jede PIN öffnet denselben Inhaltsschlüssel. Der Inhalt ist nur einmal gespeichert.
// Die Master-PIN öffnet auch den Lebenslauf und dazu die Liste mit allen PINs und Notizen.
async function verschliesse(text, pins, master, liste) {
  const salz = zufall(16);
  const inhaltRoh = zufall(32);
  const inhalt = await crypto.subtle.importKey("raw", inhaltRoh, "AES-GCM", false, ["encrypt"]);
  const m = await schluesselAus(master, salz, RUNDEN);
  const zugaenge = [await zu(m, inhaltRoh)];
  for (const pin of pins) zugaenge.push(await zu(await schluesselAus(pin, salz, RUNDEN), inhaltRoh));
  return {
    v: 2, runden: RUNDEN, salz: b64(salz), zugaenge,
    inhalt: await zu(inhalt, new TextEncoder().encode(text)),
    verwaltung: await zu(m, new TextEncoder().encode(liste))
  };
}

// Gibt { text, liste } zurück oder null, wenn die PIN nicht passt.
// liste ist nur bei der Master-PIN gefüllt, sonst null.
async function oeffne(tresor, pin) {
  const s = await schluesselAus(pin, bytes(tresor.salz), tresor.runden);
  for (const z of tresor.zugaenge) {
    let roh;
    try { roh = await auf(s, z); } catch { continue; }
    const inhalt = await crypto.subtle.importKey("raw", roh, "AES-GCM", false, ["decrypt"]);
    const text = new TextDecoder().decode(await auf(inhalt, tresor.inhalt));
    let liste = null;
    if (tresor.verwaltung) {
      try { liste = new TextDecoder().decode(await auf(s, tresor.verwaltung)); } catch { /* normale PIN */ }
    }
    return { text, liste };
  }
  return null;
}

/* PIN-Formular, wird von lebenslauf.html und lebenslauf-pins.html benutzt. */
async function pinFormular(form, erfolg) {
  const eingabe = form.querySelector("input");
  const knopf = form.querySelector("button");
  const meldung = form.querySelector("[role=status]");
  if (!window.crypto || !crypto.subtle) {
    if (location.protocol === "http:") { location.replace(location.href.replace("http:", "https:")); return; }
    meldung.textContent = "Dieser Browser kann die Seite nicht entschlüsseln. Bitte aktualisiere ihn.";
    return;
  }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pin = eingabe.value.trim();
    if (!pin) { meldung.textContent = "Gib deine PIN ein."; eingabe.focus(); return; }
    knopf.disabled = true;
    meldung.textContent = "PIN wird geprüft.";
    try {
      const antwort = await fetch("/lebenslauf.json", { cache: "no-store" });
      if (!antwort.ok) throw new Error("lebenslauf.json fehlt");
      const tresor = await antwort.json();
      const treffer = await oeffne(tresor, pin);
      // erfolg() darf einen Hinweis zurückgeben, wenn diese PIN hier nicht reicht.
      const hinweis = treffer ? erfolg(treffer, pin, tresor) : "Diese PIN stimmt nicht.";
      if (!hinweis) return;
      meldung.textContent = hinweis;
      eingabe.select();
    } catch (fehler) {
      console.error(fehler);
      meldung.textContent = "Der Lebenslauf konnte nicht geladen werden. Prüfe die Verbindung und versuch es noch einmal.";
    }
    knopf.disabled = false;
  });
}
