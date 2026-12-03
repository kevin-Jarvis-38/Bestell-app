# Workie: Testkatalog und Machbarkeitsanalyse „Automatisierte Bestellung und Warenwirtschaft“

Stand: 03.12.2026 · erstellt von Claude Code (Auftrag TASK-20261203-007) · Grundlage: Code auf Commit `8936ab8`
(Version 3.6, `CACHE = 'bestellapp-17'`).

Das ist eine **Planungsgrundlage**. Es wurde nichts an der App geändert. Alle Testfälle für neue Funktionen
beschreiben ein **Soll-Verhalten**, das es noch nicht gibt. Alle Beispieldaten (Preise, Artikelnummern, Barcodes)
sind **erfunden** und nur zur Veranschaulichung gedacht.

Kennzeichnung im ganzen Dokument:

| Zeichen | Bedeutung |
|---|---|
| ✅ **nachgewiesen** | steht so im Code bzw. ist durch vorhandene Tests in `tests/test.html` abgedeckt |
| 🟡 **plausibel** | technisch naheliegender Ansatz, aber in diesem Projekt weder gebaut noch geprüft |
| ❓ **ungeklärt** | fehlende Information; ohne Zugang zu echten Systemen oder ohne Kevins Entscheidung nicht zu beantworten |

---

## 1. Ist-Zustand von Workie

### 1.1 Dateien

| Datei | Inhalt (Bezug zur geplanten Warenwirtschaft) |
|---|---|
| `app.js` | Zustand, `normalize…()`, Laufweg, Zähler, Bestellliste, Teilen, Sicherung/Wiederherstellung |
| `aufgaben.js` | Bestelltage (`lekkerlandDay`, `tabaconDay`), Aufgabe „Rechnungen und Lieferscheine ablegen“ (nur Erinnerung) |
| `gas.js` | Foto aufnehmen → verkleinern → eigener 7-Segment-Leser (`segmentLesen`) → Tesseract-Rückfall (`readMeter`, `pickReading`) |
| `ocr/` | Tesseract.js 5.1.1 mit **nur englischem Modell** (`eng.traineddata.gz`) |
| `sw.js` | Offline-Speicher, `fetch` nur für eigene Dateien (kein Server, keine fremden Adressen) |
| `index.html` | Produktfenster (`#productDlg`): Foto, Name, „Bestellen bei“, Soll-Bestand, Abschnitt, Position |
| `tests/test.html` | 160 Browser-Checks (Stand 27.11.2026 laut `docs/uebergabe.md`) |
| `tests/demo.html` | Beispieldaten für Screenshots (erfundene Produkte) |

### 1.2 Datenstrukturen (✅ nachgewiesen, `app.js` Zeilen 30–52 und `fixEntry`)

Gespeichert im `localStorage` unter `bestellapp`:

```js
route: [                                 // ein Laufweg für alle Lieferanten
  { id, kind: 'section', name, emoji },
  { id, kind: 'product', name, photo: true|false, soll: Zahl|null,
    sup:   { lekkerland: true|false, tabacon: true|false },
    count: { lekkerland: 0, tabacon: 0 } },
]
orders: { lekkerland: { started: Zeitstempel|null, done: { produktId: MengeBeimAbhaken } }, tabacon: { … } }
tasks:  { … }   // aufgaben.js
gas:    { price, draft, abzug, prevDraft, seed, entries: [{ id, day, reading, prev, price, liters, abzug, euro }] }
ui:     { mode, supplier, view, scroll, lastBackup, newSup }
```

Fotos (Produkt-ID → JPEG, max. 480 px) und Wiederherstellungspunkte liegen in der IndexedDB `bestellapp-fotos`
(Stores `fotos`, `punkte`). Sicherung = JSON-Datei `{ app: 'bestellapp', version: 3, route, orders, tasks, gas, photos }`.

### 1.3 Was es für die Warenwirtschaft **schon** gibt

| Fähigkeit | Wo | Status |
|---|---|---|
| Produkt mit Name, Foto, Lieferanten-Häkchen | `fixEntry`, `saveEntry` | ✅ |
| Ein Produkt kann bei **beiden** Lieferanten bestellt werden (eigener Zähler je Lieferant) | `sup`, `count` | ✅ |
| Soll-Bestand je Produkt (ganze Zahl ≥ 0, **ohne Einheit**) | `p.soll`, Anzeige „Soll 6“ in `countRow` | ✅ |
| Laufweg mit Abschnitten, Suche, Durchgehen mit +1/−1 | `renderCount`, `changeCount` | ✅ |
| Bestellliste live aus Zählern > 0, Abhaken „am PC eingegeben“, Erkennen nachträglicher Änderung | `orderItems`, `toggleDone`, `orderRow` | ✅ |
| Bestellliste als Text teilen (`3× Produktname`) | `shareOrder` | ✅ |
| Foto aufnehmen und offline Ziffern lesen, Plausibilitätsprüfung gegen Vorwert | `gas.js` `readMeter`, `pickReading` | ✅ (nur Zählerstand der Säule) |
| Alte Daten bleiben über `normalize…()` ladbar | `normalize`, `normalizeOrder`, `migrateV1` | ✅ |
| Wiederherstellungspunkte, Sicherung/Laden | `takeSnapshot`, `#exportBtn`, `#importBtn` | ✅ |

### 1.4 Was es **nicht** gibt (✅ nachgewiesen durch Fehlen im Code)

- **Kein Ist-Bestand.** Workie kennt nur Soll und die Bestellmenge (`count`). Ein „aktueller Bestand“ wird nirgends
  gespeichert.
- **Keine Bestellhistorie.** `clearOrder()` setzt die Zähler auf 0 und `orders[k]` auf `{ started: null, done: {} }`.
  Danach ist die Bestellung weg (außer in einem zufälligen Wiederherstellungspunkt). Mengenempfehlungen aus
  früheren Bestellungen haben deshalb heute **keine Datengrundlage**.
- **Keine Artikelnummern, Barcodes, Gebinde, Einheiten, Preise** (EK oder VK) an Produkten.
- **Keine Kassen- oder Lieferanten-Anbindung**, kein Server, kein Konto. `fetch` gibt es nur für eigene App-Dateien
  (`sw.js`, `ocrPrefetch`) und zum Umwandeln von Fotos beim Laden einer Sicherung. AGENTS.md: „Die App schickt nie
  Daten irgendwohin.“
- **Kein Barcode-Scanner.** Fotos kommen nur über `<input type="file" capture>`; es gibt keinen Kamera-Livestream
  und keine Barcode-Erkennung.
- **Keine Texterkennung für Belege.** Tesseract ist auf Ziffern eingeschränkt
  (`tessedit_char_whitelist: '0123456789'`) und hat nur das englische Modell. Lieferschein-OCR bräuchte mindestens
  andere Einstellungen, vermutlich ein deutsches Modell (neue Datei, ca. mehrere MB) und eine eigene Auswertung der
  Tabellenzeilen.
- **Die Daten liegen nur auf dem Handy.** Am PC (wo bestellt wird) gibt es keinen Zugriff außer über eine
  Sicherungsdatei oder den geteilten Text.

---

## 2. Vorgeschlagenes Datenmodell (🟡 plausibel, nur als Diskussionsgrundlage)

Alle Felder wären **optional** und kämen über `normalize…()` mit Standardwert dazu, damit alte Sicherungen ladbar
bleiben (Regel aus AGENTS.md). Namen sind Vorschläge.

```js
// am Produkt (zusätzlich zu den heutigen Feldern)
kategorie: 'tabak' | 'normal' | null,        // steuert VK-Weg (Abschnitt 3.8)
basis: { einheit: 'Schachtel' | 'Stück' | 'g' | 'ml' | null, bestaetigt: false },
ist: { menge: Zahl|null, stand: 'JJJJ-MM-TT'|null, quelle: 'kasse'|'hand'|null },
barcodes: [{ code, ebene: 'einzel'|'stange'|'karton', faktor, von, bis: null|Datum, quelle }],
lieferant: {
  lekkerland: { artikelNr, bezeichnung, gebinde: { text: '10x22', ebenen: [...], bestaetigt: true }, ekLetzter, verknuepftAm },
  tabacon:    { … },
},
vk: { art: 'amtlich'|'kalkuliert', preis, quelle, gueltigAb, historie: [...] },

// neu im Zustand
history: [{ id, lieferant, abgeschicktAm, positionen: [{ produktId, artikelNr, bezeichnung, gebindeText,
            gebindeMenge, basisMenge, preisJeGebinde, preisJeBasis }] }],
wareneingang: [{ id, bestellungId, lieferscheinFoto, ocrPositionen: [...], scans: [...], abweichungen: [...], geprueft }],
```

Grundsätze, die für alle Testfälle gelten:

1. **Nichts wird geraten.** Ist eine Einheit, ein Faktor oder eine Zuordnung nicht sicher, wird sie als
   „unbestätigt“ markiert und Kevin vorgelegt. Unbestätigte Werte fließen nicht in Vergleiche ein.
2. **Nichts wird stillschweigend überschrieben.** Barcodes, Preise und Artikelzuordnungen bekommen eine Historie.
3. **Workie schickt nichts ab.** Die Bestellung schickt Kevin selbst am PC ab.

---

## 3. Testkatalog

Aufbau je Testfall: **Vorbedingung/Daten → Aktion → Erwartet.** Alle Fälle mit „(neu)“ beschreiben Soll-Verhalten
künftiger Funktionen und sind heute **nicht** prüfbar. Fälle mit „(Ist)“ beschreiben heutiges Verhalten, das
erhalten bleiben muss (Regressionsschutz).

### 3.1 Bestellvorschläge aus Kassendaten (simuliert)

Solange keine Kasse angebunden ist, wird eine Datei simuliert, z. B. CSV `kasse-bestand.csv`:

```
barcode;bezeichnung;bestand;mindestbestand
2000000000015;Cola 0,5 l;5;12
2000000000022;Chips Paprika 175 g;8;6
2000000000039;Energy 0,25 l;0;24
2000000000046;Unbekannter Artikel;1;3
```

Alle Barcodes in diesem Dokument sind erfunden und liegen im Bereich `20…` (laut GS1 für interne Zwecke
vorgesehen), damit sie nicht mit echten Artikeln verwechselt werden. Die Prüfziffern sind gültig (EAN-13).

| ID | Vorbedingung / Daten | Aktion | Erwartet |
|---|---|---|---|
| K-01 (neu) | Produkte „Cola 0,5 l“ (Barcode …015, Soll 12, Lekkerland) und „Energy 0,25 l“ (…039, Soll 24) in Workie | CSV oben importieren | Vorschläge: Cola (5 < 12), Energy (0 < 24). Chips **nicht** (8 ≥ 6). |
| K-02 (neu) | wie K-01 | Vorschlagsmenge ansehen | Vorschlag = Soll − Bestand: Cola 7, Energy 24 (in Basiseinheit „Flasche/Dose“). Umrechnung in Gebinde erst, wenn Gebinde bestätigt ist (siehe 3.5). |
| K-03 (neu) | Barcode …046 ist in Workie unbekannt | Import | Zeile erscheint unter „Nicht zugeordnet“, nicht als Bestellvorschlag; Zähler unverändert. |
| K-04 (neu) | Workie-Soll für Cola = 12, Kasse-Mindestbestand = 10 | Import | Workie zeigt beide Werte und markiert die Abweichung. Es wird **nicht** automatisch eins vom anderen überschrieben. |
| K-05 (neu) | Datei mit Bestand „abc“ oder fehlender Spalte | Import | Zeile wird abgewiesen und mit Grund angezeigt; restliche Zeilen werden verarbeitet; nichts wird gespeichert, bevor Kevin bestätigt. |
| K-06 (neu) | Kevin hat bei Cola schon 3 gezählt (`count.lekkerland = 3`) | Import schlägt 7 vor | Der vorhandene Zähler bleibt 3; der Vorschlag 7 steht daneben zum Übernehmen. Kein stilles Überschreiben. |
| K-07 (neu) | Vorschläge aus K-01 | Kevin übernimmt nur Energy | Nur `count.lekkerland` von Energy wird 24 (bzw. Gebindemenge), Cola bleibt 0. |
| K-08 (neu) | Datei ist für einen anderen Tag (Datum in Datei älter als 2 Tage) | Import | Warnhinweis „Kassenstand ist vom …“; Import nur nach Bestätigung. |

### 3.2 Manuelle Kontrolle und Auswahl beim Ladenrundgang

| ID | Vorbedingung / Daten | Aktion | Erwartet |
|---|---|---|---|
| R-01 (Ist) ✅ | Laufweg mit Abschnitten, Produkt nur bei Tabacon angehakt | Lieferant Lekkerland, „Durchgehen“ | Produkt erscheint nicht; Abschnitte ohne Lekkerland-Produkte erscheinen nicht (`visibleRoute`). |
| R-02 (Ist) ✅ | Produkt mit Soll 6 | Durchgehen | Pille „Soll 6“ sichtbar (`countRow`). |
| R-03 (Ist) ✅ | Produkt mit Zähler 3, abgehakt | Zähler auf 4 | Haken verschwindet, „geändert, vorher 3×“ erscheint (`orderRow`). |
| R-04 (neu) | Vorschläge aus K-01 vorhanden | Durchgehen | Produkte mit Vorschlag sind markiert (z. B. „Vorschlag 7“), Reihenfolge bleibt der Laufweg, nicht die Kassenreihenfolge. |
| R-05 (neu) | Produkt mit Ist 5 (Kasse, Stand gestern), Soll 12, Empfehlung 6 (siehe R-07) | Durchgehen | Zeile zeigt Ist 5 · Soll 12 · Empfehlung 6 mit Datum/Quelle des Ist-Werts. |
| R-06 (neu) | Kevin sieht im Regal tatsächlich 9 statt 5 | Ist von Hand auf 9 setzen | Ist = 9, Quelle „Hand“, Zeitstempel neu; der Kassenwert bleibt in der Historie sichtbar. Vorschlag wird auf 3 neu berechnet. |
| R-07 (neu) | Bestellhistorie Cola: 4 Bestellungen à 6, 6, 12, 6 in 4 Wochen | Empfehlung berechnen | Empfehlung = nachvollziehbare Regel (z. B. Median 6). Die Regel steht in der App dabei („Median der letzten 4 Bestellungen“). Bei < 3 Bestellungen: „zu wenig Daten“, keine Zahl. |
| R-08 (neu) | Vorschlag für ein Produkt, das Kevin nicht bestellen will | „Überspringen“ | Zähler bleibt 0, Produkt ist für diese Bestellung als „bewusst übersprungen“ markiert, Vorschlag kommt beim nächsten Import wieder. |
| R-09 (neu) | Offline (Flugmodus) | Rundgang komplett | Alles funktioniert wie heute; Vorschläge, Ist, Empfehlung kommen aus dem lokalen Stand. |

### 3.3 Produktzuordnung Workie ↔ Lieferantenartikel

| ID | Vorbedingung / Daten | Aktion | Erwartet |
|---|---|---|---|
| Z-01 (neu) | Workie-Produkt „Cola 0,5 l“ ohne Zuordnung; Lieferantenartikel Lekkerland `LL-100200` „Cola 0,5L PET 12x0,5“ | Zuordnen | `lieferant.lekkerland = { artikelNr: 'LL-100200', bezeichnung, gebinde: { text: '12x0,5', bestaetigt: false }, verknuepftAm }`. |
| Z-02 (neu) | Zuordnung aus Z-01 | nächste Bestellung | Artikelnummer wird ohne erneute Suche verwendet. |
| Z-03 (neu) | Produkt bei beiden Lieferanten (`sup` beide true) | Zuordnung nur für Lekkerland | Tabacon bleibt „nicht zugeordnet“; Bestellung bei Tabacon zeigt Hinweis statt Artikelnummer. |
| Z-04 (neu) | `LL-100200` ist schon „Cola 0,5 l“ zugeordnet | Versuch, `LL-100200` auch „Cola Zero 0,5 l“ zuzuordnen | Warnung „Artikelnummer ist schon … zugeordnet“; Speichern nur nach ausdrücklicher Bestätigung; beide Zuordnungen sichtbar. |
| Z-05 (neu) | Lieferant ersetzt `LL-100200` durch `LL-100201` | neue Nummer zuordnen | Alte Nummer bleibt mit Enddatum in der Historie, neue gilt ab heute. Frühere Bestellungen zeigen weiter die alte Nummer. |
| Z-06 (neu) | Produkt umbenennen | Name ändern | Zuordnung bleibt (hängt an `id`, nicht am Namen). |
| Z-07 (neu) | Produkt löschen (`deleteEntry`) | Löschen | Zuordnung verschwindet aus dem Produkt, **Bestellhistorie** behält Bezeichnung und Artikelnummer als Text. |

### 3.4 Erstmalige Produktanlage aus einem Bestellartikel

| ID | Vorbedingung / Daten | Aktion | Erwartet |
|---|---|---|---|
| N-01 (neu) | Lieferantenartikel (simuliert): `TC-55501`, „Zigaretten Marke X 10x20“, EK 80,00 € je Stange, Barcode Schachtel `2000000000053`, Barcode Stange `2000000000060` | „Als neues Produkt anlegen“ | Neues Produkt mit Name, Lieferant Tabacon, Artikelnummer, Gebinde „10x20“ (unbestätigt bis Kategorie gewählt), zwei Barcodes mit Ebene Schachtel/Stange. Kevin muss Abschnitt/Position im Laufweg wählen. |
| N-02 (neu) | Wie N-01, aber Feld Barcode fehlt | Anlegen | Produkt wird angelegt, Barcode-Feld leer und als „fehlt“ markiert; kein Platzhalter-Barcode. |
| N-03 (neu) | Name „Zigaretten Marke X“ existiert schon | Anlegen | Hinweis „gibt es schon – zuordnen statt neu anlegen?“ (verhindert Doppelte). |
| N-04 (neu) | Artikel ohne erkennbare Kategorie | Anlegen | Kategorie bleibt `null`, VK-Weg wird erst nach Auswahl angeboten; kein automatisches „tabak“ nur weil „Zig“ im Namen steht. |
| N-05 (neu) | Anlage aus N-01 | Alte Sicherung (Version 3.6) laden | Sicherung lädt fehlerfrei; Produkte ohne neue Felder bekommen Standardwerte (`normalize…`). |
| N-06 (neu) | Anlage während der Bestellung | Zähler | Das neue Produkt hat sofort den Zähler der Bestellmenge, erscheint in der Bestellliste. |

### 3.5 Gebinde erkennen und normalisieren („10x22“)

Regel: Ein Gebindetext wird **nur mit Produktkontext** gedeutet (Kategorie + bestätigte Basiseinheit). Ohne Kontext
wird er nur zerlegt, aber nicht in eine Einheit übersetzt.

| ID | Kontext | Eingabe | Erwartet |
|---|---|---|---|
| G-01 (neu) | Kategorie Zigaretten, Basis „Schachtel“ bestätigt | `10x22` | 1 Stange = 10 Schachteln à 22 Zigaretten; 10 Schachteln (Basis), 220 Zigaretten (Zusatzinfo). |
| G-02 (neu) | Zigaretten | `10 x 20`, `10X20`, `10*20` | Alle gleich: 10 Schachteln à 20. |
| G-03 (neu) | Getränke, Basis „Flasche“ | `12x0,5` / `12x0,5l` / `12 x 500 ml` | 12 Flaschen à 0,5 l; 6 l gesamt. Komma und Punkt als Dezimaltrenner. |
| G-04 (neu) | **kein** Kontext | `10x22` | Zerlegt in 10 × 22, Einheit **unbekannt**, Status „bitte bestätigen“. Kein Vergleich, keine Umrechnung. |
| G-05 (neu) | Getränke | `10x22` | Widerspruch (22 passt nicht zu Flaschengröße) → „bitte bestätigen“, nicht still übernehmen. |
| G-06 (neu) | Tabak (Feinschnitt), Basis „Dose“ | `5x115g` | 5 Dosen à 115 g; Vergleich je Dose und je 100 g möglich. |
| G-07 (neu) | Süßwaren | `24x50g` vs. Barcode-Ebene Karton | 1 Karton = 24 Stück; Scan des Karton-Barcodes bucht 24, Scan des Einzel-Barcodes 1 (siehe 3.10). |
| G-08 (neu) | Zigaretten | `8x20+2` oder `10x22 XL` | Nicht eindeutig zerlegbar → „bitte bestätigen“, Originaltext bleibt gespeichert. |
| G-09 (neu) | Bestätigtes Gebinde | gleicher Text beim nächsten Mal | Wird ohne Rückfrage übernommen (gemerkt am Produkt + Lieferant). |
| G-10 (neu) | `0x20`, `10x0`, `-5x20`, `1000x20` | Eingabe | Abgewiesen bzw. „unplausibel – bitte bestätigen“. |

### 3.6 Preis- und Mengenvergleich bei unterschiedlichen Gebinden

Vergleich immer je **bestätigter Basiseinheit**. Beispiel (Zahlen erfunden):

| Bestellung | Gebinde | Preis je Gebinde | je Schachtel | je Zigarette |
|---|---|---|---|---|
| alt (01.10.) | 10x20 | 80,00 € | 8,00 € | 0,400 € |
| neu (03.12.) | 10x22 | 85,00 € | 8,50 € | 0,386 € |

| ID | Vorbedingung / Daten | Aktion | Erwartet |
|---|---|---|---|
| P-01 (neu) | Tabelle oben, Basis Schachtel, beide Gebinde bestätigt | Vergleich | Hinweis: „Schachtelinhalt geändert (20 → 22)“. Preis je Schachtel +6,25 %, je Zigarette −3,4 % (0,400 € → 0,386 €). Beide Werte sichtbar, **kein** pauschales „teurer“/„billiger“. |
| P-02 (neu) | Alte Bestellung Gebinde unbestätigt | Vergleich | „Nicht vergleichbar – Gebinde der Bestellung vom 01.10. unbestätigt.“ Keine Prozentzahl. |
| P-03 (neu) | Getränke alt `24x0,33` für 12,00 €, neu `12x0,5` für 9,00 € | Vergleich | je Flasche: 0,50 € vs. 0,75 € – **nicht** vergleichbar, weil Flaschengröße anders; Vergleich je Liter: 1,52 €/l vs. 1,50 €/l. Hinweis auf geänderte Flaschengröße. |
| P-04 (neu) | Menge: alt 2 Stangen 10x20, neu 2 Stangen 10x22 | Mengenvergleich | 20 Schachteln in beiden Fällen; 400 vs. 440 Zigaretten. Empfehlung (R-07) rechnet in Schachteln. |
| P-05 (neu) | Lieferantenseite zeigt Preis inkl. MwSt., Historie exkl. | Vergleich | Nur vergleichen, wenn Steuerangabe bei beiden bekannt ist; sonst „Steuerangabe unklar“. ❓ Welche Angabe die Lieferantenseiten zeigen, ist ungeklärt. |
| P-06 (neu) | Preisänderung > 10 % je Basiseinheit | Vergleich | Deutlich markiert, Kevin bestätigt beim Speichern der Bestellung. |

### 3.7 Barcodewechsel, historische Barcodes, doppelte Zuordnungen

| ID | Vorbedingung / Daten | Aktion | Erwartet |
|---|---|---|---|
| B-01 (neu) | Produkt A mit Barcode `2000000000015` (aktiv seit 01.01.) | Neuer Barcode `2000000000077` für A wird gescannt | Abfrage „Neuer Barcode für A? Alter bleibt gültig / alter endet“. Nach Bestätigung: `…015` bekommt `bis`, `…077` neu mit `von`. **Kein Überschreiben.** |
| B-02 (neu) | Nach B-01 | Scan von `…015` (Altbestand im Regal) | Wird weiter A zugeordnet, Hinweis „alter Barcode“. |
| B-03 (neu) | `…077` gehört schon Produkt B | Versuch, `…077` A zuzuordnen | Fehler/Warnung „Barcode gehört schon zu B“. Speichern nur mit ausdrücklicher Auswahl (A, B oder abbrechen). |
| B-04 (neu) | Zwei aktive Produkte mit gleichem Barcode (z. B. aus altem Import) | App-Start / Prüfung | Liste „Mehrdeutige Barcodes“ zeigt beide; Scan dieses Barcodes fragt nach, statt eins zu wählen. |
| B-05 (neu) | Schachtel- und Stangen-Barcode am selben Produkt | Scan Stange | Ebene „Stange“, Faktor 10 → 10 Schachteln. |
| B-06 (neu) | Barcode mit falscher Prüfziffer (z. B. `2000000000016`, richtig wäre Prüfziffer 5) | Scan/Eingabe | „Barcode ungültig“ (EAN-13-Prüfziffer), nicht gespeichert. |
| B-07 (neu) | Barcode entfernen | Löschen | Nur als „beendet“ markieren; Historie bleibt für alte Bestellungen/Wareneingänge lesbar. |

### 3.8 Offizieller VK bei Zigaretten/Tabak (getrennt von normaler Kalkulation)

| ID | Vorbedingung / Daten | Aktion | Erwartet |
|---|---|---|---|
| V-01 (neu) | Produkt Kategorie `tabak` | Produktfenster öffnen | **Kein** Feld für Aufschlag/Marge; VK-Feld heißt „amtlicher Preis (laut Quelle)“ mit Pflichtangabe der Quelle. |
| V-02 (neu) | Tabak, VK 10,00 € (Quelle: Lieferantenangabe, 01.10.) | neue Quelle meldet 10,50 € ab 01.01. | Neuer Eintrag in `vk.historie`; alter Preis bleibt mit Zeitraum; Hinweis „Preisänderung Tabak – Kassenpreis prüfen“. |
| V-03 (neu) | Tabak, Kassen-VK 10,00 €, Quelle 10,50 € | Abgleich | Abweichung wird angezeigt, **nicht** automatisch korrigiert (Workie ändert die Kasse nie). |
| V-04 (neu) | Produkt Kategorie `normal`, EK 0,60 €, Aufschlag 40 %, MwSt. 19 % | Kalkulation | VK-Vorschlag 1,00 € (0,60 × 1,4 × 1,19 = 0,9996 → gerundet nach Regel). Rundungsregel muss von Kevin festgelegt werden ❓. |
| V-05 (neu) | Tabakprodukt | Versuch, Kalkulation anzuwenden | Nicht möglich; Kalkulationsfunktion ist für Kategorie `tabak` gesperrt. |
| V-06 (neu) | Tabak ohne Quelle | Speichern VK | Speichern nur mit Quelle (z. B. „Steuerzeichen abgelesen“, „Lieferant“); sonst Status „unbestätigt“. |

Hinweis 🟡: In Deutschland steht der Kleinverkaufspreis auf dem Steuerzeichen der Packung; das ist eine
naheliegende Quelle. Ob und wie Tabacon oder Lekkerland diesen Preis in ihren Daten ausweisen, ist ❓ ungeklärt.
Rechtliche Fragen wurden nicht geprüft.

### 3.9 Bestellhistorie und Übergabe in einen vorbereiteten Warenkorb

| ID | Vorbedingung / Daten | Aktion | Erwartet |
|---|---|---|---|
| H-01 (Ist) ✅ | Bestellliste mit Positionen | „Bestellliste löschen“ | Heute: Zähler 0, Bestellung weg, **keine Historie** (`clearOrder`). |
| H-02 (neu) | Bestellliste Tabacon: 2× Marke X (10x20, 80,00 €), 1× Feuerzeuge (50 St., 15,00 €) | „Bestellung abgeschickt“ | `history` bekommt Eintrag mit Datum, Lieferant, Positionen (Artikelnr., Bezeichnung, Gebinde, Menge, Preis, Basismenge); erst danach Zähler 0. |
| H-03 (neu) | Wie H-02 | „Bestellliste löschen“ **ohne** „abgeschickt“ | Abfrage „Als abgeschickt speichern oder verwerfen?“ – verhindert Verlust. |
| H-04 (neu) | Historie mit Einträgen | Sicherung erstellen und laden | Historie ist in der Sicherung und wird wieder geladen; Sicherung ohne `history` (alt) lädt mit leerer Historie. |
| H-05 (neu) | Bestellliste mit zugeordneten Artikeln | „Für den PC vorbereiten“ | Ergebnis z. B. als Datei/Text `Artikelnr;Menge` je Lieferant. Format hängt von der Lieferantenseite ab ❓. |
| H-06 (neu) | Position ohne Artikelnummer | „Für den PC vorbereiten“ | Position wird **nicht** weggelassen, sondern als „ohne Artikelnummer – von Hand eingeben“ aufgeführt. |
| H-07 (neu) | Warenkorb am PC vorbereitet | — | Workie (oder ein PC-Helfer) klickt **nie** „Bestellung absenden“. Kevin prüft und sendet selbst. |
| H-08 (neu) | Historie | Auswertung „letzte 4 Bestellungen von Produkt X“ | Liste mit Datum, Menge in Gebinde und Basiseinheit, Preis je Basiseinheit. |

### 3.10 Lieferschein-OCR, Barcode-Wareneingang, Abweichungsprüfung

Beispiel (erfunden): Bestellung Tabacon vom 03.12.: 2 Stangen Marke X (10x20), 1 Karton Feuerzeuge (50 St.).
Lieferschein: „TC-55501 Marke X 10x20 … 2“, „TC-70010 Feuerzeug … 1“.

| ID | Vorbedingung / Daten | Aktion | Erwartet |
|---|---|---|---|
| W-01 (neu) | Foto vom Lieferschein | OCR | Positionen mit Artikelnr., Bezeichnung, Menge werden vorgeschlagen und **immer** zur Bestätigung angezeigt (wie heute bei ProGas: Vorschlag + Foto vergleichen). |
| W-02 (neu) | OCR liest `TC-55501 … 2` | Abgleich mit Bestellung | Position passt (2 = 2). |
| W-03 (neu) | OCR erkennt Menge nicht sicher (z. B. „Z“ statt „2“) | OCR | Feld leer + „unsicher“, kein geratener Wert. |
| W-04 (neu) | Wareneingang: 20 Scans des Schachtel-Barcodes von Marke X | Scans abschließen | 20 Schachteln = 2 Stangen → passt zur Bestellung. |
| W-05 (neu) | 1 Scan Stangen-Barcode + 10 Scans Schachtel-Barcode | Scans abschließen | 10 + 10 = 20 Schachteln. Ebene wird je Scan angezeigt. |
| W-06 (neu) | Bestellt 2 Stangen, Lieferschein 2, gescannt 18 Schachteln | Abgleich | Abweichung „2 Schachteln fehlen (Scan) – Lieferschein sagt 2 Stangen“ zur manuellen Kontrolle. |
| W-07 (neu) | Lieferschein enthält Artikel, der nicht bestellt war | Abgleich | „Nicht bestellt geliefert“ markiert. |
| W-08 (neu) | Bestellt, aber weder auf Lieferschein noch gescannt | Abgleich | „Fehlt in Lieferung“ markiert. |
| W-09 (neu) | Unbekannter Barcode gescannt | Scan | „Unbekannt – Produkt wählen oder neu anlegen“; nichts wird automatisch gebucht. |
| W-10 (neu) | Alle Abweichungen geprüft | „Wareneingang abschließen“ | Eintrag in `wareneingang` mit Foto-Verweis, Scans, Abweichungen und „geprüft am“. Ist-Bestand wird nur erhöht, wenn Kevin das so festlegt ❓ (Bestandsführung Workie vs. Kasse). |
| W-11 (neu) | Offline im Lager | Scans und OCR | Funktioniert ohne Netz (OCR-Dateien vorher geladen, wie `workie-ocr-1`). |

---

## 4. Machbarkeitsmatrix

Belege: nur lokale Projektdateien. Es gab **keinen Internetzugriff** und **keine Anmeldung oder Kontaktaufnahme** bei
Anbietern. Alles in den Spalten „offen“ und „nicht prüfbar“ sind Recherchepunkte.

| | **Kasse** | **Tabacon** | **Lekkerland** |
|---|---|---|---|
| **Benötigt** | Export von Artikeln (Barcode, Bezeichnung, Bestand, Mindestbestand, VK), am besten als Datei (CSV) oder Schnittstelle | Artikelliste mit Artikelnr., Gebinde, EK, ggf. Barcode/amtlichem VK; Möglichkeit, einen Warenkorb vorzubefüllen (Import, Schnellerfassung, Schnittstelle) | wie Tabacon |
| **Lokal vorhandene Hinweise** | Nur die Aufgabe „Laden aufsperren und Kasse vorbereiten“ (`aufgaben.js`). Kein Hersteller, kein Modell, kein Export bekannt. | Name, Farbe, Bestelltag Freitag (`aufgaben.js` `tabaconDay`); Bestellung wird heute am PC von Hand eingegeben (README „Abhaken, was am PC eingegeben ist“). | Name, Farbe, Bestelltag Di/Mi (`lekkerlandDay`); ebenfalls Eingabe am PC von Hand. |
| **Offene Informationen ❓** | Welches Kassensystem? Gibt es Bestandsführung und Mindestbestände in der Kasse? Exportformat, Häufigkeit, wer hat Zugriff? Darf Kevin exportieren? | Hat der Webshop Import (CSV/Excel), Schnellerfassung per Artikelnr., Merkliste oder Schnittstelle? Werden Barcodes/amtliche VK angezeigt? Nutzungsbedingungen zur Automatisierung? Preisangaben netto/brutto? | wie Tabacon; zusätzlich: wie sind Gebinde angegeben, gibt es Bestellhistorie zum Herunterladen? |
| **Ohne Zugang nicht prüfbar** | Alles zur Datenstruktur und Aktualität | Seitenaufbau, Anmeldung, Warenkorb-Mechanik, Stabilität bei Änderungen | wie Tabacon |
| **Einschätzung** | 🟡 Ein **manueller Dateiexport** (falls vorhanden) wäre ohne Architekturänderung nutzbar: Datei aufs Handy, in Workie laden. | 🟡 Am wahrscheinlichsten machbar: Workie erzeugt eine Liste `Artikelnr;Menge`, die am PC über eine vorhandene Schnellerfassung/Import eingefügt wird. Automatisches Klicken im Webshop (Browser-Automatisierung) ist technisch möglich, aber fehleranfällig und ggf. nicht erlaubt ❓. | wie Tabacon |

---

## 5. Technische Risiken und Abhängigkeiten

| Thema | Risiko / Abhängigkeit | Vorschlag |
|---|---|---|
| **Offline-PWA vs. zentrale Synchronisierung** | Heute liegen alle Daten nur auf dem Handy. Kassenexport, Lieferantenseite und Warenkorb sind am PC. Eine Synchronisierung bräuchte Server/Konto oder einen Dateiaustausch. Das ist eine **Architekturentscheidung**, die Kevin treffen muss. | Erst mit **Dateiaustausch** arbeiten (wie die heutige Sicherung): Export-/Importdateien zwischen Handy und PC. Kein Server, keine Änderung am Datenschutzversprechen. |
| **Datenschutz** | AGENTS.md: „Die App schickt nie Daten irgendwohin.“ Repo ist öffentlich (GitHub Pages). Kassendaten, EK-Preise und Lieferantenkonditionen sind Geschäftsdaten. | Echte Exporte, Preise, Zugangsdaten **nie** ins Repo (auch nicht in `tests/`). Testdaten nur erfunden. Ein Server würde die Datenschutzlage grundlegend ändern. |
| **Zugriffsschutz** | Die App hat kein Konto und keine Sperre. Wer das Handy entsperrt hat, sieht alles. Mit EK-Preisen wird das relevanter. Zugangsdaten zu Lieferantenseiten dürfen nicht in Workie gespeichert werden. | Zugangsdaten bleiben im Browser/Passwortmanager des PCs. Ob eine App-Sperre nötig ist, entscheidet Kevin. |
| **Lieferanten-Webseiten-Automatisierung** | Seiten ändern sich ohne Ankündigung; Automatisierung kann Nutzungsbedingungen verletzen oder Fehlbestellungen erzeugen. Aus einer PWA auf GitHub Pages heraus kann man fremde Seiten nicht bedienen (Browser-Sicherheit, CORS). | Nur vorbereiten, nie absenden (H-07). Bevorzugt offizielle Import-/Schnellerfassungswege. Bedingungen vorher klären ❓. |
| **Datenqualität** | Gebinde-Texte uneinheitlich, Barcodes ändern sich, Artikelnummern werden ersetzt, Kassenbestand stimmt nicht mit Regal überein. Falsche Faktoren erzeugen falsche Bestellmengen. | Bestätigungspflicht für Gebinde, Historie für Barcodes/Nummern/Preise, keine Vergleiche mit unbestätigten Einheiten (Abschnitt 2, Grundsätze). |
| **Speicher auf dem Handy** | `localStorage` ist begrenzt (typisch einige MB). Historie, Wareneingänge und Lieferscheinfotos wachsen. | Historie in die IndexedDB legen; Lieferscheinfotos verkleinern und nach Abschluss optional löschen. |
| **OCR für Lieferscheine** | Heutiges Tesseract ist auf Ziffern und Englisch eingestellt. Deutsche Belege mit Tabellen brauchen anderes Modell (größerer Download) und eigene Zeilenauswertung; Erkennungsqualität ❓. | Erst mit echten (anonymisierten, nicht ins Repo!) Lieferscheinfotos lokal testen. Bis dahin: Lieferschein manuell abhaken + Barcode-Scan. |
| **Barcode-Scan im Browser** | 🟡 Chrome auf Android bietet eine eingebaute Barcode-Erkennung (`BarcodeDetector`); Verfügbarkeit auf Kevins Handy ist ❓ ungeprüft. Alternative wäre eine mitgelieferte Bibliothek (neue Abhängigkeit, nur mit Kevins OK). | Kleiner Funktionstest auf Kevins Handy, bevor gebaut wird. |
| **Rückwärtskompatibilität** | Neue Felder müssen alte Sicherungen nicht kaputt machen. | Jede Erweiterung über `normalize…()` mit Standardwert, Tests mit alter Sicherung (wie heute für Version 1/2). |
| **Live-Auslieferung** | `main` geht direkt aufs Handy. | Jede Stufe einzeln, mit Tests, `CACHE`/`VERSION` erhöhen, Merge nur mit Kevins OK. |

---

## 6. Stufenweise Entwicklungsreihenfolge (Vorschlag)

Jede Stufe ist für sich nützlich, bleibt offline und ändert nichts an der Architektur, bis Stufe 7.

| Stufe | Inhalt | Voraussetzung | Status |
|---|---|---|---|
| **1 (erster kleiner Schritt)** | **Bestellhistorie:** Vor „Bestellliste löschen“ wird die Bestellung (Datum, Lieferant, Produkt-ID, Name, Menge) als Eintrag gespeichert; Ansicht „Frühere Bestellungen“ je Lieferant; in Sicherung enthalten. Testfälle H-01 bis H-04. | keine – nur lokal | 🟡 machbar, nicht gebaut |
| 2 | Optionale Produktfelder: Artikelnummer je Lieferant, Gebindetext, Kategorie (`tabak`/`normal`), Barcodes mit Historie. Nur Eingabe und Anzeige. Testfälle Z-, B-01…B-07 (ohne Scan). | Stufe 1 | 🟡 |
| 3 | Gebinde-Zerleger + Basiseinheit mit Bestätigung; Vergleich mit Historie. Testfälle G-, P-. | Stufe 2 | 🟡 |
| 4 | Export „Für den PC vorbereiten“ (Text/Datei `Artikelnr;Menge`). Testfälle H-05…H-07. | Stufe 2, Recherche Lieferantenseiten | 🟡 / ❓ Format |
| 5 | Barcode-Scan auf dem Handy (Wareneingang, Produkt finden). Testfälle W-04…W-09. | Funktionstest `BarcodeDetector` auf Kevins Handy | ❓ |
| 6 | Kassen-Import per Datei, Bestellvorschläge, Ist-Bestand, Mengenempfehlung. Testfälle K-, R-04…R-09. | Kassensystem und Export bekannt | ❓ |
| 7 | Lieferschein-OCR. Testfälle W-01…W-03. | echte Beispielfotos, OCR-Modell | ❓ |
| 8 | Zentrale Synchronisierung / Automatisierung am PC | **Grundsatzentscheidung Kevin** (Server, Datenschutz, Kosten) | ❓ |

Warum Stufe 1 zuerst: Ohne gespeicherte Bestellungen gibt es keine Grundlage für Mengenempfehlungen,
Preisvergleiche und den Abgleich im Wareneingang. Die Änderung ist klein, rein lokal, passt zum bestehenden Code
(`clearOrder`, `normalize`, Sicherung) und ist mit `tests/test.html` prüfbar.

---

## 7. Zusammenfassung: nachgewiesen · plausibel · ungeklärt

**✅ Nachgewiesen (im Code vorhanden)**
- Produkte im Laufweg mit Foto, Soll-Bestand, Lieferanten-Häkchen und Zähler je Lieferant.
- Bestellliste mit Abhaken, Änderungserkennung, Teilen als Text.
- Offline-Speicher, Sicherung/Wiederherstellung, Rückwärtskompatibilität über `normalize…()`.
- Offline-Fotoerkennung von Ziffern mit Plausibilitätsprüfung (ProGas) – zeigt, dass „Vorschlag + Bestätigung“
  im Projekt bereits funktioniert.

**🟡 Plausibel (nicht gebaut, nicht geprüft)**
- Bestellhistorie, Produktstammdaten-Felder, Gebinde-Normalisierung, Preisvergleich je Basiseinheit – rein lokal machbar.
- Datei-Import von Kassendaten und Datei-Export für den PC.
- Barcode-Scan über die Browser-Erkennung auf Android.
- Lieferschein-OCR mit zusätzlichem Sprachmodell.

**❓ Ungeklärt**
- Welches Kassensystem, welche Exportmöglichkeiten.
- Import-/Schnellerfassungswege, Datenformate und Nutzungsbedingungen bei Tabacon und Lekkerland.
- Ob Workie einen eigenen Ist-Bestand führen soll oder nur den der Kasse anzeigt.
- Rundungsregeln und Aufschläge für die normale VK-Kalkulation.
- Ob und wie zentral synchronisiert werden soll (Architekturentscheidung).
- Erkennungsqualität bei echten Lieferscheinen; Barcode-Unterstützung auf Kevins Handy.
