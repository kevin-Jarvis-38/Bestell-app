# Workie (Bestell-App)

Offline-App fürs Handy mit vier getrennten Bereichen (Umschalter unten): **Aufgaben**, **Bestellung**,
**Lieferkontrolle** und **ProGas**.
Die App startet immer bei den Aufgaben von heute.

## Aufgaben (`aufgaben.js`)

- Tagesansicht mit Wochenleiste, Pfeilen, „Heute“, Wischen zum Tagwechsel und Monatsansicht.
- Jeder Tag zeigt den Schichtplan (wie `scripts/schichtplan.py` im JARVIS-Projekt): Früh-/Spätschicht im
  Wochenwechsel ab 19.10.2026, mittwochs Berufsschule bis Ende Februar 2027 (außer Ferien), Feiertage, Ferien.
- Automatische Aufgaben: **Lekkerland bestellen** in der Spätschicht-Woche dienstags, in der Frühschicht-Woche
  mittwochs, falls der Mittwoch kein Arbeitstag ist dienstags. **Tabacon bestellen** freitags, an einem Feiertag
  donnerstags. Ein Tipp darauf öffnet die Bestellung des Lieferanten.
- Eigene Aufgaben: einmalig, jede Woche an einem Wochentag, an jedem Arbeitstag oder jeden Tag, wahlweise nur in
  Früh- oder Spätschicht-Wochen. Offene einmalige Aufgaben vergangener Tage erscheinen heute unter „Noch offen“.
- Ändert sich der Schichtplan (z. B. neues Schuljahr), müssen die Konstanten oben in `aufgaben.js` angepasst werden.

## ProGas (`gas.js`)

- An der Autogas-Säule (Hectronic, 7-Segment-LCD) in der App die Anzeige fotografieren; der Gesamtstand steht im Feld
  „Abgabe Liter“. Workie liest ihn mit einem eigenen Segment-Leser (`segmentLesen`: grüne LCD-Felder finden, Ziffern
  trennen, je Ziffer die 7 Balken gewichtet auswerten). Nur wenn der nichts Passendes findet, liest
  Tesseract.js als Rückfall (offline auf dem Handy, Dateien in `ocr/`, Lizenz in `ocr/LICENSE-tesseract.txt`)
  und nimmt nur eine Zahl, die zur Vorwoche passt (größer, höchstens 8000 l mehr). Andere gefundene Zahlen stehen zum
  Antippen darunter; eintippen geht immer.
- „Fürs Formular“ zeigt alles in der Reihenfolge des Formulars „Meldung für PROGAS – Autogas – Verkäufe“, ohne
  Tausenderpunkt, zum Abschreiben im Büro: Datum, Zählerstand Vorwoche, Gesamtstand, Abgabemenge, Preis pro 100 ltr, Umsatz.
- Abgabemenge = Gesamtstand − Zählerstand Vorwoche, Umsatz = (Abgabemenge − Fehltankung) × Preis pro 100 ltr ÷ 100.
  Die Fehltankung ist optional (am 5.11.26 beim Eichen der Säule 302,71 l).
- Die Papiermeldungen vom 5.11. und 10.11.26 sind einmalig als Verlauf eingespielt (`GAS_PAPIER`, nur vor dem ersten
  eigenen Eintrag), damit Vorwoche (64717) und Preis (115,90) gleich stimmen. Der Preis bleibt stehen, bis er geändert
  wird (auch ohne Speichern).
- Workie merkt sich Vorwoche, Preis und angefangene Eingaben; ohne Verlauf wird die Vorwoche abgefragt.
  Als Vorwoche gilt immer die letzte gespeicherte Übermittlung: Wurde ein Montag vergessen, rechnet Workie ab dort
  (mit Hinweis), und die ProGas-Aufgabe bleibt an den Arbeitstagen der Woche stehen, bis gespeichert ist.
- Verlauf aller Übermittlungen mit „Teilen“. Die neueste lässt sich löschen (z. B. ein Test), danach gilt wieder
  der Stand davor. „Verwerfen“ wirft Foto und Eingabe weg, ohne zu speichern.
- Die Aufgabe „ProGas: Daten der Autogas-Säule übermitteln“ aus der Vorlage führt hierher und ist von selbst erledigt,
  sobald der Stand der Woche gespeichert ist. Gas-Daten sind in Sicherungen und Wiederherstellungspunkten enthalten.
- Testfotos liegen in `tests/fotos/` (echte Säule vom 27.11.26: 66049). `tests/ocr-debug.html?foto=…` zeigt bei der
  Fehlersuche, was der Segment-Leser sieht (Ergebnis über `server.ps1` in `tests/result.txt`).
- Die Texterkennung (ca. 11 MB) holt das Handy beim ersten Öffnen von ProGas und hebt sie im Offline-Speicher
  `workie-ocr-1` auf.

## Lieferkontrolle (`lieferschein.js`)

- Eigener Bereich unten in der Leiste, braucht keine Bestellliste. Tabacon-Lieferscheine (Packzettel) fotografieren:
  „📷 Foto aufnehmen“, danach „Nächstes Foto“ für jeden weiteren Behälter, oder mehrere Bilder „Aus der Galerie“.
  Die Fotos liegen erst in einem Stapel (Vorschau, ✕ entfernt einzelne) und werden mit „Alle … Fotos auswerten“
  gemeinsam gelesen. Der Stapel liegt nur im Speicher; nicht lesbare Fotos bleiben markiert darin stehen.
- Zettel mit derselben Auftragsnummer gehören zu einer Lieferung (`state.lieferungen`). Ein Behälter, der schon
  gelesen ist, zählt nie doppelt. Ein Foto ohne lesbare Auftragsnummer kommt zur einzigen Auftragsnummer des Stapels.
- Prüfung je Zettel: Menge = Gesamt ÷ Einzel, verglichen mit der gedruckten Menge und mit der Summenzeile (Menge und
  Betrag, auch mit Tausenderpunkt wie „2.593,00“). Widerspricht sich etwas, wird nichts geraten: die Menge bleibt leer
  und wird zum Abschreiben angezeigt, der Zettel ist mit ⚠ markiert („Positionen ergeben 31, Summenzeile sagt 30“).
- Die Lieferung zeigt die Gesamtmenge aller gelesenen Behälter (✓ bestätigt oder ⚠), fehlende Behälter und wahlweise
  den Abgleich mit einer gespeicherten Tabacon-Bestellung.
- „📦 Lieferung prüfen“ an einer früheren Bestellung gibt es weiter (alte Zettel bleiben dort, `history[].lieferung`).
- Echte Lieferschein-Fotos sind mit dieser Fassung noch nicht geprüft (die Tests nutzen nachgebaute Belege).

## Bestellung

- **Laufweg:** ein gemeinsamer Weg durch den Laden für alle Lieferanten, unterteilt in Abschnitte (Überschriften).
  Jedes Produkt hat Foto, Soll-Bestand und Häkchen, bei welchen Lieferanten es bestellt wird.
- **Durchgehen:** je Lieferant nur seine Produkte, mit +1/−1, Suche und Sprungknöpfen zu den Abschnitten. Bei langen
  Listen gibt es rechts eine Scroll-Leiste: Griff ziehen oder auf die Leiste tippen, eine Blase zeigt den Abschnitt.
  Das Suchfeld bleibt beim Scrollen unter der Kopfzeile stehen (`position: sticky`, gescrollt wird das Dokument).
  Wird die Suche ganz geleert, steht die Liste wieder an der Stelle von vor der Suche (gemerkt am obersten Eintrag
  unter dem Suchfeld samt Abstand, nicht nur als Pixelwert).
- **Temporäre Produkte:** Knopf „+ Temporäres Produkt“ ganz unten in „Durchgehen“. Gilt nur für die laufende Bestellung
  des gewählten Lieferanten (`orders[k].temp`), kommt nie in den Laufweg und steht unter „Nur für diese Bestellung“.
  In der Bestellliste wie ein normales Produkt (abhaken, „nicht verfügbar“, Teilen, Historie), mit Hinweis
  „temporär“, auch im Verlauf (`history[].items[].temp`). −1 bei Menge 1 entfernt es nach Rückfrage; beim Löschen der
  Bestellliste verschwindet es von selbst.
- **Bearbeiten:** Reihenfolge mit ▲/▼ oder über Position bzw. Abschnitt im Produktfenster, Papierkorb zum Löschen.
- **Bestellliste:** entsteht live aus den Zählern (alles > 0, alphabetisch). Nachträglich gezählte Produkte erscheinen
  sofort. Abhaken, was am PC eingegeben ist (wird durchgestrichen, in „Durchgehen“ steht „✓ eingegeben“); ändert sich
  danach die Menge, verschwindet der Haken und es steht „geändert, vorher …“ dabei. Per „Teilen“ als Text verschicken.
- **Bestellliste löschen** fragt: „Als abgeschickt speichern“ (Bestellung mit Datum/Zeit, Produkt-ID, Name und Menge
  kommt in die Historie, danach gehen die Zähler auf 0), „Verwerfen“ (mit Sicherheitsabfrage, ohne Historie) oder
  „Abbrechen“. Klappt das Speichern nicht, bleibt die Bestellliste stehen.
- **Frühere Bestellungen:** Knopf in der Bestellliste, getrennt nach Lekkerland und Tabacon, neueste oben. Die Historie
  liegt nur auf dem Handy und ist in Sicherungen und Wiederherstellungspunkten enthalten; ältere Sicherungen ohne
  Historie laden mit leerer Historie. Einzelne Bestellungen lassen sich mit „🗑 Löschen“ (mit Rückfrage) entfernen,
  z. B. ein Test; Produkte und die aktuelle Bestellliste bleiben dabei unverändert.
- Alles wird sofort auf dem Handy gespeichert. Sicherung über das Wolken-Symbol oben rechts; die App erinnert daran,
  wenn die letzte Sicherung älter als 7 Tage ist.
- **Wiederherstellungspunkte:** einmal pro Woche legt die App beim Öffnen selbst eine Kopie von allem an (die letzten 4),
  zusätzlich vor jedem Zurückholen und vor dem Laden einer Sicherung. Sie liegen auf dem Handy und ersetzen keine Sicherung.
- Design: Kopfbereich in der Lieferantenfarbe (Lekkerland rot, Tabacon blau), Emojis für Abschnitte, Konfetti,
  wenn die Bestellliste fertig abgehakt ist. Schrift: Nunito (SIL Open Font License, siehe `fonts/OFL.txt`).

## Technik

Eine Web-App (PWA): `index.html`, `app.js`, `style.css`. `sw.js` hält die Dateien offline vor.
Laufweg und Listen liegen im `localStorage`, Fotos und Wiederherstellungspunkte in der IndexedDB des Handys. Es gibt keinen Server und kein Konto,
die Daten verlassen das Handy nur über eine selbst gespeicherte Sicherung.

**Produktfotos** (IndexedDB `bestellapp-fotos`, Schlüssel = Produkt-ID) werden seit Version 3.13 nie mehr automatisch
gelöscht, nur wenn Foto oder Produkt von Hand gelöscht wird. Fehlt ein Produkt beim Start, bleibt sein Foto liegen und
erscheint wieder, sobald das Produkt zurück ist. Fehlt bei einem Produkt die Markierung „hat Foto“, obwohl ein Foto da
ist, wird sie beim Start nachgetragen. „Sicherung laden“ und „Zurückholen“ schreiben die Fotos der Sicherung in einem
Schritt und lassen alle anderen Fotos liegen. Ist Workie zweimal offen (App und Browser-Tab), übernimmt jede Instanz
sofort, was die andere gespeichert hat. Das Sicherungsfenster zeigt, ob der Browser dauerhaftes Speichern erlaubt
(`navigator.storage.persist()`), wie viele Produkte ihr Foto verloren haben und wie viele Fotos gerade zu keinem
Produkt gehören. Ein unlesbarer Stand im `localStorage` wird vor dem Überschreiben unter `bestellapp-defekt` aufgehoben.

Sicherungen und Wiederherstellungspunkte enthalten auch die Lieferkontrolle (`lieferungen`). Ältere Sicherungen ohne
dieses Feld lassen die vorhandenen Lieferungen beim Laden stehen.

Version 1 hatte zwei getrennte Listen. Beim ersten Start von Version 2 werden sie automatisch zu einem Laufweg
zusammengeführt; der alte Stand bleibt unter `bestellapp-v1` im `localStorage` erhalten. Alte Sicherungen lassen
sich weiterhin laden.

**Nach jeder Änderung** in `sw.js` die Nummer bei `CACHE` erhöhen, sonst zeigt das Handy weiter die alte Version.

## Testen am PC

```powershell
powershell -ExecutionPolicy Bypass -File tests\server.ps1      # Testserver auf http://localhost:8765/
powershell -ExecutionPolicy Bypass -File tests\run-test.ps1    # automatischer Test in Chrome
powershell -ExecutionPolicy Bypass -File tests\screenshots.ps1 # Screenshots in Handygröße
```
