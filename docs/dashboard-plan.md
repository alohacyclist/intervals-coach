# Plan: Trainings-Dashboard in der Coach-App

## Kurzfassung

- Ergebnis: Das Dashboard passt ohne neue Infrastruktur in die App. Es wird eine neue Seite `/dashboard` mit einer neuen Route `/api/dashboard`.
- Wichtigster Fund: intervals.icu liefert pro Fahrt schon `decoupling`, `icu_efficiency_factor`, `icu_variability_index` und `trainer`. Wochenwerte und Kennzahlen kosten deshalb keinen einzigen Stream-Abruf.
- Streams braucht nur die Regel mit dem gleichmäßigen Block. Sie werden nur für Fahrten geholt, die gleichmäßig genug sind, und zwar höchstens 25 pro Anfrage.
- Showcase: `~/training-dashboard` bleibt unverändert. Die Regeln werden nach TypeScript übertragen, nicht geteilt.
- Du musst: die 3 Fragen am Ende beantworten.

## Was ich geprüft habe

- Aufbau der App, mit Belegen aus dem Code:
  - Routing ist selbst gebaut: `src/ui/App.tsx:16-17` (Pfade), `:37-45` (Navigation), `:169` (Ansicht wählen).
  - API-Routen liegen in `server/routes.ts:327` und folgende, eingehängt in `worker/index.ts:427`.
  - Login und Limit für `/api/*` stehen in `worker/index.ts:337-365`. Das Limit liegt bei 60 Anfragen pro Minute und zählt nur Anfragen an die App, nicht Abrufe bei intervals.icu (`worker/api-throttle.ts:10`).
  - Daten laufen über die Schnittstelle `IntervalsSource` (`server/source.ts`). Die Demo hängt dort Testdaten ein (`server/demo/fixtures.ts:544`, Streams mit Watt und Puls).
  - Streams holt `server/intervals.ts:442-457` schon heute.
  - Diagramme sind eigenes SVG (`src/ui/components/FitnessCurve.tsx`, `ExecutionTrace.tsx`). Es gibt keine Diagramm-Bibliothek.
  - Tests laufen mit Vitest in `tests/*.test.ts`. Abrufe werden mit `vi.stubGlobal('fetch', …)` ersetzt.
  - `.claude/settings.json` schaltet die Autor-Zeilen für Commits und PRs ab. Die letzten Commits haben dich als einzigen Autor.
- Offizielle API-Beschreibung von intervals.icu (`https://intervals.icu/api/v1/docs`), Schema `Activity`. Es enthält `decoupling`, `icu_efficiency_factor`, `icu_variability_index`, `icu_power_hr`, `icu_weighted_avg_watts`, `icu_average_watts`, `average_heartrate`, `moving_time` und `trainer`.
  - Annahme: `decoupling` ist über die ganze Fahrt gerechnet, denn die Felder haben keine Beschreibung. Zu klären mit einem Abruf einer gleichmäßigen Fahrt und dem Vergleich mit der eigenen Rechnung.

## Inhalt der ersten Version

1. Wochenübersicht
   - Zeit, Strecke, Belastung und Fahrten pro Woche, dazu der Schnitt über 4 Wochen.
   - Quelle ist nur die Aktivitätenliste.
2. Fahrtenliste mit Kennzahlen
   - Pro Fahrt: EF (Leistung pro Puls), VI (wie gleichmäßig), Entkopplung von intervals.icu, drinnen oder draußen.
   - Drinnen heißt `trainer` ist wahr oder der Typ ist `VirtualRide`. Das ist besser als im Showcase, wo nur der Typ zählt.
   - Die Entkopplung von intervals.icu wird nur gezeigt, wenn VI höchstens 1,05 ist. Sonst steht dort „Intervalle, keine Aussage“.
3. Zwei Regeln auf dem gleichmäßigen Block
   - Übertragen aus `~/training-dashboard/api/src/training_dashboard/anomalies.py` als reine Funktionen in `src/coach/steady-block.ts`.
   - Die Werte sind dieselben: 10 min Aufwärmen, 20 % Spanne, 30 min Block, 5 und 10 % Drift, 6 % erhöhter Puls, 42 Tage Vergleich, ±5 % Leistung, drinnen und draußen getrennt.
   - Streams werden nur geholt, wenn die Fahrt mindestens 40 min dauert und VI höchstens 1,10 ist. Es werden die neuesten zuerst geholt, höchstens 25.
   - Die Antwort sagt, wie viele Fahrten geprüft wurden und wie viele nicht, wie im Showcase.
4. Fahrt-Diagramm
   - Puls und Leistung pro Minute. Der Block ist farbig hinterlegt, die Hälfte ist markiert.
   - Eigenes SVG im Stil der vorhandenen Diagramme.
5. Demo
   - Die Testdaten bekommen eine gleichmäßige Fahrt mit eingebauter Drift und eine mit erhöhtem Puls. So zeigt die Demo beide Regeln.

Nicht in der ersten Version:
- KI-Erklärung: braucht einen OpenAI-Schlüssel im Worker und eine eigene Datenschutz-Prüfung.
- Bestleistungskurve und Schwelle aus der eigenen Streuung.
- Speichern der Ergebnisse pro Fahrt in KV. Das kommt erst, wenn 25 Abrufe pro Anfrage nicht reichen.

## Umsetzung: was vom Plan abweicht

- Kein VI-Filter mehr. Kandidat ist jede Radfahrt ab 40 min. Der ruhige Block entscheidet selbst.
- Keine Grenze von 25 Streams pro Anfrage. Der Browser holt die Blöcke in Paketen zu 4, eines
  nach dem anderen. Die Auswertung läuft im Browser nach jedem Paket.
- Zeitraum 8, 12 oder 26 Wochen, dazu 42 Tage davor nur als Basis.
- Zwei Ansichten: Cockpit ab 1100 px Breite, einfache Ansicht darunter.
- Entscheidung und Folgen: `docs/adr/0001-dashboard.md`.

## Schritte

Branch `feat/dashboard`, ein Commit pro Schritt, nur über `/commit`, ohne Autor-Zeilen.

1. Regeln übertragen: `src/coach/steady-block.ts` und `tests/steady-block.test.ts`. Die Fälle kommen aus `api/tests/test_anomaly_rules.py`.
2. Datenweg: neue Felder in `server/intervals.ts` und `server/source.ts` einlesen, dazu die Route `/api/dashboard` in `server/routes.ts`. Test mit ersetztem `fetch`, auch für die Grenze von 25 Streams.
3. Demo-Daten ergänzen und `tests/demo-fixtures.test.ts` erweitern.
4. Seite: `src/ui/DashboardView.tsx`, Pfad und Navigation in `src/ui/App.tsx`, deutsche Texte.
5. Doku: kurze Entscheidung in `docs/adr/0001-dashboard.md` (neuer Ordner) und ein Abschnitt in der README.
6. Prüfen: `npm test`, `npm run build`, dann lokal mit `npm run cf:demo` im Browser.

Ausrollen auf `tagestempo.app` geschieht erst auf dein Wort. Ein Push auf `main` rollt automatisch aus (`.github/workflows/deploy.yml`).

## Risiken

- Cloudflare begrenzt die Abrufe pro Anfrage an den Worker. Im kostenlosen Tarif sind es nach meinem Wissen 50. Ich prüfe das in der Cloudflare-Doku vor Schritt 2. Darum ist die Grenze 25.
- Das Limit von intervals.icu selbst ist unbekannt. Ein Abbruch durch 429 führt zu einer Teilantwort mit Hinweis, nicht zu einem Fehler.
- Deine echten Fahrten sind fast alle Intervalle. Die Regeln werden also meist nichts prüfen. Die Kennzahlen pro Fahrt sind deshalb der eigentliche Nutzen für dich.
- In `intervals-coach` liegen noch fremde Änderungen: `wrangler.jsonc` geändert, zwei Doku-Dateien neu. Die fasse ich nicht an.

## Fragen

1. Wo soll das Dashboard hin? Empfehlung: eigene Seite `/dashboard` mit eigenem Knopf in der Navigation. Alternative: als Abschnitt in `/verlauf`.
2. Reicht der Umfang der ersten Version? Empfehlung: ja, ohne KI-Erklärung.
3. Soll ich die Regel-Korrektur im Showcase vorher committen? Empfehlung: ja, lokal über `/commit`.
