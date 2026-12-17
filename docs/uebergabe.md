# Übergabe-Protokoll

## 17.12.2026 · Claude Code (Auftrag TASK-20261215-003) · erledigt: PR-reif mit Status „Tests nicht ausgeführt“ · offen: Testlauf vor dem Merge

Siehe Nachtrag 5 im Eintrag vom 16.12.2026 direkt darunter.

## 16.12.2026 · Claude Code (Auftrag TASK-20261215-003) · erledigt: Sortierung + Tests ergänzt · offen: Testlauf

**Erledigt (Branch `claude/task-20261215-003`, basiert auf `main`, noch nicht live, Version 3.14, `CACHE` bestellapp-25):**
- Bestellliste durchgehend alphabetisch: Die Liste war schon vorher je Lieferanten-Reiter nach Namen sortiert
  (`byName`), aber Satz- und Sonderzeichen zählten mit. Dadurch konnte z. B. „L&M Rot …“ vor „LM Blau“ und
  „LM-Rot …“ hinter „LM Rot …“ landen, also „LM Blau“ mitten zwischen den Rot-Einträgen.
- Neu `sortName()` in `app.js`: Verglichen wird ein bereinigter Name (`&`, `+`, Apostrophe, Punkte wie in „L.M.“ und
  unsichtbare Zeichen fallen weg; Bindestrich, Schrägstrich, Emojis und Mehrfach-Leerzeichen zählen als ein
  Leerzeichen; Dezimalzahlen wie „0,5“ bleiben). Deutscher Vergleich: Umlaute wie Grundbuchstabe, Groß-/Kleinschreibung
  egal, Zahlen als Zahl („2“ vor „10“). Bei Gleichstand entscheiden genauer Name und ID, die Reihenfolge ist also immer
  gleich, egal wie der Laufweg sortiert ist. Gilt überall, wo `byName` benutzt wird: Bestellliste, Teilen, gespeicherte
  Bestellungen, Produktauswahl beim Lieferschein. Temporäre Produkte werden mit einsortiert (war schon so).
- Scroll-Leiste der Bestellliste zeigt den Anfangsbuchstaben nach demselben Schlüssel (z. B. „L“ statt Emoji).
- Keine Datenänderung: Laufweg, IDs, Lieferanten, Mengen, Haken, „nicht verfügbar“ und Verlauf bleiben, wie sie sind.
  Es wird nur die Anzeige sortiert.
- Neuer Testblock „Bestellliste durchgehend alphabetisch“ in `tests/test.html` (13 Checks: ähnliche LM-Namen, beide
  Lieferanten, Umlaute, Groß-/Kleinschreibung, Zahlen, temporäres Produkt, Teilen, Mengenänderung, Haken, Neustart,
  umgekehrter Laufweg, Daten unverändert).

**Tests:** NICHT ausgeführt. `tests\run-test.ps1` ist für unbeaufsichtigte Aufträge nicht freigegeben, Node/PowerShell
waren in diesem Lauf ebenfalls gesperrt. Code nur von Hand geprüft.
Nachtrag 16.12.2026 (Fortsetzung nach Kevins Freigabe APR-20261216-002): Kevin hat den Testbefehl freigegeben, die
Agent-Umgebung hat `powershell -ExecutionPolicy Bypass -File tests\run-test.ps1` aber weiterhin abgelehnt (PowerShell-
und Bash-Werkzeug „don't ask mode“). Tests deshalb weiter NICHT gelaufen, kein PR bis zum grünen Testlauf.
Entscheidung Kevin: Bestelllisten bleiben je Lieferant getrennt, keine gemeinsame Liste.
Nachtrag 2, 16.12.2026 (Fortsetzung nach APR-20261216-003, Freigabe laut Kevin in `config.json` eingetragen): Der
Befehl `powershell -ExecutionPolicy Bypass -File tests\run-test.ps1` wurde trotzdem wieder abgelehnt („don't ask
mode“), genauso über das Bash-Werkzeug. `git status` lief dagegen. Die Freigabe kommt also in der Agent-Sitzung nicht
an (Schreibweise des Eintrags oder Konfiguration nicht neu geladen?). Tests weiter NICHT gelaufen. Code-Diff erneut
von Hand durchgesehen, keinen Fehler gefunden. Kein PR bis zum grünen Testlauf.
Nachtrag 3, 16.12.2026 (Fortsetzung nach APR-20261216-004, Antwort „A“): Testbefehl erneut versucht, über das
PowerShell-Werkzeug (`tests\run-test.ps1`) und das Bash-Werkzeug (`tests\\run-test.ps1` und `tests/run-test.ps1`).
Alle drei abgelehnt („don't ask mode“), `git status` lief. Tests weiter NICHT gelaufen, Code unverändert.
Vorschlag: Kevin lässt den Test einmal von Hand laufen, oder die Freigabe wird im Auftragsmanager für das
PowerShell-Werkzeug genau so eingetragen, wie der Befehl aufgerufen wird.
Nachtrag 4, 17.12.2026 (Fortsetzung nach APR-20261216-005, Antwort „B“: enge Allow-Regel nur für
`tests\run-test.ps1`): Testbefehl erneut versucht (`powershell -ExecutionPolicy Bypass -File tests\run-test.ps1` und
`tests\run-test.ps1` im PowerShell-Werkzeug, `tests\\run-test.ps1` im Bash-Werkzeug). Alle abgelehnt („don't ask
mode“), `git status` lief. Die Allow-Regel ist in der Agent-Sitzung also noch nicht wirksam. Claude Code hat sich die
Berechtigung bewusst nicht selbst in eine Einstellungsdatei geschrieben (eigene Rechte ausweiten, wirkt außerdem erst
in einer neuen Sitzung, und das Repo ist öffentlich). Die Regel muss im Auftragsmanager eingetragen werden, eng gefasst,
z. B. `PowerShell(powershell -ExecutionPolicy Bypass -File tests\run-test.ps1)`. Tests weiter NICHT gelaufen, Code
unverändert, kein PR bis zum grünen Testlauf.
Nachtrag 5, 17.12.2026 (Fortsetzung nach APR-20261217-003, Kevin: ohne weitere Handarbeit weitermachen, PR zur
Prüfung mit Status „Tests nicht ausgeführt“ erlaubt, nicht mergen): Testbefehl noch einmal versucht (PowerShell-Werkzeug
mit `powershell -ExecutionPolicy Bypass -File tests\run-test.ps1`, Bash-Werkzeug mit `tests/run-test.ps1`). Beide
abgelehnt („don't ask mode“). Keine Rechte umgangen oder selbst eingerichtet. Code-Diff (`app.js`, `sw.js`) erneut von
Hand gelesen, keinen Fehler gefunden, Code unverändert.
**Status: Tests nicht ausgeführt.** Der Branch geht so als PR zur Prüfung an Kevin. Nicht mergen und nicht nach `main`
veröffentlichen, bevor `tests\run-test.ps1` „ALLES OK“ gemeldet hat.

**Offen / am PC zu prüfen:**
- `tests\run-test.ps1` laufen lassen, muss „ALLES OK“ melden (auch die neuen Checks).
- Bleiben bei Kevins echten Namen noch Ausreißer, bitte die genaue Schreibweise der betroffenen Einträge notieren
  (z. B. „L & M“ mit Leerzeichen wird als „L M“ sortiert, also vor „LM …“).
- Die Bestellliste bleibt je Lieferant getrennt (Reiter Lekkerland/Tabacon), so von Kevin entschieden (APR-20261216-002).
- Testbefehl in der Berechtigungsliste des Auftragsmanagers wirklich eintragen, dann Tests laufen lassen.
- `VERSION`/`CACHE` überschneiden sich mit den offenen Branches `claude/task-20261215-001` (3.12, -23) und
  `claude/task-20261215-002` (3.13, -24); hier deshalb 3.14 / -25. Beim Mergen in Reihenfolge prüfen.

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
