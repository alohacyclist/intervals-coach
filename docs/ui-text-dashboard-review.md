# UI-Prüfung: Text, Darstellung, Formulierungen

Stand 31.10.2026. Geprüft in Chrome headless bei 390 × 844 px mit den Demo-Daten. Nichts davon ist umgesetzt.

## Kurzfassung

Du hast recht: Es ist Luft nach oben, aber das Problem ist nicht in erster Linie die Textmenge. Es sind vier Dinge:

- **Einige Aussagen stimmen nicht.** Zum Beispiel steht „Heute ist Pause" unter dem kommenden Montag, und „Form +5, Fitness 32, Ermüdung 23" geht rechnerisch nicht auf.
- **Dieselbe Information steht mehrfach da.** Die Dauer steht pro Karte dreimal, die Tagesbegründung wiederholt die Überschrift.
- **Lange Sätze sind klein gesetzt, kurze Labels laut.** Begründungen stehen in 12,5 px Condensed, rund 40 % der Textknoten auf „Plan" in Großbuchstaben.
- **Die wichtigste Handlung kommt spät.** Die empfohlene Einheit beginnt erst bei y = 803 von 844 px, ihr Button liegt unter der Falz.

Die Reihenfolge unten ist die empfohlene Umsetzungsreihenfolge: von „kein Designrisiko" zu „verändert das Layout".

## Was die fünf Seiten beitragen

- **From Data to Viz:** Annotationen statt Legenden, einheitliche Farben über alle Charts, keine Kopfrechnung erzwingen, Zahlen müssen aufgehen.
- **ColorBrewer:** Helligkeit bedeutet Reihenfolge, Farbton bedeutet Kategorie.
- **Dashboard Design Patterns:** Wichtiges oben („stratified layout"), Details auf Abruf, Schwellen und abgeleitete Werte statt Rohzahlen, Aktualität nah an den Daten.
- **Storytelling with Data:** Titel sagen die Aussage statt des Themas. Nicht mehr oder weniger Wörter, sondern „the right words, doing the right jobs".
- **Dataviz Inspiration:** Nur Beispielgalerie. Ich konnte die Beispiele nicht durchsehen, der Abruf lieferte nur Titel und Untertitel. Daraus stammt keine Empfehlung.

Eine Studie stützt die Gewichtung: Franconeri et al. (Kellogg, IEEE TVCG 2021, n = 24) fanden, dass Aufräumen allein keinen Verständnisgewinn bringt. Aufräumen plus klare Hervorhebung machte es rund 2,5-mal wahrscheinlicher, dass die Hauptaussage ankommt. Reines Wörterkürzen reicht also nicht. Die Studie ist klein, und einige Teilnehmer empfanden Hervorhebung als Meinungsmache. Für einen Coach, der ohnehin empfiehlt, sehe ich das nicht als Problem.

Zu Großbuchstaben fand ich nur schwächere Quellen (uxdesign.cc, W3C-Mailingliste): gut für kurze Labels, schlecht für längere Texte. Die oft zitierte Prozentzahl zur Lesegeschwindigkeit ließ sich nicht belegen, ich nenne sie deshalb nicht.

## Was schon gut ist und bleiben soll

- Die Überschrift `todaySummary` sagt bereits die Aussage statt des Themas ([wording.ts:36](../src/coach/wording.ts#L36)).
- Schritte, Begründung und Kennzahlen sind auf Abruf einklappbar.
- Der Soll-Ist-Vergleich nutzt Symbole statt Rot/Grün.
- Das Glossar erklärt Begriffe in einem Satz ([glossary.ts](../src/ui/glossary.ts)).
- Die Häkchen in „Diese Woche" und die Notiz „Zuletzt geplant…" sind direkte Annotationen.
- Kein horizontales Überlaufen bei 390 px.

## Messwerte

| Ansicht | Wörter | Höhe | Bildschirme |
|---|---|---|---|
| Plan, eingeklappt | 377 | 2864 px | 3,4 |
| Plan, alles offen | 1137 | 7491 px | 8,9 |
| Verlauf, eingeklappt | 404 | 2733 px | 3,2 |

- **Schriftgrößen auf „Plan":** 9 verschiedene (11, 12, 12,5, 13, 13,5, 14, 15, 16, 17 px).
- **Textknoten auf „Plan":** 332, davon 130 in Großbuchstaben und 267 in Mono.
- **Erster Bildschirm:** „Heute" beginnt bei y ≈ 359. Davor stehen Navigation, Theme-Schalter, Titel, zwei Buttons, Zusammenfassung und vier Absicht-Buttons.
- **Kleine Tippflächen (Ziel 44 px):**
  - „Schritte im Detail" und „Warum diese Einheit": 17 px
  - Navigation, Theme-Schalter, Zeitraum-Schalter: 23 px
  - „→ Kalender", „Aktualisieren", „Einstellungen": 31 px

## 1. Falsche Aussagen korrigieren

Kleine Änderungen ohne Designrisiko. Hier würde ich anfangen.

| Problem | Beleg | Vorschlag |
|---|---|---|
| „Heute ist Pause." unter künftigen Tagen | [DayCard.tsx:119](../src/ui/components/DayCard.tsx#L119) | „Ruhetag." |
| „heute darf es wehtun" unter künftigen Tagen | [engine.ts:329](../src/coach/engine.ts#L329) | Text nach Tag unterscheiden, in der Vorschau „Im Wochenbudget, harter Tag möglich" |
| „Wieder fällig in 1 Wochen", auch „vor 1 Wochen" | [BenchmarkCard.tsx:41](../src/ui/components/BenchmarkCard.tsx#L41), [:23](../src/ui/components/BenchmarkCard.tsx#L23) | Singular abfangen |
| ISO-Datum „Rad · 2026-09-08" | `BenchmarkCard.tsx` (`result.date`) | „08.09." |
| Form ≠ Fitness − Ermüdung | Form ist der Vortagswert ([FitnessCurve.tsx:41-44](../src/ui/components/FitnessCurve.tsx#L41-L44)), Glossar sagt nur „Fitness minus Ermüdung" ([glossary.ts:28](../src/ui/glossary.ts#L28)) | Label „Form (Stand gestern)", Glossar ergänzen, in den Notizen nur Form nennen |
| Drei Fitnesswerte: 32, 31,5, 31,9 | Notiz, [MetricsPanel.tsx:32](../src/ui/components/MetricsPanel.tsx#L32), [FitnessCurve.tsx:107](../src/ui/components/FitnessCurve.tsx#L107). Annahme: Morgenwert gegen Tagesendwert, Ursache nicht nachgewiesen | Einen Wert festlegen und überall zeigen |
| „Lockerer Tag zwischen zwei harten Einheiten" gilt für jeden lockeren Tag | [engine.ts:496](../src/coach/engine.ts#L496). In der Demo ist die Ursache die Erholung, die letzte harte Einheit war vor 3 Tagen | Echte Ursache durchreichen |
| „Regeneration hat Vorrang" auch bei „Grundlage 1500 m, 45 min" | [engine.ts:497](../src/coach/engine.ts#L497) | „Falls du dich doch bewegen willst" |
| „Die wichtigste Einheit für 10k" bei Halbmarathon-Ziel | Vorlagentext `coachNote` | Text neutral halten oder Ziel einsetzen |
| „fährst", „gefahren" auch bei Lauf und Schwimmen | [engine.ts:479](../src/coach/engine.ts#L479), `LevelLadder` | „absolviert" |
| „LAUFEN SCHWELLE" steht zweimal für verschiedene Leitern | [progress.ts:131](../src/coach/progress.ts#L131) | Einheitenfamilie benennen |
| ○ fehlt in der Legende | [HistoryStrip.tsx:98](../src/ui/components/HistoryStrip.tsx#L98) | Ergänzen |
| „10 Wochen bis zum Ziel" gegen „noch 9 Wochen" | `SeasonBand`, Ziele-Karte | Eine Berechnung für beide |
| Punkt und Komma gemischt: „31.5", „3.2 %" gegen „9,1 Wochen" | `toFixed` neben `toLocaleString('de-DE')` | Eine Zahlenformat-Funktion |

## 2. Formulierungen schärfen

| Stelle | Heute | Vorschlag |
|---|---|---|
| Schwellen-Titel, Verbesserung | Deine Schwellenwerte stimmen nicht mehr | Rad: 258 W statt 250 W. Deine Vorgaben sind zu leicht. |
| Schwellen-Titel, Verschlechterung | Deine Schwellenwerte stimmen nicht mehr | Lauf-Schwelle prüfen, bevor du sie senkst. |
| Schwellen-Erklärung | 30 Wörter vor der ersten Zahl ([ThresholdCard.tsx:48](../src/ui/components/ThresholdCard.tsx#L48)) | Hinter „Warum?" einklappen |
| Schwellen-Button | Übernehmen und synchronisieren | 258 W übernehmen |
| Erste Begründung | Erholungswerte unter deiner Baseline ([engine.ts:327](../src/coach/engine.ts#L327)), wiederholt die Überschrift | Ruhepuls 49, üblich sind 48. Konkrete Ursache statt Wiederholung |
| Hauptbutton | → Kalender | Aufs Gerät senden |
| Absicht-Buttons | „Heute" dreimal | Heute: Wie geplant · Hart · Locker · Pause |
| Offen-Zeile | Offen: 1 Qualitätstag · 2 Einheiten bis zum Pensum | Streichen, die Häkchen sagen es schon |
| Karten-Dauer | Name „Regeneration 40min", „40 min", Bildunterschrift „40 min" | Einmal in der Metazeile |
| Stufen | Punkte, „3 / 3", „oberste Stufe" | „Stufe 3 von 3" |
| Ziel-Zeile | Doppelt: „250 W → 265 W · noch 9 Wochen" und „Jetzt 250 W → 265 W in 9,1 Wochen…" | Zweite Zeile nur: „+1,6 W/Woche nötig, realistisch ~1,4." |
| Kennzahlen | „114 mit Belastung von 114 Einträgen (180 Tage)" | Entfernen, das ist Diagnose-Text |
| Fußzeile | Stand: 31.10.2026, 07:47:22 | „Aktualisiert vor 5 Min." direkt neben „Aktualisieren" |

**Ein Wort pro Sache.** Heute gibt es mehrere Wörter für denselben Begriff:

| Begriff | Heute | Vorschlag |
|---|---|---|
| Trainingsbelastung | Load, TSS, Belastung | Belastung, TSS nur im Glossar |
| Harte Einheit | Qualität, Qualitätstag, hart, Budget | harte Einheit |
| Erholungsmessung | Erholungswerte, Erholungssignale, Erholung | Erholungswerte |
| Eigener Normalwert | Baseline, normal | dein Normalwert |
| Einheit erledigt | absolviert, erledigt, trainiert, gefahren | erledigt |
| Trainingsfreier Tag | Ruhetag, Pause | Ruhetag |
| Rampe | Fitnessanstieg und Aufwärmen | Nur für den Fitnessanstieg, sonst „Einrollen" |

`tests/engine.test.ts` und `tests/wording.test.ts` prüfen teils den genauen Wortlaut und müssen mit angepasst werden.

## 3. Schrift beruhigen

Diese Stufe trifft genau deine Frage nach der Textanzeige.

- **Vier Größen statt neun:** 12 (Labels), 14 (Fließtext), 16 (Überschriften), 20–24 (Hauptzahlen).
- **Begründungen auf mindestens 14 px** und in normaler Sans. Condensed spart Platz, liest sich klein aber schlechter. Das ist der einzige Punkt, der den Text verlängert.
- **Großbuchstaben nur bis zwei Wörter.** Betroffen sind unter anderem „DEINE SCHWELLENWERTE STIMMEN NICHT MEHR", „ÜBERNEHMEN UND SYNCHRONISIEREN" und „LAUFENDE WOCHE, NOCH NICHT VORBEI". In den Styles gibt es 47 `text-transform`-Stellen zu prüfen.
- **Mono nur für Zahlen.** Heute stehen 80 % der Textknoten auf „Plan" in Mono.
- **Tippflächen auf 44 px**, zuerst die Disclosure-Zeilen mit 17 px. Das geht per Innenabstand, ohne größere Optik.
- **Kontrast:** Der Badge „Empfehlung" hat 4,31 : 1 (nötig 4,5). `--data` auf getöntem Grund braucht eine dunklere Textvariante. Die Fußzeilen-Links maßen 3,89 : 1, den Hintergrund habe ich dort aber nicht einzeln bestätigt.

## 4. Erster Bildschirm

Ziel: Die empfohlene Einheit samt Button ist ohne Scrollen sichtbar.

- **Empfehlung zuerst sortieren.** Die Einheit rückt von y = 803 auf etwa y = 500. Alle Alternativen bleiben vollständig sichtbar.
- **Theme-Schalter nach „Einstellungen".** Er belegt eine eigene Zeile über dem Inhalt.
- **„Übertragen an" nach „Einstellungen".** Drei Zeilen nur zum Kalender, der ohnehin optional ist.
- **„Schritte im Detail" und „Warum diese Einheit"** bleiben, aber nur noch als kleine Icons oder als eine gemeinsame Zeile.

Die Einsparung schätze ich auf 80 bis 120 Wörter und rund einen Bildschirm (Annahme, nicht ausgemessen).

## 5. Verlauf mit Aussage

Die Seite soll laut Code „Am I getting anywhere?" beantworten, kein Satz sagt das aber.

- **Aussage-Satz ganz oben:** zum Beispiel „Fitness seit Mai von 28 auf 32, Bestwert war 38". Die genauen Werte kommen aus den Daten.
- **Fitness-Chart:** Fitness-Linie betonen, Ermüdung zurücknehmen, weil die zackige Linie gerade die Aussage verdeckt. Direkte Beschriftung an den Linienenden.
- **Farben trennen:** `--data` und `--ride` sind beide `#a85a00`, die Ermüdungslinie nutzt `--run` ([tokens.css:29-33](../src/ui/styles/tokens.css#L29-L33), [progress.css:142-147](../src/ui/styles/progress.css#L142-L147)). Orange heißt heute also Rad, Fitness, Button und Empfehlung zugleich, Türkis heißt Lauf und Ermüdung. Charts sollten Neutraltöne nutzen, Sportfarben bleiben den Sportarten vorbehalten.
- **Erreicht-Zahlen:** sechs gleich laute Zahlen. „Einheiten 114" und „Tage trainiert 114" sind doppelt, „Load gesamt" sagt wenig, „Längste Pause 3" hat keine Einheit. Vorschlag: drei Zahlen mit Vergleich zum vorigen Zeitraum.
- **Saison-Band:** Die Phasen unterscheiden sich nur in der Helligkeit, was laut ColorBrewer eine Reihenfolge vorgaukelt. Die Phasennamen stehen nur im `title`-Attribut, das es auf dem Handy nicht gibt ([SeasonBand.tsx:37](../src/ui/components/SeasonBand.tsx#L37), auch [WeekBars.tsx:62](../src/ui/components/WeekBars.tsx#L62)). Vorschlag: Namen direkt ins Band.
- **Wochenbalken:** Der Durchschnitt Ø 240 als Linie im Chart ist nützlicher als die hervorgehobene Spitze.

Sportfarben im Validator (`validate_palette.js`): Farbenblind-Trennung und Kontrast bestehen in beiden Modi. Die Sättigungsprüfung fällt bei Lauf durch (hell `#0d6f80`, dunkel `#5fc9d8`), im Dark Mode zusätzlich die Helligkeitsprüfung. Da Sportarten immer auch als Text beschriftet sind, würde ich das niedrig priorisieren.

## Eigene Gegenprüfung

**Weggefallen:**

- Der Kontrastbefund zur aktiven Navigation „Verlauf" (3,51 und 1,78 : 1) hielt nicht stand. Die Nachmessung ergab 4,95 : 1 hell und 9,98 : 1 dunkel für den aktiven Button.
- Die Idee, Alternativen zu einzeiligen Zeilen einzuklappen, habe ich nicht aufgenommen. Sie widerspricht dem App-Prinzip „Alternativen nicht einklappen".
- „AUFBAU" im Tagesbadge gegen „(Grundlage)" in der Laufkarte ist kein Fehler, die Phase gilt pro Sportart ([engine.ts:681](../src/coach/engine.ts#L681)). Es bleibt erklärungsbedürftig, zum Beispiel mit der Phase an der Karte statt am Tag.

**Bestätigt, aber keine Textfrage:** „Ruhepuls 49 über Baseline (48)" reicht wirklich für Gelb. Die Standardabweichung hat eine Untergrenze von 1 Schlag ([readiness.ts:48-54](../src/coach/readiness.ts#L48-L54)). Der angezeigte Normalwert ist gerundet, der genaue Abstand ist also etwas größer als 1. Ob so ein kleiner Unterschied den Tag herabstufen soll, ist eine Coaching-Frage.

**Nicht geprüft:**

- Landing und Onboarding.
- Der Zustand nach einer erledigten Einheit: Die Demo zeigte ihn nicht, `DoneStrip` und `ExecutionCard` habe ich nur im Code gelesen. „Übereinstimmung" und „Zielkorridor" sollten beim Umsetzen mitgeprüft werden.
- Echte Daten und ein echtes Gerät.
- Alle Lese-Effekte sind aus Quellen abgeleitet, nicht an Nutzern getestet.

**Nebenbefund:** `npm run cf:demo` startet lokal nicht. Der Worker verlangt das Kompatibilitätsdatum 2026-08-31, die lokale Laufzeit von wrangler 4.86 unterstützt das nicht. Die Prüfung lief deshalb über einen eigenen Server mit den echten API-Routen und den Demo-Daten.

## Quellen

- https://www.data-to-viz.com/caveats.html
- https://colorbrewer2.org/learnmore/schemes_full.html
- https://dashboarddesignpatterns.github.io/patterns.html
- https://www.storytellingwithdata.com/blog/2017/3/22/so-what
- https://www.storytellingwithdata.com/blog/the-right-words-make-the-slide
- https://insight.kellogg.northwestern.edu/article/do-people-understand-your-data-visualizations
- https://uxdesign.cc/how-letter-casing-affects-comprehension-of-ui-content-34a21235cc73
- https://lists.w3.org/Archives/Public/w3c-wai-ig/2014OctDec/0134.html
