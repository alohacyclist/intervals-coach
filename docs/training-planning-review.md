# Trainingsplanung: Befund und Zielbild

Stand: 2026-12-05 · Branch `feat/dashboard` · nur Analyse, kein Code geändert

## Kurzfassung

- **Ergebnis:** Dein Gefühl stimmt. Die Phase ist ein reiner Kalender-Countdown, „Grundlage“ ist fast nur ein Etikett.
- **Aber:** Der Engpass ist nicht der fehlende Grundlagenblock. Es ist die Gesamtlast: 2,9 h/Woche, seit 6 Wochen konstant.
- **Du:** drei Fragen am Ende beantworten. Die erste entscheidet fast alles.
- **Offen:** Reihenfolge der Umsetzung, erst nach deinen Antworten.

---

## 1. Warum es keinen richtigen Grundlagenblock gab

Sieben Befunde. Jeder mit Beleg im Code.

### Befund Kalender-Phase

- Die Phase hängt nur am Abstand zum Zieldatum.
- Mehr als 10 Wochen: Grundlage. Bis 10: Aufbau. Bis 4: Spezifisch. Bis 1: Tapering.
- Dein Leistungsstand, deine Vorgeschichte und dein Umfang spielen keine Rolle.
- Beleg: `src/coach/phase.ts:48`

So lief es bei dir wirklich (mit deinen Zielen nachgerechnet):

| Zeitraum | Rad | Lauf | Budget harter Einheiten folgt |
|---|---|---|---|
| 31.08.–20.09. | Grundlage | Grundlage | Rad |
| 21.09.–01.11. | Aufbau | Grundlage | Rad |
| 02.11.–15.11. | Spezifisch | Grundlage | Rad |
| 16.11.–29.11. | Spezifisch | Spezifisch | Rad |
| ab 30.11. | Tapering | Tapering | Rad |

- Rad hatte also 3 Wochen Grundlage, direkt zum Start.
- Grund: Dein FTP-Ziel lag beim Start nur 14 Wochen entfernt.
- Lauf stand 11 Wochen auf „Grundlage“. Gemerkt hast du davon nichts. Warum, zeigt der nächste Befund.

### Befund Etikett-Grundlage

Zwischen „Grundlage“ und „Aufbau“ ändern sich nur zwei Dinge:

- Harte Einheiten pro Woche: 2 statt 3. Beleg: `src/coach/phase.ts:107`
- Gewichtung der Vorlagen: Sweet Spot und Tempo vor VO2max. Beleg: `src/coach/engine.ts:368`

Was fehlt:

- Kein Wochenziel für Stunden oder Last. Die Suche im Code findet keins.
- Der Umfang wächst in keiner Phase.
- Die Steigerungsrate erzeugt nur einen Warnhinweis. Beleg: `src/coach/engine.ts:566`
- Jeder erholte Tag im Budget wird ein harter Tag. Beleg: `src/coach/engine.ts:337`

Folge: Harte Einheiten füllen die Woche zuerst. Lockere bekommen, was übrig bleibt.

### Befund Nächstes-Datum

- Das Ziel mit dem nächsten Datum steuert. Die Priorität A/B entscheidet nur bei Gleichstand.
- Beleg: `src/coach/phase.ts:8`
- Das Wochenbudget folgt diesem einen Ziel, über alle Sportarten. Beleg: `src/coach/engine.ts:693`
- Folge 1: Dein Lauf stand auf „Grundlage“, das Budget kam aber vom Rad-Aufbau.
- Folge 2: Der Nikolauslauf (Priorität B, angelegt am 15.11.) hat dein A-Ziel verdrängt.
- Ein B-Rennen bekam so 3 Wochen „Spezifisch“ und eine Woche Tapering.

### Befund Stufen-Ende

- Jede Einheitenfamilie hat 2 oder 3 Stufen. Danach ist Schluss.
- Schwelle Rad: 3x8 → 3x12 → 2x20. VO2max Rad: 4x3 → 5x4.
- Beleg: `src/coach/progression.ts:123`, Stufen in `src/coach/library.ts`
- Nach der obersten Stufe steigt nur noch die Zielvorgabe mit der Schwelle.
- Das ist die mathematische Decke, die du spürst.

### Befund Feste-Raten

- Die Machbarkeit rechnet mit festen Raten: FTP 2,5 % pro Monat, Rennzeit 0,8 % pro Monat.
- Beleg: `src/coach/feasibility.ts:7` und `:9`
- Die Rate ist linear und für alle gleich.
- Sie ignoriert Leistungsstand, Umfang und bisherige Entwicklung.
- Wer einmal pro Woche läuft, bekommt dieselbe Prognose wie mit fünf Läufen.
- Für die Raten selbst gibt es keine Studie. Die Recherche fand nur Foren- und Trainerzahlen.

### Befund Zieltag-ohne-Messung

- Ein FTP-Ziel bekommt eine Tapering-Woche wie ein Rennen.
- Im Tapering ist der Schwellentest gesperrt. Beleg: `src/coach/threshold-test.ts:61`
- Dein FTP-Zieltag 03.12. lief also ohne Messung ab.
- Eine reduzierte Woche vor einem Tag, an dem nichts passiert, ist verschenkt.

### Befund 29-Wochen-Grundlage

Ab Montag kippt das Problem ins Gegenteil (nachgerechnet mit `seasonBand`):

- 07.12.2026–27.06.2027: 29 Wochen Grundlage am Stück.
- Dann 6 Wochen Aufbau, 3 Wochen Spezifisch, 1 Woche Tapering.
- Rad hat ab jetzt kein Ziel mehr. Es wechselt alle 4 Wochen zwischen Grundlage und Aufbau. Beleg: `src/coach/phase.ts:56`
- 29 Wochen dasselbe Muster ohne wachsenden Umfang: Stillstand ist programmiert.

---

## 2. Deine Daten seit August

Quelle: intervals.icu, 24.08.–05.12.2026, nur gelesen.

Korrektur vom 05.12.2026: „Davor liegt im Konto nichts“ war falsch. Die erste Abfrage begann am 01.06.2026.

- Im Konto liegen 83 Zwift-Fahrten von 09/2025 bis 05/2026. Läufe fehlen dort vor August.
- CTL stieg bis 28 (April 2026) und fiel bis August auf 2.

Zweite Korrektur vom 05.12.2026: „Pause Juni bis August“ war ein Fehlschluss.

- Im Konto liegt für Juni und Juli 2026 keine einzige Aktivität. April hat 2, Mai 6, August 2.
- Du hast in der Zeit trainiert, aufgezeichnet in Strava. intervals.icu kennt diese Einheiten nicht.
- Der CTL fiel also wegen fehlender Daten, nicht wegen fehlendem Training.
- Fehlender Puls allein senkt die Last im Konto nicht: 15 von 127 Aktivitäten haben keinen Puls, nur 1 hat keine Last.
- „Wiedereinsteiger“ ist damit nicht belegt. Der CTL-Anstieg von 3 auf 24 seit August ist überzeichnet.
- Auch die 2,9 h pro Woche seit dem 24.08. können in den ersten Wochen zu niedrig sein.
- Was du von April bis August trainiert hast, steht nur in Strava. Das konnte ich nicht lesen (Anmeldeseite).
- Geprüft mit `/private/tmp/claude-501/s/306001358908/scratchpad/load_check.mjs`, nur lesend.

| Kennzahl | Wert |
|---|---|
| Stunden pro Woche (11 volle Wochen ab 14.09.) | 2,9 h im Schnitt, Spanne 1,7–3,7 h |
| Laufkilometer pro Woche | 16 km im Schnitt, Spanne 6–25 km |
| Einheiten gesamt | 44 |
| Davon hart | 28, also 64 % |
| Einheiten ab 90 Minuten | 1 in 15 Wochen |
| Zeitanteil ab Zone 4 pro Woche | meist 30–55 % |
| Fitness (CTL) | 3 → 24; letzte 6 Wochen: 20, 20, 21, 23, 23, 24 |
| Wochenlast | rund 200 |
| FTP | 300 → 289 W am 21.09. (4,07 W/kg) |
| Laufschwelle | 3:59 min/km, hochgerechnet 38:52 auf 10 km |

Begriffe, je einmal erklärt:

- **CTL:** gleitender Schnitt der Tageslast über 42 Tage. Die Fitness-Zahl in intervals.icu.
- **Hart:** mindestens 6 min ab Zone 5, 10 min Zone 4, 15 min Sweet Spot oder Last ab 90. Dieselbe Regel wie in der App.
- **Zonenanteil:** bei Läufen teils aus Herzfrequenz. Als grobe Richtung lesen, nicht als Messwert.

Was die Zahlen sagen:

- Die Fitness kann mit dieser Last rechnerisch nicht über rund 29 steigen. 200 Last pro Woche sind 29 pro Tag.
- Du bist bei 24. Die Kurve ist fast am Anschlag.
- Zwei von drei Einheiten sind hart. Mehr Intensität passt nicht mehr hinein.
- Für 2,9 h/Woche ist dein Niveau hoch. Das spricht für eine lange Vorgeschichte. Das ist eine Annahme, siehe Frage 2.

---

## 3. Deine Punkte, ehrlich bewertet

### Deine These: „Ohne Grundlage lassen sich VO2max und Schwelle nicht weiter steigern“

**Urteil: halb richtig. Die Diagnose stimmt, die Therapie nicht.**

- Richtig: Es gibt eine Decke. Deine eigenen Zahlen zeigen sie (Abschnitt 2).
- Dahinter steht das Prinzip der steigenden Last. Das ist Lehrbuchwissen, keine einzelne Studie.
- Richtig: Mehr harte Einheiten helfen gut Trainierten langfristig nicht überzeugend (Seiler 2010).
- „Höchstens 2–3 harte Einheiten pro Woche“ ist eine Praxisregel, keine belegte Obergrenze.
- Falsch: Dass ein Block „nur locker“ das löst. Bei 2,9 h/Woche wäre das weniger Reiz als jetzt.
- Wer nur die Intensität senkt, verliert Leistung (Hickson 1985).
- Grundlage wirkt über Umfang. Ohne mehr Stunden gibt es keine Grundlage, egal wie die Phase heißt.
- Kein Periodisierungsmodell ist als überlegen belegt (Kiely 2012).
- Belegt ist nur: Abwechslung hilft. Block-Aufbau hat einen kleinen Vorteil bei schwacher Studienlage (Mølmen 2019).
- Umgekehrte Periodisierung bringt keinen Vorteil (Review 2022).
- Bei Freizeitläufern war die Intensitätsverteilung kein klarer Hebel. Beide Varianten wurden schneller (Muñoz 2014).
- Gut belegt ist das Tapering: 2 Wochen, Umfang minus 41–60 %, Intensität und Häufigkeit bleiben (Bosquet 2007).

Die ehrliche Frage lautet also: Kannst du mehr Stunden trainieren?

- Ja → Grundlagenblock heißt: Umfang schrittweise hochfahren, 1–2 harte Einheiten behalten.
- Nein → Die App muss sagen: „Mit 3 h hältst du dein Niveau. Kleine Gewinne über Reizwechsel.“

### Punkt Abfrage: Ziele, Ist-Stand, Zeitrahmen, direkt ein FTP-Test

**Urteil: richtig, aber anders gewichten.**

- Schon da: Ziele mit Datum, Einheiten pro Woche, automatischer Schwellentest alle 10 Wochen (`src/coach/threshold-test.ts:17`).
- Fehlt: Zeitbudget in Stunden, längste mögliche Einheit, Vorgeschichte.
- Ehrlich: Den Ist-Stand abzufragen ist der falsche Weg. Menschen schätzen sich schlecht ein.
- Besser: aus den Daten lesen. Last der letzten 6–12 Wochen, beste Leistungen, Bestzeiten.
- Fragen nur, was Daten nicht wissen: Ziel, Datum, verfügbare Zeit, lange Einheit möglich.
- Das passt zu deinem App-Grundsatz „ableiten statt fragen“.
- Test sofort: nein für Wiedereinsteiger und Einsteiger. Die App sperrt ihn nach 10 Tagen Pause bereits (`src/coach/threshold-test.ts:23`).
- Für Einsteiger: Schätzung aus einem normalen Lauf, Test erst nach 2–3 Wochen.
- Die 20-Minuten-Formel passt im Mittel. Im Einzelfall liegt sie deutlich daneben (Borszcz 2018).
- Der Test bleibt also eine Schätzung. Die App sollte ihn mit Intervalldaten abgleichen.

### Punkt Nahes Ziel: Grundlage entfällt, ehrlicher Best Case, keine unmöglichen Einheiten

**Urteil: richtig. Eine Einschränkung beim Best Case.**

- Grundlage weglassen bei nahem Ziel: korrekt, macht die App schon über den Kalender.
- Best Case als eine Zahl ist Scheingenauigkeit.
- Besser: Spanne plus Ampel. Jede Messung und jedes Rennen zieht die Spanne enger.
- Keine unmöglichen Einheiten: bei der einzelnen Einheit gelöst (Stufen, Zeitbudget).
- Die Lücke liegt bei der Woche. Nichts plant oder begrenzt das Wachstum der Wochenlast.

### Punkt Ziel ohne Termin: Zeitbudget gegen Ziel, zwei Auswege anbieten

**Urteil: Die Auswahl ist sehr gut. Die Rechnung dahinter geht so nicht ehrlich.**

- 30:00 auf 10 km mit 5 h/Woche: nach meiner Einschätzung für fast jeden unrealistisch.
- Das ist eine Annahme. Eine Studie zu Umfängen von 30-Minuten-Läufern hat die Recherche nicht gefunden.
- Der Grund wäre ohnehin Leistungsstand und Trainingsjahre, nicht die Stundenzahl allein.
- Es gibt keine belegte Formel „Stunden → Zielzeit“ für einen einzelnen Menschen.
- Es gibt auch keine belegte Zahl „Prozent pro Monat“ für trainierte Amateure.
- Gleiches Training wirkt sehr unterschiedlich (HERITAGE-Studie, Bouchard 1999).
- Ein Teil dieser Streuung ist Messrauschen. Die Unsicherheit bleibt trotzdem groß.
- „Nötig sind x–y h“ geht nur als breite Spanne, klar als Erfahrungswert markiert.
- Belastbar sind vier Größen: Abstand zum Ziel in Prozent, Zeit, geplante Last gegen bisherige Last, deine eigene Entwicklung.
- Die eigene Entwicklung ist der Trumpf der App. Nach 8 Wochen kennt sie deine Antwort auf Training.
- Heute steht dort eine feste Rate für alle (Befund Feste-Raten).

Dein eigener Fall als Beispiel:

- 38:52 → 36:00 sind 7,4 % in 39 Wochen.
- Die App rechnet: nötig 4,4 s/Woche, „realistisch“ 4,3 s/Woche. Urteil knapp „ambitioniert“.
- Ehrlicher wäre: mit 16 km/Woche unwahrscheinlich. Das ist meine Einschätzung, kein Messwert.
- Belegt ist der Zusammenhang Wochenkilometer und Zielzeit nur für Marathon, an kleiner Stichprobe (Tanda 2011).
- Für 10 km fand die Recherche keine solide Quelle.

### Punkt Periodisierung: Grundlagenblock, Trainingswettkämpfe

**Urteil: ja zur Struktur, nein zum Grundlagenblock als Dogma.**

- Blöcke von 3–6 Wochen mit wechselndem Hauptreiz lösen dein Plateau eher als ein Etikett.
- Dafür spricht der belegte Nutzen von Abwechslung. Ein großer Effekt ist nicht belegt.
- Jeder Block braucht einen Zweck und eine Messung am Ende.
- Die Messung entscheidet den nächsten Block. Nicht der Kalender.
- Rückwärts vom Datum planen, vorwärts vom Ist-Stand. Passt beides nicht zusammen: ehrlich sagen.
- Ziel ohne Datum: Zyklen aus Umfang → Schwelle → VO2max, jeweils mit Messung.
- Trainingswettkämpfe: sehr gut. Ein Rennen ist der beste Test.
- Heute kapert ein B-Rennen aber die ganze Phase (Befund Nächstes-Datum).
- Richtig wäre: B-Rennen bekommt 2–4 lockere Tage davor. Das A-Ziel behält den Plan.
- Rennen vorschlagen: Eine Renndatenbank würde ich nicht bauen.
- Stattdessen: „Testwettkampf in Woche 6–8, 5 km“. Du trägst ein echtes Rennen ein oder läufst allein auf Zeit.

### Punkt Rad-FTP: gleiche Prinzipien

**Urteil: ja, mit drei Unterschieden.**

- Rad verträgt schnelleres Wachstum, weil der Aufprall fehlt.
- Lauf muss über Kilometer begrenzt werden, nicht über Last.
- Laufanfänger mit mehr als 30 % Zuwachs in zwei Wochen hatten mehr umfangsbedingte Verletzungen (Nielsen 2014).
- Die bekannte 10-%-Regel selbst senkte Verletzungen im Versuch nicht (Buist 2008).
- Ein FTP-Ziel braucht kein Tapering, sondern einen Test am Zieltag (Befund Zieltag-ohne-Messung).

### Punkt Mehrere Ziele: Rad und Lauf berücksichtigen sich

**Urteil: richtig. Heute halb gelöst.**

- Schon gemeinsam: Ermüdung, Budget harter Einheiten, Wechsel der Sportart (`src/coach/engine.ts:317`, `:527`).
- Fehlt: Priorität der Ziele, Umfang je Sportart, ein gemeinsamer Plan statt zwei Kalender.
- Lehrbuchwissen: Herz und Kreislauf übertragen sich zwischen den Sportarten. Muskulatur und Ökonomie kaum.
- Laufen ist durch Aufprall begrenzt, Radfahren kaum.
- Folge für ein Lauf-A-Ziel: Lauf bekommt Qualität und Häufigkeit. Rad liefert den lockeren Umfang.
- Ehrlich: Die Studienlage dazu ist dünn und gemischt. Rad kann nur einen Teil des Laufens ersetzen.
- Die App darf also nie Laufkilometer eins zu eins gegen Radstunden tauschen.

### Punkt Nutzerfreundlichkeit: nicht mit Text erschlagen

**Urteil: Das ist das größte Risiko des ganzen Vorhabens.**

- Mehr Modell heißt mehr Erklärbedarf. Genau das willst du nicht.
- Regel: ein Satz pro Entscheidung. Zahlen nur auf Nachfrage hinter „Warum?“.
- Eine Ansicht „Dein Weg“: Blöcke als Band, ein Satz Zweck je Block, eine Ampel mit Spanne.
- Das Band gibt es schon (`seasonBand` in `src/coach/phase.ts`).
- Zweites Risiko: Ein Periodenplan kollidiert mit deinem Grundsatz „maximal spontan“.
- Lösung: Der Plan gibt nur den Wochenrahmen vor. Stunden, harte Einheiten, Hauptreiz.
- Der Tag bleibt spontan wie heute. Verpasste Woche: Block verlängert sich, statt Rückstand vorzutäuschen.

---

## 4. Zielbild in sechs Bausteinen

1. **Baustein Wochenziel:** Zielstunden pro Woche. Start beim echten Schnitt der letzten 6 Wochen, nicht bei den Einstellungen. Wachstum 5–10 % pro Woche als Praxisregel, beim Lauf nie über 30 % in zwei Wochen. Jede 3. oder 4. Woche reduziert.
2. **Baustein Zweck-Blöcke:** 3–6 Wochen, ein Hauptreiz, Messung am Ende. Die Messung wählt den nächsten Block.
3. **Baustein Eigene-Prognose:** Spanne aus deiner gemessenen Entwicklung statt fester Rate. Ampel: wahrscheinlich, möglich, unwahrscheinlich.
4. **Baustein Ziel-Rang:** A-Ziel steuert den Plan. B-Rennen ist Messpunkt mit Kurz-Tapering. FTP-Ziel endet mit Test.
5. **Baustein Zeitbudget:** Stunden pro Woche und längste Einheit statt Einheiten mal Minuten. Die App sagt, was das Budget hergibt, und bietet die zwei Auswege an.
6. **Baustein Gemeinsamer-Plan:** ein Wochenrahmen für beide Sportarten, mit Anteil je Sportart nach Ziel-Rang.

Empfohlene Reihenfolge:

1. Baustein Ziel-Rang. Klein, behebt zwei echte Fehler.
2. Baustein Wochenziel. Der eigentliche Hebel gegen dein Plateau.
3. Baustein Zweck-Blöcke.
4. Baustein Eigene-Prognose und Baustein Zeitbudget zusammen. Das ist die Abfrage für neue Nutzer.
5. Baustein Gemeinsamer-Plan.

## 5. Was ich nicht bauen würde

- Eine Renndatenbank. Pflegeaufwand ohne Ende.
- VO2max-Werte oder Zielzeiten auf die Sekunde. Scheingenauigkeit.
- Eine Abfrage mit 20 Fragen. Drei reichen, der Rest kommt aus den Daten.
- Einen festen Kalender mit festen Tagen. Widerspricht deinem Grundsatz.

---

## 6. Offene Fragen an dich

1. **Zeitbudget:** Wie viele Stunden pro Woche gehen wirklich? Geht einmal pro Woche eine Einheit von 90–120 Minuten?
2. **Vorgeschichte:** Zwift ab 09/2025 liegt im Konto. April bis August 2026 und alle Läufe vor September fehlen dort. Sie stehen nur in Strava.
3. **Reihenfolge:** Erst den Plan-Kern für dich bauen (Bausteine Ziel-Rang, Wochenziel, Zweck-Blöcke), dann die Abfrage für Einsteiger? Das empfehle ich.

---

## Nebenbei

- Dein Kraft-Protokoll ist leer (0 Einträge). Krafttraining verbessert die Laufökonomie um etwa 2–8 % (Blagrove 2018) und die Radleistung (Rønnestad & Mujika 2014).
- `config/athlete.json` im Repo ist vom 31.08. und veraltet. Die echten Einstellungen liegen im KV-Speicher.

## Quellen

Geprüft per Web-Recherche. Gelesen wurden Abstracts und Zweitquellen, keine Volltexte.

| Quelle | Aussage | Link |
|---|---|---|
| Bosquet 2007, Med Sci Sports Exerc | Tapering: 2 Wochen, Umfang minus 41–60 %, Intensität und Häufigkeit bleiben | https://pubmed.ncbi.nlm.nih.gov/17762369/ |
| Kiely 2012, IJSPP | Nur Abwechslung ist gestützt, kein Modell überlegen | https://pure.ul.ie/en/publications/periodization-paradigms-in-the-21st-century-evidence-led-or-tradi/ |
| Mølmen 2019, Open Access J Sports Med | Block-Aufbau: kleiner Vorteil, schwache Studien | https://www.dovepress.com/block-periodization-of-endurance-training-a-systematic-review-and-meta-peer-reviewed-article-OAJSM |
| Review 2022, Sports Med Open | Umgekehrte Periodisierung ohne Vorteil | https://link.springer.com/article/10.1186/s40798-022-00445-8 |
| Rønnestad 2014, Scand J Med Sci Sports | Block-Gruppe besser, in späterer Studie nicht bestätigt | https://pubmed.ncbi.nlm.nih.gov/23134196/ |
| Hickson 1985, J Appl Physiol | Weniger Intensität senkt VO2max und Ausdauer | https://pubmed.ncbi.nlm.nih.gov/3156841/ |
| Seiler 2010, IJSPP | Mehr harte Einheiten ohne überzeugenden Langzeitgewinn | https://pubmed.ncbi.nlm.nih.gov/20861519/ |
| Muñoz 2014, IJSPP | Freizeitläufer: beide Verteilungen schneller, Unterschied nicht signifikant | https://pubmed.ncbi.nlm.nih.gov/23752040/ |
| Stöggl & Sperlich 2014, Front Physiol | Gut Trainierte: polarisiert mit größtem Zuwachs, kleiner Einzelversuch | https://pubmed.ncbi.nlm.nih.gov/24550842/ |
| Bouchard 1999 und 2001 (HERITAGE) | Große Streuung der Trainingsantwort | https://pubmed.ncbi.nlm.nih.gov/11427769/ |
| Nielsen 2014, JOSPT | Über 30 % Zuwachs in 2 Wochen: mehr umfangsbedingte Verletzungen | https://pubmed.ncbi.nlm.nih.gov/25155860/ |
| Buist 2008, Am J Sports Med | 10-%-Regel senkt Verletzungen nicht | https://research.rug.nl/en/publications/no-effect-of-a-graded-training-program-on-the-number-of-running-r/ |
| Tanda 2011, J Hum Sport Exerc | Wochenkilometer und Tempo sagen Marathonzeit voraus, n=22 | https://doi.org/10.4100%2Fjhse.2011.63.05 |
| Borszcz 2018, Int J Sports Med | 20-Minuten-FTP im Mittel passend, im Einzelfall nicht | https://www.napier.ac.uk/research-and-innovation/research-search/outputs/functional-threshold-power-in-cyclists-validity-of-the-concept-and-physiological |
| Rønnestad & Mujika 2014, Scand J Med Sci Sports | Krafttraining verbessert Lauf- und Radökonomie | https://pubmed.ncbi.nlm.nih.gov/23914932/ |
| Blagrove 2018, Sports Med | Laufökonomie etwa 2–8 % besser durch Krafttraining | https://repository.lboro.ac.uk/articles/journal_contribution/Effects_of_strength_training_on_the_physiological_determinants_of_middle-_and_long-distance_running_performance_a_systematic_review/9619553 |

Nicht belegbar, im Text als Annahme oder Praxisregel markiert:

- Plateau nach wenigen Wochen bei gleicher Last. Keine Studie gefunden, nur das Lehrbuchprinzip.
- Obergrenze von 2–3 harten Einheiten pro Woche.
- Niveau und Trainingsumfang von 30-Minuten-Läufern. Klären ließe sich das Niveau durch Auszählen der DLV-Bestenliste.
- Verbesserungsrate in Prozent pro Monat bei trainierten Amateuren.
- Rad als Ersatz für Lauftraining. Studienlage dünn und gemischt.
- Zusammenhang Laufumfang und 10-km-Zeit. Nur für Marathon belegt.

## So wurde geprüft

- Code gelesen: `phase.ts`, `engine.ts`, `feasibility.ts`, `progression.ts`, `threshold-test.ts`, `fitness.ts`, `benchmark.ts`, `library.ts`.
- Phasenverlauf nachgerechnet mit `phaseForSport` und `seasonBand` und deinen echten Zielen.
- Einstellungen gelesen: KV-Schlüssel `config:i17728`, nur lesend.
- Trainingsdaten gelesen: intervals.icu-API, 44 Einheiten, nur lesend.
- Verworfen: „Lauf hatte nie Grundlage“. Falsch, es waren 11 Wochen, nur ohne Wirkung.
- Verworfen: „Budget ist je Sportart“. Falsch, es ist ein gemeinsames Wochenbudget.
