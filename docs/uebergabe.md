# Übergabe-Protokoll

Neueste Einträge oben. Jeder Eintrag: Datum · wer · was erledigt · was offen / in Arbeit.
Vor dem Arbeiten lesen, nach dem Arbeiten ergänzen (siehe AGENTS.md).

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
