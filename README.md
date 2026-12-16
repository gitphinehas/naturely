# NATURELY

Webplattform für Naturbeobachtungen in deiner Umgebung (Uni-Projekt).
Nutzer:innen geben einen Ort und einen Radius ein und sehen passende Beobachtungen aus der [iNaturalist API](https://api.inaturalist.org/v2/docs/) als Kacheln.

> Idee, Zielgruppe, Anforderungen und Designkonzept stehen in [CONCEPT.md](CONCEPT.md).
> Diese README beschreibt den Aufbau des Repositories und die lokale Einrichtung.

**Aktueller Stand:** Seiten mit Bootstrap 5 gestaltet, Hauptseite mit API-Abfrage und Pagination, interaktive Karte (Leaflet), Filter und Sortierung (Lodash), Login/Registrierung/Kontakt mit clientseitiger Validierung (noch ohne Server). Datenbank und eigene REST-API folgen später.

---

## Repository-Struktur

```
naturely/
├── README.md                 Diese Datei
├── CONCEPT.md                Projektkonzept und Design
├── .gitignore
├── .vscode/
│   ├── extensions.json       Empfohlene VS-Code-Extensions (Live Server, Prettier)
│   └── settings.json         Live-Server-Root = /frontend, Port 5500
├── backend/                  Platzhalter für eigene REST-API und Datenbank (noch leer)
└── frontend/                 Alles, was der Browser lädt
    ├── index.html            Hauptseite: Hero, Suche, Ergebnis-Kacheln, „Weitere laden"
    ├── login.html            Login (statisch)
    ├── registrierung.html    Registrierung (statisch)
    ├── kontakt.html          Kontakt (statisch)
    ├── impressum.html        Impressum (Platzhaltertexte)
    ├── datenschutz.html      Datenschutzerklärung (Entwurf)
    ├── css/
    │   └── theme.css         Eigenes Theme: überschreibt Bootstrap-Variablen (Farben, Schriften, Buttons) + wenige eigene Komponenten und Animationen
    ├── vendor/
    │   ├── bootstrap/        Bootstrap 5.3.9, nur CSS
    │   ├── leaflet/          Leaflet 1.9.4 (Karte): JS, CSS, Bilder
    │   └── lodash/           Lodash 4.18.1 (Filtern/Sortieren)
    ├── assets/
    │   ├── fonts/            Lokale Schriftdateien (DM Sans, Playfair Display)
    │   └── images/           Bilder (Logo, später Hero-Foto)
    └── js/
        ├── main.js           Einstiegspunkt der Hauptseite: Suche, Zustand, Filter, Auswahl Kachel ↔ Marker
        ├── config.js         API-URLs, Seitengröße (Desktop 12 / mobil 8), Timeout, Karten-Einstellungen
        ├── forms.js          Clientseitige Validierung für Login, Registrierung, Kontakt (Texte, Live-Feedback, Passwortregeln)
        ├── api/              Datenschicht (Fetch-Abfragen)
        │   ├── http.js       `fetch` mit Timeout, Statusprüfung, JSON-Parsing, Fehlerklasse
        │   ├── geocoding.js  Adresse → Koordinaten (OpenStreetMap Nominatim)
        │   └── inaturalist.js  Beobachtungen abrufen und für die Anzeige aufbereiten
        ├── data/
        │   └── filters.js    Filtern, Sortieren, Zählen mit Lodash (reine Funktionen, ohne DOM)
        └── ui/
            ├── cards.js      Erzeugt Kacheln und Lade-Platzhalter (Skeletons) im DOM
            ├── map.js        Leaflet-Karte: Marker, Popups, Suchradius, Hervorhebung
            ├── filterbar.js  Kategorie-Chips und Sortierauswahl
            └── nav.js        Mobile Navigation (schaltet die Bootstrap-Klasse `show` um)
```

### Wie die Teile zusammenspielen

```
Eingabe (index.html) → main.js → geocoding.js → Nominatim
                                → inaturalist.js → iNaturalist API
                       main.js ← aufbereitete Daten (state.items)
                       main.js → filters.js (Lodash) → sichtbare Beobachtungen
                       main.js → cards.js → Kacheln im DOM
                       main.js → map.js (Leaflet) → Marker auf der Karte
                       Klick auf Kachel ⇄ Klick auf Marker: main.js hält die Auswahl
```

- **Daten holen** (`js/api/`) und **darstellen** (`js/ui/`) sind getrennt. Für die spätere eigene REST-API kommt in `js/api/` ein weiteres Modul hinzu, die UI bleibt unverändert.
- Header und Footer sind in jeder HTML-Seite direkt enthalten. Bei Änderungen an der Navigation müssen alle sechs Seiten angepasst werden.
- Von Bootstrap wird **nur das CSS** genutzt. Externe JavaScript-Bibliotheken sind nur Leaflet und Lodash, beide lokal in `vendor/`. Sie werden als normale `<script>`-Tags vor den Modulen geladen und stehen als globale Variablen `L` und `_` bereit.

---

## Bootstrap und Theme

Bootstrap 5.3.9 liegt als fertige Datei in `frontend/vendor/bootstrap/css/` und wird **vor** dem eigenen Theme geladen. Die Reihenfolge ist wichtig:

```html
<link rel="stylesheet" href="vendor/bootstrap/css/bootstrap.min.css">
<link rel="stylesheet" href="css/theme.css">   <!-- überschreibt Bootstrap -->
```

- **Warum lokal statt CDN?** Ein CDN (z. B. jsDelivr) würde die IP-Adresse der Besucher:innen an Dritte übermitteln, siehe Datenschutzerklärung. Zudem läuft die Seite so auch offline.
- **Eigene Anpassungen** gehören ausschließlich in `css/theme.css`, `bootstrap.min.css` wird nie bearbeitet. Das Theme setzt Bootstrap-CSS-Variablen (`--bs-primary`, `--bs-body-bg`, `--bs-btn-*` …), daher ist kein Sass-Build nötig.
- **Bootstrap-Version aktualisieren:** siehe `vendor/bootstrap/README.md`.
- **Nicht aus Bootstrap:** Farbpalette und Schriften (Theme), Pillen-Buttons und die Akzent-Variante `btn-accent`, Hover-/Einblend-Animationen, Passwortregel-Liste, überlappende Suchkarte. Den Burger-Menü-Schalter übernimmt `js/ui/nav.js`, weil das Bootstrap-JavaScript nicht eingebunden ist.

---

## Karte, Filter und Sortierung

**Karte (Leaflet, `js/ui/map.js`):**
- Jede Beobachtung mit Koordinaten bekommt einen Marker, der Suchstandort einen eigenen Marker, der Suchradius wird als Kreis gezeichnet. Kartenkacheln kommen von OpenStreetMap (Quellenangabe in der Karte, Eintrag in der Datenschutzerklärung).
- **Kachel → Karte:** Klick auf eine Kachel (oder „📍 … · Karte“) hebt den Marker hervor (Farbe, Sprung-Animation) und öffnet sein Popup mit Foto, Name, Datum und Entfernung.
- **Karte → Kachel:** Klick auf einen Marker markiert die Kachel und scrollt sie ins Bild. Das Popup hat außerdem „In Liste anzeigen“. Ein erneuter Klick auf die ausgewählte Kachel hebt die Auswahl auf.
- Beobachtungen ohne Koordinaten erscheinen nur in der Liste. Bei geschützten Standorten (iNaturalist verschiebt sie absichtlich) steht „ca.“ vor der Entfernung und das Popup weist darauf hin.

**Filter und Sortierung (Lodash, `js/data/filters.js`):**
- Kategorie-Chips mit Anzahl (Mehrfachauswahl, „Alle“ hebt den Filter auf) und Sortierung nach Datum (neueste/älteste), Entfernung oder Name. Gefiltert wird **clientseitig über die bisher geladenen Beobachtungen**. Beim Nachladen kommen neue Ergebnisse dazu und der Filter gilt weiter. Marker und Kacheln werden gemeinsam gefiltert.
- Verwendete Lodash-Funktionen: `_.filter`, `_.orderBy`, `_.countBy`, `_.toPairs`, `_.uniqBy`.

**Responsive Verhalten:**
- Ab 992 px: Liste links, Karte rechts (bleibt beim Scrollen sichtbar). Darunter: Karte oben (bleibt unter der Navigation stehen), Liste darunter, damit ein Kachelklick die Auswahl auf der Karte sofort zeigt.
- **Karte aus-/einblenden** mit dem Button über der Liste. Ausgeblendet nutzt die Liste die volle Breite (bis zu 4 Spalten).
- Auf kleinen Bildschirmen (< 768 px) werden pro Seite nur **8 statt 12** Beobachtungen geladen: weniger Marker, kürzere Liste. Die Anzahl steht in `config.js` (`PER_PAGE_DESKTOP`, `PER_PAGE_MOBILE`) und wird pro Suche einmal bestimmt.
- Die Filterleiste scrollt auf kleinen Bildschirmen horizontal statt mehrere Zeilen zu füllen.

---

## Formulare und Validierung

Login, Registrierung und Kontakt werden im Browser geprüft, es wird noch nichts an einen Server gesendet. Die Prüfung nutzt die HTML5-Attribute (`required`, `type`, `minlength`, `pattern` …) und die Constraint Validation API. `js/forms.js` liefert deutsche Fehlertexte und Bootstrap-Statusklassen (`is-valid` / `is-invalid`). Die Formulare haben `novalidate`, damit nicht die Standard-Sprechblasen des Browsers erscheinen.

| Feld (Registrierung) | Eingabetyp | Pflicht | Regel |
|---|---|---|---|
| Anzeigename | `text` | ja | 3–30 Zeichen, Buchstaben/Zahlen/`_`/`-` |
| E-Mail-Adresse | `email` | ja | gültiges Format mit Domain-Endung |
| Passwort | `password` | ja | mind. 8 Zeichen, ein Buchstabe, eine Zahl |
| Passwort bestätigen | `password` | ja | muss mit Passwort übereinstimmen |
| Wohnort | `text` | nein | optional |
| Lieblingsgruppen | `checkbox` (als Buttons) | nein | Mehrfachauswahl |
| Standard-Lizenz für Fotos | `radio` | ja | aktive Auswahl, keine Vorauswahl |
| Datenschutz | `checkbox` | ja | muss angehakt sein |

Pflichtfelder sind mit rotem `*` markiert (für Screenreader zusätzlich „Pflichtfeld“), optionale mit „(optional)“. Fehler erscheinen nach dem Verlassen eines Feldes und verschwinden live, sobald die Eingabe stimmt. Beim Absenden springt der Fokus zum ersten fehlerhaften Feld. Neue Felder bekommen ihre Fehlertexte in der `MESSAGES`-Tabelle am Anfang von `forms.js`.

---

## Website lokal ansehen (VS Code + Live Server)

Die Seite nutzt ES-Module und `fetch`. Beides funktioniert nicht, wenn man die HTML-Datei einfach per Doppelklick (`file://`) öffnet. Du brauchst einen lokalen Webserver. Am einfachsten geht das mit der VS-Code-Extension **Live Server**.

### Einrichtung (einmalig)

1. Repository klonen und den **Projektordner** (`naturely/`, nicht nur `frontend/`) in VS Code öffnen:
   ```bash
   git clone <REPO-URL>
   cd naturely
   code .
   ```
2. Extension installieren: In VS Code links auf **Extensions** (`Strg+Shift+X` / `Cmd+Shift+X`), nach **Live Server** (Autor: Ritwick Dey) suchen und installieren.
   VS Code schlägt sie beim Öffnen des Ordners auch automatisch vor (über `.vscode/extensions.json`).

### Starten

1. Im Explorer `frontend/index.html` öffnen.
2. Unten rechts in der Statusleiste auf **Go Live** klicken. Alternativ Rechtsklick auf `index.html` → **Open with Live Server**.
3. Der Browser öffnet sich unter **http://127.0.0.1:5500**.
4. Änderungen an HTML, CSS oder JS werden beim Speichern automatisch neu geladen.

Beenden: Statusleiste auf **Port: 5500** klicken.

> Die Datei `.vscode/settings.json` setzt den Server-Root auf `/frontend`. Deshalb liegt die Startseite direkt unter `/` und die Links zwischen den Seiten funktionieren. Falls sich die Seite unter einer anderen URL öffnet, prüfe, ob der Projektordner (nicht ein Unterordner) in VS Code geöffnet ist.

### Alternative ohne Extension

Wenn Python installiert ist:

```bash
cd frontend
python3 -m http.server 5500
```

Danach `http://localhost:5500` im Browser öffnen. (Kein automatisches Neuladen.)

---

## Testen

1. Auf der Startseite z. B. „Tiergarten, Berlin" eingeben, Radius wählen und **Natur entdecken** klicken.
2. Es sollten 12 Kacheln erscheinen. **Weitere Beobachtungen laden** hängt die nächsten 12 an.
3. Entwicklerwerkzeuge im Browser mit `F12` öffnen:
   - **Netzwerk:** zeigt die Anfragen an Nominatim und iNaturalist (inkl. `page`-Parameter).
   - **Gerätesymbol / responsive Ansicht:** prüft die Layouts für Desktop, Tablet und Smartphone.
   - **Netzwerk → „Offline":** prüft die Fehlermeldung bei nicht erreichbarer API.
4. Randfälle: leere Eingabe, unsinniger Ort (z. B. „asdfghjkl"), sehr kleiner Radius in dünn besiedelter Gegend.

**Hinweis:** Die Seite braucht eine Internetverbindung, da die Daten direkt von iNaturalist und Nominatim geladen werden. Bitte deren Nutzungsrichtlinien beachten (siehe CONCEPT.md, Abschnitt 9). Das heißt vor allem, nicht automatisiert in schneller Folge Anfragen zu senden.

---

## Schriften einrichten

Aus Datenschutzgründen werden keine Schriften von Google-Servern geladen. 

- `frontend/assets/fonts/DMSans-Variable.woff2`
- `frontend/assets/fonts/PlayfairDisplay-Variable.woff2`

Bezugsquellen sind [Google Fonts](https://fonts.google.com/) (Download) oder [Fontsource](https://fontsource.org/). Ohne die Dateien nutzt die Seite Ersatzschriften (System-Sans und Georgia), funktioniert aber vollständig.

---

## Typische Probleme

| Problem | Ursache / Lösung |
|---|---|
| Seite öffnet sich, aber Suche tut nichts | Seite per `file://` geöffnet. Über Live Server starten. |
| Konsole: *CORS* oder *Module*-Fehler | Gleiche Ursache wie oben. |
| „Der Dienst ist nicht erreichbar" | Keine Internetverbindung oder API vorübergehend down. Netzwerk-Tab prüfen. |
| „Zu viele Anfragen" (HTTP 429) | Rate-Limit erreicht. Einen Moment warten. |
| Karte bleibt grau / „Kartenkacheln konnten nicht geladen werden“ | Keine Verbindung zu `tile.openstreetmap.org` (Offline, Netzwerkfilter). |
| Seite ohne Karte, Konsole: „Leaflet nicht geladen“ | `vendor/leaflet/` oder `vendor/lodash/` fehlt bzw. Pfad falsch. |
| Seite sieht ungestylt aus | `vendor/bootstrap/css/bootstrap.min.css` oder `css/theme.css` fehlt bzw. Pfad falsch. Netzwerk-Tab auf 404 prüfen. Projektordner statt `frontend/` als Root, siehe Hinweis bei „Starten". |
| Port 5500 belegt | In `.vscode/settings.json` den Port ändern. |

---

## Geplante nächste Schritte

Siehe [CONCEPT.md](CONCEPT.md), Abschnitt 8: Detailansicht, Nutzerkonten, eigene REST-API mit Datenbank (`backend/`). Filter, Sortierung und Karte sind umgesetzt. Offen sind u. a. serverseitiges Filtern über alle Seiten (API-Parameter `iconic_taxa`) und Marker-Clustering bei vielen Ergebnissen.
Beim Anbinden der Formulare: serverseitige Validierung ergänzen (die Browser-Prüfung ersetzt sie nicht), Datenschutzerklärung um die erhobenen Felder erweitern und „Passwort vergessen“ ergänzen.
