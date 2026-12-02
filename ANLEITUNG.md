# Nachglühen – Anmeldeseite online bringen

Dauer: etwa 20 Minuten. Reihenfolge: erst Google Sheet, dann GitHub Pages.

## 1. Google Sheet anbinden (ca. 10 Min.)

1. Neues Google Sheet anlegen, z. B. „Nachglühen Anmeldungen“.
2. Im Sheet: **Erweiterungen → Apps Script**.
3. Den Inhalt von `Code.gs` dort komplett ersetzen durch den Inhalt von **google-apps-script.gs** aus diesem Ordner. Speichern.
4. Oben rechts **Bereitstellen → Neue Bereitstellung**.
   - Typ (Zahnrad): **Web-App**
   - Ausführen als: **Ich**
   - Zugriff: **Jeder**
   - **Bereitstellen**, Google-Konto auswählen und Zugriff erlauben
     (bei „Google hat diese App nicht überprüft“: *Erweitert → Zu … wechseln*).
5. Die **Web-App-URL** kopieren (endet auf `/exec`).
6. In **app.js** ganz oben eintragen:
   `const ANMELDE_URL = "https://script.google.com/macros/s/…/exec";`

Das Blatt „Anmeldungen“ mit den Spalten Zeitpunkt, Name, E-Mail, Personen, Künftige Events, Quelle legt das Script bei der ersten Anmeldung selbst an. Meldet sich jemand mit derselben E-Mail nochmal an, wird die Zeile aktualisiert statt doppelt gezählt. Personenzahl insgesamt: `=SUMME(Anmeldungen!D:D)`.

Wichtig: Wenn du das Script später änderst, musst du unter **Bereitstellen → Bereitstellungen verwalten → Bearbeiten → Version: Neue Version** neu bereitstellen. Die URL bleibt dann gleich.

## 2. Auf GitHub Pages veröffentlichen (ca. 10 Min.)

GitHub Pages ist kostenlos nur für **öffentliche** Repositories. Im Repo steht nichts Geheimes (die Anmeldungen liegen im Sheet, nicht auf GitHub).

1. Auf github.com: **New repository**, Name z. B. `nachgluehen`, **Public**, erstellen.
2. **Add file → Upload files** und alle Dateien und Ordner aus diesem Ordner hineinziehen
   (`index.html`, `datenschutz.html`, `style.css`, `app.js`, `fonts/`, `img/`). **Commit changes**.
3. **Settings → Pages**: Source „Deploy from a branch“, Branch **main**, Ordner **/(root)**, **Save**.
4. Nach 1–2 Minuten ist die Seite erreichbar unter
   `https://<dein-github-name>.github.io/nachgluehen/`

## 3. Vor dem Bewerben noch erledigen

- **datenschutz.html**: Platzhalter in eckigen Klammern (Name, Anschrift, E-Mail) ausfüllen. Die Hinweise sind eine Vorlage, keine Rechtsberatung.
- **index.html**: In `og:image` die volle Adresse eintragen, damit WhatsApp & Co. das Vorschaubild zeigen:
  `content="https://<dein-github-name>.github.io/nachgluehen/img/vorschau.png"`
- Einmal selbst anmelden und prüfen, ob die Zeile im Sheet ankommt. Danach die Testzeile löschen.

## Gut zu wissen

- **Woher kommen die Anmeldungen?** Hängt an den Link `?q=insta`, `?q=whatsapp` oder `?q=flyer`, dann steht das in der Spalte „Quelle“. Beispiel: `…/nachgluehen/?q=insta` für den Link in der Bio.
- **Zähler „Schon X glühen mit“** erscheint automatisch, sobald 25 Personen angemeldet sind (in `app.js` unter `ZAEHLER_AB` änderbar).
- **Story-Bild**: Nach der Anmeldung bekommt jeder ein „Ich bin dabei“-Bild mit euren drei Handles. Auf dem Handy öffnet der Knopf direkt das Teilen-Menü.
