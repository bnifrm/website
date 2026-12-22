# bueni.info

## Wartungsmodus

In `wartung.json` den Wert ändern und speichern (Commit):

- `"aktiv": true` = Wartungsseite an
- `"aktiv": false` = Seite normal online

Direkt bearbeiten: https://github.com/bnifrm/website/edit/main/wartung.json

`nachricht` und `bis` (z. B. `"heute, 18 Uhr"`) sind optional.

Trotz Wartung selbst reinschauen: https://bueni.info/?vorschau=an (zurück mit `?vorschau=aus`).
Der Modus ist nur ein Vorhang, kein Schutz: Die Dateien bleiben öffentlich lesbar.

## Neues Projekt

In `projekte.json` einen Block ergänzen (Komma zwischen den Blöcken nicht vergessen):

```json
{
  "id": "mein-makro",
  "titel": "Mein Excel-Makro",
  "beschreibung": "Welches Problem löst es?",
  "technik": ["Excel", "VBA"],
  "eintraege": [
    {
      "datum": "2026-12-22",
      "titel": "v1.0",
      "tag": "Release",
      "notizen": "Was ist neu?",
      "link": "",
      "dateien": [{ "name": "Makro", "pfad": "/dateien/makro.xlsm" }]
    }
  ]
}
```

Pflicht sind nur `id` und `titel`.

## Dateien

| Datei | Wofür |
|---|---|
| `wartung.json` | Wartungsmodus an/aus |
| `projekte.json` | Alle Projekte und Einträge |
| `seite.js` | Menü, Fußzeile, Wartungslogik |
| `style.css` | Farben und Aussehen |
| `ueber-mich.html`, `impressum.html`, `datenschutz.html` | Textseiten |
| `CNAME` | Domain, nicht löschen |
