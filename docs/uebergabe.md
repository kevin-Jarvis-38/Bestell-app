# Übergabe-Protokoll

## 16.12.2026 · Claude Code (Auftrag TASK-20261215-001) · Fortsetzung nach Kevins Antwort „A“

**Erledigt:** Nach Kevins Antwort auf die Rückfrage APR-20261215-001 erneut versucht, `tests\run-test.ps1` auszuführen.
Der Aufruf wurde vom Auftragsmanager wieder **abgelehnt** (PowerShell und Bash gesperrt). Die Sperre wurde nicht
umgangen. Den Code von gestern (Commit 0de198f) habe ich noch einmal durchgelesen und keinen Fehler gefunden. Am
App-Code hat sich nichts geändert.

**Tests:** weiterhin **nicht ausgeführt**.

**Offen / am PC zu prüfen:** wie im Eintrag vom 15.12.: `tests\run-test.ps1` von Hand laufen lassen (muss
„ALLES OK“ melden), erst danach mergen. Damit unbeaufsichtigte Aufträge testen können, muss der Testbefehl in den
Freigaben des Auftragsmanagers erlaubt werden.

## 15.12.2026 · Claude Code (Auftrag TASK-20261215-001) · Produktbilder bleiben erhalten

**Erledigt (Branch `claude/task-20261215-001`, noch nicht live, Version 3.12, `CACHE` bestellapp-23):**

Ursache (Codepfad in Version 3.11, `app.js`):
- `init()` hat beim Start jedes Foto in der IndexedDB **gelöscht**, dessen Produkt-ID gerade nicht in `state.route`
  stand („Foto eines gelöschten Produkts“). War die Produktliste beim Start einmal unvollständig, war das Foto für
  immer weg. Ein Produkt wird aber schon von selbst mit seinem Foto gelöscht (`deleteEntry`), die Bereinigung war
  also unnötig.
- Wie die Liste unvollständig wird, reproduzierbar: Workie ist **zweimal offen** (installierte App und Browser-Tab bzw.
  ein alter Tab). Jede Instanz hält ihren eigenen Stand im Speicher und schreibt ihn bei jedem `save()` komplett
  zurück, schon beim Scrollen. Szenario: In Instanz B bekommt ein Produkt ein Foto (oder ein neues Produkt mit Foto
  wird angelegt) → in Instanz A wird gescrollt → A überschreibt den Stand mit `photo: false` bzw. ohne das neue
  Produkt. Folge: Das Foto ist zwar in der IndexedDB, wird aber nicht angezeigt (`thumb()` verlangt `p.photo`), und
  „Nur Produktbilder wiederherstellen“ hält es nicht für fehlend. Beim neuen Produkt löscht der nächste Start das
  Foto. Beides sieht für Kevin aus wie „Foto weg, neu hochladen“.
- Weitere Verlustwege: Ein unlesbarer Stand im `localStorage` ergab eine leere Liste → alle Fotos gelöscht, und der
  Stand wurde gleich überschrieben. `replaceAll()` (Sicherung laden, Zurückholen) hat erst alle Fotos gelöscht und
  dann einzeln neu geschrieben: Brach das ab, oder fehlte ein Produkt in der Sicherung, waren Fotos weg.
- `navigator.storage.persist()` wurde aufgerufen, das Ergebnis aber nie geprüft. Ohne Erlaubnis darf der Browser
  bei Platzmangel den Speicher leeren. Ob das auf Kevins Handy passiert ist, lässt sich ohne das Handy nicht sagen.
- Welcher Weg auf Kevins Handy tatsächlich zugeschlagen hat, kann ich ohne das Handy nicht feststellen. Am besten
  passt der Weg „zweimal offen“ zu „Produkt noch da, Foto weg“.

Behoben:
- Beim Start wird nichts mehr gelöscht (`attachPhotos()`): Fotos ohne Produkt bleiben liegen, eine fehlende
  Markierung „hat Foto“ wird nachgetragen, wenn das Foto da ist.
- Ereignis `storage`: Jede Instanz übernimmt sofort den Stand, den eine andere gespeichert hat (eigene Ansicht bleibt).
- `replaceAll()` schreibt die Fotos der Sicherung in **einer** Transaktion und löscht keine anderen mehr (nur das
  Gaszähler-Foto des alten Stands). Sicherung laden nimmt nur eingebettete `data:`-Bilder an.
- Wiederherstellungspunkte nehmen die Fotos aller Produkte auf, auch wenn die Markierung fehlt.
- IndexedDB: fehlgeschlagenes Öffnen wird beim nächsten Zugriff wiederholt, eine vom Browser geschlossene Verbindung
  wird neu geöffnet (`openTx`), `onversionchange` schließt sauber, Abbrüche werden als Fehler gemeldet.
- Dauerhaftes Speichern: `persisted()` prüfen, sonst `persist()` anfragen. Das Ergebnis steht im Sicherungsfenster,
  dazu ein Hinweis bei Ladefehlern, bei Produkten ohne gespeichertes Foto und bei Fotos ohne Produkt.
- Unlesbarer Stand wird vor dem Überschreiben unter `bestellapp-defekt` aufgehoben.
- Bearbeiten eines Produkts, das inzwischen gelöscht wurde, legt es mit derselben ID neu an. Vorher hätte
  `splice(-1)` das letzte Element des Laufwegs entfernt.
- 16 neue Checks in `tests/test.html`, Abschnitt „Produktbilder dauerhaft erhalten“: zwei Neustarts, Produkt fehlt beim
  Start, unlesbarer Stand, fehlende Markierung, zweite Instanz, Umbenennen und Verschieben, Sicherung speichern und
  laden, alte Sicherung ohne Fotos, Persistenz-Anzeige, geschlossene DB-Verbindung, Produkt löschen.

**Tests:** **Nicht ausgeführt.** `tests\run-test.ps1` ist für unbeaufsichtigte Aufträge nicht freigegeben, und auch
`node --check` wurde abgelehnt. Die Änderungen sind nur durch sorgfältiges Lesen geprüft.

**Offen / am PC zu prüfen:**
- `tests\run-test.ps1` laufen lassen, muss „ALLES OK“ melden. Besonders auf die neuen Checks und auf die älteren
  Sicherungs-, Wiederherstellungs- und Nur-Bilder-Checks achten.
- Auf dem Handy im Sicherungsfenster nachsehen, ob „dauerhaft gespeichert“ angezeigt wird. Wenn nicht: Workie
  über „Zum Startbildschirm hinzufügen“ installieren.
- Workie nach Möglichkeit nur an **einer** Stelle offen haben. Mit der Änderung ist das zwar abgesichert, aber
  ungetestet auf dem Handy.
- Fotos, die schon gelöscht sind, bringt das nicht zurück. Dafür gibt es „Nur Produktbilder wiederherstellen“ mit
  einer älteren Sicherung.
- ⚠ Der offene Branch `claude/task-20261214-001` nutzt ebenfalls Version 3.12 / `bestellapp-23` und ändert `app.js`.
  Wer zuletzt gemergt wird, muss `VERSION` und `CACHE` noch einmal erhöhen und Konflikte auflösen.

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
