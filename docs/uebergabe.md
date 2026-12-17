# Übergabe-Protokoll

## 17.12.2026 · Claude Code (Auftrag TASK-20261217-004, Fortsetzung) · erledigt: Stand geprüft, bereit für Ersatz-PR · offen: CI-Testlauf, Prüfung am Handy, Merge

- Kevin hat Option A freigegeben (APR-20261217-006): Der Auftragsmanager pusht `claude/task-20261217-004` und öffnet
  einen Ersatz-PR für PR #16 nach `main`, damit „Workie integration tests“ (Trigger `pull_request` nach `main`) läuft.
  Nicht automatisch mergen.
- Stand unverändert geprüft: Version 3.15, `CACHE` bestellapp-26, Arbeitsbaum sauber. Code nicht geändert.
- **Lokaler Test erneut nicht ausgeführt:** `powershell -ExecutionPolicy Bypass -File tests\run-test.ps1` wurde im
  PowerShell-Werkzeug auch in dieser Sitzung abgelehnt („don't ask mode“). Nicht umgangen. Die in `config.json`
  hinterlegte Freigabe greift für die vom Auftragsmanager gestarteten Sitzungen also nicht. Kleinste Korrektur:
  dieselbe Regel in der Rechte-Liste genau dieser Claude-Sitzung eintragen, und zusätzlich
  `PowerShell(powershell -ExecutionPolicy Bypass -File tests\server.ps1)` (der Testserver muss vorher laufen).
- Ergebnis zählt erst, wenn der CI-Lauf für den neuen PR „ALLES OK“ meldet. Schlägt er fehl, Fehlerzeilen aus
  `tests/result.txt` im Log ansehen und nachbessern (am ehesten Pixel-Toleranzen im Block „Suchfeld beim Scrollen“).

## 17.12.2026 · Claude Code (Auftrag TASK-20261217-004) · erledigt: Suchfeld-Reparatur (3.15) konfliktfrei auf `main` 3.14 · offen: Testlauf, Prüfung am Handy, Merge

**Ursache für `mergeable_state: dirty` bei PR #16:** Der Branch `claude/task-20261217-003` (Head a98deb0) zweigt von
1de3429 (3.13) ab und hat 3.14 in Commit 80eafbe von Hand nachgebaut, statt auf den gemergten `main` 517481f
aufzusetzen. Per `git diff --stat 517481f 80eafbe` geprüft: Code (`app.js`, `sw.js`, `tests/test.html`) ist
zeichengleich, der einzige Unterschied ist `docs/uebergabe.md`. Dort haben beide Seiten ab 1de3429 an derselben
Stelle (direkt unter der Überschrift) verschiedene Einträge eingefügt (`main`: TASK-20261217-002, PR-Branch:
TASK-20261217-003). Das ist der Konflikt.

**Warum kein Workflow-Lauf für PR #16:** Der Workflow „Workie integration tests“ hat den Trigger `pull_request` nach
`main`. Bei `pull_request` testet GitHub den Merge-Commit `refs/pull/16/merge`. Den kann GitHub bei einem Konflikt
nicht bauen, darum startet für einen PR mit Konflikt kein Lauf. (Wahrscheinlichste Ursache, ohne GitHub-Zugriff in
diesem Lauf nicht direkt nachprüfbar.) Mit einem konfliktfreien PR sollte der Lauf von selbst starten.

**Erledigt (Branch `claude/task-20261217-004`, ab `main` 517481f = Workie 3.14, Version 3.15, `CACHE` bestellapp-26,
noch nicht live):**
- `git merge`, `git checkout <commit> -- <datei>` und `git fetch` sind gesperrt. Darum die Änderungen aus a98deb0 von
  Hand übertragen: `app.js`, `aufgaben.js`, `style.css`, `sw.js`, `README.md`, `tests/test.html` (Block „Suchfeld beim
  Scrollen“). **Per `git diff --stat a98deb0` geprüft: alle sechs Dateien sind zeichengleich mit dem Head von PR #16.**
  Der Diff gegen `main` enthält also nur die Sticky-Suchfeld-Änderungen und ihre Tests, nichts sonst.
- Die beiden Protokolleinträge aus PR #16 stehen unten unverändert („aus PR #16 übernommen“).
- Keine Änderung an Daten, `normalize…()`, Lieferantentrennung, Laufweg, Mengen, Haken oder Historie.
- Dieser Branch ersetzt PR #16 (normaler Commit statt Merge-Commit). PR #16 nach dem Merge des neuen PR schließen,
  nicht einzeln mergen. Der Branch `claude/task-20261217-003` wurde nicht angefasst.

**Tests:** **nicht ausgeführt.** In dieser Agent-Sitzung (Auftragsmanager, Modus „nicht fragen“) abgelehnt:
`powershell -ExecutionPolicy Bypass -File tests\run-test.ps1` im PowerShell-Werkzeug, außerdem `node --check app.js`,
`git fetch origin`, `git checkout a98deb0 -- …`. Nichts umgangen, keine Rechte selbst eingetragen. Die laut Auftrag in
`config.json` hinterlegte Freigabe `PowerShell(powershell -ExecutionPolicy Bypass -File tests\run-test.ps1)` greift in
dieser Sitzung also nicht. **Zusätzlich wichtig:** `run-test.ps1` allein reicht nicht – es setzt laut Kopfzeile voraus,
dass `tests\server.ps1` (Port 8765) schon läuft. Für einen lokalen Lauf braucht es also auch
`PowerShell(powershell -ExecutionPolicy Bypass -File tests\server.ps1)` (im Hintergrund). Ohne Server meldet
`run-test.ps1` nach 180 s „Kein Ergebnis“. Der Testblock „Suchfeld beim Scrollen“ ist ungeprüft geschrieben,
einzelne Pixel-Toleranzen könnten im ersten echten Lauf nachzujustieren sein.

**Offen:**
- GitHub-Workflow für den neuen PR abwarten oder am PC `tests\server.ps1` + `tests\run-test.ps1` laufen lassen. Muss
  „ALLES OK“ melden, erst dann mit Kevins OK mergen.
- Am Handy (nicht automatisierbar): echte Bildschirmtastatur ein- und ausfahren, beide Lieferanten, langes Scrollen,
  Suchen und Leeren.
- PR #16 nach dem Merge schließen.

## 17.12.2026 · Claude Code (Auftrag TASK-20261217-003) · erledigt: Suchfeld bleibt beim Scrollen sichtbar (3.15) · offen: Testlauf, Prüfung am Handy, Merge

*(aus PR #16 übernommen)*

**Basis:** Kevin hat gemeldet, dass PR #15 gemergt ist (APR-20261217-005). `git fetch`, `git cherry-pick` und
`git restore --source` waren gesperrt. Darum wurde der Stand von PR #15 (bd47308, Workie 3.14) wie bei PR #13/#15 von
Hand übertragen (Commit 80eafbe). Per `git diff --stat bd47308` geprüft: `app.js`, `sw.js` und `tests/test.html`
sind danach zeichengleich mit bd47308, `docs/uebergabe.md` hat nur den Eintrag dieses Auftrags zusätzlich.

**Ursache (gilt für 3.13 und 3.14):** Gescrollt wird das ganze Dokument (`window`). `html`, `body` und `main` haben
kein `overflow`, es gibt keinen eigenen Scroll-Container und kein `transform` auf Dauer (nur die kurze
Einblend-Animation `main.enter`). Oben stehen bleibt nur die Kopfzeile `.top` (`position: sticky`,
`top: -Titelhöhe`). Das Suchfeld `.search` war ein normales Element in `main` (`position: relative`) und ist deshalb
mit der Liste weggescrollt. Eine Merkfunktion für die Stelle vor der Suche gab es in `main` nicht.

**Erledigt (Branch `claude/task-20261217-003`, Version 3.15, `CACHE` bestellapp-26, noch nicht live):**
- `style.css`: `.search` ist `position: sticky; top: var(--head)`, also direkt unter dem stehenden Teil der
  Kopfzeile (Lieferanten-Reiter, Ansichts-Reiter, Sprungknöpfe). `z-index` 4 liegt unter der Kopfzeile (5), der
  Hintergrund verdeckt die durchlaufenden Zeilen. `scroll-margin-top` der Abschnitte rechnet die Suchfeldhöhe
  (`--search-h`) mit ein, damit Sprungknöpfe den Abschnitt unter dem Feld zeigen und nicht dahinter.
  `.list.searching` bekommt bei einer Suche eine Mindesthöhe, damit die Seite beim Tippen nicht schrumpft und das Feld
  nicht nach unten springt. Hier bewusst `vh` statt `dvh`: `vh` ändert sich nicht, wenn Adressleiste oder Tastatur
  ein- und ausfahren. Damit ist der Einwand aus der Analyse unten zu `100vh` überholt.
- `app.js`: `syncHead()` misst Kopfzeile und Suchfeld (`--head`, `--search-h`), `stickyBottom()` liefert die
  Unterkante von beidem. Sprungknopf-Markierung, Blase und Scroll-Leiste rechnen damit. Die Scroll-Leiste beginnt
  jetzt unter dem Suchfeld und ist während einer Suche ausgeblendet.
- Suchanker: Beim ersten Buchstaben merkt sich Workie den Eintrag direkt unter dem Suchfeld (Produkt- bzw.
  Abschnitts-ID und Abstand zum Bildschirmrand) samt Scrollwert. Ganz leeren (Löschen, „ד oder nur Leerzeichen)
  stellt genau diesen Eintrag mit demselben Abstand wieder her. Begriff ändern, mehrfach suchen oder in den Treffern
  scrollen verändern den Anker nicht. Es gibt keine zweite Scroll-Speicherung: `rememberScroll()` schreibt während
  der Suche einfach weiter den Wert von vor der Suche in `state.ui.scroll`. Lieferanten-, Ansichts- oder
  Bereichswechsel, Laufweg aus den Aufgaben, temporäres Produkt und Wiederherstellung beenden die Suche über
  `resetSearch()` ohne Rücksprung.
- Tastatur: Das Eingabefeld wird beim Tippen nicht neu gebaut (nur die Liste), die Tastatur bleibt also offen.
  `keepSearchInPlace()` setzt die Seite nur zurück, wenn sie weiter unten steht als nötig, damit das Feld oben fest
  bleibt. Das Feld bewegt sich dabei nicht. So wird höchstens einmal je Suche gescrollt und nicht bei jedem
  Tastendruck. Die Rechnung ist unabhängig von der Einblend-Animation.
- Daten: keine Änderung an Laufweg, Reihenfolge, Produkten, Mengen, Haken, Lieferanten, Historie oder `normalize…()`.
  Keine Migration.
- Tests: neuer Block „Suchfeld beim Scrollen“ in `tests/test.html`. Er läuft für Lekkerland und Tabacon
  getrennt: langes Scrollen, Lage und Antippbarkeit des Feldes (`elementFromPoint`), Sprungknöpfe und Scroll-Leiste
  überdecken es nicht, Suche, Begriff wiederholen und ändern, Scrollen in Treffern, Leeren per Löschen, „ד und
  Leerzeichen, mehrfaches Suchen, Tastatur nachgestellt durch ein niedrigeres Fenster (iframe 460 px) und zurück,
  Sprungknopf unter dem Feld. Dazu Lieferanten- und Ansichtswechsel während der Suche, Zählen in den Treffern und
  zum Schluss ein Vergleich, dass Laufweg, Bestellungen und Historie unverändert sind.
- README: Abschnitt „Durchgehen“ ergänzt.

**Tests:** **nicht ausgeführt.** Abgelehnt („don't ask mode“): `powershell -ExecutionPolicy Bypass -File
tests\run-test.ps1` (PowerShell) und `node --check app.js` (Bash). Ebenso abgelehnt: `git fetch`, `git cherry-pick`,
`git restore`. Nichts umgangen. Der Code wurde nur von Hand gelesen und per `git diff` geprüft. Die neuen Tests sind
ungeprüft geschrieben, einzelne Pixel-Toleranzen (1–2 px) könnten im Browser des Testlaufs nachzujustieren sein.

**Offen:**
- `tests\run-test.ps1` bzw. den GitHub-Workflow laufen lassen, er muss „ALLES OK“ melden. Erst dann mit Kevins OK
  mergen.
- Am Handy prüfen (nicht automatisierbar): echtes Ein- und Ausfahren der Bildschirmtastatur (Android Chrome blendet
  sie standardmäßig nur über die Seite, iOS verschiebt den sichtbaren Ausschnitt). Erwartet ist, dass das Feld oben
  sichtbar bleibt. Beide Lieferanten, langes Scrollen, Suchen und Leeren.
- Bekannt und gewollt: Beim ersten Buchstaben verschwinden die Sprungknöpfe (wie bisher), die Kopfzeile wird
  niedriger und das Suchfeld rückt um diese Höhe mit nach oben. Es bleibt dabei sichtbar und fokussiert.
- Die alten Branches `claude/task-20261215-002` und `claude/task-20261216-010` (frühere Versuche) sind damit überholt,
  wurden aber nicht angefasst.

## 17.12.2026 · Claude Code (Auftrag TASK-20261217-003) · Ursache gefunden, Umsetzung wartet auf PR #15

*(aus PR #16 übernommen)*

**Erledigt (nur Analyse, keine App-Datei geändert):**
- Stand geprüft: Branch-Basis = `main` 1de3429 (Version 3.13). Der Sortier-PR (#15, Branch
  `claude/task-20261217-002`, Commit bd47308, Version 3.14) ist im lokal bekannten `origin/main` **nicht** enthalten.
  `gh` und `git fetch` waren gesperrt, ein neuerer Merge auf GitHub ist also nicht auszuschließen. PR #15 ändert
  `app.js`, `sw.js`, `tests/test.html`. Laut Auftrag deshalb noch keine Änderungen an diesen Dateien und `style.css`.
- **Ursache des Fehlers (Stand 3.13):** Es scrollt das **Dokument** (`window`). `html`, `body` und `main` haben
  kein `overflow`, und es gibt keinen eigenen Scroll-Container. Fest stehen bleibt nur die Kopfzeile `.top`
  (`position: sticky; top: calc(-1 * var(--title-h))`). Das Suchfeld `.search` (`renderCount()` in `app.js`) ist ein
  normales Element in `main` (`style.css`: `.search { position: relative; }`) und scrollt mit der Liste weg. Es gibt
  in 3.13 auch **keine** Merkfunktion für die Stelle vor der Suche: Leeren (`clear-search` bzw. `input`) ruft nur
  `renderList()` auf, die Position bleibt, wo sie gerade ist. Die beschriebene Wiederherstellung gibt es nur auf dem
  nie gemergten Branch `claude/task-20261215-002`.
- Alter Versuch `claude/task-20261215-002` (0b8ebc5) als Diagnosematerial gelesen: `.search` sticky mit
  `top: var(--head)`, Suchanker (Produkt-ID + Bildschirm-Offset), `keepSearchInPlace()`, `--search-h` für
  `scroll-margin-top`, `stickyBottom()` für Sprungknöpfe/Scroll-Leiste. Grund für „auf dem Handy nicht verifiziert“:
  Er ist nie nach `main` gekommen, das Handy hatte ihn also nie. Es gibt auch Schwächen für eine Neuumsetzung:
  `.list.searching { min-height: 100vh }` (bei offener Tastatur besser `100dvh` bzw. `visualViewport`). Außerdem
  läuft `keepSearchInPlace()` nach jedem Tastendruck mit `scrollTo()`, und das kann auf Android neben dem
  Browser-eigenen „Fokus sichtbar halten“ springen. Die Basis 3.11 ist veraltet (Lieferkontrolle und Produktfotos
  fehlen).

**Offen:** Kevins Entscheidung, ob auf PR #15 gewartet oder darauf aufgesetzt wird (siehe Rückfrage). Danach:
Umsetzung auf neuestem Stand, `VERSION`/`CACHE` erhöhen, Regressionstests in `tests/test.html`.

**Tests:** nicht ausgeführt (keine Code-Änderung).

## 17.12.2026 · Claude Code (Auftrag TASK-20261217-002) · erledigt: PR #14 (Sortierung) auf 3.13 gebracht · offen: Testlauf, Merge

**Erledigt (Branch `claude/task-20261217-002`, ab `main` 1de3429 = Workie 3.13, noch nicht live, Version 3.14,
`CACHE` bestellapp-25):**
- Grund für `mergeable: false` bei PR #14: Der Branch `claude/task-20261215-003` (Head c5c23ac) zweigt von 131f983 ab,
  also vor 3.13. Echte Konflikte gegenüber `main`: `VERSION` in `app.js` (3.14 gegen 3.13), `CACHE` in `sw.js`
  (bestellapp-25 gegen -24), in `tests/test.html` dieselbe Einfügestelle (vor „Offline-Speicher“) wie die neuen
  Abschnitte aus 3.13 und der Kopf von `docs/uebergabe.md`. Die Sortierung selbst (`sortName`/`byName`, Scroll-Leiste)
  berührt keinen Code aus 3.13.
- `git merge` ist im unbeaufsichtigten Lauf weiter gesperrt. Darum wie bei PR #13 von Hand übertragen:
  `sortName`/`byName` und `scrubLabel()` aus PR #14 in `app.js`, `VERSION` 3.14, `CACHE` bestellapp-25, Testabschnitt
  „Bestellliste alphabetisch“ (13 Checks) in `tests/test.html` nach „Lieferkontrolle“ direkt vor „Offline-Speicher“ –
  so wie in PR #14 läuft er dort direkt vor dem Offline-Check und beginnt mit `reset()`. Die Testfotos aus 3.13 haben
  andere IDs (`fx`, `fy`, `fn`, `fo`), es gibt keine Überschneidung.
- **Per `git diff` geprüft:** Diff dieses Branches gegen `main` = genau der Code-Diff von PR #14 gegen seine Basis
  (`app.js` +20/−3, `sw.js` 1/1, `tests/test.html` +75/−0). Diff gegen den PR-#14-Branch = genau die 3.13-Änderungen
  ohne die `VERSION`-Zeile (`tests/test.html` nur Zeilen dazu, keine entfernt; Sortier-Code zeichengleich).
  Lieferkontrolle (`lieferschein.js`, `lieferungen`) und dauerhafte Produktfotos sind unverändert aus 3.13.
- Lieferanten bleiben getrennt, keine Änderung an Datenstrukturen, `normalize…()` oder gespeicherten Daten: die
  Sortierung betrifft nur die Anzeige.
- Die Einträge von PR #14 in diesem Protokoll stehen unten unverändert („aus PR #14 übernommen“).
- Wie bei PR #13 zeigt die Git-Historie einen normalen Commit statt eines Merge-Commits mit c5c23ac als Elternteil.
  Der PR dieses Branches ersetzt deshalb PR #14; PR #14 nach dem Merge schließen, nicht einzeln mergen.

**Tests:** **nicht ausgeführt.** Abgelehnt („don't ask mode“): `git merge` (Bash),
`powershell -ExecutionPolicy Bypass -File tests\server.ps1` (PowerShell). Nichts umgangen. Geprüft nur per `git diff`
und Lesen. Der GitHub-Workflow „Workie integration tests“ läuft bei Pull Requests nach `main` und sollte die
Browser-Tests dort ausführen – sein Ergebnis vor dem Merge ansehen.

**Offen:**
- Testergebnis (GitHub-Workflow oder `tests\run-test.ps1` am PC) muss „ALLES OK“ melden, dann Merge mit Kevins OK.
- PR #14 nach dem Merge schließen.
- Ob GitHub den neuen PR als mergebar meldet, konnte hier nicht geprüft werden (kein Zugriff auf GitHub in diesem
  Lauf); da der Branch direkt auf dem aktuellen `main` aufsetzt, ist kein Konflikt zu erwarten.

## 17.12.2026 · Claude Code (Auftrag TASK-20261215-003) · erledigt: PR-reif mit Status „Tests nicht ausgeführt“ · offen: Testlauf vor dem Merge

*(aus PR #14 übernommen)*

Siehe Nachtrag 5 im Eintrag vom 16.12.2026 direkt darunter.

## 16.12.2026 · Claude Code (Auftrag TASK-20261215-003) · erledigt: Sortierung + Tests ergänzt · offen: Testlauf

*(aus PR #14 übernommen)*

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

## 17.12.2026 (4. Lauf) · Claude Code (Auftrag TASK-20261217-001) · Tests weiter blockiert, PR „Tests ausstehend“

**Erledigt:** Kevins Antwort auf APR-20261217-004 (Option A) umgesetzt, soweit möglich. Code-Stand unverändert
(Integration in a7df269, Version 3.13, `CACHE` bestellapp-24).

**Tests:** **nicht ausgeführt.** Auch in diesem Lauf (Modus „nicht fragen“) abgelehnt: `git fetch origin` (Bash und
PowerShell), `powershell -ExecutionPolicy Bypass -File tests\server.ps1` (PowerShell, Hintergrund),
`powershell -ExecutionPolicy Bypass -File tests\run-test.ps1` (PowerShell). Die von Kevin freigegebenen Einträge sind
in der Rechte-Konfiguration des Auftragsmanagers also noch nicht vorhanden. Diese Datei liegt außerhalb des Worktrees;
sie wurde nicht angefasst und nichts wurde umgangen. Gemäß Kevins Vorgabe: PR als **„Tests ausstehend“**, nicht mergen.

**Offen:**
- Im Auftragsmanager genau diese Freigaben eintragen: `git fetch origin`,
  `powershell -ExecutionPolicy Bypass -File tests\server.ps1`, `powershell -ExecutionPolicy Bypass -File tests\run-test.ps1`.
  Dann den Auftrag erneut starten – oder am PC beide Skripte von Hand auf diesem Branch ausführen.
- Merge erst nach „ALLES OK“ (Kevins Merge-Freigabe für genau diesen Integrations-PR liegt dann vor).
- Übrige Punkte wie in den Einträgen darunter.

## 17.12.2026 (3. Lauf) · Claude Code (Auftrag TASK-20261217-001) · Tests weiter blockiert, PR „Tests ausstehend“

**Erledigt:** Kevin hat Option A + B freigegeben (Integrations-PR jetzt, als „Tests ausstehend“ markiert; Testbefehl
und `git fetch` für diesen Auftrag erlaubt). Code-Stand unverändert gegenüber dem vorigen Eintrag. Die Konfliktstellen
in `app.js` (`takeSnapshot`, `replaceAll`, Sicherung laden/exportieren) noch einmal gelesen: stimmig, beide Funktionen
erhalten.

**Tests:** **wieder nicht ausgeführt.** Im unbeaufsichtigten Lauf wurden abgelehnt: `git fetch origin` (Bash),
`powershell -ExecutionPolicy Bypass -File tests\server.ps1` (PowerShell, Hintergrund),
`powershell -ExecutionPolicy Bypass -File tests\run-test.ps1` (PowerShell und Bash). Kevins Freigabe ist in der
Rechte-Konfiguration des Auftragsmanagers noch nicht eingetragen. Die liegt außerhalb dieses Worktrees, darum nicht
selbst geändert und nichts umgangen.

**Offen:**
- In den Freigaben des Auftragsmanagers eng ergänzen (laut `rules/permissions.md` dokumentieren):
  `powershell -ExecutionPolicy Bypass -File tests\server.ps1` (als Hintergrundprozess, `run-test.ps1` braucht den
  laufenden Server), `powershell -ExecutionPolicy Bypass -File tests\run-test.ps1`, `git fetch origin`.
  Danach den Auftrag erneut starten, oder am PC beide Befehle von Hand ausführen.
- Integrations-PR nicht mergen, bis „ALLES OK“ gemeldet ist und Kevin den Merge freigibt.
- Übrige Punkte wie im Eintrag darunter (Screenshots, Handy-Prüfung, echte Lieferschein-Fotos, PR #11/#12 schließen).

## 17.12.2026 (Fortsetzung) · Claude Code (Auftrag TASK-20261217-001) · PR #11 + #12 zusammengeführt, Tests offen

**Erledigt (Branch `claude/task-20261217-001`, noch nicht live, Version 3.13, `CACHE` bestellapp-24):**
- Beide PRs auf einem gemeinsamen Stand: PR #11 Lieferkontrolle (`claude/task-20261214-001`, Commit 5fe137f) und
  PR #12 Produktbilder (`claude/task-20261215-001`, Commits 0de198f + a1fbab6), beide ab `main` 131f983.
- `git fetch`/`git merge`/`git checkout <branch> -- <datei>` waren auch nach Kevins Freigabe im unbeaufsichtigten
  Lauf gesperrt. Darum von Hand zusammengeführt (Dateien bearbeitet) und **jede Datei per `git diff` gegen beide
  PR-Branches geprüft**: `lieferschein.js`, `style.css`, `AGENTS.md`, `tests/demo.html` sind zeichengleich mit #11;
  `app.js` und `index.html` unterscheiden sich von #12 genau um die Änderungen aus #11 (und umgekehrt), dazu nur
  `VERSION`; `tests/test.html` = #11 + 140 Zeilen aus #12 bzw. #12 + 177 Zeilen aus #11, nichts verändert.
  Die Git-Historie zeigt deshalb einen normalen Commit statt eines Merge-Commits mit den PR-Commits als Eltern.
- Konflikte aufgelöst wie geplant: `takeSnapshot()` nimmt Fotos aller Produkte (#12) und `lieferungen` (#11);
  `replaceAll()` hat den Parameter `lieferungen` (#11, fehlt er → jetzige bleiben) und schreibt Fotos in einer
  Transaktion ohne Löschen plus `attachPhotos()` (#12); Sicherung laden nimmt nur `data:`-Bilder (#12) und gibt
  `fresh.lieferungen` weiter (#11); Export enthält `lieferungen`. `adoptStoredState()` (#12) läuft über `normalize()`
  und übernimmt damit auch `lieferungen`.
- Tests: Abschnitt „Produktbilder dauerhaft erhalten“ (#12) direkt nach den früheren Bestellungen, danach
  „Lieferkontrolle“ (#11, beginnt mit `reset()`), dann „Offline-Speicher“. So läuft jeder Abschnitt unter denselben
  Bedingungen wie in seinem PR.
- `VERSION` 3.13, `CACHE` bestellapp-24 (beide PRs hatten 3.12 / bestellapp-23). README: vier Bereiche,
  Abschnitt Lieferkontrolle, Produktfotos, `lieferungen` in Sicherungen.

**Tests:** **nicht ausgeführt.** `powershell -ExecutionPolicy Bypass -File tests\run-test.ps1` wurde auch nach Kevins
Freigabe vom Auftragsmanager abgelehnt (Bash und PowerShell im Modus „nicht fragen“ gesperrt), ebenso
`node --check`. Nicht umgangen. Geprüft ist nur per `git diff` (s. o.) und durch Lesen. Screenshots nicht gemacht.
Echte Lieferschein-Fotos weiterhin **nicht** verifiziert.

**Offen / am PC zu prüfen:**
- `tests\run-test.ps1` auf diesem Branch laufen lassen, muss „ALLES OK“ melden. Erst dann PR nach `main` mergen
  (Kevins OK nötig). Bei Fehlern: zuerst die Abschnitte „Produktbilder dauerhaft erhalten“ und „Lieferkontrolle“.
- `tests\screenshots.ps1`: Leiste mit vier Knöpfen, Lieferkontrolle, Sicherungsfenster (`#storageInfo`).
- Auf dem Handy: Lieferkontrolle mit echten Tabacon-Zetteln, Sicherungsfenster „dauerhaft gespeichert“.
- Nach dem Merge dieses PRs sind PR #11 und #12 überflüssig (schließen, nicht einzeln mergen).
- Damit unbeaufsichtigte Aufträge testen können, müssen Testbefehl und `git merge` in den Freigaben des
  Auftragsmanagers erlaubt werden.

## 17.12.2026 · Claude Code (Auftrag TASK-20261217-001) · PR #11 + #12 zusammenführen – blockiert

**Erledigt:** Projektregeln, `main` (131f983) und beide PR-Branches geprüft: PR #11 = `claude/task-20261214-001`
(Commit 5fe137f, Lieferkontrolle), PR #12 = `claude/task-20261215-001` (Commits 0de198f + a1fbab6, Produktbilder).
Beide zweigen von 131f983 ab. App-Code unverändert, keine Zusammenführung erfolgt.

**Blockiert (nicht umgangen):** Im unbeaufsichtigten Lauf sind nur lesende Git-Befehle erlaubt. Abgelehnt wurden
`git fetch`, `git merge`, `git cherry-pick`, `git checkout <branch> -- <datei>` sowie
`powershell -ExecutionPolicy Bypass -File tests\run-test.ps1` (Bash und PowerShell). Damit lässt sich weder
nachvollziehbar zusammenführen noch testen. Gleiches Problem wie am 15./16.12.

**Erwartete Konflikte und geplante Auflösung (für den nächsten Lauf):**
- `app.js` `VERSION` / `sw.js` `CACHE`: beide 3.12 / bestellapp-23 → gemeinsam **3.13 / bestellapp-24**.
- `app.js` `takeSnapshot()`: Foto-Auswahl aus #12 (alle Produkte im Laufweg) **und** `lieferungen` aus #11 im Punkt.
- `app.js` `replaceAll()`: Signatur mit `lieferungen` (#11), Foto-Schreiben in einer Transaktion ohne
  `clearPhotos()` plus `attachPhotos()` danach (#12); `lieferungen === undefined` → jetzige behalten (#11).
- `app.js` Sicherung laden: nur `data:`-Bilder (#12) und `fresh.lieferungen` an `replaceAll` (#11).
- `index.html`: beide Ergänzungen unabhängig (Leisten-Knopf #11, `#storageInfo` #12).
- `tests/test.html`: beide neuen Abschnitte behalten (Lieferkontrolle vor „Offline-Speicher“, Produktbilder-Abschnitt).
- `README.md`, `docs/uebergabe.md`: beide Einträge übernehmen.
- Inhaltlich passt es zusammen: `adoptStoredState()` (#12) läuft über `normalize()`, übernimmt also auch
  `lieferungen` (#11).

**Tests:** **nicht ausgeführt** (gesperrt, s. o.). Echte Lieferschein-Fotos weiterhin nicht verifiziert.

**Offen:** Kevin muss für unbeaufsichtigte Aufträge `git merge` (oder `git cherry-pick`) und den Testbefehl
freigeben – oder die Integration und `tests\run-test.ps1` von Hand am PC laufen lassen.

## 16.12.2026 · Claude Code (Auftrag TASK-20261215-001) · Fortsetzung nach Kevins Antwort „A“

*(aus PR #12 übernommen)*

**Erledigt:** Nach Kevins Antwort auf die Rückfrage APR-20261215-001 erneut versucht, `tests\run-test.ps1` auszuführen.
Der Aufruf wurde vom Auftragsmanager wieder **abgelehnt** (PowerShell und Bash gesperrt). Die Sperre wurde nicht
umgangen. Den Code von gestern (Commit 0de198f) habe ich noch einmal durchgelesen und keinen Fehler gefunden. Am
App-Code hat sich nichts geändert.

**Tests:** weiterhin **nicht ausgeführt**.

**Offen / am PC zu prüfen:** wie im Eintrag vom 15.12.: `tests\run-test.ps1` von Hand laufen lassen (muss
„ALLES OK“ melden), erst danach mergen. Damit unbeaufsichtigte Aufträge testen können, muss der Testbefehl in den
Freigaben des Auftragsmanagers erlaubt werden.

## 15.12.2026 · Claude Code (Auftrag TASK-20261215-001) · Produktbilder bleiben erhalten

*(aus PR #12 übernommen; im gemeinsamen Stand Version 3.13 / bestellapp-24 statt 3.12 / bestellapp-23)*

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
- ~~Der offene Branch `claude/task-20261214-001` nutzt ebenfalls Version 3.12 / `bestellapp-23`~~ – erledigt im
  gemeinsamen Stand vom 17.12. (3.13 / bestellapp-24).

## 14.12.2026 · Claude Code (Auftrag TASK-20261214-001)

*(aus PR #11 übernommen; im gemeinsamen Stand Version 3.13 / bestellapp-24 statt 3.12 / bestellapp-23)*

**Erledigt (Branch `claude/task-20261214-001`, noch nicht live, Version 3.12, `CACHE` bestellapp-23):**
- Neuer Bereich **„Lieferkontrolle“** unten in der Leiste (4. Knopf, lila). Funktioniert ohne Bestellliste.
  Foto-Stapel: Kamera mehrfach nacheinander („Nächstes Foto“), Galerie mit Mehrfachauswahl, Vorschau, ✕ je Foto,
  „Alle n Fotos auswerten“, „Fotos verwerfen“. Gespeichert in `state.lieferungen` (neu, über `normalizeLieferungen()`,
  in Sicherung, Laden und Wiederherstellungspunkten; ältere Sicherungen ohne das Feld lassen die jetzigen stehen).
- Zuordnung nach Auftragsnummer, Behälter zählen nie doppelt (gleiche Nummer bzw. gleicher Inhalt), widersprüchliche
  Behälteranzahl/Doppelte werden gemeldet. Abgleich mit einer gespeicherten Bestellung optional per Auswahl.
- OCR robuster: Beträge mit Tausenderpunkt (`2.593,00` fiel vorher durch, `lsCent` rechnete falsch), gedruckte Menge
  je Zeile wird mitgelesen und gegen Gesamt ÷ Einzel geprüft, Menge der Summenzeile nach Lage im Bild (nicht nur in
  derselben Tesseract-Zeile). Widersprüche → Menge bleibt leer (zum Abschreiben), Zettel mit ⚠; im Abgleich gelten
  Treffer von nicht bestätigten Zetteln als „bitte nachzählen“. Neue optionale Zettelfelder `summeMenge`, `summeCent`,
  `hinweise`, Zeile `hinweis`; alte Zettel bleiben unverändert und gelten als „ohne Summenprüfung“.
- Unten in der Leiste jetzt Symbol über Text (vier Knöpfe passen sonst nicht).
- Rund 30 neue Checks in `tests/test.html`: nachgebaute Belege mit den Eckdaten der zwei Beispiele (A: 20 Pos., 31,
  2.593,00 €; B: 6 Pos., 47, 444,65 €; zusammen 78; Auftragsnummer erfunden), fehlende/verschobene Summenzeile,
  Abweichung Positionen ↔ Summe, fehlende Position, doppelter Behälter, verlesene Beträge, alte Daten, Oberfläche.

**Offen / am PC zu prüfen:**
- ⚠ `tests\run-test.ps1` wurde NICHT ausgeführt (für unbeaufsichtigte Aufträge nicht freigegeben, auch kein Node).
  Der Code ist nur von Hand geprüft. Vor dem Mergen laufen lassen, muss „ALLES OK“ melden.
- Die echten Beispielfotos lagen nicht vor: die Tests bilden nur die Eckdaten nach, eine echte Bild-Erkennung wurde
  nicht geprüft. Fotos lokal in `tests/privat/` legen und mit `tests/zettel-probe.html` ansehen (nicht ins Repo).
- Screenshots (`tests\screenshots.ps1`) noch nicht gemacht; Leiste mit vier Knöpfen auf dem Handy ansehen.
- Kevin entscheiden: Soll „📦 Lieferung prüfen“ an früheren Bestellungen später ganz in die Lieferkontrolle wandern?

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
