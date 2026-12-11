# Plan: Saisonplanung für alle Nutzer

## Kurzfassung

- Ergebnis: Die App bekommt eine Planung in drei Fragen, einen Saisonplan mit Zweck je Block und eine ehrliche Einschätzung.
- Nichts davon ist auf dich zugeschnitten. Deine Daten dienen nur als Testfall.
- Umfang: 9 Schritte, jeder getestet. Noch ist kein Code geändert.
- Gegenprüfung: 5 Blocker und 15 weitere Funde, alle eingearbeitet (Abschnitt „Selbstprüfung“).
- Nachtrag vom 05.12.: Eine Datenlücke ist keine Pause. Die App schließt nie vom CTL auf eine Pause.
- Vereinfacht am 05.12.: Eingangstest statt Vorgeschichte, alter Bestwert statt Faktor 1,5, keine Frage zur Datenlücke.
- Du musst: die 3 Entscheidungen am Ende treffen.
- Offen: Strava konnte ich nicht lesen. Der eingebaute Browser steht auf der Anmeldeseite von `www.strava.com`.

## Was sich seit der Analyse geändert hat

- Korrektur: „Vor dem 24.08.2026 liegt nichts im Konto“ war falsch. Meine Abfrage begann erst am 01.06.2026.
- Im Konto liegen 83 Zwift-Fahrten von 09/2025 bis 05/2026. Läufe fehlen dort vor August.
- CTL stieg bis 28 (April 2026) und fiel bis August auf 2.
- Zweite Korrektur: Das war keine Pause. Für Juni und Juli liegt keine Aktivität im Konto, trainiert wurde trotzdem (Strava).
- Fehlender Puls allein ist nicht der Grund: 15 von 127 Aktivitäten haben keinen Puls, nur 1 hat keine Last.
- Geprüft mit `/private/tmp/claude-501/s/306001358908/scratchpad/load_check.mjs`, nur lesend.
- Geprüft mit `/private/tmp/claude-501/s/306001358908/scratchpad/stubs.mjs`, nur lesend.
- Folge für die App: Ein gefallener CTL beweist keine Pause. Die App darf daraus keinen Wiedereinsteiger machen.
- Die Analyse-Datei ist korrigiert: `docs/training-planning-review.md`, Abschnitt 2.

## Fünf Grundsätze

1. **Drei Fragen, der Rest aus Daten.** Ziel, Zeit, Termin. Alles andere liest die App.
2. **Jeder Block hat einen Zweck.** Ein Block ändert Umfang oder Hauptreiz. Ein reines Etikett gibt es nicht mehr.
3. **Grundlage heißt mehr Umfang.** Ohne freie Zeit im Budget gibt es keinen Grundlagenblock. Die App sagt das in einem Satz.
4. **Der Plan folgt der Wirklichkeit.** Das Wochenziel startet beim echten Schnitt, nicht bei den Einstellungen.
5. **Schätzung heißt Schätzung.** Spannen statt einer Zahl. Was keine Studie stützt, ist im Code als Erfahrungswert markiert.

## Was der Nutzer sieht

### Planungs-Abfrage (neu, ersetzt die heutige Einrichtung)

Heute: eine lange Seite mit 5 Zeitfeldern (`src/ui/Onboarding.tsx:206-234`).

1. **Ziel.** Sportart, Art (Zielzeit, FTP, fit bleiben), Wert, Termin oder „kein Termin“.
   - Bei zwei Zielen: welches ist wichtiger. Das andere wird B-Ziel. Ein neues Feld braucht es nicht.
   - Freiwillig: „Schon mal besser gewesen?“ mit Bestwert und Jahr. Anfänger lassen das Feld leer.
2. **Zeit.** Stunden pro Woche, längste Einheit, höchstens wie viele Einheiten.
   - Die Stunden sind vorbelegt mit dem Schnitt der letzten Wochen: „Zuletzt 2,9 h“. Der Wert ist änderbar.
   - Eine Frage nach Pausen oder fehlenden Daten gibt es nicht.
3. **Einschätzung.** Eine Ampel, eine Spanne, höchstens drei Knöpfe, darunter das Band der Blöcke.
   - Beispiel: „Unwahrscheinlich bis September. Mit 4 h pro Woche eher 37:10–38:20.“
   - Knöpfe: „Mehr Zeit einplanen (5–7 h)“, „Ziel anpassen“, „Trotzdem versuchen“.
   - Steht ein Eingangstest an, sagt es eine Zeile: „Erste Woche: Test. Danach wird die Einschätzung genauer.“
   - Einen Schalter dafür gibt es nicht. Die App schlägt den Test von allein vor (Regel Messung).

Ist-Stand wird nicht abgefragt. Er kommt aus intervals.icu, wie heute schon (`src/ui/threshold-input.ts`).
Ist die Schwelle nur geschätzt, klärt sie der Eingangstest. Die Vorgeschichte fragt die App nicht ab.

Die Engine braucht weiter fünf Zeitwerte. Die Abfrage leitet sie aus den drei Antworten ab:

- `sessionMinutes.max` = längste Einheit.
- `sessionMinutes.normal` = Wochenminuten geteilt durch die Zahl der Einheiten, auf 5 gerundet, höchstens die längste Einheit.
- `sessionMinutes.min` = 75 % davon, mindestens 20.
- `weeklySessions.max` = die Antwort. `weeklySessions.min` = eine weniger, mindestens 1.
- Alle fünf bleiben in den Einstellungen änderbar (`src/ui/components/SettingsPanel.tsx`).

### Karte Neue Planung

- Erscheint oben im Plan, wenn ein Zieltermin vorbei ist oder ein Ziel erreicht wurde.
- Beispiel: „Nikolauslauf vorbei · 38:12 erkannt“ mit Knopf „Neue Planung“.
- Lauf-Ergebnis: Die App übernimmt die Zeit nur, wenn die Distanz der Aktivität auf 3 % zum Ziel passt.
  - Sonst fragt sie. Grund: Ein Lauf mit Einlaufen in derselben Datei gäbe eine falsche Zeit.
- FTP-Ergebnis: der Test aus der Zielwoche. Fehlt er, fragt die Karte nach dem Wert.
- Die Karte greift auch nachträglich. Für den Nikolauslauf am 06.12. gibt es also keinen Zeitdruck.

### Woche und Saison

- Wochenkarte zeigt zusätzlich „2:10 von 4:00 h“ (`src/ui/components/WeekOutlookCard.tsx`).
- Saisonband zeigt Blöcke mit Zweck: „Umfang“, „Schwelle“, „VO2max“, „Wettkampf“, „Tapering“ (`src/ui/components/SeasonBand.tsx`).
- Erklärungen stehen hinter den Begriffen, nicht im Fließtext. Das Muster gibt es schon (`src/ui/components/Term.tsx`).

## Die Regeln

Jede Regel trägt ihren Status: belegt, Praxisregel oder Annahme. Quellen stehen in der Analyse-Datei.

### Regel Ziel-Rang

- Das nächste A-Ziel steuert die Blöcke. Ein B-Ziel steuert nie, solange es ein A-Ziel gibt.
  - Heute gewinnt das nächste Datum (`src/coach/phase.ts:8-13`).
- B-Rennen: zwei lockere Tage davor, das Ergebnis zählt als Messung. Praxisregel.
- FTP-Ziel: In der Zielwoche ist der Test fällig, egal wann der letzte war.
  - Heute sperrt die Taper-Woche den Test (`src/coach/threshold-test.ts:61`).
  - Heute greift zusätzlich der Mindestabstand von 10 Wochen (`src/coach/threshold-test.ts:17`).
- Zwei A-Ziele in denselben 12 Wochen: Die App bittet um eine Rangfolge. Das zweite wird B-Ziel.

### Regel Saisonplan

Neues Modul `src/coach/season.ts`. Es ersetzt `datedPhase` und `openEndedPhase` (`src/coach/phase.ts:48-59`).

- Es liefert einen Blockplan für alle Sportarten. Heute rechnet die Engine eine Phase je Sportart (`src/coach/engine.ts:689`).
- Rückwärts vom Zieltermin, alles in 4-Wochen-Blöcken:
  - Wettkampf-Block: 3 Belastungswochen plus Tapering-Woche. Er hat keine weitere reduzierte Woche.
  - Tapering 2 Wochen, wenn das Rennen länger als 90 min dauert. Belegt (Bosquet 2007).
  - Davor zwei Aufbau-Blöcke: je 3 Belastungswochen plus reduzierte Woche.
- Zeit davor: Zyklen aus Umfang-Block und Aufbau-Block, je 4 Wochen. Nie mehr 29 Wochen Grundlage.
- Rest von 1–3 Wochen: ein kurzer Einstiegs-Block ganz am Anfang.
  - Beispiel 39 Wochen: 3 Wochen Einstieg, 6 Zyklus-Blöcke, 2 Aufbau-Blöcke, Wettkampf-Block.
- Der Hauptreiz wechselt je Aufbau-Block: Schwelle, dann VO2max. Belegt ist nur der Nutzen von Abwechslung.
- Umfang-Block nur, wenn das Budget mindestens 15 % über dem echten Schnitt liegt. Annahme.
  - Sonst ersetzt ihn ein Aufbau-Block mit anderem Hauptreiz, plus ein Satz dazu.
  - Die Blockart wird am Blockstart festgelegt, aus dem Schnitt von damals. Eine verpasste Woche kippt sie nicht.
  - Das bleibt ohne gespeicherten Zustand: Die App rechnet den Schnitt zum Blockstart aus der Historie nach.
- Zu wenig Zeit: Es fällt zuerst der Umfang-Block, dann der zweite Aufbau-Block, dann der erste.
  - Der Plan sagt es: „Für einen Grundlagenblock reicht die Zeit nicht.“
- Kein Termin oder kein Ziel: dieselben Zyklen, ohne Ende, gezählt ab `planStart`.
- Reduzierte Woche: bei Termin-Zielen rückwärts vom Wettkampf-Block gezählt, sonst wie heute ab `planStart`.
  - Folge: Bei bestehenden Nutzern kann sie sich beim Start einmal verschieben.
  - Folge: Zwift-Liga-Rennen werden in der neuen reduzierten Woche herabgestuft (`src/coach/engine.ts:708`). Die Liga-Regeln selbst bleiben.

### Regel Messung

- Gemessen wird in der ersten Woche eines neuen Blocks, am ersten harten Tag. Da ist man frisch.
  - Nicht in der reduzierten Woche: Dort liefern Test und Formtest heute nichts (`src/coach/threshold-test.ts:61`, `src/coach/benchmark.ts:64`).
- Schwellentest alle 8 Wochen, also jeden zweiten Block. Heute 10 Wochen.
- Eingangstest: Ist die Schwelle nie gemessen oder die Messung älter als 8 Wochen, ist der Test am ersten harten Tag fällig.
  - Das macht die App heute schon, mit 10 Wochen (`src/coach/threshold-test.ts:71-85`). Neu ist nur der Abstand.
  - Wer den Test auslässt, bekommt ihn am nächsten harten Tag wieder. Die App legt keinen Tag fest.
  - Nicht direkt nach einer Pause: ab 10 Tagen ohne Einheit wird erst wieder trainiert (`src/coach/threshold-test.ts:23`, `:68`).
  - Lauf-Neuling (weniger als 6 Läufe in den letzten 6 Wochen): kein Test am Limit. Die Schwelle bleibt geschätzt. Annahme.
  - Der erste Test zeigt den Stand. Der zweite nach 8 Wochen zeigt das eigene Tempo der Verbesserung.
- Formtest in den Blöcken dazwischen. Heute alle 8 Wochen ab `planStart` (`src/coach/benchmark.ts:16`).
- Ein B-Rennen ersetzt die Messung des Blocks.
- Tests bleiben an `sessionMinutes.max` gebunden, nicht am Wochenrest (`src/coach/engine.ts:660`, `:746`, `:756`).
  - Sonst fielen sie in reduzierten Wochen und spät in der Woche weg.

### Regel Wochenziel

Neues Modul `src/coach/week-target.ts`. Heute gibt es kein Wochenziel in Minuten.

- Echter Schnitt: Mittel der letzten 3 Belastungswochen. Pausen (`config.breaks`) und reduzierte Wochen zählen nicht mit.
- Gerechnet wird in Minuten. Eine Aktivität ohne Puls und ohne Last zählt darum voll mit.
- Fehlen Aktivitäten im Konto, startet das Wochenziel zu niedrig. Es sperrt nichts und holt in 3 Wochen auf.
- Untergrenze: `weeklySessions.min` mal `sessionMinutes.normal`. Sie gilt auch für neue Nutzer ohne Historie.
- Umfang-Block: Der Schnitt am Blockstart wächst in drei Stufen, plus 8, 16 und 24 %. Höchstens bis zum Budget. Praxisregel.
- Aufbau- und Wettkampf-Block: Der Umfang bleibt stehen, die Qualität steigt.
- Schnitt über dem Budget: Das Ziel ist der Schnitt. Dazu ein Satz: „Du trainierst mehr als eingestellt.“
- Reduzierte Woche 65 %. Tapering 50 %, Intensität und Häufigkeit bleiben. Belegt (Bosquet 2007).
- Nach einer Pause gilt zuerst das Rückkehr-Fenster (`src/coach/breaks.ts:111`). Die Stufen beginnen danach.
- Lauf-Deckel: höchstens 15 % über der stärksten Laufwoche der letzten drei. Praxisregel, angelehnt an Nielsen 2014.
  - Ohne Lauf-Historie: zweimal `sessionMinutes.min` als Start.
- Harte Einheiten: das Kleinere aus dem Phasen-Deckel und der Hälfte von `weeklySessions.max`, aufgerundet. Praxisregel.
  - Der Phasen-Deckel bleibt (`src/coach/phase.ts:107-113`). Reduzierte Woche weiter 1, Tapering 2.
  - Wirkung: bei 4 Einheiten 2 harte statt 3. Bei 2 und 3 Einheiten ändert sich nichts.
- Das Wochenziel steuert nur die Bewertung und den Längenvorschlag. Es sperrt keine Einheit.
- Die App legt keine Tage fest. Der Nutzer wählt weiter frei zwischen knapp, normal und lang.

### Regel Sport-Anteil

- Alle Sportarten folgen demselben Blockplan.
- Die Sportart des steuernden Ziels bekommt die harten Einheiten des Hauptreizes.
- Die zweite Sportart liefert lockeren Umfang.
- Hat sie ein eigenes Ziel, bekommt sie eine harte Einheit pro Woche, sobald das Budget zwei erlaubt.
- Laufminuten begrenzt der Lauf-Deckel. Der Rest der Wochenzeit geht aufs Rad.
- Die App tauscht nie Laufkilometer eins zu eins gegen Radstunden. Lehrbuchwissen, Studienlage dünn.

### Regel Stufen

- Jede Leiter bekommt ein bis zwei Stufen mehr (`src/coach/library.ts`, heute 2–3 je Familie).
- Lange Einheiten wachsen bis zur längsten Einheit des Nutzers.
- Oberste Stufe zweimal gehalten: Die App zieht den nächsten Schwellentest vor.
- Neue Schwelle nach dem Test: Die Leiter beginnt zwei Stufen tiefer, mit den neuen Werten.
  - Heute bleibt man oben stehen (`src/coach/progression.ts:123`).

### Regel Prognose

Neues Modul `src/coach/forecast.ts`. Es ersetzt die festen Raten (`src/coach/feasibility.ts:7-9`).

- `projectedRaceTime` zieht mit um. Drei Importe ändern sich (`src/coach/goal-race.ts:17`, `src/ui/goal-draft.ts:5`, `tests/goal-race.test.ts:13`).
- Ausgang ist der gemessene Stand, wie heute.
- Erwarteter Gewinn je 12 Wochen als Spanne: FTP 2–6 %, Zielzeit 1–3 %. Annahme, keine Studie.
- Die Spanne verschiebt sich durch vier Dinge:
  - Alter Bestwert: Bis dorthin verdoppelt sich der obere Rand. FTP 2–12 %, Zielzeit 1–6 % je 12 Wochen. Annahme.
    - Der untere Rand bleibt. Die Spanne wird also breiter, nicht nur besser.
    - Über dem Bestwert gilt wieder die normale Spanne.
    - Er zählt nur, wenn er höchstens 3 Jahre alt ist. Annahme.
    - Hintergrund: Verlorene Form kommt schneller zurück als neue entsteht. Für Ausdauer zeigen das nur Einzelfälle.
    - Quellen (Websuche vom 05.12., Volltexte nicht gelesen): https://pubmed.ncbi.nlm.nih.gov/39651431/ und https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11621217/
  - Jede weiteren 12 Wochen: mal 0,6.
  - Mehr Umfang als gewohnt (ab 25 %): obere Hälfte. Gleicher Umfang: untere Hälfte.
    - „Gewohnt“ ist der echte Schnitt aus der Regel Wochenziel.
  - Eigene Messungen (zwei Schwellentests oder Rennen im Abstand von mindestens 8 Wochen): Sie ersetzen die Spanne.
- Der CTL fließt nicht ein. Er fällt auch, wenn Aktivitäten im Konto fehlen.
- Ob jemand pausiert hat, fragt die App nicht. Es ändert die Prognose nicht.
- Schwelle nur geschätzt: Die Einschätzung heißt „erste Schätzung“, bis der Eingangstest da ist.
- Die 180 Tage Historie von heute reichen (`server/routes.ts:65`). Ein Jahresfenster braucht es nicht mehr.
- Ampel: Ziel in der unteren Spanne ist „wahrscheinlich“, in der oberen „möglich“, darüber „unwahrscheinlich“.
- Auswege, nur wenn nicht „wahrscheinlich“:
  - „Mehr Zeit“: das Budget, ab dem die obere Hälfte gilt. Entfällt, wenn auch das nicht reicht.
  - „Ziel anpassen“: die Spanne bis zum Termin.
  - „Später“: der Zeitraum, in dem die Spanne das Ziel erreicht.
- Dein 30-Minuten-Beispiel: Ziel weit über jeder Spanne. Die App bietet dann nur „Ziel anpassen“ an.

## Datenmodell

- `AthleteProfile.weeklyHours` (neu). Ohne Wert: `weeklySessions.max` mal `sessionMinutes.normal`.
- `Goal.outcome` (neu): `{ date, value }`. Ein Ziel mit Ergebnis ist abgeschlossen.
  - `active()` und `goalRaceAround` überspringen abgeschlossene Ziele (`src/coach/phase.ts:16-18`, `src/coach/goal-race.ts:63-66`).
- `Goal.priority` bleibt. Es steuert jetzt wirklich.
- `WeekOutlook.minutes` (neu): `{ done, target }`.
- `SeasonWeek.focus` (neu): der Hauptreiz des Blocks.
- `Feasibility` wird zu `Forecast`: Ampel, Spanne, Auswege.
- `Plan.replan` (neu): Grund und erkanntes Ergebnis für die Karte Neue Planung.
- `Goal.formerBest` (neu, freiwillig): `{ value, year }`, in der Einheit des Ziels wie `currentValue`.
- Das Schema baut Profil und Ziel Feld für Feld neu (`src/coach/config-schema.ts:198-207`, `:236-250`).
  - Alle neuen Felder müssen dort hinein, auch `formerBest`. Sonst gehen sie bei jedem Speichern verloren.
- Gespeicherte Konfigurationen bleiben gültig (`src/coach/config-schema.ts:402`).

## Schritte

Jeder Schritt endet mit grünen Tests und einem eigenen Commit über `/commit`.

1. **Schritt Aufteilen**
   - Drei Dateien liegen schon über 800 Zeilen: `engine.ts` 836, `types.ts` 819, `library.ts` 910.
   - Reine Umbauten ohne Verhaltensänderung: Typen nach Bereich, Vorlagen nach Sportart, Tagesplanung aus der Engine.
   - Tests: unverändert grün.
2. **Schritt Ziel-Rang**
   - Dateien: `src/coach/phase.ts`, `src/coach/threshold-test.ts`, `src/coach/goal-race.ts`, `src/coach/engine.ts` (Test in der Zielwoche, um Zeile 733).
   - Tests: B-Rennen verdrängt A-Ziel nicht. FTP-Zielwoche bekommt einen Test. Beide schlagen heute fehl.
3. **Schritt Saisonplan**
   - Dateien: `src/coach/season.ts` (neu), `src/coach/phase.ts`, `src/coach/benchmark.ts`, `src/coach/threshold-test.ts`, Engine, `SeasonBand.tsx`.
   - Dazu: `server/demo/fixtures.ts:97-104` und `tests/demo-fixtures.test.ts:69-74`. Sie hängen an der reduzierten Woche.
   - Tests: 39 Wochen ergeben Zyklen statt 29 Wochen Grundlage. 6 Wochen ergeben keinen Umfang-Block. Messung liegt in Blockwoche 1.
   - Tests: Eine nie gemessene Schwelle ergibt den Eingangstest. Ein Lauf-Neuling bekommt keinen Test am Limit.
   - Schritt 2 und 3 gehen zusammen live. Schritt 2 allein gäbe einem fernen A-Ziel wochenlang nur das Grundlagen-Budget.
4. **Schritt Wochenziel**
   - Dateien: `src/coach/week-target.ts` (neu), `src/coach/week.ts`, `src/coach/config-schema.ts` (`weeklyHours`), Engine (`effectiveWeeklyMin`, Bewertung), `WeekOutlookCard.tsx`.
   - Tests: Ziel startet beim echten Schnitt. Neuer Nutzer bekommt die Untergrenze. Lauf-Deckel greift. Vier Einheiten ergeben zwei harte.
   - Tests: `weeklyHours` überlebt Speichern und Laden. Ein Test bleibt in der 65-%-Woche möglich.
   - Tests: Eine Aktivität ohne Puls und ohne Last zählt mit ihren Minuten.
5. **Schritt Sport-Anteil**
   - Dateien: Engine (`chooseRecommended`, um Zeile 527).
   - Tests: Lauf-A-Ziel bekommt die harten Laufeinheiten, das Rad den lockeren Umfang.
6. **Schritt Stufen**
   - Dateien: `src/coach/library.ts`, `src/coach/progression.ts`, `src/coach/threshold-test.ts`.
   - Tests: oberste Stufe zieht den Test vor. Neue Schwelle setzt die Leiter zurück.
7. **Schritt Prognose**
   - Dateien: `src/coach/forecast.ts` (neu), `src/coach/feasibility.ts` entfällt, `src/coach/index.ts`, `server/routes.ts:219`, `GoalsPanel.tsx`,
     `src/coach/config-schema.ts` (`formerBest`).
   - Tests: Ein alter Bestwert weitet nur den oberen Rand, und nur bis zum Bestwert. Älter als 3 Jahre zählt er nicht.
   - Tests: Ein gefallener CTL ändert die Prognose nicht. `formerBest` überlebt Speichern und Laden.
   - Tests: gleicher Umfang, eigene Messungen, 30-Minuten-Fall.
8. **Schritt Planungs-Abfrage**
   - Dateien: `src/ui/PlanningFlow.tsx` (neu), `Onboarding.tsx`, `PlanView.tsx`, `src/coach/config-schema.ts` (`outcome`), `server/routes.ts` (Route für die Vorbelegung).
   - Karte Neue Planung, Ergebnis-Erkennung, Feld für den alten Bestwert, Ableitung der fünf Zeitwerte.
   - Tests: `outcome` überlebt Speichern und Laden. Distanz außerhalb von 3 % führt zur Frage.
   - Prüfung im Browser mit den Demo-Daten, am Handy-Format und am Desktop.
9. **Schritt Demo und Doku**
   - Dateien: `server/demo/fixtures.ts`, `README.md`, `docs/adr/0002-season-planning.md`.
   - Die Demo zeigt ein vergangenes B-Rennen und damit die Karte Neue Planung.

Nach Schritt 4 ist dein Plateau-Problem im Plan gelöst. Nach Schritt 8 gilt es für jeden neuen Nutzer.

## Nicht in dieser Version

- Vorgeschichte aus Strava lesen. Die Freigabe `activity:read_all` gibt es schon (`worker/strava.ts:16`).
  - Der Eingangstest macht das für die Planung unnötig.
- Last schätzen für Aktivitäten ohne Puls und Leistung. Bei dir betrifft das 1 von 127 Aktivitäten.
- Alten Bestwert aus den Daten vorbelegen. In dieser Version trägt ihn der Nutzer ein.
- Eine Renndatenbank. Stattdessen: der Formtest am Blockanfang, „oder echtes Rennen eintragen“.
- Blockwahl durch die Messung. In dieser Version ändert die Messung Schwelle und Prognose, nicht die Reihenfolge.
- Bestzeiten aus Teilstrecken einer Aktivität. Die App kennt nur Gesamtzeit und Gesamtdistanz.
- Schwimmen bekommt den Saisonplan, aber keine neuen Stufen.

## Was mit deinem Konto beim ersten Laden passiert

- Das FTP-Ziel vom 03.12. ist vorbei und ohne Test. Die Karte Neue Planung fragt nach dem Wert.
- Der Nikolauslauf ist ab 07.12. vorbei. Die Karte übernimmt die Zeit, wenn die Distanz passt.
- Das 10-km-Ziel im September 2027 ist das einzige offene A-Ziel. Es steuert die Blöcke.
- `weeklyHours` fehlt. Es gilt 4 mal 60 min, also 4 h, bis du es änderst.
- Die Lücke Juni bis Juli 2026 spielt keine Rolle. Die App fragt nicht danach.
- Ohne alten Bestwert bleibt die Einschätzung vorsichtig. Mit Bestwert weitet sich der obere Rand.
- Kein Zustand, in dem die App nichts zeigt: Ohne offene Ziele laufen die Zyklen ohne Ende.

## Selbstprüfung

Geprüft und gehalten:

- Die App bleibt eine reine Funktion aus Konfiguration und Daten. Das Wochenziel braucht keinen gespeicherten Zustand.
- Kein Tag wird festgelegt. Dein Grundsatz „maximal flexibel“ bleibt.
- Nutzer ohne Ziel und mit Ziel ohne Termin laufen durch dieselben Zyklen (`tests/no-goal.test.ts`).
- Der Dashboard-Stand nutzt weder Phasen noch Prognose. Die beiden Arbeiten stören sich inhaltlich nicht.

Geprüft und gefallen (eigene Prüfung):

- „Grundlage als Pflichtblock für alle“: Bei ausgeschöpftem Budget wäre das weniger Reiz. Darum die 15-%-Regel.
- „Nötige Stunden aus einer Tabelle je Leistungsniveau“: nicht belegbar und nicht individuell. Darum der eigene Ausgangspunkt.
- „Trainingsjahre abfragen“: verworfen. Eingangstest und eigene Messungen leisten dasselbe ohne Frage.

Gefallen in der Gegenprüfung (Challenger, am Code nachgeprüft):

- Blocker Schema: Neue Felder gingen beim Speichern verloren. Jetzt in Schritt 4 und 8, mit Test.
- Blocker Messung: In der reduzierten Woche gibt es keine Tests. Jetzt Blockwoche 1, eigene Regel Messung.
- Blocker Jahresfenster: Er hing am Wiedereinsteiger über das Jahreshoch. Der ist gestrichen, 180 Tage reichen wieder.
- Blocker Ohne Historie: Das Wochenziel wäre 0 gewesen. Jetzt mit Untergrenze und Lauf-Start.
- Blocker Wochenrest: Er hätte Tests verdrängt. Jetzt steuert er nur Bewertung und Länge.
- Dazu 15 kleinere Funde: Blockgrenzen, Rampe, Blockart am Blockstart, Rückkehr-Fenster, Phasen-Deckel,
  ein Blockplan für alle, Umzug von `projectedRaceTime`, Ergebnis-Erkennung, Rangfolge ohne neues Feld,
  Ableitung der Zeitwerte, Schritt 2 und 3 gemeinsam, Dateigrößen, Liga-Folge, Demo-Daten, Testliste.

Gefallen nach deinem Hinweis vom 05.12.:

- „Wiedereinsteiger am CTL erkennen“: falsch. Der CTL fällt auch, wenn Aktivitäten im Konto fehlen.
- Bei dir hätte die Prognose dadurch zu optimistisch gerechnet. Der CTL fließt darum nicht mehr ein.
- „Datenlücke abfragen“ (12 Monate, zwei Knöpfe, `dataGaps`): überbaut. Der Eingangstest zeigt den Stand ohne Vorgeschichte.
- „Faktor 1,5 für Wiedereinsteiger“: Die Zahl steht in keiner Quelle. Er brauchte einen Auslöser und hatte kein Ende.
  - Ersatz: alter Bestwert. Er weitet nur den oberen Rand und endet am Bestwert.
- „Schalter für den Test“: unnötig. Die App schlägt den Test heute schon von allein vor (`src/coach/threshold-test.ts:71-85`).
- „Jahresfenster 365 Tage“: unnötig ohne Jahreshoch und ohne Lückensuche.

Risiken:

- Bestehende Nutzer: Die reduzierte Woche kann sich beim Start einmal verschieben.
- Wer dauerhaft weniger trainiert als geplant, bekommt ein sinkendes Wochenziel. Das ist gewollt, braucht aber einen klaren Satz.
- Die Spannen der Prognose sind Annahmen. Sie stehen als benannte Konstanten mit Kommentar im Code.
- Auch der Faktor 2 beim alten Bestwert und die Grenze für Lauf-Neulinge sind Annahmen.
- Fehlen Aktivitäten im Konto, kann der erste Block fälschlich ein Umfang-Block sein. Das Budget liegt dann nur scheinbar über dem Schnitt.
- Betroffene Tests: `phase`, `engine`, `no-goal`, `week-outlook`, `feasibility`, `demo-fixtures`, `goal-race`,
  `zrl-plan`, `benchmark`, `breaks`, `today`, `proposals`, `variant`, `wording`, `toggle-state`.

## Entscheidungen

1. **Dashboard-Stand.** Empfehlung: erst den Dashboard-Stand committen, dann neuer Branch `feat/season-planning`.
   - Grund: 18 geänderte Dateien liegen ungesichert auf `feat/dashboard`, darunter `engine.ts` und `types.ts`.
   - Schritt Aufteilen fasst genau diese Dateien an. Ohne Commit vermischen sich beide Arbeiten.
   - Alternative: auf `feat/dashboard` weiterbauen.
2. **Zahlen in der Einschätzung.** Empfehlung: Spannen zeigen, mit dem Wort „Schätzung“.
   - Grund: Du willst „x–y h“ und „x–y min“. Belegt sind diese Zahlen nicht.
   - Alternative: nur die Ampel, ohne Zahlen.
3. **Freigabe.** Empfehlung: alle 9 Schritte in dieser Reihenfolge, ohne Zwischenstopp.
   - Alternative: erst Schritte 1–4, dann neu entscheiden.

## Stand für eine neue Sitzung

- Analyse: `docs/training-planning-review.md`.
- Dieser Plan: `docs/season-planning-plan.md`.
- Freigabe am 05.12.2026: alle 9 Schritte in Reihenfolge, je ein Commit, kein Push.
- Branch `feat/season-planning`, abgezweigt vom committeten Dashboard-Stand.
- Erledigt: Schritt Aufteilen.
  - `engine.ts` → `simulation.ts`, `day-decision.ts`, `session-choice.ts`, Rest in `engine.ts`.
  - `library.ts` → `library-steps.ts`, `library-bike.ts`, `library-run.ts`, `library-swim.ts`, `library-benchmarks.ts`, `strength.ts`.
  - `types.ts` → `types-config.ts`, `types-state.ts`, `types-plan.ts`. `types.ts` reicht nur noch durch.
- Erledigt: Schritt Ziel-Rang.
  - `phase.ts`: A-Ziel vor B-Ziel, dann Datum. Die Phase einer Sportart folgt dem eigenen A-Ziel, sonst dem A-Ziel des Plans.
  - `goal-race.ts`: B-Rennen neben einem A-Ziel bekommt nur zwei lockere Tage, kein Schärfen.
  - `threshold-test.ts`, `engine.ts`: Test in der Zielwoche eines FTP-Ziels, einmal, trotz Taper und Mindestabstand.
  - Tests: `tests/goal-rank.test.ts`. Demo-Test angepasst: der Lauf folgt jetzt der Aufbau-Phase des A-Ziels.
  - Offen aus der Regel: Frage nach der Rangfolge bei zwei A-Zielen in 12 Wochen (kommt mit Schritt Planungs-Abfrage). „B-Rennen zählt als Messung" kommt mit Schritt Saisonplan.
- Erledigt: Schritt Saisonplan.
  - `season.ts` (neu): 4-Wochen-Blöcke rückwärts vom steuernden Ziel. Ersetzt die Phasen-Rechnung in `phase.ts`.
  - `volume.ts` (neu): Minuten je Kalenderwoche und Einheiten der letzten 6 Wochen aus den Aktivitäten.
  - `measurement.ts` (neu): Schwellentest alle 8 Wochen in Blockwoche 1, Formtest in den Blöcken dazwischen.
  - Hauptreiz des Blocks zählt in `session-choice.ts` als Bonus 1,0. Er führt beide Sportarten am ersten harten Tag.
  - `SeasonBand.tsx`: Zeile „Jetzt: Aufbau · Schwelle" plus ein Satz, wenn der Umfang-Block entfällt.
  - Entscheidungen bei der Umsetzung:
    - Taper zählt tagesgenau vor dem Zieltag, nicht nach Kalenderwoche.
    - Nach einem vergangenen Ziel gleichen oder höheren Rangs beginnen die Blöcke am Montag danach neu.
    - Jedes datierte Ziel der Sportart im Block ersetzt Test und Formtest. Eingangstest und Test in der FTP-Zielwoche bleiben.
    - Kein Formtest vor dem ersten Test, keiner in den Einstiegswochen, keine Messung in den ersten Tagen nach einer Pause.
    - Lauf-Neuling (unter 6 Läufe in 6 Wochen) bekommt weder Test noch Formtest.
    - Umfang-Block nur mit 15 % Luft im Budget. Bei `weeklySessions.min = max` gibt es ihn nie.
  - Demo: FTP-Ziel in Woche 10, Formtest in Woche −9 und −1, Tests in Woche −5 (Rad) und −4 (Schwimmen, Lauf nach der Erkältung).
  - Tests: `tests/season.test.ts`, `tests/volume.test.ts`. Sport-Rollen-Test in `tests/engine.test.ts` prüft jetzt den Block-Hauptreiz.
  - Gerät: ungetestet. Das Saisonband wurde nicht im Browser angesehen.
- Erledigt: Fehler beim Wochenwechsel (`a0b25cc`). Die Vorschau nahm den Sonntag in die neue Woche mit.
- Erledigt: Schritt Wochenziel.
  - `week-target.ts` (neu): Wochenziel in Minuten, Lauf-Deckel, Längen-Vorschlag je Einheit.
  - `volume.ts`: Wochenbudget (`weeklyHours`, sonst `weeklySessions.max × sessionMinutes.normal`) und Untergrenze. Wochen tragen jetzt auch die Lauf-Minuten.
  - `types-config.ts`, `config-schema.ts`: `profile.weeklyHours` optional, muss > 0 sein.
  - `phase.ts`: harte Einheiten = kleinerer Wert aus Phasen-Deckel und der aufgerundeten Hälfte von `weeklySessions.max`.
  - `session.ts`, `types-plan.ts`: jede Einheit trägt `suggestedTier`. `SessionCard.tsx` und `DayCard.tsx` zeigen diese Länge zuerst.
  - `simulation.ts`, `done.ts`, `state.ts`: Minuten und Lauf-Minuten der Woche laufen in der Vorschau mit.
  - `week.ts`, `WeekOutlookCard.tsx`: dritte Zahl „Umfang“ (`h:mm von h:mm h`) und der Satz „Du trainierst mehr als eingestellt.“
  - Entscheidungen bei der Umsetzung:
    - Das Ziel schlägt nur die Länge vor. Es sperrt nichts, die Wahl bleibt beim Nutzer.
    - Harte Einheiten behalten ihre übliche Länge. Der Umfang bewegt sich über lockere und lange Einheiten.
    - Die lange Einheit bekommt, was die übrigen Einheiten bei knapper Länge übrig lassen.
    - Tests, Rennen und Formtests bleiben ganz, auch in einer vollen oder reduzierten Woche.
    - Der Lauf-Deckel gilt auch für harte Läufe. Ohne Lauf-Wochen: zwei knappe Läufe.
    - Der Satz erscheint erst ab 10 % über dem Budget.
    - Widersprechen sich Stunden und Einheiten, gewinnen die Stunden.
  - Tests: `tests/week-target.test.ts`, dazu `tests/phase.test.ts`, `tests/config-store.test.ts`, `tests/volume.test.ts`.
  - Gerät: ungetestet. Die Wochenkarte wurde nicht im Browser angesehen.
- Erledigt: Schritt Sport-Anteil.
  - `session-choice.ts`: `chooseRecommended` bekommt den Platz der Woche (`WeekRoom`: harte Einheiten, freie Lauf-Minuten).
  - `engine.ts`: reicht das harte Budget und `runCap − Lauf-Minuten der Woche` durch.
  - Entscheidungen bei der Umsetzung:
    - Harter Tag: die Sportart des steuernden Ziels. Bisher wechselten die Sportarten sich ab.
    - Zweite Sportart mit eigenem Ziel: eine harte Einheit pro Woche, sobald zwei erlaubt sind und die erste gelaufen ist.
    - Zweite Sportart ohne Ziel: nie die harte Einheit, nur lockere Tage.
    - Ohne steuerndes Ziel bleibt der Wechsel wie bisher.
    - Lauf-Ziel: auch die lockeren Tage werden gelaufen, solange der Lauf-Deckel Platz hat. Danach Rad. Grund: Laufen lernt man durch Laufen, der Deckel schützt die Sehnen.
    - Ist der Lauf-Deckel verbraucht, geht auch der harte Tag aufs Rad.
    - Ein Lauf passt, solange ein halber kurzer Lauf Platz hat (`sessionMinutes.min / 2`). Sonst bliebe ein Neuling bei einem Lauf pro Woche stehen.
    - Wer nur läuft, läuft weiter, auch über dem Deckel. Die Länge begrenzt dann das Wochenziel.
  - Tests: `tests/sport-share.test.ts`.
  - Offen für später: lockere Tage bieten auch mittlere Einheiten an (Tempo, Hügel). Das war schon vorher so.
- Erledigt: Schritt Stufen.
  - `library-bike.ts`, `library-run.ts`: elf neue Einheiten. Rad: Schwelle bis Stufe 5, VO₂max bis 4, lang bis 5. Lauf: Schwelle bis 5, VO₂max bis 3, lang bis 4, Renntempo bis 3.
  - `progression.ts`: `levelFor` liest die Abschlüsse nach Datum, `ladderTest`, `ladderDone`.
  - `measurement.ts`: früher Test nach 28 Tagen mit eigenem Grund-Text.
  - `session-choice.ts`, `progress.ts`, `server/routes.ts`, `LevelLadder.tsx`: Hinweis und Leiter zeigen nur erreichbare Stufen.
  - Entscheidungen bei der Umsetzung:
    - Schwimmen bekommt keine neuen Stufen.
    - Neue Lauf-Schwellen-Stufen laufen nach Zeit, nicht nach Kilometern. So bekommt ein langsamer Läufer keine unmögliche Einheit.
    - Ein Schwellentest der Sportart setzt harte Leitern zwei Stufen zurück, nie unter die erste. Danach steigt die Leiter neu.
    - Jeder Test setzt zurück. Die App liest nicht, ob die Schwelle gestiegen ist.
    - Lange Leitern setzen nie zurück. Sie wachsen über Zeit, nicht über die Schwelle.
    - Ausgestiegen heißt: die höchste Stufe, die in die längste Einheit passt, wurde seit dem letzten Test zweimal gehalten.
    - Dann ist der Test nach 28 statt 56 Tagen fällig. Alle Ausschlüsse bleiben: Tapering, Erholungswoche, Müdigkeit, Pause, Rennen im Block, Lauf-Neuling, Länge.
    - Hinweis und Fortschritt zählen nur Stufen, die in die längste Einheit passen.
    - Folge: wer nur kurze Einheiten hat, testet alle vier Wochen. Sein Fortschritt kommt dann über die neue Schwelle.
  - Tests: `tests/ladder.test.ts`, dazu `tests/season.test.ts`, `tests/engine.test.ts`, `tests/progression.test.ts`.
  - Gerät: ungetestet. Leiter und Hinweistext wurden nicht im Browser angesehen.
- Erledigt: Schritt Prognose.
  - `forecast.ts` ersetzt `feasibility.ts`: `forecastGoals(config, { today, history, completions, measurements })`.
  - `types-plan.ts`: `Forecast` mit `verdict`, `range`, `basis`, `firstEstimate`, `options`. `Progress.forecast`.
  - `types-config.ts`, `config-schema.ts`: `Goal.formerBest` mit Wert und Jahr.
  - `server/threshold-tests.ts`: `readMeasurements` liest den ersten und letzten gehaltenen Test je Sportart.
  - `GoalsPanel.tsx`: Urteil wahrscheinlich, möglich, unwahrscheinlich. Darunter die Auswege als Liste.
  - Entscheidungen bei der Umsetzung:
    - Erfahrungswerte je 12 Wochen: FTP 2–6 %, Wettkampfzeit 1–3 %. Jede weiteren 12 Wochen bringen 60 % der vorigen.
    - Training wie bisher oder ohne Historie: untere Hälfte der Spanne. Ab 25 % mehr Zeit als üblich: obere Hälfte.
    - Urteil: Ziel bis zur Mitte der geltenden Spanne ist wahrscheinlich, bis zum oberen Rand möglich, darüber unwahrscheinlich.
    - Alter Bestwert: doppeltes Tempo am oberen Rand, nur bis zum Bestwert, nur 3 Jahre lang.
    - Eigene Messungen: zwei Tests mit mindestens 8 Wochen Abstand ersetzen die Erfahrungswerte. Spanne von der halben bis zur ganzen gemessenen Rate, höchstens das Doppelte des oberen Erfahrungswerts.
    - Messungen gelten nicht für ein Rad-Zeitziel. Watt lassen sich nicht in eine Zeit umrechnen.
    - Erste Schätzung: gilt, solange in den letzten 120 Tagen kein Test der Sportart gehalten wurde.
    - Auswege nur, wenn das Ziel nicht wahrscheinlich ist: Mehr Zeit, Ziel anpassen, Später.
    - Mehr Zeit nur, wenn die übliche Woche bekannt ist und die obere Hälfte das Ziel erreicht.
    - Ohne Termin: keine Spanne, dafür die Dauer bis zum Ziel. Nie erreichbar heißt: Ziel für ein Jahr vorschlagen.
    - Der alte Hinweis auf zu wenige Läufe pro Woche entfällt. Das regelt jetzt der Sport-Anteil.
    - Ein gefallener CTL ändert die Prognose nicht. Sie liest nur Minuten, Schwelle und Tests.
  - Tests: `tests/forecast.test.ts`, `tests/measurements.test.ts`, dazu `tests/config-store.test.ts`.
  - Offen für Schritt Planungs-Abfrage: Rennen als Messung über `Goal.outcome`. Eingabefeld für den alten Bestwert.
  - Gerät: ungetestet. Zielkarte mit Auswegen wurde nicht im Browser angesehen.
- Erledigt: Schritt Planungs-Abfrage.
  - `src/coach/planning.ts`, `src/ui/planning.ts`: Entwurf, Vorbelegung und Speichern der Abfrage in drei Schritten (Ziel, Zeit, Einschätzung).
  - `src/ui/PlanningFlow.tsx` mit `PlanningGoals`, `PlanningTime`, `PlanningAssessment`. `Onboarding.tsx` nutzt die Abfrage nach der Sportwahl.
  - `server/planning.ts`, `server/routes.ts`: `GET /api/planning-prefill` liefert Historie und Messungen. Die Einschätzung rechnet der Browser daraus (`src/ui/planning.ts:196`).
  - `src/coach/replan.ts`, `types-plan.ts`: `Plan.replan` nennt ein Ziel, dessen Termin vorbei ist. `Goal.outcome` hält Ergebnis und Datum.
  - `ReplanCard.tsx`, `ReplanFlow.tsx`: Karte Neue Planung über dem Plan, Ergebnis optional, danach dieselbe Abfrage.
  - `GoalEditor.tsx`: Eingabe für den alten Bestwert. `GoalsPanel.tsx`: abgeschlossenes Ziel mit Ergebnis.
  - `scripts/demo-server.ts`, `npm run demo:server`: API mit Demo-Daten ohne Anmeldung, `fresh` startet ohne Konfiguration.
  - Entscheidungen bei der Umsetzung:
    - Die Abfrage fragt drei Dinge: Ziel, Zeit, Einschätzung. Stufe und Historie werden gelesen, nicht gefragt.
    - Die Zeit ist mit dem gefüllt, was zuletzt trainiert wurde. Ohne Historie bleiben die Standardwerte.
    - Ein Ausweg in der Einschätzung ist ein Knopf. Er ändert Ziel, Termin oder Wochenstunden und rechnet neu.
    - Ein vorbeigegangenes Ziel bleibt nur mit Ergebnis erhalten. Ohne Ergebnis fällt es weg.
    - Das Ergebnis zählt als Messung für die Prognose der Sportart.
    - Kein konkretes Ziel ist eine eigene Wahl: Vier-Wochen-Blöcke, ab und zu eine Standortbestimmung.
  - Tests: `tests/planning.test.ts`, `tests/planning-ui.test.ts`, `tests/replan.test.ts`, dazu `tests/config-store.test.ts`, `tests/goal-draft.test.ts`.
  - Gerät: getestet im Browser mit den Demo-Daten, 375x812 und Desktop. Onboarding, Abfrage, Auswege, Karte Neue Planung, Ziele im Verlauf.
  - Bekannt: eine eingetragene aktuelle Zeit wird ignoriert, sobald eine Schwellenpace da ist (`forecast.ts:346`).
- Erledigt: Schritt Demo und Doku.
  - `server/demo/fixtures.ts`: B-Ziel `demo-10k`, Termin am Sonntag der Vorwoche, ohne Ergebnis.
  - `phase.ts`: `goalAhead(goal, today)` als eine Regel für „Ziel steht noch an“.
  - `forecast.ts`: keine Prognose mehr für ein Ziel, dessen Tag vorbei ist.
  - `measurement.ts`: ein vergangenes Rennen ohne Ergebnis ersetzt Test und Formkontrolle nicht.
  - `GoalsPanel.tsx`: solches Ziel mit Marke „vorbei“, Zieltag und „Ergebnis noch offen.“
  - `README.md`, `docs/demo.md`, `docs/adr/0002-season-planning.md`.
  - Geprüft: Demo-Plan für 19.–25.10.2026 mit und ohne `demo-10k` ist gleich, bis auf `replan`.
- Alle 9 Schritte sind erledigt. Nichts gepusht, kein PR.
- Offen für später:
  - Eine eingetragene aktuelle Zeit wird ignoriert, sobald eine Schwellenpace da ist (`forecast.ts`).
  - Lockere Tage bieten auch mittlere Einheiten an (Tempo, Hügel).
  - Zwei Leiter-Zeilen heißen beide „LAUFEN · SCHWELLE“ (Schwelle und Renntempo).
  - „zuletzt vor 1 Wochen“ in der Formkontrolle.
