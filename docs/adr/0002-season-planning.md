# 0002 Saisonplanung: Blöcke, Wochenziel, Prognose als Spanne

## Kontext

- Die Phase kam aus den Wochen bis zum nächsten Termin. Ein Ziel in acht Monaten hieß ein
  halbes Jahr Grundlage, ein nahes B-Rennen nahm dem A-Ziel den Plan weg.
- Der Plan begann beim eingestellten Budget, nicht bei dem, was trainiert wurde. Das ergab
  Sprünge im Umfang, die niemand bestellt hatte.
- Die Workout-Leitern endeten früh. Wer oben war, bekam dieselbe Einheit immer wieder.
- Die Machbarkeit eines Ziels war ein Ja oder Nein aus einer festen Rate. Sie nannte keinen
  Ausweg.
- CTL fällt ohne Pulsaufzeichnung, obwohl trainiert wurde. Training, das nur bei Strava liegt,
  fehlt bei intervals.icu ganz. Eine Lücke in den Daten ist keine Pause.
- Die App soll für Einsteiger einfach bleiben: wenig Text, wenige Fragen.

## Entscheidung

- Saison als Vier-Wochen-Blöcke (`src/coach/season.ts`):
  - Rückwärts vom steuernden Ziel: Wettkampf-Block bis zur Zielwoche, zwei Aufbau-Blöcke
    davor, davor im Wechsel Umfang und Aufbau. Ohne Termin wiederholen sich die zwei.
  - Steuernd ist das A-Ziel vor dem B-Ziel, dann das frühere Datum. Ein B-Rennen neben einem
    A-Ziel bekommt zwei lockere Tage, kein Schärfen.
  - Nichts wird gespeichert. Der Block folgt aus Kalender, Ziel und trainierten Wochen.
  - Umfang-Block nur mit 15 % Luft im Budget. Sonst folgt ein Aufbau-Block.
- Wochenziel (`src/coach/week-target.ts`):
  - Startet beim Schnitt der zuletzt trainierten Wochen.
  - Nur ein Umfang-Block hebt es: 8 % je Belastungswoche, nie über das Budget.
  - Es schlägt die Länge einer Einheit vor. Es sperrt nichts.
  - Laufen wächst höchstens 15 % über die stärkste der letzten drei Wochen.
- Sport-Anteil: die harten Tage gehören der Sportart des steuernden Ziels.
- Messen (`src/coach/measurement.ts`): Schwellentest alle acht Wochen in der ersten
  Blockwoche, Formkontrolle in den Blöcken dazwischen. Ein Rennen im Block ersetzt beides.
- Stufen: längere Leitern. Ein Schwellentest setzt harte Leitern zwei Stufen zurück. Eine
  ausgestiegene Leiter zieht den Test auf vier Wochen vor.
- Prognose als Spanne (`src/coach/forecast.ts`):
  - Erfahrungswerte je zwölf Wochen: FTP 2–6 %, Wettkampfzeit 1–3 %. Jede weiteren zwölf
    Wochen bringen 60 % der vorigen.
  - Training wie bisher: untere Hälfte. Ab 25 % mehr Zeit: obere Hälfte.
  - Zwei eigene Tests mit acht Wochen Abstand ersetzen die Erfahrungswerte.
  - Jede Zahl heißt Schätzung. Ohne Test heißt sie erste Schätzung.
  - Ist das Ziel nicht wahrscheinlich, nennt die App Auswege: mehr Zeit, Ziel anpassen, später.
  - CTL fließt nicht ein. Gelesen werden Minuten, Schwelle und Tests.
- Planungs-Abfrage (`src/coach/planning.ts`): drei Schritte, Ziel, Zeit, Einschätzung. Stufe
  und Historie werden gelesen, nicht gefragt. Jeder Ausweg ist ein Knopf, der neu rechnet.
- Neue Planung (`src/coach/replan.ts`): nach einem erreichten oder vergangenen Ziel fragt
  eine Karte über dem Plan nach dem Ergebnis und startet dieselbe Abfrage.
- Ein Ziel steht an, solange es kein Ergebnis hat und sein Tag nicht vorbei ist
  (`goalAhead` in `src/coach/phase.ts`). Nur dann steuert es Phase, Prognose und Messung.

## Konsequenzen

- Der Plan bleibt eine reine Funktion aus Konfiguration und Aktivitäten. Ein verpasster Tag
  schreibt keinen Block um.
- Die Raten der Prognose sind Erfahrungswerte, keine Studie. Sie stehen an einer Stelle und
  weichen eigenen Messungen.
- Wer nur kurze Einheiten hat, steigt früh aus der Leiter aus und testet alle vier Wochen.
  Sein Fortschritt kommt dann über die neue Schwelle.
- Jeder Schwellentest setzt die Leitern zurück, auch wenn die Schwelle nicht gestiegen ist.
- Fehlen Aktivitäten bei intervals.icu, startet das Wochenziel zu niedrig. Es fällt aber nie
  unter das, was das Profil zusagt, und die Wahl der Länge bleibt beim Nutzer.
- Ein vergangenes Ziel ohne Ergebnis fällt bei der neuen Planung weg. Mit Ergebnis bleibt es
  als Messung für die Prognose.
- Schwimmen bekommt keine neuen Stufen. Ein Rad-Zeitziel nutzt keine Watt-Messungen.
- Offen: lockere Tage bieten weiter mittlere Einheiten an. Eine eingetragene aktuelle Zeit
  wird ignoriert, sobald eine Schwellenpace da ist.
