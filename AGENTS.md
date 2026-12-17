# AGENTS.md – Workie (Bestell-App)

Anleitung für KI-Helfer (ChatGPT/Codex, Claude Code). Erst diese Datei, dann `README.md`, dann
`docs/uebergabe.md` lesen.

## Worum es geht

Offline-Web-App (PWA) fürs Handy, für Kevins Arbeit im Laden. Drei Bereiche: **Aufgaben**
(Schichtplan, Bestelltage), **Bestellung** (Laufweg durch den Laden, Zähler je Lieferant Lekkerland/Tabacon) und
**ProGas** (Zählerstand der Autogas-Säule per Foto ablesen, Formular „Meldung für PROGAS“ vorbereiten).
Kein Server, kein Konto: alles liegt im `localStorage` und in der IndexedDB des Handys.

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html` | Gerüst, Dialoge, Umschalter unten |
| `app.js` | Zustand (`state`, `normalize*`, `save`), Bestellung, Sicherung/Wiederherstellung, Scroll-Leiste, Start |
| `aufgaben.js` | Schichtplan-Konstanten, Ferien, Feiertage, automatische Aufgaben, Aufgaben-Ansicht |
| `gas.js` | ProGas: 7-Segment-Leser (`segmentLesen`) für die Hectronic-Säule, Tesseract-Rückfall, Formular-Karte |
| `lieferschein.js` | Tabacon-Packzettel per Foto lesen (`lsAuswerten`: Spalten nach Reihenfolge zuordnen, Menge = Gesamt ÷ Einzel, gedruckte Menge, Summenprüfung), Bereich „Lieferkontrolle“ (Foto-Stapel, `lsEinsortieren`/`lsLieferungStatus`: Behälter je Auftragsnummer), „Lieferung prüfen“ an früheren Bestellungen, „Preisänderungen“ |
| `ocr/` | Tesseract.js 5.1.1 + Englisch-Modell (offline, Apache-2.0) – nicht ändern ohne Grund |
| `sw.js` | Offline-Speicher |
| `tests/` | Browser-Tests (`test.html`), Testfotos (`tests/fotos/`), Screenshots |

## Regeln, die immer gelten

- **Jede Änderung an einer App-Datei:** in `sw.js` die Nummer bei `CACHE` erhöhen, sonst zeigt das Handy die alte
  Version. Bei sichtbaren Änderungen zusätzlich `VERSION` in `app.js` erhöhen (Kevin erkennt Updates daran).
- **Alte Daten bleiben lesbar:** Neue Felder immer über `normalize…()` in `app.js` mit Standardwert einführen.
  Sicherungen und Wiederherstellungspunkte von älteren Versionen müssen weiter ladbar sein.
- **Texte auf Deutsch, einfach und freundlich**, so wie die vorhandenen. Kommentare im Code ebenfalls Deutsch.
- **Code-Stil:** wie der umliegende Code (kleine Funktionen, `const`, Template-Strings, `esc()` für alles,
  was in HTML landet). Keine Frameworks, keine Build-Schritte, keine neuen Abhängigkeiten aus dem Netz.
- **Datenschutz:** Die App schickt nie Daten irgendwohin. Kein Analytics, keine externen Dienste.

## Testen

Lokal auf Kevins PC (Windows, Chrome):
```powershell
powershell -ExecutionPolicy Bypass -File tests\server.ps1      # Testserver auf http://localhost:8765/
powershell -ExecutionPolicy Bypass -File tests\run-test.ps1    # alle Tests, muss „ALLES OK“ melden
powershell -ExecutionPolicy Bypass -File tests\screenshots.ps1 # Screenshots in Handygröße
```
Ohne Windows: `tests/test.html` über einen beliebigen statischen Server öffnen (z. B. `python -m http.server`), das
Ergebnis steht auf der Seite. Neue Funktionen bekommen neue Checks in `tests/test.html`.

## Veröffentlichen – Achtung

`main` ist **live**: GitHub Pages liefert `main` direkt auf Kevins Handy aus. Deshalb nie direkt auf `main`
arbeiten (siehe unten). Erst wenn die Tests grün sind und Kevin zugestimmt hat, wird nach `main` gemergt.

## Zusammenarbeit ChatGPT ↔ Claude

Kevin lässt ChatGPT und Claude Code gemeinsam an diesem Projekt arbeiten.

- **Rollen:** Claude Code läuft auf Kevins PC (kann testen, Screenshots machen, Docker, veröffentlichen).
  ChatGPT arbeitet über GitHub (planen, Code schreiben, prüfen). Was nur am PC prüfbar ist, schreibt ChatGPT als
  „am PC zu prüfen“ in die Übergabe – Claude prüft es dann.
- **Vor dem Start:** neuesten Stand von `main` holen und `docs/uebergabe.md` lesen (was ist offen, wer arbeitet
  woran).
- **Arbeiten in eigenen Branches:** `gpt/<thema>` bzw. `claude/<thema>`. Nie direkt auf `main` committen, nie
  force-pushen, keine fremden Branches umschreiben.
- **Nach der Arbeit:** Pull Request nach `main` mit kurzer Beschreibung (was, warum, wie getestet) und einen Eintrag
  oben in `docs/uebergabe.md` (Datum, wer, was erledigt, was offen). Kevin entscheidet über das Mergen.
- **Nicht gleichzeitig an derselben Datei:** Steht in der Übergabe „in Arbeit: …“, die Finger davon lassen oder
  Kevin fragen.
- **Ehrlich bleiben:** Ungetestetes als ungetestet kennzeichnen. Lieber kleine, nachvollziehbare Commits.
- **Commit-Nachrichten** auf Deutsch, erste Zeile = was sich für Kevin ändert.

> Hinweis: Dieses Repo ist öffentlich (GitHub Pages). Keine persönlichen Daten, Namen von Kunden oder Zugangsdaten
> hineinschreiben – auch nicht in `docs/uebergabe.md`.
