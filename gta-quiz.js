/* GTA-6-Quiz für die Wartungsseite. Ablauf, Regeln und Bühne kommen aus quizshow.js, hier steht nur, was anders ist.
   Fragen ändern oder ergänzen: gta-fragen.json. */
const GTA_QUIZ = {
  name: "GTA-6-Quiz",
  fragen: "/gta-fragen.json",
  speicher: "gta-quiz",
  themen: [["beide", "Beide"], ["story", "Story"], ["welt", "Welt"]],
  themaLang: { story: "Story", welt: "Welt und Fakten" },
  warnung: { beide: "Achtung, Spoiler", story: "Achtung, Spoiler" }, // steht vor dem Start auf der Bühne
  regeln: "An jedem Tisch wartet eine Frage zu GTA 6. Die Story-Fragen verraten die Handlung bis zum Ende, bei „Welt“ geht es um Orte, Spielwelt und Entstehung. Bei Level 1 hast du 30 Sekunden Zeit und bekommst 100 Punkte, bei Level 10 sind es 1.000 Punkte, aber weniger Zeit. Jede richtige Antwort in Folge macht die nächste Frage 10 % mehr wert, und der Bonus stapelt sich. Bei einem Fehler ist er weg, du wirst verwarnt und fängst wieder bei Level 1 an. Beim dritten Fehler bist du raus. Wen du schon aus einer früheren Runde kennst, der kommt dir manchmal entgegen und bietet dir eine Abkürzung an.",
  stand: "Stand",
  zusatz: "Inoffizielles Fanquiz, nicht von Rockstar Games.",
  fehlerTitel: "Hier lagst du daneben",

  /* Kandidaten: z zeichnet in Bühneneinheiten. Beim Kopf ist 0/0 die Kopfmitte, beim Körper der Boden zwischen den Füßen.
     stimmung: neutral, froh oder traurig. zu: Augen gerade geschlossen. */
  figuren: {
    rosi: {
      name: "Rosi", haut: "#ff8fb6", jacke: "#ff8fb6", beine: ["#e0688f", "#f27ea3"], beinDicke: 5, schuhe: "#f0a04b", bild: [2.05, 62, 100],
      koerper(z) {
        z.form(ROSI.schwanz, "#ff6f9f");
        z.oval(-1, -64, 23, 24, "#ff8fb6", 0.25);
        z.form(ROSI.bauch, "#ffb3ce");
      },
      fluegel(z, schlag) { // angelegter Flügel, schwingt beim Laufen mit
        z.oval(-8, -64 + schlag * 1.5, 17, 11, "#f06f9d", 0.35 + schlag * 0.12);
        z.oval(-4, -68 + schlag * 1.5, 12, 7, "#ff86b0", 0.35 + schlag * 0.12);
      },
      kopf(z, stimmung, zu) {
        z.linie(ROSI.hals, "#ff8fb6", 11);
        z.form(ROSI.schopf, "#ff6f9f");
        z.oval(1, -23, 12.5, 11.5, "#ff8fb6");
        if (stimmung === "froh") z.form(ROSI.schnabelUnten, "#2a2445");
        z.form(ROSI.schnabel, "#ffe3d3");
        z.form(ROSI.spitze, "#2a2445");
        gtaAuge(z, 5, -25, stimmung, zu, "#d6517f");
        z.form(ROSI.fliege, "#ffe45c");
        z.oval(-2, 19, 3, 3, "#e8b92f");
      }
    },
    kalle: {
      name: "Kalle", haut: "#5fbf6b", jacke: "#ff9a62", beine: ["#3f9450", "#55b062"], schuhe: "#ffffff", bild: [2.1, 45, 84],
      koerper(z) {
        z.form(KALLE.schwanz, "#4aa65a");
        z.form(KALLE.zacken, "#2f7d44");
        z.kasten(-18, -90, 36, 54, 15, "#ff9a62");
        z.form(KALLE.bauch, "#e4f2b0");
      },
      kopf(z, stimmung, zu) {
        const auf = stimmung === "froh";
        z.form(KALLE.nacken, "#5fbf6b");
        z.form(auf ? KALLE.rachen : KALLE.kinn, auf ? "#a8324c" : "#b9dd8a");
        if (auf) { z.form(KALLE.kinnOffen, "#b9dd8a"); z.form(KALLE.zaehneUnten, "#ffffff"); }
        z.form(KALLE.zaehne, "#ffffff");
        z.form(KALLE.schaedel, "#5fbf6b");
        z.oval(35, -7, 5, 4, "#5fbf6b");
        z.oval(36, -8, 1.6, 1.3, "#23572f");
        z.oval(3, -15, 8, 8, "#5fbf6b");
        z.oval(4.5, -15, 5.5, 5.5, "#fff6d8");
        gtaAuge(z, 6, -15, stimmung, zu, "#2f7d44");
      }
    }
  }
};

const ROSI = {
  schwanz: new Path2D("M-16-70C-34-76-42-66-40-54C-30-58-22-54-14-50Z"),
  bauch: new Path2D("M6-84C20-74 20-52 4-42C12-56 12-70 6-84Z"),
  hals: new Path2D("M0 32C-20 22 14 4-3-17"),
  schopf: new Path2D("M-4-31C-6-42-14-44-17-41C-13-39-13-36-14-34C-18-36-21-33-21-31C-15-32-12-29-10-25Z"),
  schnabel: new Path2D("M10-32C22-34 32-27 31-15C28-18 24-19 20-18C16-17 13-16 11-15Z"),
  spitze: new Path2D("M24-29.5C31-26 32-18 29-9C24-10 21-13 21-18.2C22-22 23-26 24-29.5Z"),
  schnabelUnten: new Path2D("M11-17C16-10 21-7 26-7L22-19Z"),
  fliege: new Path2D("M-2 19L-13 12C-15 16-15 22-13 26ZM-2 19L9 12C11 16 11 22 9 26Z")
};
const KALLE = {
  schwanz: new Path2D("M-8-62C-22-56-26-30-48-22C-54-20-58-22-62-26C-60-12-50-6-38-9C-20-14-8-26-2-38Z"),
  zacken: new Path2D("M-20-52L-30-52L-25-42ZM-26-38L-37-40L-33-30ZM-37-27L-47-31L-46-22Z"),
  bauch: new Path2D("M4-86C16-82 18-76 18-62C18-50 16-42 6-38C10-54 9-70 4-86Z"),
  nacken: new Path2D("M-15-8C-20 6-17 20-13 30L13 30C14 20 15 12 14 4Z"),
  schaedel: new Path2D("M-16 0C-18-14-6-20 6-14C16-9 26-9 36-10C43-9 43 2 37 3L8 5C0 6-12 8-16 0Z"),
  kinn: new Path2D("M-10 2L38 2C40 7 36 9 31 9L6 13C-2 14-9 10-10 2Z"),
  rachen: new Path2D("M-4 2L37 2L30 17L6 15Z"),
  kinnOffen: new Path2D("M-12 0C-4 8 8 11 33 16C36 19 33 22 28 22L4 18C-6 16-12 10-12 0Z"),
  zaehne: new Path2D("M12 3L18 3L15 9ZM20 3L26 3L23 9ZM28 2L34 2L31 8Z"),
  zaehneUnten: new Path2D("M14 13L20 14L17.5 8.5ZM23 15L29 16L26.5 10Z")
};

function gtaAuge(z, x, y, stimmung, zu, braue) {
  if (stimmung === "froh") z.strich("#14163a", 2, x - 3, y + 1.5, x, y - 1.5, x + 3, y + 1.5);
  else if (zu) z.strich("#14163a", 1.8, x - 2.8, y + 0.5, x + 2.8, y + 0.5);
  else z.oval(x, y, 2.4, 3, "#14163a");
  if (stimmung === "traurig") z.strich(braue, 2.4, x - 4, y - 4.5, x + 4, y - 8);
}
