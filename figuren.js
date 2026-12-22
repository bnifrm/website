/* Die Kandidaten der Quizshow. Vor jeder Runde wird einer ausgelost, siehe quizshow.js.
   Neuer Kandidat: hier einen Eintrag ergänzen. Es reichen name, haut, haar, frisur und jacke, alles andere ist Zugabe:
     brille, bart               wie bei den Prüfern
     beine, schuhe, aermel      Farben. beine: [hinten, vorn]
     ruecken(z, s)              hinter der Figur, z. B. Umhang oder Schwanz. s: Schwung beim Laufen, -1 bis 1
     koerper(z) / brust(z)      eigener Körper / etwas auf dem normalen Oberkörper. Boden ist y = 0, Oberkörper -90 bis -37
     hinterKopf(z), zusatz(z, stimmung, zu)   hinter und auf dem Gesicht, z. B. Helm oder Hut. Kopfmitte ist 0/0, Augen bei x = -4 und 11
     kopf(z, stimmung, zu)      ganz eigener Kopf statt des Gesichts
     inHand(z, x, y)            Gegenstand in der vorderen Hand
   frisur: kurz, scheitel, pony, lang, bob, dutt, locken, wellen, kranz oder weglassen. */
const KANDIDATEN = (() => {
  const N = "#14163a";
  const pfade = {};
  const P = (d) => (pfade[d] ||= new Path2D(d));
  const f = (z, d, farbe) => z.form(P(d), farbe);
  const l = (z, d, farbe, dicke) => z.linie(P(d), farbe, dicke);

  // Augen und Mund für eigene Köpfe. x, y: Mitte zwischen den Augen
  function gesicht(z, stimmung, zu, { x = 3.5, y = 0, weit = 7.5, mund = 11, farbe = N, auge = 1, rot = "#8c2f3f", brauen = farbe } = {}) {
    [-1, 1].forEach((s) => {
      const ax = x + s * weit;
      if (stimmung === "froh") l2(z, farbe, 2.2, ax - 3.4, y + 1.6, ax, y - 2.4, ax + 3.4, y + 1.6);
      else if (zu) z.strich(farbe, 1.9, ax - 2.8, y + 0.5, ax + 2.8, y + 0.5);
      else { z.oval(ax, y, 2.5 * auge, 3.2 * auge, farbe); z.oval(ax + 0.9 * auge, y - 1.2 * auge, 0.9 * auge, 0.9 * auge, "#ffffff"); }
      if (stimmung === "traurig" && brauen) z.strich(brauen, 1.9, ax - 3.4 * s, y - 8.5, ax + 3.4 * s, y - 5.8);
    });
    if (mund === null) return;
    if (stimmung === "froh") f(z, `M${x - 6} ${mund - 2.5}Q${x} ${mund + 9} ${x + 6} ${mund - 2.5}Z`, rot);
    else if (stimmung === "traurig") z.oval(x, mund + 1, 4, 3.4, rot);
    else l(z, `M${x - 4.5} ${mund - 0.5}Q${x} ${mund + 3} ${x + 4.5} ${mund - 0.5}`, rot, 2);
  }
  const l2 = (z, farbe, dicke, ax, ay, bx, by, cx, cy) => l(z, `M${ax} ${ay}Q${bx} ${by * 2 - (ay + cy) / 2} ${cx} ${cy}`, farbe, dicke);
  const schnurrbart = (z, farbe, y = 0) => f(z, `M3.5 ${y + 7.5}C7 ${y + 3} 15 ${y + 4} 18 ${y + 10}C13 ${y + 12} 7 ${y + 12} 3.5 ${y + 9.5}C0 ${y + 12}-7 ${y + 12}-11 ${y + 10}C-8 ${y + 4} 0 ${y + 3} 3.5 ${y + 7.5}Z`, farbe);
  const knoepfe = (z, farbe, x = 4) => [-78, -67, -56].forEach((y) => z.oval(x, y, 1.9, 1.9, farbe));
  const umhang = (z, s, farbe, innen) => { f(z, `M-13-90C-24-70-30-40-${34 + s * 5}-10L-${8 + s * 3}-8L12-88Z`, farbe); if (innen) f(z, `M-9-88C-17-66-20-40-${23 + s * 5}-12L-${10 + s * 3}-11L8-86Z`, innen); };
  const schwanz = (z, d, farbe, dicke) => l(z, d, farbe, dicke);
  const stern = (z, x, y, r, farbe) => { let d = ""; for (let i = 0; i < 10; i++) { const w = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.45 : r; d += `${i ? "L" : "M"}${(x + Math.cos(w) * k).toFixed(1)} ${(y + Math.sin(w) * k).toFixed(1)}`; } f(z, d + "Z", farbe); };

  return [
    { name: "Alex", haut: "#f2c9a4", haar: "#6b4327", frisur: "kurz", jacke: "#ffe45c" },
    { name: "Mika", haut: "#8d5b3e", haar: "#2a1d22", frisur: "locken", jacke: "#86efc5" },
    { name: "Robin", haut: "#f7d9bf", haar: "#e0a83e", frisur: "bob", jacke: "#ff9ccf" },
    { name: "Sam", haut: "#c98f63", haar: "#2c2230", frisur: "scheitel", jacke: "#ffffff" },
    { name: "Kim", haut: "#f0cba3", haar: "#23202f", frisur: "pony", jacke: "#ff9a62", brille: true },
    { name: "Toni", haut: "#e9bb93", haar: "#a33b2a", frisur: "dutt", jacke: "#add6ff" },

    /* ---------- Berufe und Abenteuer ---------- */
    {
      name: "Kapitän Klaas", haut: "#e8b48c", haar: "#3a2418", bart: true, jacke: "#a5303f", beine: ["#3a3346", "#4b4459"], schuhe: "#2a2030",
      brust(z) { z.kasten(-9, -89, 20, 51, 6, "#ffffff"); [-82, -72, -62, -52].forEach((y) => z.kasten(-9, y, 20, 5, 0.1, "#d8414f")); z.kasten(-17, -48, 34, 7, 2, "#2a2030"); z.kasten(-2, -49, 9, 9, 2, "#ffcf4d"); },
      zusatz(z) {
        z.strich("#1c1626", 2.4, -19, -7, 19, -5); z.oval(11, 0, 5.6, 6, "#1c1626");
        f(z, "M-28-7C-27-30-12-40 1-40C14-40 28-30 29-7C14-15-12-15-28-7Z", "#1c1626"); l(z, "M-28-7C-12-15 14-15 29-7", "#ffcf4d", 2.6);
        z.oval(1, -26, 5.5, 5, "#ffffff"); z.kasten(-2, -24, 6, 5, 1.5, "#ffffff"); z.oval(-1, -26, 1.4, 1.6, "#1c1626"); z.oval(3, -26, 1.4, 1.6, "#1c1626");
      }
    },
    {
      name: "Astronautin Nova", haut: "#c98f63", haar: "#2a1d22", frisur: "bob", jacke: "#eef2fb", beine: ["#c4cde0", "#e1e7f4"], schuhe: "#8f9bbb",
      ruecken(z) { z.kasten(-31, -90, 20, 46, 7, "#9aa7c7"); z.kasten(-29, -84, 6, 12, 2, "#e8476f"); },
      brust(z) { z.kasten(-8, -76, 22, 17, 4, "#c4cde0"); z.oval(-2, -70, 2.4, 2.4, "#ff4d5e"); z.oval(5, -70, 2.4, 2.4, "#ffd43b"); z.kasten(-4, -65, 14, 3, 1.5, "#3a45ff"); z.kasten(-17, -46, 34, 5, 2, "#9aa7c7"); },
      hinterKopf(z) { z.oval(1, -1, 31, 31, "#eef2fb"); z.oval(2, -1, 26, 26, "#24306b"); },
      zusatz(z) { l(z, "M-20-11C-16-20-9-24-1-25", "rgba(255, 255, 255, 0.75)", 3.4); l(z, "M23 12C20 18 16 21 11 23", "rgba(255, 255, 255, 0.4)", 2.4); z.strich("#9aa7c7", 2.4, -23, -20, -30, -31); z.oval(-30, -32, 3, 3, "#ff4d5e"); }
    },
    {
      name: "Ritter Kunibert", haut: "#f2c9a4", haar: "#8a5a2c", jacke: "#a9b4ca", beine: ["#7d88a2", "#98a3bc"], schuhe: "#5f6a86",
      brust(z) { f(z, "M-14-89L15-89L15-30L1-24L-14-30Z", "#d8414f"); z.kasten(-3, -80, 7, 34, 1, "#ffcf4d"); z.kasten(-10, -70, 21, 7, 1, "#ffcf4d"); },
      hinterKopf(z) { f(z, "M-4-24C-10-48-34-50-42-34C-32-38-22-32-14-20Z", "#d8414f"); },
      zusatz(z) {
        f(z, "M-22 8C-26-36 28-36 24 8L24 19L15 23L15-7C8-12-4-12-9-7L-9 23L-22 19Z", "#a9b4ca");
        f(z, "M-9-8C-3-13 9-13 15-8L22-17C12-26-8-26-17-17Z", "#7d88a2"); [-6, 2, 10].forEach((x) => z.strich("#5f6a86", 1.8, x, -18, x + 1, -13));
        z.oval(-16, -4, 3.2, 3.2, "#5f6a86");
      },
      inHand(z, x, y) { z.strich("#d9e0ee", 5, x + 2, y - 4, x + 19, y - 42); z.strich("#8a5a2c", 4, x - 1, y + 3, x + 2, y - 4); z.strich("#ffcf4d", 4, x - 5, y - 7, x + 9, y - 1); }
    },
    {
      name: "Hexe Walburga", haut: "#b7d38c", haar: "#e0662f", frisur: "lang", jacke: "#5a2f94", beine: ["#2b1a4b", "#3c2766"], schuhe: "#1c1130",
      ruecken(z, s) { umhang(z, s, "#2b1a4b"); },
      brust(z) { stern(z, 3, -68, 7, "#ffd43b"); z.kasten(-17, -48, 34, 6, 2, "#1c1130"); },
      zusatz(z) { z.oval(14, 7, 2, 2, "#7d9c4f"); f(z, "M-18-14C-14-34-16-52-30-60C-4-58 14-40 20-14Z", "#2b1a4b"); z.oval(1, -13, 32, 6.5, "#2b1a4b"); f(z, "M-18-16C-6-12 10-12 20-16L18-24C8-20-8-20-17-24Z", "#f2a93b"); }
    },
    {
      name: "Küchenchef Carlo", haut: "#e9bb93", haar: "#2c2230", jacke: "#f7f8fd", beine: ["#3a3f55", "#4b5170"], schuhe: "#23263a",
      brust(z) { [-3, 8].forEach((x) => [-76, -65, -54].forEach((y) => z.oval(x, y, 1.9, 1.9, "#aab1c8"))); f(z, "M-10-91L13-91L8-82L3-86L-4-80Z", "#d8414f"); },
      zusatz(z) { schnurrbart(z, "#2c2230"); z.oval(-12, -33, 13, 12, "#ffffff"); z.oval(13, -33, 13, 12, "#ffffff"); z.oval(0, -39, 15, 13, "#ffffff"); z.kasten(-18, -32, 37, 21, 4, "#eef1f8"); [-8, 1, 10].forEach((x) => z.strich("#d3d9e8", 1.6, x, -27, x, -15)); },
      inHand(z, x, y) { z.strich("#a8713c", 4, x, y + 4, x + 14, y - 26); z.oval(x + 16, y - 31, 5, 7, "#a8713c", 0.4); }
    },
    {
      name: "Ninja Yuki", haut: "#f0cba3", haar: "#23202f", jacke: "#2f3568", beine: ["#1f2449", "#2a305e"], schuhe: "#14183a",
      ruecken(z) { z.strich("#c4cde0", 4, -26, -96, 18, -44); z.strich("#d8414f", 5, -34, -106, -26, -96); },
      brust(z) { l(z, "M-13-90L6-66M15-90L-6-66", "#191d40", 4); z.kasten(-17, -52, 34, 7, 2, "#d8414f"); },
      kopf(z, stimmung, zu) {
        f(z, "M-20-9L-41-16L-36-6L-44 3L-20-3Z", "#d8414f");
        z.kasten(-7, 10, 14, 20, 6, "#232856"); z.oval(0, 0, 22, 23, "#2f3568"); z.kasten(-15, -7, 34, 14, 7, this.haut);
        gesicht(z, stimmung === "froh" ? "froh" : stimmung, zu, { y: 0, mund: null });
        z.kasten(-22, -16, 44, 8, 3, "#d8414f"); z.kasten(-3, -17, 13, 10, 2, "#c4cde0");
      }
    },
    {
      name: "Cowboy Hank", haut: "#dba57c", haar: "#7a4a2a", jacke: "#5f8fd0", aermel: "#5f8fd0", beine: ["#2c4a82", "#3a5fa3"], schuhe: "#7a4a2a",
      brust(z) { f(z, "M-17-88L-6-90L-3-40L-17-40Z", "#7a4a2a"); f(z, "M17-88L10-90L11-40L17-40Z", "#7a4a2a"); f(z, "M-11-92L14-92L3-76Z", "#d8414f"); stern(z, -10, -68, 5.5, "#ffcf4d"); z.kasten(-17, -45, 34, 6, 2, "#4a2c18"); z.oval(2, -42, 4.5, 3.8, "#ffcf4d"); },
      zusatz(z) { schnurrbart(z, "#7a4a2a"); f(z, "M-15-13C-19-38-8-42-1-35C6-42 20-38 17-13Z", "#a8713c"); f(z, "M-38-20C-28-6 30-6 40-20C34-2-32-2-38-20Z", "#8a5a2c"); z.kasten(-16, -20, 34, 6, 2, "#4a2c18"); }
    },
    {
      name: "Detektivin Dora", haut: "#f7d9bf", haar: "#a33b2a", frisur: "bob", jacke: "#c9a36a", beine: ["#4a3f55", "#5d5169"], schuhe: "#3a2d28",
      koerper(z) { z.kasten(-19, -90, 38, 66, 11, "#c9a36a"); f(z, "M-12-90L-17-72L-3-60L3-84ZM14-90L19-72L8-60L3-84Z", "#b08a52"); z.kasten(-19, -54, 38, 6, 1, "#7d5c33"); z.kasten(0, -56, 9, 10, 2, "#ffcf4d"); knoepfe(z, "#7d5c33", -5); },
      zusatz(z) { f(z, "M-22-8C-26-34 28-34 24-8Z", "#b08a52"); l(z, "M-10-10C-10-22-6-28 1-29C8-28 12-22 12-10M-21-17C-8-21 12-21 23-17", "#8a683a", 1.8); f(z, "M14-12C26-14 34-10 36-5C28-6 20-6 14-7Z", "#8a683a"); f(z, "M-14-12C-26-14-31-9-32-4C-26-6-20-6-14-7Z", "#8a683a"); z.oval(1, -30, 3, 2.4, "#8a683a"); },
      inHand(z, x, y) { z.strich("#4a2c18", 4, x, y, x + 8, y - 13); z.oval(x + 13, y - 22, 10.5, 10.5, "#4a2c18"); z.oval(x + 13, y - 22, 7.8, 7.8, "#cdeaff"); z.oval(x + 10, y - 25, 2.4, 2, "#ffffff"); }
    },
    {
      name: "König Konrad", haut: "#f4cfae", haar: "#e9ebf5", bart: true, jacke: "#6a3fc4", beine: ["#4a2c8c", "#5b38a6"], schuhe: "#ffcf4d",
      ruecken(z, s) { umhang(z, s, "#c22f43", "#8c1f31"); },
      brust(z) { knoepfe(z, "#ffcf4d"); f(z, "M-17-91L19-91L16-78C8-73-8-73-15-78Z", "#ffffff"); [[-8, -84], [1, -80], [10, -84]].forEach(([x, y]) => z.oval(x, y, 1.6, 2.4, N)); z.kasten(-17, -48, 34, 6, 2, "#ffcf4d"); },
      zusatz(z) { f(z, "M-18-12L-23-37L-11-26L1-42L13-26L25-37L20-12Z", "#ffcf4d"); z.kasten(-18, -17, 38, 6, 2, "#f0ab0c"); [[-23, -38], [1, -43], [25, -38]].forEach(([x, y]) => z.oval(x, y, 3, 3, "#ffe89a")); z.oval(1, -23, 3.4, 4, "#d8414f"); z.oval(-10, -21, 2.2, 2.6, "#3db6ff"); z.oval(12, -21, 2.2, 2.6, "#3db6ff"); }
    },
    {
      name: "Superheldin Volta", haut: "#8d5b3e", haar: "#22152c", frisur: "lang", jacke: "#12a5a0", beine: ["#0d6f78", "#0f8790"], schuhe: "#ffcf4d",
      ruecken(z, s) { umhang(z, s, "#ff7a3d", "#d95a22"); },
      brust(z) { f(z, "M3-84L-9-64L0-64L-4-48L13-70L4-70L9-84Z", "#ffe45c"); z.kasten(-17, -46, 34, 6, 2, "#ffcf4d"); },
      zusatz(z, stimmung, zu) { f(z, "M-15-6C-8-11 0-8 3.5-4.5C7-8 17-11 21-6C21 4 13 7 8.5 3.5C6 1.5 1 1.5-1.5 3.5C-6 7-14 4-15-6Z", "#ff7a3d"); gesicht(z, stimmung, zu, { mund: null, farbe: "#ffffff", auge: 0.9, brauen: null }); }
    },
    {
      name: "Wikinger Björn", haut: "#f2c9a4", haar: "#d97a2b", bart: true, jacke: "#7a5638", beine: ["#4a4a63", "#5c5c7a"], schuhe: "#4a2c18",
      brust(z) { f(z, "M-18-91L20-91L22-76L14-80L8-72L1-79L-6-72L-12-80L-20-76Z", "#d8c3a0"); z.kasten(-17, -50, 34, 7, 2, "#4a2c18"); z.oval(2, -46, 5, 4.5, "#c4cde0"); },
      zusatz(z) { l(z, "M-3 26L-5 42M10 26L12 42", "#d97a2b", 6); z.oval(-5, 43, 3.4, 3.4, "#ffcf4d"); z.oval(12, 43, 3.4, 3.4, "#ffcf4d"); f(z, "M-18-16C-32-18-40-30-37-46C-30-34-22-32-13-30Z", "#f4ead2"); f(z, "M20-16C34-18 42-30 39-46C32-34 24-32 15-30Z", "#f4ead2"); f(z, "M-22-7C-26-38 28-38 24-7Z", "#8f9bbb"); z.kasten(-23, -13, 48, 8, 3, "#5f6a86"); z.kasten(-2, -36, 7, 25, 2, "#5f6a86"); }
    },
    {
      name: "Bauleiter Bodo", haut: "#e9bb93", haar: "#5a3a24", frisur: "kurz", jacke: "#ff7f2a", aermel: "#3f5f9c", beine: ["#2f4775", "#3f5f9c"], schuhe: "#7a4a2a",
      brust(z) { z.kasten(-17, -60, 34, 6, 0.1, "#f4ffb0"); z.kasten(-11, -90, 5, 53, 0.1, "#f4ffb0"); z.kasten(9, -90, 5, 53, 0.1, "#f4ffb0"); },
      zusatz(z) { f(z, "M-22-10C-26-38 28-38 24-10Z", "#ffd43b"); z.kasten(-5, -36, 12, 26, 4, "#ffe680"); f(z, "M-24-11C-10-16 20-16 37-9C34-5 28-5 22-6C10-9-12-9-23-6Z", "#f0b81c"); }
    },
    {
      name: "Punkerin Zora", haut: "#f7d9bf", haar: "#ff3f9c", jacke: "#2b2b40", beine: ["#3d2b4f", "#54396b"], schuhe: "#1c1626",
      brust(z) { f(z, "M-7-90L13-90L6-40L-2-40Z", "#e9ebf5"); stern(z, 3, -68, 5.5, "#ff3f9c"); [-84, -76, -68].forEach((y) => { z.oval(-13, y, 1.6, 1.6, "#c4cde0"); z.oval(15, y, 1.6, 1.6, "#c4cde0"); }); },
      hinterKopf(z) { f(z, "M-20 4L-34-8L-24-12L-34-28L-20-25L-24-44L-9-34L-5-54L6-36L17-50L16-26L22-14L6-8Z", "#ff3f9c"); },
      zusatz(z) { f(z, "M-20 0C-24-24-12-24-6-20L-10-12L-14-2Z", "#4a3550"); f(z, "M-7-21L-3-46L6-30L15-42L12-17C6-14-2-14-7-21Z", "#ff6bb5"); z.oval(5, 6, 1.3, 1.3, "#c4cde0"); z.oval(-19, 9, 2, 2, "#ffcf4d"); }
    },
    {
      name: "DJ Luna", haut: "#b37a52", haar: "#4b2ca0", frisur: "locken", jacke: "#ff4fa3", beine: ["#2b2b52", "#3b3b70"], schuhe: "#5cf2e3",
      brust(z) { [[-10, 10], [-4, 18], [2, 26], [8, 15]].forEach(([x, h], i) => z.kasten(x, -52 - h, 4.4, h, 1, ["#5cf2e3", "#ffe45c", "#5cf2e3", "#ffe45c"][i])); },
      zusatz(z) { z.kasten(-13, -6, 15, 11, 4, "#1c1b3a"); z.kasten(5, -6, 15, 11, 4, "#1c1b3a"); z.strich("#1c1b3a", 2.4, 1, -2, 6, -2); z.strich("#5cf2e3", 2, -10, -3, -5, 2); z.strich("#5cf2e3", 2, 8, -3, 13, 2); l(z, "M-21-2C-24-42 26-42 23-2", "#e9ebf5", 5); z.kasten(-28, -9, 11, 20, 5, "#5cf2e3"); z.kasten(19, -9, 11, 20, 5, "#5cf2e3"); }
    },
    {
      name: "Opa Heinz", haut: "#f6d3b3", haar: "#eef0f8", frisur: "kranz", jacke: "#8a6a4c", brille: true, beine: ["#5a6078", "#6f7691"], schuhe: "#4a3a30",
      brust(z) { f(z, "M-8-90L14-90L3-66Z", "#dfe6f5"); f(z, "M0-86L6-86L5-72L3-68L1-72Z", "#d8414f"); knoepfe(z, "#5d4530", 3); },
      zusatz(z) { schnurrbart(z, "#eef0f8"); },
      inHand(z, x, y) { l(z, `M${x + 2} ${y}L${x + 4} -1M${x + 2} ${y}C${x + 1} ${y - 11} ${x + 14} ${y - 11} ${x + 13} ${y - 3}`, "#6b4327", 4); }
    },
    {
      name: "Clown Pippo", haut: "#fff1e4", haar: "#3db6ff", jacke: "#ffd43b", beine: ["#d8414f", "#f0606c"], schuhe: "#d8414f",
      brust(z) { [[-8, -80, "#3db6ff"], [8, -72, "#ff5a5a"], [-6, -60, "#3fc97f"], [9, -52, "#3db6ff"]].forEach(([x, y, c]) => z.oval(x, y, 4, 4, c)); [-14, -5, 5, 15].forEach((x) => z.oval(x, -89, 7, 5, "#ffffff")); },
      hinterKopf(z) { [[-21, -8, 13], [-25, 5, 11], [-15, -20, 11], [23, -8, 13], [27, 5, 11], [17, -20, 11]].forEach(([x, y, r], i) => z.oval(x, y, r, r, i % 3 === 2 ? "#6fcbff" : "#3db6ff")); },
      zusatz(z) { z.oval(3.5, 13, 11, 6, "#ffffff"); l(z, "M-4 11C0 18 8 18 12 11", "#d8414f", 3); z.oval(4, 5, 5.5, 5.5, "#ff3b3b"); z.oval(2.4, 3.2, 1.6, 1.6, "#ffb3b3"); f(z, "M-10-20L2-44L13-20Z", "#ff5a5a"); z.oval(2, -45, 4, 4, "#ffd43b"); [[-1, -26], [6, -24], [3, -33]].forEach(([x, y]) => z.oval(x, y, 1.8, 1.8, "#ffd43b")); }
    },
    {
      name: "Taucherin Coralie", haut: "#e8b890", haar: "#c9683a", frisur: "bob", jacke: "#1f3f78", beine: ["#17305c", "#1f3f78"], schuhe: "#ffb703",
      ruecken(z) { z.kasten(-31, -94, 15, 52, 7, "#ffd43b"); z.kasten(-28, -100, 9, 8, 2, "#8f9bbb"); },
      brust(z) { f(z, "M-17-74L17-62L17-54L-17-66Z", "#21c7c1"); l(z, "M3-90L3-40", "#17305c", 2); },
      zusatz(z, stimmung, zu) { l(z, "M-14 12C-26 10-27 0-26-14L-26-36", "#ff7a3d", 5); z.strich("#1c2a4a", 4, -20, -3, -12, -3); z.kasten(-13, -10, 34, 19, 8, "#1c2a4a"); z.kasten(-10, -7, 28, 13, 6, "#bfefff"); gesicht(z, stimmung, zu, { y: 0, mund: null, brauen: null }); z.strich("rgba(255, 255, 255, 0.9)", 2, -6, -4, -2, -6); }
    },
    {
      name: "Weihnachtself Jingle", haut: "#f7d9bf", haar: "#e0a83e", frisur: "pony", jacke: "#2fa35c", beine: ["#ffffff", "#e23b4e"], schuhe: "#2fa35c",
      brust(z) { f(z, "M-19-90L21-90L15-78L9-84L3-76L-3-84L-9-76L-14-84Z", "#e23b4e"); z.kasten(-17, -50, 34, 7, 2, "#1c1626"); z.kasten(-2, -52, 10, 11, 2, "#ffcf4d"); },
      hinterKopf(z) { f(z, "M-14-4L-36-14L-24 9Z", this.haut); f(z, "M16-4L38-14L26 9Z", this.haut); },
      zusatz(z) { f(z, "M-22-10C-22-34-4-46-30-54C6-58 26-34 24-10Z", "#2fa35c"); z.kasten(-24, -17, 50, 9, 4, "#ffffff"); z.oval(-31, -53, 5, 5, "#ffcf4d"); z.oval(-31, -51, 1.4, 1.4, "#8a5a10"); z.oval(-9, 7, 3.4, 2.2, "#ffb0a8"); z.oval(16, 7, 3.4, 2.2, "#ffb0a8"); }
    },

    /* ---------- Tiere und Fabelwesen ---------- */
    {
      name: "Katze Minka", haut: "#f2a65a", haar: "#d98235", jacke: "#5b6ff0", beine: ["#d98235", "#f2a65a"], schuhe: "#ffffff",
      ruecken(z, s) { schwanz(z, `M-12-44C-34-40-${40 + s * 5}-58-${34 + s * 7}-82`, "#d98235", 8); schwanz(z, `M-${36 + s * 6}-72L-${34 + s * 7}-82`, "#ffffff", 8); },
      brust(z) { z.kasten(-15, -91, 32, 6, 3, "#e23b4e"); z.oval(4, -83, 4.4, 4.4, "#ffcf4d"); z.strich("#8a5a10", 1.4, 4, -82, 4, -79); },
      kopf(z, stimmung, zu) {
        f(z, "M-20-6L-22-36L-3-19Z", "#f2a65a"); f(z, "M22-6L24-36L5-19Z", "#f2a65a"); f(z, "M-17-12L-18.5-28L-8-18Z", "#ffc9c0"); f(z, "M19-12L20.5-28L10-18Z", "#ffc9c0");
        z.oval(1, 0, 24, 21, "#f2a65a"); [[-3, -20, -3, -12], [2, -21, 2, -11], [7, -20, 7, -12], [-22, 1, -15, 2], [24, 1, 18, 2]].forEach((p) => z.strich("#c96f26", 2.4, ...p));
        z.oval(4, 9, 12, 8.5, "#fff1e0");
        gesicht(z, stimmung, zu, { x: 4, y: -2, weit: 9, mund: 12, farbe: "#1f3a2c", auge: 1.25 });
        f(z, "M1 4L7 4L4 8Z", "#e8708a"); [[-8, 8, -24, 5], [-8, 11, -23, 13], [16, 8, 32, 5], [16, 11, 31, 13]].forEach((p) => z.strich("#ffffff", 1.3, ...p));
      }
    },
    {
      name: "Hund Bello", haut: "#e3b27a", haar: "#8a5a33", jacke: "#3fa37a", beine: ["#c99559", "#e3b27a"], schuhe: "#fff3e2",
      ruecken(z, s) { schwanz(z, `M-13-46C-26-50-34-${62 + s * 8}-32-${76 + s * 8}`, "#c99559", 8); },
      brust(z) { z.kasten(-15, -91, 32, 7, 3, "#3a45ff"); z.oval(4, -83, 4.6, 4.6, "#ffcf4d"); },
      kopf(z, stimmung, zu) {
        z.oval(1, -1, 22, 21, "#e3b27a"); f(z, "M-3-22C4-24 12-22 17-12C10-6 2-8-3-14Z", "#fff3e2");
        z.oval(-20, 3, 8, 18, "#8a5a33", 0.22); z.oval(23, 3, 7, 17, "#8a5a33", -0.22);
        z.oval(6, 9, 13, 10, "#fff3e2");
        if (stimmung === "froh") z.oval(7, 20, 4.5, 7, "#ff8296");
        gesicht(z, stimmung, zu, { x: 5, y: -4, weit: 8.5, mund: 13, auge: 1.15, rot: "#7a3b2e" });
        z.oval(6, 4, 5, 3.8, "#2a2030"); z.oval(4.6, 2.8, 1.4, 1, "#8d869a");
      }
    },
    {
      name: "Panda Bao", haut: "#2a2b3c", haar: "#2a2b3c", jacke: "#ffffff", aermel: "#33344a", beine: ["#22232f", "#2f3044"], schuhe: "#22232f",
      koerper(z) { z.kasten(-19, -90, 38, 56, 17, "#ffffff"); z.kasten(-18, -91, 36, 16, 8, "#2f3044"); f(z, "M-6-60C-6-50 12-50 12-60Z", "#e6e9f3"); },
      inHand(z, x, y) { z.strich("#6cbf5a", 5, x - 2, y + 8, x + 8, y - 26); z.oval(x + 13, y - 24, 7, 3, "#4a9c3e", -0.5); z.oval(x + 1, y - 20, 7, 3, "#4a9c3e", 0.5); },
      kopf(z, stimmung, zu) {
        z.oval(-17, -18, 9, 9, "#2a2b3c"); z.oval(19, -18, 9, 9, "#2a2b3c"); z.oval(1, 0, 25, 22, "#ffffff");
        z.oval(-7, -1, 7.5, 8.5, "#2a2b3c", 0.5); z.oval(14, -1, 7.5, 8.5, "#2a2b3c", -0.5);
        gesicht(z, stimmung, zu, { x: 3.5, y: -1, weit: 10, mund: 13, farbe: stimmung === "froh" || zu ? "#ffffff" : "#ffffff", auge: 0.95, brauen: null });
        z.oval(3.5, 7, 4.2, 3, "#2a2b3c");
      }
    },
    {
      name: "Pinguin Pit", haut: "#262b45", haar: "#262b45", jacke: "#262b45", beine: ["#e08a1e", "#f5a53a"], schuhe: "#f5a53a",
      koerper(z) { z.kasten(-22, -92, 44, 66, 21, "#262b45"); z.oval(4, -58, 15, 28, "#ffffff"); f(z, "M3-84L-8-90L-8-78ZM3-84L14-90L14-78Z", "#e23b4e"); z.oval(3, -84, 2.6, 2.6, "#b32236"); },
      kopf(z, stimmung, zu) {
        z.oval(0, 0, 22, 23, "#262b45"); z.oval(-3, 2, 9, 12, "#ffffff"); z.oval(11, 2, 9, 12, "#ffffff"); z.oval(4, 9, 14, 9, "#ffffff");
        gesicht(z, stimmung, zu, { x: 4, y: -1, weit: 7, mund: null, auge: 1.05 });
        if (stimmung === "froh" || stimmung === "traurig") f(z, "M-2 8L17 9L6 17Z", "#c96f12"); f(z, "M-3 5C2 1 10 1 21 8C12 11 3 11-3 9Z", "#f5a53a");
      }
    },
    {
      name: "Frosch Fridolin", haut: "#6cc25a", haar: "#6cc25a", jacke: "#ffd43b", beine: ["#4fa542", "#6cc25a"], schuhe: "#e8476f",
      brust(z) { l(z, "M3-90L3-38", "#e0b11c", 2); knoepfe(z, "#a87d0a", 8); f(z, "M-15-91L20-91L13-82L-9-82Z", "#f0c22a"); },
      kopf(z, stimmung, zu) {
        z.oval(-10, -17, 10, 10, "#6cc25a"); z.oval(15, -17, 10, 10, "#6cc25a"); z.oval(2, 1, 27, 19, "#6cc25a"); z.oval(3, 9, 20, 9, "#a5dd8c");
        [-9, 16].forEach((x) => { if (zu) z.strich("#2f6b28", 2.4, x - 6, -17, x + 6, -17); else { z.oval(x, -18, 7, 7, "#ffffff"); z.oval(x + 1.5, -17.5, 3.2, 4, N); } });
        if (stimmung === "froh") { f(z, "M-17 4C-8 22 16 22 24 4C10 9-4 9-17 4Z", "#8c2f3f"); z.oval(5, 14, 7, 3.4, "#ff8296"); } else l(z, stimmung === "traurig" ? "M-13 11C-4 3 12 3 20 11" : "M-16 5C-6 13 14 13 23 5", "#2f6b28", 2.4);
        z.oval(0, 0, 1.2, 1.2, "#2f6b28"); z.oval(7, 0, 1.2, 1.2, "#2f6b28");
      }
    },
    {
      name: "Fuchs Finja", haut: "#ee7b34", haar: "#ee7b34", jacke: "#2f7f8c", beine: ["#3a2a30", "#4b3840"], schuhe: "#2a1e24",
      ruecken(z, s) { f(z, `M-10-44C-28-34-52-40-${54 + s * 4}-68C-${52 + s * 4}-84-40-88-34-78C-28-66-22-62-10-58Z`, "#ee7b34"); f(z, `M-${54 + s * 4}-66C-${54 + s * 4}-84-40-90-34-78C-38-74-46-70-${54 + s * 4}-66Z`, "#ffffff"); },
      brust(z) { f(z, "M-17-91L20-91L16-80C6-75-6-75-13-80Z", "#ffcf4d"); f(z, "M8-80L16-78L13-58L6-60Z", "#f0ab0c"); },
      kopf(z, stimmung, zu) {
        f(z, "M-19-5L-25-40L-2-20Z", "#ee7b34"); f(z, "M21-5L27-40L6-20Z", "#ee7b34"); f(z, "M-19-14L-22-32L-9-20Z", "#3a2a30"); f(z, "M21-14L24-32L12-20Z", "#3a2a30");
        f(z, "M-24-4C-22-24 24-24 26-4C24 10 14 16 4 23C-6 16-22 10-24-4Z", "#ee7b34"); f(z, "M-24-2C-16 0-6 2 4 23C-8 18-22 12-24-2Z", "#ffffff"); f(z, "M26-2C18 0 12 2 4 23C16 18 24 12 26-2Z", "#ffffff");
        gesicht(z, stimmung, zu, { x: 3, y: -3, weit: 9, mund: null, auge: 1.1 }); z.oval(4, 20, 4.4, 3.6, "#2a1e24");
        if (stimmung === "froh") l(z, "M-5 14C-2 19 1 19 4 17M4 17C7 19 11 19 13 14", "#2a1e24", 1.8);
      }
    },
    {
      name: "Einhorn Glitzi", haut: "#fbf7ff", haar: "#ff8fd0", jacke: "#c9a5ff", beine: ["#ded5ee", "#fbf7ff"], schuhe: "#ff8fd0",
      ruecken(z, s) { ["#ff8fd0", "#ffd76a", "#7ee0c4", "#86b8ff"].forEach((c, i) => schwanz(z, `M-12-${50 - i * 3}C-30-${54 - i * 3}-${36 + s * 4 - i * 2}-40-${34 + s * 6 - i * 3}-${16 + i * 2}`, c, 6)); },
      brust(z) { stern(z, 3, -66, 9, "#ffd76a"); },
      hinterKopf(z) { [["#ff8fd0", -20, -14, 12], ["#ffd76a", -25, -2, 11], ["#7ee0c4", -26, 11, 11], ["#86b8ff", -23, 24, 10]].forEach(([c, x, y, r]) => z.oval(x, y, r, r, c)); },
      kopf(z, stimmung, zu) {
        f(z, "M-13-14L-12-33L-1-20Z", "#fbf7ff"); f(z, "M-10-17L-10-27L-4-20Z", "#ffc2e4"); f(z, "M4-19L15-52L16-17Z", "#ffcf4d"); [[6, -26, 15, -23], [9, -34, 16, -31], [12, -42, 16, -40]].forEach((p) => z.strich("#e09c1c", 1.8, ...p));
        z.oval(1, -2, 21, 20, "#fbf7ff"); z.oval(10, 11, 15, 12, "#ffe3f3"); [[-4, -21, 9, "#ff8fd0"], [5, -19, 7, "#ffd76a"]].forEach(([x, y, r, c]) => z.oval(x, y, r, r * 0.8, c));
        gesicht(z, stimmung, zu, { x: 4, y: -3, weit: 7.5, mund: 16, auge: 1.25 }); z.oval(6, 8, 1.6, 2, "#d98bb5"); z.oval(15, 8, 1.6, 2, "#d98bb5");
        z.oval(-10, 6, 3.4, 2.2, "#ffb3d9");
      }
    },
    {
      name: "Dino Rudi", haut: "#4bb58c", haar: "#4bb58c", jacke: "#ff8f5a", beine: ["#348a69", "#4bb58c"], schuhe: "#ffffff",
      ruecken(z, s) { f(z, `M-6-52C-26-46-34-24-${58 + s * 4}-14C-44-6-18-10-2-36Z`, "#4bb58c"); [[-22, -45], [-32, -33], [-43, -22]].forEach(([x, y]) => f(z, `M${x - 6} ${y + 5}L${x - 7} ${y - 9}L${x + 6} ${y - 3}Z`, "#ffd43b")); },
      brust(z) { [-82, -70, -58, -46].forEach((y) => z.kasten(-17, y, 34, 5, 0.1, "#ffffff")); },
      kopf(z, stimmung, zu) {
        [[-17, 8, 10], [-20, -6, 11], [-13, -19, 11], [0, -26, 10]].forEach(([x, y, r]) => f(z, `M${x - r * 0.3} ${y + r * 0.8}L${x - r * 1.1} ${y - r * 0.8}L${x + r * 0.7} ${y - r * 0.5}Z`, "#ffd43b"));
        z.kasten(-8, 8, 16, 22, 7, "#3fa07a"); z.oval(0, -3, 20, 20, "#4bb58c"); f(z, "M2-13C16-16 34-10 35 2C36 13 20 17 2 16Z", "#4bb58c"); f(z, "M0 11C12 14 26 13 34 6C33 15 18 20 2 18Z", "#a9e3c6");
        z.oval(28, -5, 1.8, 1.4, "#24604a");
        gesicht(z, stimmung, zu, { x: 6, y: -7, weit: 6.5, mund: null, auge: 1.3 });
        l(z, stimmung === "traurig" ? "M8 11C16 6 26 6 31 9" : "M4 6C14 12 26 10 33 4", "#24604a", 2.2); if (stimmung === "froh") [12, 19, 26].forEach((x) => f(z, `M${x - 2.6} 8.5L${x + 2.6} 8.5L${x} 13Z`, "#ffffff"));
      }
    },

    /* ---------- Ganz andere Typen ---------- */
    {
      name: "Roboter R-10", haut: "#8794b5", haar: "#8794b5", jacke: "#b9c5de", beine: ["#6b789a", "#8794b5"], schuhe: "#4f5b7d",
      koerper(z) { z.kasten(-19, -90, 38, 53, 6, "#b9c5de"); z.kasten(-12, -82, 26, 19, 4, "#232a52"); z.oval(-5, -73, 3, 3, "#ff4d5e"); z.oval(3, -73, 3, 3, "#ffd43b"); z.oval(11, -73, 3, 3, "#4fe3a3"); z.kasten(-12, -57, 26, 4, 2, "#8794b5"); z.kasten(-12, -50, 26, 4, 2, "#8794b5"); },
      kopf(z, stimmung, zu) {
        z.strich("#6b789a", 3, 0, -22, 0, -36); z.oval(0, -38, 5, 5, "#ff4d5e"); z.oval(-1.4, -39.5, 1.6, 1.6, "#ffc2c8"); z.kasten(-5, 14, 11, 14, 2, "#6b789a");
        z.kasten(-27, -7, 9, 15, 3, "#6b789a"); z.kasten(20, -7, 9, 15, 3, "#6b789a"); z.kasten(-23, -23, 48, 42, 10, "#b9c5de"); z.kasten(-17, -16, 38, 29, 7, "#161b3d");
        gesicht(z, stimmung, zu, { x: 3, y: -4, weit: 8.5, mund: 6, farbe: "#5cf2e3", rot: "#5cf2e3", auge: 1.35 });
      }
    },
    {
      name: "Alien Zorp", haut: "#9be36b", haar: "#9be36b", jacke: "#6a3fc4", beine: ["#4a2c8c", "#5b38a6"], schuhe: "#c9ff9e",
      brust(z) { f(z, "M-17-90L19-90L3-64Z", "#c22fb0"); z.oval(3, -74, 5, 5, "#ffe45c"); z.kasten(-17, -47, 34, 6, 2, "#c22fb0"); },
      kopf(z, stimmung, zu) {
        l(z, "M-8-26C-12-38-20-40-22-46M10-26C14-38 22-40 24-46", "#7cc44f", 3.4); z.oval(-22, -47, 4.4, 4.4, "#ffe45c"); z.oval(24, -47, 4.4, 4.4, "#ffe45c"); z.kasten(-5, 14, 11, 16, 5, "#7cc44f");
        f(z, "M1 27C-12 25-28 4-28-10C-28-28-14-34 1-34C16-34 30-28 30-10C30 4 14 25 1 27Z", "#9be36b");
        if (zu) { z.strich("#1b2440", 3, -17, -5, -5, 0); z.strich("#1b2440", 3, 21, -5, 9, 0); } else { z.oval(-10, -4, 6.4, 10.5, "#1b2440", -0.6); z.oval(14, -4, 6.4, 10.5, "#1b2440", 0.6); z.oval(-11, -9, 2.2, 2.8, "#ffffff"); z.oval(13, -9, 2.2, 2.8, "#ffffff"); }
        if (stimmung === "froh") f(z, "M-5 13Q2 23 9 13Z", "#3f6b22"); else if (stimmung === "traurig") z.oval(2, 16, 3.6, 3.6, "#3f6b22"); else z.strich("#3f6b22", 2, -2, 15, 6, 15);
        z.oval(-2, -26, 2.6, 2, "#7cc44f"); z.oval(6, -28, 1.8, 1.4, "#7cc44f");
      }
    },
    {
      name: "Schneemann Flocke", haut: "#7a5638", haar: "#ffffff", jacke: "#7a5638", beine: ["#e3ebfa", "#f7faff"], schuhe: "#2a2f45",
      koerper(z) { z.oval(0, -60, 23, 27, "#f7faff"); z.oval(-6, -52, 14, 16, "#e8effc"); [-66, -55, -44].forEach((y) => z.oval(8, y, 2.4, 2.4, "#2a2f45")); z.kasten(-17, -93, 36, 10, 5, "#e23b4e"); f(z, "M-12-86L-3-86L-6-60L-15-62Z", "#c22f43"); },
      kopf(z, stimmung, zu) {
        z.oval(1, 0, 23, 22, "#f7faff"); gesicht(z, stimmung, zu, { x: 5, y: -4, weit: 8, mund: null, auge: 1.2 }); f(z, "M4-1L32 5L4 7Z", "#f28a2e");
        const m = stimmung === "traurig" ? [[-4, 16], [1, 13], [7, 12], [13, 14]] : [[-5, 10], [-1, 14], [5, 16], [11, 14]]; m.forEach(([x, y]) => z.oval(x, y, 1.8, 1.8, "#2a2f45"));
        z.oval(1, -18, 27, 5, "#23263a"); z.kasten(-15, -46, 33, 29, 4, "#23263a"); z.kasten(-15, -26, 33, 6, 0.1, "#e23b4e");
      }
    },
    {
      name: "Kürbiskopf Kurt", haut: "#5a8f4a", haar: "#f08a24", jacke: "#33254f", beine: ["#241a3a", "#33254f"], schuhe: "#f08a24",
      ruecken(z, s) { umhang(z, s, "#1f1633", "#5a2f94"); }, brust(z) { knoepfe(z, "#f08a24"); },
      kopf(z, stimmung, zu) {
        l(z, "M2-20C2-30 6-33 11-34", "#5a8f4a", 6); z.oval(-14, 0, 13, 19, "#e07a18"); z.oval(17, 0, 13, 19, "#e07a18"); z.oval(-6, 0, 13, 21, "#f08a24"); z.oval(9, 0, 13, 21, "#f08a24"); z.oval(2, 0, 9, 22, "#f79a38");
        const g = "#ffe680"; if (zu) { z.strich("#8c3f08", 2.6, -12, -3, -3, -3); z.strich("#8c3f08", 2.6, 8, -3, 17, -3); } else { f(z, "M-13 1L-7-10L-1 1Z", g); f(z, "M7 1L13-10L19 1Z", g); }
        f(z, "M1 6L4 1L7 6Z", g); f(z, stimmung === "traurig" ? "M-10 17C-4 7 12 7 18 17L13 15L9 11L4 14L-1 11L-5 15Z" : "M-13 7L-7 9L-4 13L1 10L6 13L11 10L14 9L20 7C16 21-8 21-13 7Z", g);
      }
    },
    {
      name: "Mumie Tutti", haut: "#e9dcc0", haar: "#e9dcc0", jacke: "#e9dcc0", beine: ["#c9b994", "#dfd0ae"], schuhe: "#e9dcc0",
      ruecken(z, s) { schwanz(z, `M-12-60C-26-58-30-46-${40 + s * 6}-50`, "#dfd0ae", 6); },
      brust(z) { [[-17, -80, 17, -84], [-17, -70, 17, -66], [-17, -58, 17, -62], [-17, -47, 17, -44]].forEach((p) => z.strich("#b8a67c", 2, ...p)); },
      kopf(z, stimmung, zu) {
        z.kasten(-7, 10, 14, 20, 6, "#c9b994"); z.oval(1, 0, 21, 23, "#e9dcc0"); z.kasten(-15, -7, 34, 14, 6, "#3a2f2a");
        [-1, 1].forEach((s) => { const x = 3.5 + s * 8; if (zu) z.strich("#ffe45c", 2, x - 3, 0, x + 3, 0); else { z.oval(x, 0, 4.4, 4.8, "#ffe45c"); z.oval(x + 0.8, 0.2, 1.8, 2.4, "#3a2f2a"); } });
        [[-19, -12, 21, -16], [-13, -20, 16, -19], [-19, 11, 21, 9], [-14, 18, 17, 17]].forEach((p) => z.strich("#b8a67c", 2, ...p)); f(z, "M8-9L20-13L21-5L12-3Z", "#dfd0ae");
        if (stimmung === "froh") l(z, "M-2 12C1 16 7 16 10 12", "#3a2f2a", 2.2); if (stimmung === "traurig") z.oval(4, 14, 3.4, 2.6, "#3a2f2a");
        f(z, "M-18 8C-26 12-28 20-24 28L-19 26C-22 20-20 16-14 14Z", "#dfd0ae");
      }
    },
    {
      name: "Kaktus Spike", haut: "#4f9e58", haar: "#4f9e58", jacke: "#4f9e58", beine: ["#a8562f", "#c56a3d"], schuhe: "#8c4423",
      koerper(z) { z.kasten(-17, -92, 34, 48, 14, "#4f9e58"); [-8, 1, 10].forEach((x) => z.strich("#3d8246", 2, x, -86, x, -56)); f(z, "M-22-56L22-56L17-34L-17-34Z", "#c56a3d"); z.kasten(-24, -60, 48, 8, 3, "#d97e4e"); },
      kopf(z, stimmung, zu) {
        z.kasten(-22, -30, 45, 60, 21, "#4f9e58"); [-12, 1, 14].forEach((x) => z.strich("#3d8246", 2, x, -24, x, -13)); [-12, 14].forEach((x) => z.strich("#3d8246", 2, x, 18, x, 25));
        [[-22, -16, -28, -19], [-22, 2, -29, 2], [-22, 16, -28, 19], [23, -16, 29, -19], [23, 2, 30, 2], [23, 16, 29, 19], [-8, -28, -11, -34], [14, -27, 18, -33]].forEach((p) => z.strich("#e9f5d8", 1.8, ...p));
        [[-6, -36], [6, -36], [0, -42], [-3, -30], [4, -30]].forEach(([x, y]) => z.oval(x, y, 5.5, 5.5, "#ff6fa8")); z.oval(0, -35, 4, 4, "#ffd43b");
        gesicht(z, stimmung, zu, { x: 4, y: -2, mund: 11, auge: 1.2, rot: "#24502c" });
      }
    },
    {
      name: "Aktenordner Otto", haut: "#f2c9a4", haar: "#3a45ff", jacke: "#ffffff", beine: ["#3a3f55", "#4b5170"], schuhe: "#23263a",
      brust(z) { f(z, "M-8-91L-14-84L-1-70L3-86ZM14-91L20-84L7-70L3-86Z", "#dfe4f2"); f(z, "M0-86L6-86L8-58L3-50L-2-58Z", "#e8476f"); z.kasten(9, -72, 7, 9, 1, "#dfe4f2"); z.strich("#3a45ff", 1.8, 11, -78, 11, -68); },
      kopf(z, stimmung, zu) {
        z.kasten(-5, 14, 11, 16, 4, "#dba57c"); z.kasten(18, -30, 10, 54, 1, "#ffffff"); [-22, -12, -2, 8, 18].forEach((y) => z.strich("#c4cbe0", 1, 19, y, 27, y)); z.kasten(-22, -33, 44, 60, 4, "#2f38d8"); z.kasten(-22, -33, 40, 60, 4, "#3a45ff");
        z.kasten(-16, -14, 32, 32, 3, "#ffffff"); z.kasten(-16, -14, 32, 6, 1, "#ffd43b"); z.oval(0, -24, 5, 5, "#c4cbe0"); z.oval(0, -24, 2.8, 2.8, "#1f269c");
        gesicht(z, stimmung, zu, { x: 0, y: 0, weit: 7, mund: 9 });
      }
    },
    {
      name: "Kaffeetasse Tassilo", haut: "#ffffff", haar: "#6b4327", jacke: "#8a5a3c", beine: ["#5a3a24", "#6f4a30"], schuhe: "#ffffff",
      brust(z) { z.kasten(-12, -86, 27, 46, 4, "#f3e3cc"); z.oval(1, -66, 5, 7, "#8a5a3c", 0.5); z.strich("#f3e3cc", 1.4, -1, -61, 4, -71); },
      kopf(z, stimmung, zu) {
        l(z, "M-10-32C-16-40-4-44-10-54M4-32C-2-40 10-46 4-58M17-32C11-40 23-44 17-54", "rgba(255, 255, 255, 0.55)", 3.4); l(z, "M21-10C38-12 38 14 20 12", "#e4e9f5", 7); z.kasten(-5, 14, 11, 16, 4, "#dfe4f2");
        f(z, "M-23-22L25-22L22 12C21 22 14 25 1 25C-12 25-19 22-20 12Z", "#ffffff"); z.oval(1, -22, 24, 7, "#e4e9f5"); z.oval(1, -21.5, 20, 5, "#6b4327"); f(z, "M-21 14L23 14C21 22 14 25 1 25C-12 25-19 22-21 14Z", "#ff8f5a");
        gesicht(z, stimmung, zu, { x: 3, y: -4, mund: 6, auge: 1.2 });
      }
    }
  ];
})();
