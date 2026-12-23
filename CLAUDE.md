# Abfallkalender – Web-App (PWA)

Familien-App für drei Mehrfamilienhäuser (Vogelsangstraße 2, 6, 8 in Wuppertal):
Abfallkalender (wer stellt wann die Tonnen raus) und Treppenhausreinigung.
Nutzer: Salvatore (Nr. 2), seine Mutter (Nr. 8), sein Schwager (Nr. 6). Alle auf dem iPhone,
App liegt als Web-App auf dem Home-Bildschirm. Oberfläche und Texte auf Deutsch.

## Aufbau
- `index.html` – die ganze App (HTML, CSS, JS in einer Datei, kein Build-Schritt).
- `sw.js` – Service Worker (Offline). **Bei jeder Änderung `VERSION` hochzählen** (`abfall-vN`), sonst sehen die iPhones die neue Version nicht.
  Die Seite fragt beim Zurückholen der App (`visibilitychange`) nach einem neuen Service Worker und lädt nach dem Wechsel einmal neu (nicht bei ungespeicherten Änderungen). Navigation holt `index.html` mit `cache:'no-store'`.
- `manifest.webmanifest`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` – App-Icon/Name.
- `fraunces-600.ttf`, `manrope-500.ttf`, `manrope-700.ttf` – Schriften (Subset Latin-1), werden in die Seite und ins PDF eingebettet.
- Bibliotheken von cdnjs: jsPDF 2.5.1 (PDF), SheetJS xlsx 0.18.5 (AWG-Import). Der Service Worker cacht sie.

## Hosting / Deploy
- GitHub Pages aus `main` / root: https://salvatore147.github.io/abfallkalender/
- Deploy = Dateien nach `main` pushen; Pages baut in ca. 1 Minute.
- Das Repo ist **öffentlich**: keine Mieternamen, kein Admin-Passwort, keine Startdateien committen.
  Die Skript-Adresse (`SKRIPT` in `index.html`) steht im Repo. Lesen geht nur mit Haus-Code (`GET ?h=<code>` → nur dieses Haus) oder als Hausverwaltung per `POST {action:"load", pw}` (alle Häuser + `codes`). Codes liegen in den Skripteigenschaften als `code|<haus-id>` (10 Zeichen, zufällig, `codes_()` legt fehlende an); `POST {action:"neuercode", id, pw}` erzeugt einen neuen.

## Rollen
- **Mieter**: Kommen über den QR-Code ihres Hauses (`?h=<code>`, Code gemerkt in `abfall-code`, die Adresse behält `?h=`, damit „Zum Home-Bildschirm“ ihn mitnimmt; manifest ohne `start_url`). Keine Hausauswahl (Datenschutz) – nur „Wer bist du?“ → Namen antippen. Ohne/mit ungültigem Code: „Bitte QR-Code scannen“. Gespeichert in `localStorage` `abfall-ich` = `{h:Haus-id, n:Name}`. QR-Code je Haus: Verwaltung → „QR-Code für die Mieter“ (Bild speichern, Link kopieren, neuer Code) und unten rechts auf jedem gedruckten Hauskalender (nicht auf der Übersicht). QR-Bibliothek: qrcode-generator 1.4.4 von cdnjs.
  Sieht nur die eigenen Einsätze: Tonnen-Termine (alle Abholtage des Hauses; im Kalender mit den Namen der anderen Mieter, eigene als „Du“ hervorgehoben; unter Heute nur „Du“-Markierung),
  Kein Kalender-Export (.ics) in der Oberfläche – bewusst entfernt, die Mieter sollen in die App schauen (Funktionen `meinIcs`/`icsText` sind noch im Code). **Keine Treppenhaus-Termine in der Mieter-Ansicht** (Wunsch des Besitzers; nur Admin sieht/druckt sie). Tabs: Heute · Kalender · Ich. Kein Drucken, keine Verwaltung.
  Steht der Name nach dem Laden nicht mehr in der Liste, kommt die Namensauswahl erneut.
- **Hausverwaltung (Admin)**: Passwort, geprüft vom Skript (`action:'login'`), danach lokal in `abfall-admin` bis „Abmelden“.
  Volle bisherige App: alle Häuser, Verwaltung, Import, Drucken/PDF. Tabs: Heute · Kalender · Verwaltung.
- Die Einschränkung der Mieter ist nur Anzeige: die Daten (alle Namen) sind über die Skript-Adresse lesbar. Schreiben ist serverseitig geschützt.

## Daten (nicht im Repo)
- Gemeinsamer Speicher: Google Apps Script Web-App („Abfallkalender Speicher“) im Google-Konto des Besitzers,
  schreibt in die Google-Tabelle „Abfallkalender Daten“, Blatt `Daten` (eine Zeile pro Haus: id | JSON | stand).
- API: `GET <exec-url>` (ohne Code) → `{ok, haeuser:{id:{…}}}`;
  `POST` (Content-Type `text/plain`) `{pw, action:'login'}`, `{pw, action:'save', haeuser:[{…, basis:<stand>}]}` oder `{pw, action:'delete', id}`.
  Falsches Passwort → `{ok:false, error:'pw'}`; nach 20 Fehlversuchen 15 Min. `error:'gesperrt'`.
  Konflikt: Server antwortet `{ok:false, error:'konflikt', haeuser}`, wenn `basis` nicht zum gespeicherten `stand` passt.
- Skript-Quelltext (`Code.gs`, enthält `ADMIN_PASSWORT`) und Startdatei liegen privat beim Besitzer (Ordner `webapp-einrichtung`), nicht hier.

## Datenmodell je Haus
```
{ id, titel, rotation_start, hinweise[], treppe_hinweise[],
  bewohner:[{wohnung:'EG Links', name, status:'belegt'|'leer', bewohntAb:'TT.MM.JJJJ', leerAb:'TT.MM.JJJJ'}],
  termine:[{d:'TT.MM.JJJJ', s:'Restmüll'|'Gelb'|'Bio'|'Papier'|'Sperrmüll'|'Weihnachtsbaumabholung'}], stand }
```

## Fachliche Regeln
- **Abfall-Rotation** (1:1 wie das ursprüngliche Python-Skript `erstelle_abfallkalender.py`): Termine je Datum gruppieren,
  pro Abholtag die nächste aktive Partei in Listenreihenfolge, Start bei `rotation_start` (Zeilennummer, 1-basiert, oder Name).
  Aktiv: Name nicht leer; mit Datumsangaben gilt `bewohntAb <= Datum < leerAb`, sonst Status nicht leer/leerstand/vakant/frei.
- **Treppenhaus**: Etage aus `wohnung` („EG Links“ → Etage „EG“, Seite Links). Pro Etage wechseln Links/Rechts wöchentlich
  (Mo–So), Bezugswoche KW 1/2026 (Mo 29.12.2025) = Links, läuft über Jahreswechsel durch. Ist die Seite nicht aktiv,
  übernimmt die andere. Etage mit nur einer Wohnung: immer dieselbe Partei.
- AWG-Import (.xlsx/.csv): Spalten Datum + Ereignis; mehrere Sorten kommagetrennt; Einträge mit „!“ ignorieren;
  „Restmüll-50%“ zählt als Restmüll; Dubletten je Datum entfernen.

## Drucken
- Direktdruck: `#druckbereich` + `@media print` (A4 quer, feste mm-Spaltenbreiten, `window.print()` synchron im Klick).
- PDF: jsPDF mit eingebetteten Schriften, gleiches Raster wie der Direktdruck; Teilen über `navigator.share` in zwei Schritten
  (erst erstellen, dann teilen), damit iOS die Geste nicht verwirft.
- Nur im Admin-Modus sichtbar.
- Ein Jahr (auch 53 Termine/Wochen) muss auf **eine** Seite passen; bei mehr Zeilen werden sie niedriger.
- Treppenhaus: ein Blatt pro Etage.

## Benachrichtigungen (Web Push über OneSignal)
- OneSignal-App „pasquals App“ (App-ID in `ONESIGNAL_APP_ID`, öffentlich), Integration „Custom code“, Site URL https://salvatore147.github.io.
- `sw.js` lädt ganz oben `OneSignalSDK.sw.js` (ein gemeinsamer Service Worker, Scope `/abfallkalender/`); `OneSignal.init` mit `serviceWorkerPath:'abfallkalender/sw.js'`.
- Knopf „Benachrichtigung einschalten“: Mieter unter „Ich“ (`OneSignal.login('m|<haus>|<name>')`, Tags rolle=mieter, haus), Verwaltung unter „Dieses iPhone“ (Tag rolle=admin).
  Erlaubnis nur im Tipp anfragen (iOS); SDK wird beim Start vorgeladen. Beim Abmelden der Person `OneSignal.logout()`.
- Versand: Datei `Benachrichtigungen.gs` im Apps-Script-Projekt (nicht im Repo), Zeitauslöser täglich 18–19 Uhr (`abendMeldung`):
  Mieter, die morgen dran sind; Verwaltung bei 28/14/7 Tagen vor Ende der Terminliste. API-Schlüssel in den Skripteigenschaften (`ONESIGNAL_API_KEY`).

## Farbschema je Haus
- Jedes Haus hat eine eigene Akzentfarbe (`FARBEN` in `index.html`: salbei, taube, malve, sand, koralle), Feld `farbe` im Haus-Datensatz,
  wählbar unter Verwaltung → „Farbe des Hauses“. Ohne Feld: Nr. 2 Salbei, Nr. 6 Taubenblau, Nr. 8 Malve (`STANDARD_FARBE`).
- Gilt für die App (CSS-Variablen `--acc`, `--acc-ink`, `--soft`, `--acc-t`, gesetzt von `farbeSetzen()`), sowie Kopf/Kreis/Überschrift
  von Druck und PDF. Mieter: Farbe des eigenen Hauses. Admin: Kalender → gewähltes Haus, Verwaltung → bearbeitetes Haus, Heute → „Mein Haus“.
  Übersicht aller Häuser bleibt Salbei. Auch Hintergrund (`--bg`), Linien (`--line`), Karten im Dunkelmodus (`--card`) und `theme-color` sind je Haus getönt. Stil (Schriften, Layout) ist für alle gleich.

## Design „Ruhig“
Salbei `#8FAE94`, Papier `#FBFAF6`, Tinte `#2B2E28`, Kopf `#E7F0E5`, Nicht-Freitag-Markierung `#F6E3C2`/`#6B4A12`.
Überschriften Fraunces 600, Text Manrope. Tab-Leiste unten: Heute · Kalender · Verwaltung (Admin) bzw. Ich (Mieter).

## Testen
Kein Test-Framework. Schnell: Kopie der App mit `SKRIPT` auf einen kleinen lokalen Python-Server, der `/exec` (GET/POST, Passwort `test`) nachbildet. Bewährt: Playwright (Chromium) mit gemocktem `script.google.com` (route) und `page.pdf()` mit
`emulate_media('print')`, um das Drucklayout zu prüfen; Seitenzahl mit `pdfinfo` kontrollieren.
