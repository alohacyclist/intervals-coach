# Konzept: Intervall-Auswertung im Dashboard

## Kurzfassung
- Ergebnis: Intervall-Einheiten bekommen im Dashboard heute nur „keine Aussage“. Das Konzept ersetzt das durch eine eigene Auswertung in 5 Stufen.
- Wichtigster Fund: intervals.icu liefert pro Intervall rund 80 Werte, die App liest 7. Die Streams lädt das Dashboard je Fahrt schon und wirft sie danach weg.
- Größtes Risiko: intervals.icu erlaubt etwa 100 Abrufe pro Athlet und Tag. Ein Vergleich über Wochen sprengt das ohne Speicher.
- Du musst: die 3 Fragen am Ende beantworten.
- Offen: Alle Grenzwerte sind Vorschläge. Sie sind nicht an deinen echten Einheiten geprüft.

## Was heute da ist
- Plan gegen Ist je Intervall, nur für Einheiten aus der App-Bibliothek: `src/coach/execution.ts:306`, `src/ui/components/ExecutionCard.tsx`.
- Vergleich derselben Bibliotheks-Einheit mit der davor, über Leistung pro Herzschlag: `src/coach/benchmark.ts:138-150`, `src/coach/efficiency.ts:72`.
- Reiz-Typ einer Einheit aus den Zonenzeiten: `src/coach/fitness.ts:87-95`.
- Gelesen werden je Intervall nur Art, Dauer, Watt, Tempo, Puls, Start, Ende: `server/intervals.ts:444-455`.
- Das Dashboard meldet für jede Fahrt ohne ruhigen 30-min-Block „keine Aussage“: `src/ui/dashboard/model.ts:150-151`. Das trifft fast alle Intervall-Einheiten.
- Das Glossar erklärt 9 Begriffe in je 2 Sätzen und will bewusst keine Trainingslehre sein: `src/ui/glossary.ts:1-5`.

## Was fehlt
- Keine Auswertung für freie Einheiten, Zwift-Workouts oder alles ohne App-Vorlage.
- Kein Blick in die Einheit: Leistung halten, Pulsantwort, Erholung in der Pause.
- Kein Vergleich über mehr als 2 Einheiten und keiner im Dashboard.
- Keine Wochenstatistik zur Intensität.
- Keine Erklärung, was eine Zahl bedeutet und was daraus folgt.

## Was die Daten hergeben
Quelle: offizielle API-Beschreibung `https://intervals.icu/api/v1/docs`, Schema `Interval` und `IntervalGroup`, abgerufen am 2026-11-29.
- Leistung: `average_watts`, `weighted_average_watts`, `max_watts`, `w5s_variability`, `zone`, `intensity`.
- Puls: `average_heartrate`, `max_heartrate`, `min_heartrate`, `decoupling`.
- Tiefe der Belastung: `joules_above_ftp`, `wbal_start`, `wbal_end`, `training_load`.
- Lauf: `average_speed`, `gap` (Tempo ohne Steigung), `average_cadence`.
- Gruppen: `group_id` und `icu_groups` fassen gleiche Wiederholungen zusammen.
- Streams: Jede Radfahrt ab 40 min mit Watt und Puls lädt sie schon (`src/coach/dashboard.ts:82-83`, `server/dashboard-load.ts:16-19`). Mit Start und Ende je Intervall (`src/coach/execution.ts:30-32`) geht daraus ohne Zusatzabruf:
  - Puls 60 s nach Intervall-Ende.
  - Verlauf innerhalb eines Intervalls.
  - Zeit über 90 % des Maximalpulses.
- Annahme: Welche Felder bei deinen Einheiten gefüllt sind, ist offen. Die Beschreibung nennt nur Namen. Klären mit einem Abruf einer echten Intervall-Einheit: `GET /api/v1/activity/{id}/intervals`.

## Das Abruf-Kontingent
- Etwa 100 Abrufe pro Athlet und Tag, laut Kommentar in `server/intervals.ts:26-27`.
- Der Cache hält 5 Minuten. Das sagt der Datenschutztext so zu: `worker/response-cache.ts:11-13`.
- Heute: 1 Stream-Abruf je Kandidaten-Fahrt bei jedem Öffnen nach Ablauf des Caches.
- Mit Intervallen: 2 Abrufe je Fahrt.
- Folge: Der Vergleich über 12 bis 26 Wochen ist bei jedem Öffnen nicht bezahlbar.
- 2 Wege:
  - Ergebnisse je Einheit dauerhaft speichern (KV). Das sind abgeleitete Zahlen, keine Rohdaten. Der Datenschutztext muss angepasst werden.
  - Nichts speichern. Dann lädt der Vergleich nur für die geöffnete Einheit, mit Obergrenze, zum Beispiel die letzten 6 gleichen.

## Wann eine Einheit als Intervall-Einheit gilt
- Problem: intervals.icu markiert Anstiege, Antritte und oft das Aufwärmen als Arbeit (`src/coach/execution.ts:428-430`). Eine Gruppenfahrt sähe aus wie „4 × 3 min“.
- Regel, Vorschlag:
  - mindestens 3 Wiederholungen mit Dauer innerhalb ±15 % und ähnlicher Intensität, oder
  - ein gekoppeltes Kalender-Workout (`pairedEventId`, `server/intervals.ts:175`).
- Alles andere bleibt freie Fahrt und bekommt keine Intervall-Urteile.

## Die 5 Stufen

### Stufe „Einheit lesen“ (ca. 5–7 Tage)
1. Einheit erkennen
   - Ein Satz: „5 × 4 min bei 108 % FTP, 3 min Pause“.
   - Reiz-Typ über die vorhandene Logik in `src/coach/fitness.ts:87`.
2. Leistung halten
   - Watt je Wiederholung als Balken, Abfall vom ersten zum letzten in Prozent.
   - Verlauf im Intervall aus den Streams: zu hart begonnen oder gleichmäßig.
   - Kein Urteil im ERG-Modus. Dort hält der Trainer die Watt, das Urteil wäre immer „gleichmäßig“.
   - „Luft nach oben“ nur mit Ziel, also nur mit Kalender-Workout oder App-Vorlage.
3. Pulsantwort
   - Mittlerer und höchster Puls je Wiederholung, Zeit über 90 % Maximalpuls.
   - Puls pro Watt je Wiederholung wird gezeigt, aber noch nicht bewertet. Ein Anstieg über die Wiederholungen ist normal.
4. Erholung in der Pause
   - Puls 60 s nach Intervall-Ende, aus den Streams.
   - Nicht aus `max_heartrate` minus `min_heartrate`: Das hängt an der Pausenlänge, und die letzte Pause ist das Ausfahren.
5. Reizmenge
   - Minuten im Zielbereich, Arbeit über der Schwelle, tiefster Stand der Reserve (`wbal_end`).
- Ort: im Dashboard-Detail der Einheit, statt „keine Aussage“.
- Im Aufwand enthalten:
  - neue Schnittstelle neben `intervals()` (`server/source.ts:43`), denn Gruppen passen nicht in `ActualInterval[]`.
  - eigene Kandidatenliste. Heute fallen Fahrten unter 40 min als „zu kurz“ heraus (`src/ui/dashboard/model.ts:157`).
  - Demo-Daten mit echter Streuung. Heute sind die Watt exakt FTP × Prozent und der Puls steigt nicht (`server/demo/fixtures.ts:558-574`).

### Stufe „Verstehen“ (in „Einheit lesen“ eingebaut, ca. 1–2 Tage davon)
- Jede Zahl bekommt 3 Sätze: was sie ist, warum sie zählt, was du daraus machst.
- 3 Lesetiefen in derselben Ansicht, zum Aufklappen:
  - Urteil in einem Satz (Einsteiger).
  - Tabelle und Diagramm je Wiederholung (Fortgeschrittene).
  - Rohwerte, Formel und Grenzwert (Profi).

### Stufe „Gleiche Einheit vergleichen“ (ca. 3–4 Tage, dazu 1–2 Tage für den Speicher)
- Signatur aus Dauer mit Toleranz plus Ziel oder Kalender-Workout, drinnen oder draußen.
- Nicht aus der erreichten Zone. Sonst bricht Fortschritt den Vergleich: Wer stärker fährt, rutscht in die nächste Zone.
- Verglichen werden Watt, Puls bei gleichen Watt und Erholung nach 60 s.
- Erst hier wird der Puls-Anstieg über die Wiederholungen bewertet: gegen frühere Einheiten gleicher Signatur.
- Baut auf `src/coach/benchmark.ts:138` auf oder ersetzt es. 2 Urteile zur selben Einheit darf es nicht geben.

### Stufe „Woche und Verteilung“ (ca. 1–2 Tage)
- Harte Minuten pro Woche je Reiz-Typ, aus den Zonenzeiten. Kein Intervall-Abruf nötig.
- Anzahl harter Einheiten pro Woche gegen den 4-Wochen-Schnitt.
- 2 Fallen:
  - `SS` (Sweet Spot) liegt zusätzlich über Z3 und Z4 (`src/coach/fitness.ts:91`). Eine Summe zählt sonst doppelt.
  - Watt-Zonen und Puls-Zonen kommen gemischt an (`server/intervals.ts:206-211`). Sie gehören nicht in einen Balken.

### Stufe „Läufe“ (ca. 3–4 Tage, eigene Stufe)
- Das Dashboard ist reine Rad-Sicht: `src/coach/dashboard.ts:78`, `server/intervals.ts:186`, `server/dashboard-load.ts:17`.
- Für Läufe fehlt die Liste, das Detail und die Kennzahlen, nicht nur die Intervall-Rechnung.
- Rechnung mit `gap` statt Watt. Auf dem Laufband gibt es keine Höhe, dort zählt das reine Tempo.

## Was bei fehlenden Daten entfällt
- Ohne Pulsgurt: Pulsantwort und Erholung entfallen, Leistung und Reizmenge bleiben.
- Ohne Wattmesser auf dem Rad: keine Intervall-Urteile.
- Fahrten aus Strava ohne Daten (`src/coach/dashboard.ts:79`): bleiben draußen, wie heute.
- Kurze Intervalle (30/30, 40/20): intervals.icu fasst sie zu einem Block zusammen (`src/coach/execution.ts:286-291`). Auswertung nur für den ganzen Block. Einzeln später über Streams.

## Gegenprüfung: was gefallen ist
Geprüft von einem zweiten Durchgang gegen den Code. Vorher stand im Konzept:
- ❌ „1 Abruf pro Einheit reicht, Pakete zu 4 passen“. Gefallen am Tageskontingent, siehe oben.
- ❌ „Läufe passen ohne Sonderweg, plus 1 Tag“. Gefallen, jetzt eigene Stufe.
- ❌ „Streams erst später“. Gefallen, sie sind schon geladen.
- ❌ „Jede Einheit mit erkannten Intervallen“. Gefallen, jetzt mit Regel.
- ❌ „Erholung aus höchstem minus tiefstem Puls“. Gefallen, jetzt 60 s aus Streams.
- ❌ „Puls pro Watt je Wiederholung bewerten“ in der ersten Stufe. Gefallen, Bewertung erst im Vergleich.
- ❌ „Einheit lesen in 3–4 Tagen“. Angehoben auf 5–7.
- ✅ OAuth reicht: Der Endpunkt läuft schon (`server/work-readings.ts:62`).
- ✅ Neue Felder kosten keinen neuen Abruf. Die Rohantwort liegt im Cache (`server/intervals.ts:140-141`).
- ✅ Maximalpuls und Schwellenpuls liegen im Profil vor (`src/coach/types.ts:95-96`).

## Fragen
1. Speichern? Empfehlung: Ergebnisse je Einheit dauerhaft in KV speichern und den Datenschutztext anpassen. Alternative: nichts speichern, Vergleich nur für die geöffnete Einheit mit Obergrenze.
2. Reihenfolge? Empfehlung: „Einheit lesen“ mit „Verstehen“, dann „Gleiche Einheit vergleichen“, dann „Woche und Verteilung“, dann „Läufe“. Alternative: „Läufe“ nach vorn.
3. Echte Daten zur Probe? Empfehlung: ja, ich lese 5 deiner Intervall-Einheiten nur lesend und prüfe Felder und Grenzwerte daran, bevor ein Urteil gebaut wird.
