# Plan: Intervall-Auswertung im Dashboard

## Kurzfassung
- Ergebnis: Der Plan setzt das Konzept `docs/interval-analysis-concept.md` mit deinen 3 Empfehlungen um. Er hat 4 Stufen und 15 Schritte.
- Die Probe an 5 echten Einheiten und eine Gegenprüfung gegen den Code haben 11 Punkte geändert. Sie stehen unten unter „Was gefallen ist“.
- Wichtigster Fund: Bei Zwift hält der Trainer die Watt. Die Aussagen kommen deshalb aus Puls, Erholung und Reserve, nicht aus der Leistung.
- ❓ Du: 3 Entscheidungen, siehe „Fragen“ am Ende.
- Offen: Grenzwerte sind gesetzt, nicht belegt. Der Datenschutztext braucht vor dem Ausrollen deine Prüfung.

## Probe an echten Einheiten
Gelesen am 2026-11-29, nur lesend, mit dem API-Key aus `.env`. 9 Abrufe: Aktivitätenliste, 5 × Intervalle, 2 × Streams, 1 × Kopfzeilen.
Rohdaten liegen nur im Scratchpad, nicht im Repo.

Einheiten:
- Rad: VO2max 4 × 3 min (`i214958019`), Schwelle 2 × 20 min (`i210831993`), Over-Under 4 × 6 min (`i205122403`).
- Lauf: VO2max 10 × 400 m (`i215642370`), Schwelle 5 × 1 km (`i213145846`).

Was gilt:
1. Alle 73 Intervalle kommen als `WORK`, auch Pausen, Aufwärmen und Ausfahren.
   - Folge: Arbeit und Pause trennt die App selbst, nach Prozent der Schwelle.
2. Die Gruppen von intervals.icu taugen beim Rad, beim Lauf nicht.
   - Rad: `180s@333w`, Anzahl 4. Das ist genau der Satz.
   - Lauf: `85s@166bpm85rpm`, Anzahl 21. Die Gruppe mischt 10 schnelle 400er mit den Trabpausen.
   - Folge: Die App bildet die Sätze selbst. `icu_groups` wird nicht gebraucht.
3. Gefüllte Felder:
   - Rad: Watt, Puls Mittel/Max/Min, `decoupling`, `joules_above_ftp`, `wbal_end`. `gap` leer.
   - Lauf: `gap`, Puls Mittel/Max/Min. Watt, `wbal_end`, `decoupling` leer.
4. Zwift im ERG-Modus: 331–334 W in allen 4 VO2max-Wiederholungen. 18 deiner 19 Radfahrten seit August sind `VirtualRide`.
5. Was die Daten trotzdem zeigen, Beispiel VO2max 4 × 3 min:
   - Puls im Mittel je Wiederholung: 163 → 168 → 172 → 175.
   - Erholung 60 s nach Ende: 21 → 16 → 14 → 14 Schläge.
   - Tiefster Puls in der Pause: 135 → 140 → 148 → 154.
   - Reserve `wbal_end`: 15 110 → 12 437 → 11 567 → 11 254 J.
6. Puls in einer 3-min-Wiederholung: erste Hälfte 155, zweite 171. Das ist normale Trägheit, kein Befund.
7. Lauf-Streams sind ausgedünnt: 774 Messpunkte für 4073 s. „60 s nach Ende“ sucht den nächsten Zeitpunkt.
8. ❌ Puls beim 10 × 400 m: Der Wert 169 steht in 332 von 774 Punkten. In 12 Intervallen sind Mittel, Max und Min gleich 169. Das ist kein Herz.
9. 36 von 42 Aktivitäten haben ein gekoppeltes Kalender-Workout (`paired_event_id`).
10. Die Aktivitätenliste liefert je Aktivität `analyzed` und `icu_intervals_edited`. Daran erkennt die App ohne Zusatzabruf, ob sich eine Einheit geändert hat.
11. API-Key-Abrufe senden keine Kopfzeilen `X-RateLimit-*`. Das Tageskontingent ist nicht messbar. Der Kommentar `server/intervals.ts:26-27` nennt etwa 100 pro Tag.

## Was entschieden ist
- Ergebnisse je Einheit werden dauerhaft gespeichert, verschlüsselt in KV. Der Datenschutztext wird angepasst.
- Reihenfolge: „Einheit lesen“ mit „Verstehen“, „Gleiche Einheit vergleichen“, „Woche und Verteilung“, „Läufe“. Frage 1 kann „Läufe“ vorziehen.
- Sportart und `gap` sind ab Schritt 1 im Kern. So bleibt „Läufe“ jederzeit möglich.

## Aufbau

### Rechenkern `src/coach/interval-session.ts` (neu, reine Funktionen)
- Eingang: Intervalle, Streams falls da, Schwelle, Maximalpuls, gekoppeltes Workout ja/nein.
- Schritte:
  1. Jedes Intervall in Prozent der Schwelle. Rad über Watt, Lauf über `gap`, ohne `gap` über Tempo.
     - `percentOfThreshold` (`src/coach/execution.ts:87-97`) kennt heute nur das Tempo. `gap` kommt neu dazu.
  2. Arbeit ab 80 % der Schwelle, wie `WORK_FROM` (`src/coach/execution.ts:36`).
  3. Satz finden: aufeinanderfolgende Arbeits-Intervalle mit Dauer ±15 % und Intensität ±5 Punkte.
  4. Intervall-Einheit, wenn:
     - mit gekoppeltem Workout: mindestens 2 Wiederholungen, damit 2 × 20 min zählt;
     - ohne Workout: mindestens 4 Wiederholungen, damit eine Gruppenfahrt nicht zählt.
  5. Pause ist nur, was zwischen 2 Wiederholungen desselben Satzes liegt. Aufwärmen und Ausfahren sind nie Pause.
  6. Over-Under: Over und Under liegen beide über 80 % und folgen ohne Pause.
     - Erkannt als Satz mit 2 Stufen. Erholung nach 60 s wird nur nach dem letzten Under gemessen.
  7. Kurze Wiederholungen bis 90 s laut Workout, zum Beispiel 40/20: intervals.icu liefert einen Block je Satz (`src/coach/execution.ts:286-291`).
     - Anzeige: Satz aus dem Workout-Namen, Werte nur je Block, keine Werte je Wiederholung.
  8. Je Wiederholung: Dauer, Prozent, Wert, Puls Mittel/Max, Puls 60 s nach Ende, Reserve am Ende, Arbeit über Schwelle.
  9. Satzwerte: Abfall der Leistung, Puls-Anstieg erste → letzte Wiederholung, Verlauf der Erholung, Zeit über 90 % Maximalpuls.
- Datenlage je Einheit als Feld:
  - `erg`: drinnen und Watt-Streuung im Satz unter 2 %. Dann kein Urteil zur Leistung.
  - `heart`: Ergebnis von `checkHeart` (`src/coach/heart-check.ts:395`). Fehlerhaft heißt: keine Puls-Urteile, nur der Hinweis.
  - `streams`: ohne Streams keine Erholung nach 60 s und keine Zeit über 90 %.

### Texte `src/coach/interval-wording.ts` (neu)
- Je Aussage 3 Teile: Urteil in einem Satz, „Was tun“ in einem Satz, Erklärung zum Aufklappen.
- Jeder Grenzwert steht im Text, mit „Konvention, kein geprüfter Grenzwert“, wie heute in `src/ui/dashboard/model.ts:142`.
- Neue Glossar-Begriffe in `src/ui/glossary.ts`: Wiederholung, Erholung nach 60 s, Reserve (W′bal), Abfall, Puls-Anstieg.

### Speicher
- Schnittstelle `ReadingStore` in `server/reading-store.ts`: lesen, schreiben, löschen je Aktivität, alles löschen je Athlet.
- Cloudflare: `worker/reading-store-kv.ts`.
  - 1 Schlüssel je Aktivität: `reading:<athleteId>:<activityId>`. Verschlüsselt wie die Nutzerdaten (`worker/users.ts:37`).
  - Grund: KV erlaubt 1 Schreibvorgang pro Sekunde und Schlüssel. Ein Eintrag je Athlet würde bei 13 Paketen hintereinander und bei 2 offenen Tabs scheitern oder sich überschreiben. Quelle: `https://developers.cloudflare.com/kv/platform/limits/`, gelesen am 2026-11-29.
  - Jeder Eintrag läuft nach 365 Tagen ab (`RETENTION_SECONDS`, `worker/users.ts:24`). Alte Einträge verfallen so von selbst.
- Inhalt je Eintrag: abgeleitete Zahlen, Rechen-Version, genutzte Schwelle, genutzter Maximalpuls, `analyzed` der Aktivität. Keine Streams, keine Rohwerte.
- Neu gerechnet wird, wenn eins davon nicht mehr passt:
  - neue Rechen-Version;
  - andere Schwelle oder anderer Maximalpuls im Profil;
  - anderes `analyzed` oder `icu_intervals_edited` in der Aktivitätenliste;
  - Knopf „Aktualisieren“ (`?frisch=1`, `server/routes.ts:105-109`). Der Datenschutztext verspricht das (`src/ui/legal/Privacy.tsx:41`).
- Puls-Korrektur der App (`server/routes.ts:508`) löscht den Eintrag der Aktivität.
- Konto löschen (`worker/index.ts:392`): alle Schlüssel mit dem Präfix des Athleten löschen.
- Node und Demo: Speicher im Arbeitsspeicher, nichts auf der Platte.
- Schreib-Kontingent im kostenlosen Tarif: 1000 am Tag für alle Nutzer zusammen.
  - Erster Besuch mit 26 Wochen: etwa 50 Schreibvorgänge, danach etwa 1 je neuer Einheit.
  - Eine neue Rechen-Version kostet bei jedem aktiven Nutzer wieder bis zu 50.
  - Reicht für etwa 15–20 erste Besuche am Tag. Ein Fehler beim Schreiben bricht nichts ab: Das Ergebnis wird angezeigt und beim nächsten Besuch neu gerechnet.
  - Wird es knapp: Umzug nach D1, eine eigene Entscheidung.

### Datenweg
- `/api/dashboard/blocks` lädt das Profil über `store.load()`, wie die Execution-Route (`server/routes.ts:457-460`). Daraus kommen Schwelle und Maximalpuls.
- `RouteDeps` (`server/routes.ts:90-95`) bekommt den `ReadingStore`. Gebaut wird `RouteDeps` in `worker/index.ts:130` und `:406`, `worker/demo.ts:89` und `worker/strava-sync.ts:39`.
- Ein Paket fragt zuerst den Speicher. Nur was fehlt oder veraltet ist, wird geholt: Streams und Intervalle parallel, 2 Abrufe je Einheit.
- Die Antwort von `/api/dashboard/blocks` bekommt das Feld `interval` je Einheit.
- `ActualInterval` (`src/coach/execution.ts:24-33`) bekommt die neuen Felder als optionale Felder. So brechen die 26 vorhandenen Literale in Tests und Code nicht. `combine()` (`:267-283`) führt sie mit.
- Eigene Kandidatenliste für Intervall-Einheiten: jede Radfahrt mit Last über 0 und Startzeit, keine Strava-Lücke, ohne die 40-Minuten-Grenze.

### Anzeige
- Neue Komponente `src/ui/dashboard/IntervalPanel.tsx`, im Cockpit und in der Handy-Ansicht.
- Ort: im Detail der gewählten Fahrt, statt „keine Aussage“.
- 3 Lesetiefen:
  - Oben: Satz wie „4 × 3 min bei 107 % FTP“, darunter das Urteil und „Was tun“.
  - Aufklappen: Tabelle je Wiederholung, Balken für Puls und Erholung.
  - Nochmal aufklappen: Rohwerte, Formel, Grenzwert.
- Die Liste rechts (`src/ui/dashboard/model.ts:84-128`) zeigt Intervall-Einheiten als eigene Art statt „verworfen“.

## Schritte
Ein Commit pro Schritt, nur über `/commit`.

### Vorab
0. Heutige Dashboard-Arbeit committen, auf dein Wort.
   - Aufgeteilt in mehrere Commits. `.DS_Store` kommt in `.gitignore`.
   - Fremde Docs (`docs/name-and-domain-options.md`, `docs/ui-text-dashboard-review.md`) bleiben draußen, bis du sie zuordnest.

### Stufe „Einheit lesen“ mit „Verstehen“ (ca. 7–9 Tage)
1. Datenfelder
   - `ActualInterval` mit optionalen Feldern, `fetchIntervals` liest sie, `combine()` führt sie mit.
   - `gap` in `percentOfThreshold`.
   - Demo: alle Intervalle als `work` wie in echt, mit Puls-Anstieg, schlechter werdender Erholung und ERG-Watt (`server/demo/fixtures.ts:558-574`).
   - Tests: `tests/execution.test.ts`, `tests/demo-fixtures.test.ts`.
2. Rechenkern `src/coach/interval-session.ts`
   - Testfälle nachgebaut aus den Formen der Probe, mit erfundenen Zahlen: VO2max mit ERG, 2 × 20 min, Over-Under mit 2 Sätzen, 40/20, Gruppenfahrt ohne Satz, Fahrt endet direkt nach der letzten Wiederholung, Lauf mit ausgedünnten Streams, Puls-Deckel.
3. Texte und Glossar
   - Tests: jede Datenlage hat einen Text, kein Urteil ohne Daten.
4. Speicher
   - `ReadingStore`, KV-Fassung, Fassung im Arbeitsspeicher, alle 4 Fälle für Neu-Rechnen, Löschen bei Puls-Korrektur und Konto-Löschung.
   - Tests: `tests/retention.test.ts`, neue `tests/reading-store.test.ts`.
5. Datenweg
   - Profil laden, Speicher zuerst, Streams und Intervalle parallel, eigene Kandidatenliste, `RouteDeps` an allen 4 Stellen.
   - Tests mit ersetztem `fetch`: höchstens 8 Abrufe je Paket, Treffer im Speicher kosten keinen Abruf, `frisch=1` rechnet neu.
6. Anzeige
   - `IntervalPanel`, Liste rechts, Abdeckungszeile.
   - Tests: `tests/dashboard-ui.test.ts`.
   - Prüfung im Browser mit `npm run cf:demo`, breit und schmal.
7. Messen
   - CPU-Zeit von `/api/dashboard/blocks` mit `checkHeart` und 4 Streams, lokal mit `wrangler dev`. Nach dem Ausrollen mit `npx wrangler tail`.
8. Datenschutz und Entscheidung
   - `src/ui/legal/Privacy.tsx`:
     - `:36-41`: „ab 40 Minuten“ fällt weg, Intervalle kommen dazu, abgeleitete Kennzahlen bis 12 Monate verschlüsselt.
     - `:63` und `:155-163`: Speicherdauer.
   - Kommentar `worker/users.ts:72` „Health data was never stored“ anpassen.
   - Einwilligung nach Frage 2.
   - `docs/adr/0002-interval-readings.md`: Speicher, Regel, Grenzwerte.
   - Du liest den Datenschutztext vor dem Ausrollen.

### Stufe „Gleiche Einheit vergleichen“ (ca. 4–5 Tage)
9. Signatur: Sportart, drinnen oder draußen, Name des gekoppelten Workouts, Dauer der Wiederholung ±15 %, Anzahl ±1. Bei Over-Under beide Stufen. Nicht die erreichte Zone.
10. Vergleich mit bis zu 6 früheren Einheiten aus dem Speicher: Puls bei gleicher Leistung, Erholung nach 60 s, Puls-Anstieg über den Satz. Kein zusätzlicher Abruf.
11. `src/coach/benchmark.ts:138` nutzt den neuen Vergleich. So gibt es nur ein Urteil je Einheit.

### Stufe „Woche und Verteilung“ (ca. 1–2 Tage)
12. Harte Minuten je Reiz-Typ pro Woche aus den Zonenzeiten über `src/coach/fitness.ts:87`.
    - Sweet Spot nicht doppelt zählen (`src/coach/fitness.ts:91`).
    - Watt-Zonen und Puls-Zonen getrennt (`server/intervals.ts:206-211`).

### Stufe „Läufe“ (ca. 5–6 Tage)
13. Dashboard für alle Ausdauersportarten: `isRide` (`src/coach/dashboard.ts:78`, `:99`, `:131`), `DashboardRide` mit Sportart und Pace, Wochenübersicht je Sportart.
14. Streams für Läufe ohne Watt-Pflicht (`server/dashboard-load.ts:17-18`). Laufband: reines Tempo, ohne Höhe kein `gap`.
15. Texte: „Fahrt“ wird „Einheit“, wo beide gemeint sind. Datenschutztext nennt Läufe.

## Wie ich prüfe
- Je Schritt: `npm test`, `npm run build`.
- Nach Schritt 6: Demo im Browser, Cockpit und Handy-Breite.
- Nach Stufe „Einheit lesen“: die 5 Probe-Einheiten lesend durch den neuen Kern. Das Ergebnis muss die Werte aus der Probe treffen, 2 × 20 eingeschlossen.

## Was gefallen ist
Probe und Gegenprüfung gegen den Code haben am ersten Entwurf geändert:
- ❌ „Mindestens 3 Wiederholungen“: 2 × 20 fiel raus. Jetzt 2 mit Workout, 4 ohne.
- ❌ 1 Eintrag je Athlet: scheitert an 1 Schreibvorgang pro Sekunde und Schlüssel. Jetzt 1 je Aktivität.
- ❌ Speicher ohne Neu-Rechnen: hätte „Aktualisieren“, Puls-Korrektur und FTP-Änderung übergangen. Jetzt 4 Auslöser.
- ❌ Schwelle im Datenweg vergessen: `loadBlocks` bekam kein Profil (`server/dashboard-load.ts:39`).
- ❌ „Letzte Pause ist Ausfahren“: bricht bei Fahrtende direkt nach der Wiederholung. Jetzt nur Pausen im Satz.
- ❌ Over-Under und 40/20 hatten keine Regel. Jetzt eigene Fälle.
- ❌ „`gap` gibt es schon“: stimmte nicht.
- ❌ Pflichtfelder in `ActualInterval`: hätten 26 Literale gebrochen. Jetzt optional.
- ❌ Datenschutz nur an 2 Stellen: es sind 4 plus Einwilligung.
- ❌ Demo mit `recovery`: verdeckt die echte Form. Jetzt alles `work`.
- ❌ „Läufe“ in 3–4 Tagen: eher 5–6.
- ✅ Abrufe je Worker-Anfrage: rund 30 von 50.
- ✅ Wertgröße: weit unter 25 MiB.

## Risiken
- Grenzwerte gesetzt, nicht belegt: ±15 % Dauer, ±5 Punkte, 2 bzw. 4 Wiederholungen, 2 % für ERG.
- Tageskontingent bei intervals.icu nicht messbar. Der Speicher senkt die Abrufe nach dem ersten Besuch stark.
- KV-Schreibvorgänge reichen für etwa 15–20 erste Besuche am Tag. Danach D1.
- CPU-Zeit mit `checkHeart` je Paket ist ungemessen, siehe Schritt 7.

## Fragen
1. Läufe früher? Seit August 23 Läufe und 19 Radfahrten. Empfehlung: „Läufe“ direkt nach „Einheit lesen“. Alternative: wie bisher zuletzt.
2. Einwilligung? Bestandsnutzer haben unter „nicht dauerhaft gespeichert“ eingewilligt (`src/ui/Landing.tsx:169`). Empfehlung: einmal neu einwilligen lassen, bevor gespeichert wird. Alternative: nur informieren. Das ist keine Rechtsberatung.
3. Schritt 0 jetzt? Empfehlung: ja, die heutige Dashboard-Arbeit über `/commit` aufgeteilt committen, bevor Schritt 1 startet.
