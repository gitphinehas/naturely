# Bootstrap (lokal eingebunden)

Version 5.3.9 · Lizenz: MIT (siehe LICENSE) · Quelle: https://getbootstrap.com · npm: `bootstrap@5.3.9`

Eingebunden ist **nur das CSS** (`css/bootstrap.min.css`, plus `.map` für die Browser-Entwicklerwerkzeuge, die gelöscht werden kann).
Das Bootstrap-JavaScript ist bewusst nicht enthalten: CONCEPT.md schreibt für Meilenstein 1 Vanilla JavaScript ohne externe Bibliotheken vor.
Das Menü auf kleinen Bildschirmen steuert `js/ui/nav.js`.

Update: `npm pack bootstrap@<version>`, entpacken und `package/dist/css/bootstrap.min.css` hier ersetzen.
Die Datei nicht von Hand ändern, eigene Anpassungen gehören in `css/theme.css`.
