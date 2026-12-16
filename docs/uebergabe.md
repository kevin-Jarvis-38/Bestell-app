# Übergabe-Protokoll

## 16.12.2026 · Claude Code (Auftrag TASK-20261216-010) · erledigt: Übernahme · offen: Testlauf

**Erledigt:** Die Arbeit aus `claude/task-20261215-002` (Commit `0b8ebc5`, Suchfeld sticky + Rücksprung nach dem
Leeren, Version 3.13, `CACHE` bestellapp-24) auf den neuen Branch `claude/task-20261216-010` übernommen. Keine neue
Implementierung, kein fremder Branch verändert. Weil `git cherry-pick`, `git merge --ff-only` und
`git checkout <commit> -- <dateien>` nicht freigegeben waren, wurden die Änderungen mit dem Editor Zeile für Zeile
übertragen; `git diff 0b8ebc5` über alle App- und Testdateien ist danach leer (inhaltlich identisch).

**Tests – ehrlich:** NICHT gelaufen. Der freigegebene Befehl
`powershell -ExecutionPolicy Bypass -File tests\run-test.ps1` wurde auch in diesem Auftrag abgelehnt (über das
PowerShell- und das Bash-Werkzeug, Modus „don't ask“). Die Freigabe kommt in dieser Sitzung also noch nicht an.
Deshalb kein Pull Request zur Prüfung empfohlen, bevor die Tests grün sind.

**Offen / am PC zu prüfen:**
- Freigabe in der Konfiguration prüfen, die der Auftragsmanager beim Start von Claude Code tatsächlich übergibt,
  dann `tests\run-test.ps1` laufen lassen (muss „ALLES OK“ melden; 160 alte + 27 neue Checks).
- Handy mit offener Bildschirmtastatur: von Hand prüfen (automatisch nicht abgedeckt).
- TASK-20261215-001 gilt als abgeschlossen; ob dessen Stand (Version 3.12 / bestellapp-23) schon auf `main` liegt,
  konnte ohne `git fetch` nicht geprüft werden. Falls ja: Konflikte an `VERSION`, `CACHE`, `tests/test.html` und hier
  lösen, höhere Nummer behalten.

## 16.12.2026 · Claude Code (Auftrag TASK-20261215-002)

**Erledigt (Branch `claude/task-20261215-002`, noch nicht live, Version 3.13, `CACHE` bestellapp-24):**
- Suchfeld in „Durchgehen“ ist jetzt sticky: es bleibt beim Scrollen direkt unter der Kopfzeile stehen (mit
  Hintergrund, damit die Zeilen darunter es nicht verdecken). Abschnitts-Sprungknöpfe, Markierung des aktuellen
  Abschnitts und die Blase der Scroll-Leiste rechnen die Höhe des Suchfelds mit (`stickyBottom()`, `--search-h`).
- Beim ersten Buchstaben merkt sich Workie den obersten sichtbaren Eintrag unter dem Suchfeld (Produkt- bzw.
  Abschnitts-ID + Abstand zum Bildschirmrand, dazu der Pixelwert als Rückfall). Wird die Suche ganz geleert (Löschen,
  ×, oder nur noch Leerzeichen), steht genau dieser Eintrag wieder an derselben Stelle. Suchbegriff ändern, gleichen
  Begriff erneut tippen, in den Treffern scrollen oder zählen verliert die Stelle nicht.
- Während der Suche bleibt das Suchfeld an seinem Platz, die Treffer beginnen direkt darunter (die Liste bekommt
  dafür eine Mindesthöhe, damit bei wenigen Treffern nichts springt).
- Keine zweite Scroll-Logik: die bestehende Speicherung `state.ui.scroll` wird weiter benutzt. Während einer Suche
  speichert sie die Stelle von vor der Suche (nicht die in der kurzen Trefferliste). Wechsel von Lieferant, Ansicht
  oder Bereich beendet die Suche ohne Rücksprung (`resetSearch()`), gespeichert bleibt die alte Stelle.
- Laufweg, Reihenfolge, Zähler, Häkchen und Bestelllisten werden nicht angefasst; keine neuen gespeicherten Felder
  (die gemerkte Stelle liegt nur im Arbeitsspeicher), alte Sicherungen bleiben ladbar.
- 27 neue Checks in `tests/test.html` (Abschnitt „Suche in langer Liste“ nach der Scroll-Leiste): sticky und
  antippbar, richtige Treffer, Suchfeld springt nicht, gleicher/geänderter Suchbegriff, Scrollen in Treffern,
  Leeren per Löschen, × und Leerzeichen, dreimal suchen/leeren, neue Stelle wird neu gemerkt, Zählen in der Suche,
  Laufweg/Bestellung unverändert, Sprungknopf unter dem Suchfeld, Ansichtswechsel während der Suche.

**Tests – ehrlich:** `tests\run-test.ps1` wurde NICHT ausgeführt (für unbeaufsichtigte Aufträge gesperrt, Aufruf
wurde verweigert). Die neuen Checks sind also noch nie gelaufen; Code und Tests wurden nur durch Lesen geprüft.

**Offen / am PC zu prüfen:**
- Auf dem Handy mit offener Bildschirmtastatur ausprobieren (im Testbrowser nicht nachstellbar): Suchfeld soll
  stehen bleiben, nichts verdecken. Bekannt: Weil die Sprungknöpfe während der Suche ausgeblendet werden (wie bisher),
  rutscht das stehende Suchfeld beim ersten Buchstaben um deren Höhe nach oben.
- `VERSION`/`CACHE` bewusst auf 3.13 / bestellapp-24 gesetzt, weil TASK-20261215-001 schon 3.12 / bestellapp-23
  belegt.

## 11.12.2026 (Nachtrag) · Claude Code

**Erledigt:** Branch-Präfix für ChatGPT in `AGENTS.md` von `chatgpt/` auf `gpt/` umgestellt (Kevins Entscheidung vom
01.12.2026, gilt in allen Projekten). Ersetzt den geschlossenen PR #1, der Konflikte hatte. Keine App-Datei geändert.

## 11.12.2026 · Claude Code

**Erledigt (Branch `claude/bilder-test-reparieren`, nur Tests, App unverändert):**
- Der seit 08.12. offene Fehler „Nur-Bilder-Wiederherstellung lässt alle übrigen App-Daten unverändert – anders: route“
  lag am Test, nicht an der App: Die Funktion setzt beim zurückgeholten Produkt `photo = true`, was nötig ist, damit
  das Bild angezeigt wird. Der Test erwartet das jetzt (nur dieses eine Feld darf sich ändern).
- Die Abschlussmeldung (`alert()`) wird im Test abgefangen und geprüft. `tests\run-test.ps1` hängt nicht mehr.
- Ergebnis mit dem offiziellen `run-test.ps1`: **ALLES OK**. Damit sind beide Punkte aus „Offen“ vom 09.12. erledigt.

## 10.12.2026 (spät) · Claude Code

**Erledigt (Branch `claude/verlauf-temporaer`, Version 3.11, `CACHE` bestellapp-22):** Temporäre Produkte behalten im
Verlauf das Kennzeichen `temp: true` (auch in `na`), „Frühere Bestellungen“ zeigt dahinter „temporär“ (Kevins Wunsch).
`normalizeHistory()` übernimmt das Feld. 2 neue Checks, alle OK (bekannter Bilder-Fehler unverändert). Bestellungen,
die mit 3.10 gespeichert wurden, haben das Kennzeichen noch nicht.

## 10.12.2026 · Claude Code

**Erledigt (Branch `claude/temporaere-produkte`, noch nicht live, Version 3.10, `CACHE` bestellapp-21):**
- Temporäre Produkte (Kevins Wunsch 10.12., Variante „bleibt abgehakt stehen, verschwindet beim Löschen der
  Bestellliste“): Knopf „+ Temporäres Produkt“ unten in „Durchgehen“, Name eingeben, startet mit Menge 1. Liegt in
  `orders[k].temp` (gleiche Form wie ein Produkt, `kind: 'temp'`), nie im Laufweg/Katalog. Bestellliste, Haken,
  „nicht verfügbar“, Teilen und Historie behandeln es wie ein Produkt. −1 bei Menge 1 fragt „entfernen?“.
  Eingelesen über `normalizeOrder()`, also auch in Sicherungen und Wiederherstellungspunkten.
- „Frühere Bestellungen“: „🗑 Löschen“ je Eintrag mit Rückfrage (ersetzt den geschlossenen PR #4; Kevin wollte
  eine Test-Bestellung entfernen).
- 21 neue Checks in `tests/test.html`; `tests/demo.html` kann `?temp`, `?ende`, `?tempdlg`; drei neue Screenshots.

**Tests:** Alle neuen Checks OK. Gelaufen mit einer lokalen Kopie von `test.html`, die `alert()` im Rahmen
abschaltet (sonst hängt `run-test.ps1`, siehe 09.12.). Ergebnis: 1 Fehler, der bekannte aus der
Nur-Bilder-Wiederherstellung (`route` ändert sich), sonst alles OK.

**Offen:**
- Der bekannte Fehler bei „Nur-Bilder-Wiederherstellung“ und das blockierende `alert()` (seit 08.12.) bestehen weiter.
- Auf Kevins Handy noch nicht ausprobiert.

## 09.12.2026 · Claude Code

**Erledigt (Branch `claude/lieferung-pruefen`, noch nicht live, Version 3.9, `CACHE` bestellapp-20):**
- Bestellliste: Knopf ⛔ „nicht verfügbar“ je Zeile. Zählt für den Fortschritt als erledigt, kommt beim Speichern
  nicht in `items`, sondern getrennt in `history[].na` (Bestellverlauf bleibt sauber). ↩ nimmt es zurück.
- Neu `lieferschein.js`: Tabacon-Packzettel fotografieren, offline lesen (Tesseract, eigenes Wort-Layout statt
  Tesseract-Zeilen, weil schräge/gewölbte Fotos die Preise sonst um eine Zeile verschieben). Jede Zeile wird gerechnet
  geprüft (Gesamt ÷ Einzel = ganze Menge), dazu die Summenzeile; bei Unsicherheit zweiter Durchgang mit adaptiver
  Schwelle. Unklare Mengen trägt Kevin von Hand ein, unlesbare Fotos werden abgelehnt.
- „📦 Lieferung prüfen“ (Tabacon-Bestellliste und „Frühere Bestellungen“): Abgleich mit der letzten Bestellung
  (passt / Menge anders / fehlt / nicht bestellt / trotz „nicht verfügbar“ geliefert), fehlende Behälter „n von m“,
  einmalige Zuordnung Artikelnummer ↔ Workie-Produkt (`product.art.tabacon`) mit Namensvorschlag.
- „💶 Preisänderungen“: letzter KVP je Artikel in `waren.preise`; weicht ein neuer Zettel ab, Eintrag in
  `waren.aenderungen` (bei Gebinden auch je Schachtel). Abhaken „In der Kasse geändert“, Liste teilen.
  EK steht nicht auf den Packzetteln → bisher nur VK (Kevins Entscheidung 09.12.).
- Aufgaben: „Hermes / DPD / GLS: Pakete an Fahrer übergeben und Pakete erhalten“ an jedem Arbeitstag (`SEED_VERSION` 3).
- `waren`, `art`, `na`, `lieferung` über `normalize…()`, in Sicherung und Wiederherstellungspunkten.
- 17 neue Checks in `tests/test.html` (erfundener, schräg verzerrter Zettel). Mit drei echten Fotos lokal geprüft
  (nicht im Repo): zwei Zettel fehlerfrei mit bestätigter Summe (6 und 22 Positionen), ein unscharfes Foto korrekt
  abgelehnt. `tests/zettel-probe.html` zeigt den Rohtext für Fotos in `tests/privat/` (per `.gitignore` ausgeschlossen).

**Offen / am PC zu prüfen:**
- ⚠ Schon auf `main` (seit `gpt/bilder-wiederherstellen`) schlägt „Nur-Bilder-Wiederherstellung lässt alle übrigen
  App-Daten unverändert“ fehl (`route` ändert sich, vermutlich durch `photo = true` beim Wiederherstellen). Außerdem blockiert das
  abschließende `alert()` dieser Funktion `tests\run-test.ps1` im unsichtbaren Chrome (läuft bis zur Zeitgrenze).
  Getestet wurde deshalb mit einem Rahmen ohne Pop-ups: 1 Fehler (dieser), alles andere OK.
- Lekkerland-Zettel: anderes Layout, kommt, sobald Kevin Fotos schickt.
- Erkennung auf Kevins Handy (Geschwindigkeit, ca. 5–15 s pro Zettel) noch nicht live ausprobiert.

## 08.12.2026 · ChatGPT

**Erledigt auf Branch `gpt/bilder-wiederherstellen` (noch nicht live, Version 3.8, `CACHE` bestellapp-19):**
- Neue Funktion „Nur Produktbilder wiederherstellen“: liest Produkt-IDs und Fotos aus einer Workie-Sicherung und ergänzt ausschließlich fehlende Bilder zu Produkten, die bereits in der aktuellen App vorhanden sind.
- Vorher wird ein Wiederherstellungspunkt angelegt. Produktnamen, Reihenfolge, Zähler, Aufgaben, Bestellungen, Historie und ProGas-Daten werden nicht aus der Sicherung übernommen.
- Neue Browser-Tests für die selektive Wiederherstellung und den Erhalt der übrigen App-Daten.

**Offen / am PC zu prüfen:**
- `tests\\run-test.ps1` und `tests\\screenshots.ps1` ausführen; Ergebnis noch nicht lokal geprüft.
- Pull Request prüfen und erst nach Kevins Freigabe nach `main` mergen (GitHub Pages = live).

Neueste Einträge oben. Jeder Eintrag: Datum · wer · was erledigt · was offen / in Arbeit.
Vor dem Arbeiten lesen, nach dem Arbeiten ergänzen (siehe AGENTS.md).

## 03.12.2026 · Claude Code (Auftrag TASK-20261203-008)

**Erledigt (Branch `claude/task-20261203-008`, noch nicht live, Version 3.7, `CACHE` bestellapp-18):**
- Lokale Bestellhistorie (Stufe 1 aus `docs/automatisierung-testkatalog.md`, H-01 bis H-04): „Bestellliste löschen“
  bietet „Als abgeschickt speichern“, „Verwerfen“ (mit der bisherigen Sicherheitsabfrage) und „Abbrechen“.
  Gespeichert wird `history: [{ id, sup, at, started, items: [{ id, name, qty }] }]` im `localStorage`, erst danach
  gehen die Zähler auf 0. Schlägt das Speichern fehl, wird nichts zurückgesetzt (Hinweis per `alert`).
- Fenster „Frühere Bestellungen“ (Knopf in der Bestellliste, Reiter Lekkerland/Tabacon, neueste oben).
- Historie in Sicherung, Laden der Sicherung und Wiederherstellungspunkten; `normalizeHistory()` macht aus fehlender
  oder kaputter Historie eine leere bzw. bereinigte.
- Neue Checks in `tests/test.html` (Abbrechen, Verwerfen, Speichern, Speicherfehler, Lieferantentrennung, Neustart,
  Ansicht, Wiederherstellungspunkt, Sicherung speichern/laden, alte Sicherung ohne Historie).

**Offen / am PC zu prüfen:**
- `tests\run-test.ps1` wurde NICHT ausgeführt (für unbeaufsichtigte Aufträge nicht freigegeben). Vor dem Mergen
  laufen lassen, muss „ALLES OK“ melden; ggf. Screenshots ansehen.
- Die Historie wächst ohne Grenze. Bei rund zwei Bestellungen pro Woche ist das unkritisch, eine Aufräum-Funktion
  gibt es noch nicht.

## 03.12.2026 · Claude Code (Auftrag TASK-20261203-007)

**Erledigt:**
- Neue Planungsunterlage `docs/automatisierung-testkatalog.md`: Ist-Zustand (Dateien, Datenstrukturen), Testkatalog
  (ca. 80 Fälle: Kassenvorschläge, Rundgang, Artikelzuordnung, Neuanlage, Gebinde „10x22“, Preisvergleich,
  Barcode-Historie, amtlicher Tabak-VK, Bestellhistorie/Warenkorb, Lieferschein-OCR/Wareneingang),
  Machbarkeitsmatrix Kasse/Tabacon/Lekkerland, Risiken, Stufenplan.
- Keine App-Datei geändert (kein `CACHE`-/`VERSION`-Wechsel nötig). Tests nicht gelaufen, da keine Laufzeitänderung.

**Offen:**
- Recherche: Kassensystem und Exportmöglichkeit; Import/Schnellerfassung und Nutzungsbedingungen der Webshops von
  Tabacon und Lekkerland (ohne Internet nicht geprüft).
- Entscheidungen Kevin: erster Schritt (Vorschlag: Bestellhistorie), eigener Ist-Bestand ja/nein, zentrale
  Synchronisierung ja/nein.

## 27.11.2026 (Nachtrag) · Claude Code

**Geklärt:** Am 17.11. und 24.11. gab es KEINE Meldungen (vergessen). Die Übermittlung vom 27.11. in der App ist
echt und bleibt so: Vorwoche = 10.11. (64717), Gesamtstand 66049 → 1332 ltr. für gut zwei Wochen. Nichts nachtragen.
Workie rechnet bei vergessenen Wochen ohnehin ab der letzten gespeicherten Übermittlung (mit Hinweis).

## 27.11.2026 · Claude Code

**Erledigt (live, Version 3.6):**
- ProGas-Bereich: Foto der Hectronic-Säule → eigener 7-Segment-Leser (`segmentLesen` in `gas.js`) liest den
  Gesamtstand im Feld „Abgabe Liter“, Tesseract nur als Rückfall. Formular-Karte wie das Papierformular,
  Fehltankung (z. B. Eichung), Verlauf, Löschen der neuesten Übermittlung, Verwerfen.
- Vorwoche = immer die letzte gespeicherte Übermittlung (vergessene Montage werden mitgerechnet, mit Hinweis);
  ProGas-Aufgabe bleibt nach verpasstem Montag stehen.
- Papiermeldungen 5.11. und 10.11.26 einmalig eingespielt (`GAS_PAPIER`), Preis 115,90 € pro 100 ltr vorbelegt.
- Scroll-Leiste rechts in der Bestellung.
- 160 Browser-Tests grün, echtes Säulenfoto als Test (`tests/fotos/saeule-66049.jpg`).

**Offen:**
- ~~Papiermeldungen 17.11./24.11.~~ – geklärt, gab es nicht (siehe Nachtrag oben).
- Erkennung weiter an echten Fotos beobachten (neue Fotos als Testbilder in `tests/fotos/` aufnehmen).
