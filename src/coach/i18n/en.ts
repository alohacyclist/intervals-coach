/**
 * The English of every sentence the app writes, keyed by the German sentence as it
 * stands in the code. `{0}`, `{1}` are the values of a tagged sentence, in the order
 * the German names them; English may use them in another order. A sentence missing
 * here stays German, and tests/i18n-catalogue.test.ts fails until it is added
 * (`npx tsx scripts/i18n-keys.ts` lists what is missing).
 */
export const EN: Readonly<Record<string, string>> = {
  "Demo mit Beispieldaten: hier wird nichts an intervals.icu gesendet.":
    "Demo with sample data: nothing is sent to intervals.icu here.",
  "intervals.icu 404: Anfrage abgelehnt.": "intervals.icu 404: request rejected.",
  "Missing environment variable {0}. Copy .env.example to .env and fill it in.":
    "Missing environment variable {0}. Copy .env.example to .env and fill it in.",
  "Die Anmeldung bei intervals.icu ist abgelaufen. Bitte neu anmelden.":
    "Your intervals.icu sign-in has expired. Please sign in again.",
  "intervals.icu drosselt gerade die Anfragen. Bitte in ein paar Minuten noch einmal versuchen.":
    "intervals.icu is throttling requests right now. Please try again in a few minutes.",
  "intervals.icu ist gerade nicht erreichbar. Bitte später noch einmal versuchen.":
    "intervals.icu cannot be reached right now. Please try again later.",
  "intervals.icu {0} — API-Key oder Athlete-ID prüfen (intervals.icu → Settings → Developer).":
    "intervals.icu {0} — check the API key or athlete ID (intervals.icu → Settings → Developer).",
  "intervals.icu {0}: Zugriff verweigert. Abmelden und neu anmelden erteilt die nötigen Rechte.":
    "intervals.icu {0}: access denied. Signing out and in again grants the permissions needed.",
  "intervals.icu {0}: Anfrage abgelehnt.": "intervals.icu {0}: request rejected.",
  "Ungültige Anfrage": "Invalid request",
  "Unerwarteter Fehler. Bitte später noch einmal versuchen.":
    "Unexpected error. Please try again later.",
  "Ungültige Aktivität": "Invalid activity",
  "Zu dieser Einheit gibt es keinen Plan zum Vergleichen":
    "There is no plan to compare this session with",
  "Zurückschreiben geht nur mit einem API-Key von intervals.icu.":
    "Writing back only works with an intervals.icu API key.",
  "An dieser Aufzeichnung gibt es nichts mehr zu korrigieren.":
    "There is nothing left to correct in this recording.",
  "Die Aufzeichnung hat sich geändert. Bitte neu laden und noch einmal prüfen.":
    "The recording has changed. Please reload and check again.",
  "intervals.icu hat das Überschreiben abgelehnt. Streams ändern dürfen dort nur Supporter.":
    "intervals.icu refused the overwrite. Only supporters may change streams there.",
  "sport muss Ride, Run oder Swim sein": "sport must be Ride, Run or Swim",
  "enabled und taper müssen true oder false sein": "enabled and taper must be true or false",
  "races muss eine Liste sein": "races must be a list",
  "Höchstens {0} Rennen": "At most {0} races",
  "Eintrag {0}": "Entry {0}",
  "{0}: Route unbekannt": "{0}: unknown route",
  "{0}: Datum, Format oder Runden ungültig": "{0}: invalid date, format or laps",
  "Ein Datum ist doppelt eingetragen": "A date is entered twice",
  "Unbekannte Trainingsfamilie": "Unknown training family",
  "Diese Stufe gibt es in der Familie nicht": "This family has no such level",
  "kind muss eines von {0} sein": "kind must be one of {0}",
  "days muss zwischen 1 und {0} liegen": "days must be between 1 and {0}",
  "Keine Pause eingetragen": "No break entered",
  "Unbekanntes Workout: {0}": "Unknown workout: {0}",
  "variant muss eines von {0} sein": "variant must be one of {0}",
  "manuell ausgewählt": "chosen by hand",
  "Keine {0}-Fassung für {1}": "No {0} version for {1}",
  "Einheit ohne Namen": "Unnamed session",
  "Leistung": "Power",
  "Krankheit": "Illness",
  "Impfung": "Vaccination",
  "Verletzung": "Injury",
  "Die Reaktion kommt meist erst 12 bis 36 Stunden später, nicht sofort. Erst zwei Tage nichts, danach höchstens locker.":
    "The reaction usually comes 12 to 36 hours later, not at once. Nothing for two days first, then easy at most.",
  "Zurück nach der Impfung — Schwelle vor VO₂max.":
    "Back after the vaccination — threshold before VO₂max.",
  "Bei Fieber oder Beschwerden unterhalb des Halses gehört Training ganz weg. Grund ist das Risiko einer Herzmuskelentzündung, nicht die Leistung.":
    "With a fever or symptoms below the neck, training is off entirely. The reason is the risk of myocarditis, not performance.",
  "Erste Woche zurück nach Krankheit — Umfang vor Intensität, VO₂max wartet.":
    "First week back after illness — volume before intensity, VO₂max waits.",
  "Was schmerzfrei geht, darf locker weiterlaufen. Alles andere pausiert.":
    "What works without pain may carry on easy. Everything else pauses.",
  "Zurück nach der Verletzung — erst wieder Belastung aufbauen, dann Spitzen.":
    "Back after the injury — build load again first, then the peaks.",
  "Keine körperliche Einschränkung — der Plan hält still und drängt nicht auf das Wochenpensum.":
    "No physical restriction — the plan holds still and does not push for the weekly quota.",
  "Ungültige Konfiguration: {0}": "Invalid configuration: {0}",
  "{0}.metric muss power, pace oder swimPace sein": "{0}.metric must be power, pace or swimPace",
  "profile.sports braucht mindestens eine Sportart": "profile.sports needs at least one sport",
  "{0}.sport muss Ride, Run oder Swim sein": "{0}.sport must be Ride, Run or Swim",
  "profile.sports darf jede Sportart nur einmal enthalten":
    "profile.sports may contain each sport only once",
  "profile.weeklySessions.min darf nicht über max liegen":
    "profile.weeklySessions.min must not be above max",
  "{0}.kind muss ftp oder raceTime sein": "{0}.kind must be ftp or raceTime",
  "{0}: ein FTP-Ziel gibt es nur fürs Rad": "{0}: an FTP goal exists for the bike only",
  "Ziel": "Goal",
  "Onboarding noch nicht abgeschlossen": "Onboarding not finished yet",
  "Fitness in vier Wochen {0} — es fehlen Einheiten ({1} statt {2} pro Woche), nicht Härte":
    "Fitness over four weeks {0} — what is missing is sessions ({1} instead of {2} per week), not hardness",
  "Fitness in vier Wochen nur {0} bei vollem Pensum — die Einheiten werden mit lockerer Grundlage länger, nicht härter. Eine Einheit mehr pro Woche hilft ebenso.":
    "Fitness over four weeks only {0} at full volume — the sessions get longer with easy endurance, not harder. One more session a week helps just as much.",
  "Harter Lauf vor {0} Tagen — Sehnen und Knochen brauchen 72h, Kreislauf ist bereit":
    "Hard run {0} days ago — tendons and bones need 72h, the heart is ready",
  "{0} Freiwillig, nicht eingeplant.": "{0} Optional, not scheduled.",
  "Wochenpensum erfüllt ({0} von {1}) — heute ist Pause eingeplant":
    "Weekly quota met ({0} of {1}) — today is a scheduled rest day",
  "{0} Ruhetage in Folge, Wochenpensum bereits erfüllt — freiwillig, nicht eingeplant. {1}":
    "{0} rest days in a row, weekly quota already met — optional, not scheduled. {1}",
  "{0} Solange die Pause eingetragen ist, gibt es keine harte Einheit — beende sie oben, wenn du wieder fit bist.":
    "{0} As long as the break is entered there is no hard session — end it above when you are fit again.",
  "Achtung: erst {0} eine harte Einheit — zwei harte Tage hintereinander kosten mehr, als sie bringen.":
    "Careful: a hard session only {0} — two hard days in a row cost more than they give.",
  "heute": "today",
  "Achtung: {0}.": "Careful: {0}.",
  "Von dir gewählt: {0}. Der Plan hätte vorgesehen: {1}{2}":
    "Your choice: {0}. The plan would have set: {1}{2}",
  "harte Einheit": "a hard session",
  "lockere Einheit": "an easy session",
  "Pause": "Rest",
  "Erholungssignale und tiefe Form — heute gar nichts":
    "Recovery signals and deep fatigue — nothing at all today",
  "Erholungssignale sprechen gegen Belastung": "Recovery signals speak against load",
  "Form deutlich im Minus — nur Regeneration": "Form clearly negative — recovery only",
  "Die letzte harte Einheit war kurz (Load {0}) — locker statt Pause":
    "The last hard session was short (load {0}) — easy instead of rest",
  "Mindestpensum erfüllt und keine 48h seit der letzten harten Einheit":
    "Minimum quota met and less than 48h since the last hard session",
  "Keine 48h seit der letzten harten Einheit, aber die Woche läuft aus — locker statt Pause":
    "Less than 48h since the last hard session, but the week is running out — easy instead of rest",
  "{0} — heute locker": "{0} — easy today",
  "Wochenbudget harter Einheiten erreicht ({0}/{1})":
    "Weekly budget of hard sessions reached ({0}/{1})",
  "{0}, aber nach {1} Ruhetagen und mit Form {2} ist eine weitere Qualitätseinheit vertretbar.":
    "{0}, but after {1} rest days and with form {2} another quality session is justifiable.",
  "Hohe Ermüdung — locker halten": "High fatigue — keep it easy",
  "Erholungswerte unter deiner Baseline": "Recovery values below your baseline",
  "Erholt und im Wochenbudget — heute darf es wehtun":
    "Recovered and within the weekly budget — today it may hurt",
  "· Stufe {0} von {1} verfügbar — Stufe {2} passt heute nicht in Zeit oder Phase":
    "· Level {0} of {1} available — level {2} does not fit today's time or phase",
  "· Stufe {0}, selbst gewählt": "· Level {0}, chosen by you",
  "· Stufe {0} — Stufe {1} kommt, sobald jedes Intervall voll und mindestens im Zielbereich gefahren ist":
    "· Level {0} — level {1} comes once every interval is ridden in full and at least in the target range",
  "· Stufe {0}": "· Level {0}",
  "dieser Reiz fehlt seit über vier Wochen": "this stimulus has been missing for over four weeks",
  "{0} zuletzt vor {1} Tagen": "{0} last done {1} days ago",
  "{0}, Qualitätstag — {1}{2}": "{0}, quality day — {1}{2}",
  "Lockerer Tag zwischen zwei harten Einheiten ({0})": "Easy day between two hard sessions ({0})",
  "Regeneration hat Vorrang ({0})": "Recovery comes first ({0})",
  "{0} Tage ohne Training — Wiedereinstieg über die Schwelle, VO₂max erst danach":
    "{0} days without training — back in via threshold, VO₂max only after that",
  "Diese Woche {0} von mindestens {1} Einheiten": "This week {0} of at least {1} sessions",
  "Vorgenommen {0} Einheiten/Woche, zuletzt {1} — geplant wird mit {2}":
    "Intended {0} sessions/week, lately {1} — the plan works with {2}",
  "Fitness steigt schnell (+{0}/Woche) — Verletzungsrisiko beachten":
    "Fitness is rising fast (+{0}/week) — mind the injury risk",
  "Die Fitness steigt gerade schnell — deshalb nicht über deine längste Einheit hinaus.":
    "Fitness is rising fast right now — so no further than your longest session.",
  "in den letzten sechs Wochen kein Lauf, an dem sich mehr messen ließe.":
    "no run in the last six weeks to measure more against.",
  "dein längster Lauf der letzten sechs Wochen waren {0} min, und Laufen wächst in kleinen Schritten.{1}":
    "your longest run of the last six weeks was {0} min, and running grows in small steps.{1}",
  "mehr tragen deine Fitness (CTL {0}) und deine längsten Fahrten ({1} min in zwölf Wochen) heute noch nicht.{2}":
    "your fitness (CTL {0}) and your longest rides ({1} min in twelve weeks) do not carry more yet today.{2}",
  "Mehr Zeit: heute nicht ({0})": "More time: not today ({0})",
  "Mehr Zeit ändert heute nichts: {0}": "More time changes nothing today: {0}",
  "Rennen": "Race",
  "das Rennen bestimmt den Tag.": "the race decides the day.",
  "heute ist Pause.": "today is a rest day.",
  "Erholung": "Recovery",
  "Erholung hat Vorrang — die zusätzliche Zeit wäre Belastung, keine Grundlage.":
    "Recovery comes first — the extra time would be load, not endurance.",
  "{0}: lange nicht gemacht": "{0}: not done for a long time",
  "{0} {1} min wie eingestellt — Vorsicht: {2}": "{0} {1} min as set — careful: {2}",
  "{0}: mehr als empfohlen ({1} min)": "{0}: more than recommended ({1} min)",
  "{0} {1} min wie eingestellt — empfohlen wären bis {2} min: {3}":
    "{0} {1} min as set — up to {2} min would be recommended: {3}",
  "Mehr Zeit: lockere Grundlage nach den Intervallen":
    "More time: easy endurance after the intervals",
  "Mehr Zeit an einem Qualitätstag: die Intervalle bleiben, wie sie sind — die zusätzliche Zeit ist lockere Grundlage danach.":
    "More time on a quality day: the intervals stay as they are — the extra time is easy endurance afterwards.",
  "Mehr Zeit: Intervalle ab Minute {0}": "More time: intervals from minute {0}",
  "Mehr Zeit an einem Qualitätstag: die Intervalle bleiben, wie sie sind — lockere Grundlage davor, bis sie ab Minute {0} beginnen, der Rest danach.":
    "More time on a quality day: the intervals stay as they are — easy endurance before, until they begin at minute {0}, the rest after.",
  "Mehr Zeit: längere Grundlage": "More time: longer endurance",
  "Mehr Zeit an einem lockeren Tag: mehr Grundlage, nicht mehr Tempo.":
    "More time on an easy day: more endurance, not more pace.",
  "Mehr Zeit: Test bleibt, wie er ist": "More time: the test stays as it is",
  "Mehr Zeit ändert heute nichts: ein Test bleibt, wie er ist — verlängert misst er etwas anderes.":
    "More time changes nothing today: a test stays as it is — lengthened, it measures something else.",
  "{0} — die Qualität heute in der anderen Sportart, der Lauf bleibt leicht":
    "{0} — the quality goes to the other sport today, the run stays light",
  "intervals.icu hat in dieser Aktivität keine Intervalle erkannt.":
    "intervals.icu found no intervals in this activity.",
  "Keine Leistungsdaten — die Einheit lief ohne Wattmessung.":
    "No power data — the session ran without a power meter.",
  "Keine Tempodaten für die Intervalle.": "No pace data for the intervals.",
  "Kurze Intervalle fasst intervals.icu zu Blöcken zusammen — einzeln lassen sie sich nicht vergleichen.":
    "intervals.icu merges short intervals into blocks — they cannot be compared one by one.",
  "Ziel erreicht: jetzt {0} W, angepeilt waren {1} W.":
    "Goal reached: now {0} W, the target was {1} W.",
  "Jetzt {0} W → {1} W, kein Zieldatum. Bei realistischen {2} %/Monat sind das rund {3} Monate.":
    "Now {0} W → {1} W, no target date. At a realistic {2} %/month that is about {3} months.",
  "Machbar mit zwei Qualitätseinheiten pro Woche.": "Doable with two quality sessions a week.",
  "Möglich, wenn du drei Wochen am Stück belastest und die vierte reduzierst — Regeneration ist hier der Engpass.":
    "Possible if you load three weeks in a row and reduce the fourth — recovery is the bottleneck here.",
  "Zeitfenster verlängern oder Ziel senken; schneller geht es nur mit deutlich mehr Umfang.":
    "Extend the time frame or lower the goal; faster only works with clearly more volume.",
  "Jetzt {0} W → {1} W in {2} Wochen = +{3} W/Woche nötig (realistisch ~{4} W/Woche). {5}":
    "Now {0} W → {1} W in {2} weeks = +{3} W/week needed (realistic ~{4} W/week). {5}",
  "aus deiner CSS hochgerechnet": "projected from your CSS",
  "aus deiner Schwellenpace hochgerechnet": "projected from your threshold pace",
  "({0}, ohne Distanz keine Hochrechnung)": "({0}, no projection without a distance)",
  "auf {0} ({1}{2} → {3}{4}, {5})": "over {0} ({1}{2} → {3}{4}, {5})",
  "Jetzt {0} → {1}{2}": "Now {0} → {1}{2}",
  "Der Engpass ist die Laufhäufigkeit: in den letzten drei Monaten vor dem Ziel brauchst du {0}+ Läufe/Woche statt der aktuell geplanten {1} Einheiten insgesamt.":
    "The bottleneck is how often you run: in the last three months before the goal you need {0}+ runs/week instead of the {1} sessions currently planned in total.",
  "{0} — die Zielzeit liegt bereits im Bereich deiner aktuellen Form.{1}":
    "{0} — the target time is already within reach of your current form.{1}",
  "{0}, kein Zieldatum.{1}": "{0}, no target date.{1}",
  "{0} in {1} Wochen = {2} s/Woche nötig (realistisch ~{3} s/Woche).{4}":
    "{0} in {1} weeks = {2} s/week needed (realistic ~{3} s/week).{4}",
  "(Rampe)": "(ramp)",
  "{0} @ Pause am Rand": "{0} @ rest at the wall",
  "{0}\n\n{1}\n\nWarum heute: {2}\n\n(automatisch erstellt von Etmal)":
    "{0}\n\n{1}\n\nWhy today: {2}\n\n(created automatically by Etmal)",
  "{0}.–{1}. min": "min {0}–{1}",
  "{0} und {1} weitere": "{0} and {1} more",
  "zu hoch für die Leistung": "too high for the power",
  "zu hoch für das Tempo — oft zählt die Uhr dann die Schritte statt des Pulses":
    "too high for the pace — often the watch is then counting steps instead of the pulse",
  "zu niedrig für die Leistung — oft sitzt der Sensor zu locker":
    "too low for the power — often the sensor sits too loosely",
  "zu niedrig für das Tempo — oft sitzt die Uhr zu locker":
    "too low for the pace — often the watch sits too loosely",
  "ohne Messung": "without a reading",
  "passen nicht zur Leistung": "do not match the power",
  "passen nicht zum Tempo": "do not match the pace",
  "folgen der Leistung gar nicht": "do not follow the power at all",
  "folgen dem Tempo gar nicht": "do not follow the pace at all",
  "Pulsaufzeichnung unbrauchbar: die Werte {0}.": "Heart-rate recording unusable: the values {0}.",
  "Pulsaufzeichnung gestört: {0} von {1} min {2} ({3}).":
    "Heart-rate recording disturbed: {0} of {1} min {2} ({3}).",
  "Geschätzt aus {0} min sauberer Messung{1}. Geschätzte Werte sind mit ~ markiert.":
    "Estimated from {0} min of clean readings{1}. Estimated values are marked with ~.",
  ": Ø {0} bpm statt der aufgezeichneten {1}": ": avg {0} bpm instead of the recorded {1}",
  "Daraus lässt sich nichts schätzen — der Puls ist für diese Einheit ausgeblendet.":
    "Nothing can be estimated from that — heart rate is hidden for this session.",
  "Zu wenig saubere Messung für eine Schätzung — der Puls ist dort ausgeblendet.":
    "Too few clean readings for an estimate — heart rate is hidden there.",
  "Puls von Etmal korrigiert: {0} min ({1}) passten nicht zur Arbeit":
    "Heart rate corrected by Etmal: {0} min ({1}) did not match the work",
  "und sind aus der sauberen Messung geschätzt.": "and are estimated from the clean readings.",
  "Ø aufgezeichnet {0} bpm, korrigiert {1} bpm.": "Avg recorded {0} bpm, corrected {1} bpm.",
  "Einfahren": "Warm-up",
  "Ausfahren": "Cool-down",
  "Auslaufen": "Cool-down",
  "Ausschwimmen": "Cool-down",
  "Vorbelastung vor dem Rennen": "Openers before the race",
  "Beine wach machen, nicht müde: die Antritte kurz und knackig, alles dazwischen wirklich locker.":
    "Wake the legs up, don't tire them: the efforts short and snappy, everything in between truly easy.",
  "Der stärkste Hebel für die FTP, wenn die Grundlage steht. Letztes Intervall darf hart sein, aber vollständig.":
    "The strongest lever for FTP once the base is there. The last interval may be hard, but complete.",
  "Hohe Zeit bei VO2max ohne die mentale Last langer Intervalle. Gut nach knappem Schlaf.":
    "A lot of time at VO2max without the mental load of long intervals. Good after a short night.",
  "Schwelle 3x12min": "Threshold 3x12min",
  "Brot-und-Butter für {ftp-ziel}. Zielbereich exakt halten, nicht überziehen.":
    "Bread and butter for {ftp-ziel}. Hold the target range exactly, don't overshoot.",
  "Schwelle 2x20min": "Threshold 2x20min",
  "Der klassische FTP-Test-Vorbereiter. Schaffst du 2x20 bei 100%, ist die FTP reif für ein Update.":
    "The classic preparation for an FTP test. If you manage 2x20 at 100%, your FTP is ripe for an update.",
  "Laktat-Toleranz an der Schwelle. Die Unders sind Erholung, nicht Pause — Druck halten.":
    "Lactate tolerance at threshold. The unders are recovery, not rest — keep the pressure on.",
  "Viel aerober Reiz bei geringen Kosten. Die Basis, auf der VO2max später greift.":
    "A lot of aerobic stimulus at low cost. The base on which VO2max takes hold later.",
  "Aerober Reiz, der am nächsten Tag nicht in den Beinen sitzt.":
    "Aerobic stimulus that is not in your legs the next day.",
  "Schwelle kompakt 3x8min": "Threshold compact 3x8min",
  "Der Einstieg in die Schwelle: drei kurze Blöcke an der FTP. Sauber durchgezogen, gibt sie 3x12 frei.":
    "The way into threshold work: three short blocks at FTP. Done cleanly, it unlocks 3x12.",
  "VO2max kompakt 4x3min": "VO2max compact 4x3min",
  "Kurz und scharf. Auch in der Taperwoche einsetzbar, um spritzig zu bleiben.":
    "Short and sharp. Also usable in taper week to stay snappy.",
  "Grundlage 75min": "Endurance 75min",
  "Fettstoffwechsel und Kapillarisierung. Auf der Rolle bewusst locker bleiben.":
    "Fat metabolism and capillarisation. Stay deliberately easy on the trainer.",
  "Regeneration 40min": "Recovery 40min",
  "Durchblutung ohne Reiz. Wenn es sich anstrengend anfühlt, ist es zu hart.":
    "Blood flow without stimulus. If it feels like effort, it is too hard.",
  "Lange Ausfahrt 90min": "Long ride 90min",
  "Die Basis, auf der alles andere steht. Durchgehend locker — wer hier drückt, verliert die Einheit am Dienstag.":
    "The base everything else stands on. Easy throughout — push here and you lose Tuesday's session.",
  "Lange Ausfahrt 2h": "Long ride 2h",
  "Zwei Stunden verlangen eine Verpflegungsstrategie. Trinken und essen ab der ersten halben Stunde, nicht erst bei Hunger.":
    "Two hours call for a fuelling strategy. Drink and eat from the first half hour, not only when hungry.",
  "Lange Ausfahrt 2,5h mit Schlussteil": "Long ride 2.5h with a hard finish",
  "Der Schlussteil auf müden Beinen ist der eigentliche Reiz — genau dort entscheidet sich ein langes Rennen.":
    "The finish on tired legs is the real stimulus — that is exactly where a long race is decided.",
  "Schlussteil auf müden Beinen": "Finish on tired legs",
  "Schwelle 5x1km": "Threshold 5x1km",
  "Die wichtigste Einheit für 10k. Kontrolliert schnell, nicht am Limit.":
    "The most important session for 10k. Fast under control, not at the limit.",
  "Einlaufen": "Warm-up",
  "Lange Schwellenintervalle. Direkt übertragbar auf 10k-Renntempo.":
    "Long threshold intervals. Carries straight over to 10k race pace.",
  "Hebt die Decke über dem Renntempo. Erste zwei Wiederholungen bewusst zurückhalten.":
    "Raises the ceiling above race pace. Hold back deliberately on the first two reps.",
  "Kurze, schnelle Reize bei geringer Ermüdung. Ideal in der letzten Woche vor einem Wettkampf.":
    "Short, fast stimuli at low fatigue. Ideal in the last week before a race.",
  "Tempodauerlauf 25min": "Tempo run 25min",
  "Komfortabel hart, durchgehend. Baut die Schwelle ohne die Kosten von Intervallen.":
    "Comfortably hard, continuous. Builds the threshold without the cost of intervals.",
  "Steigerungslauf 48min": "Progression run 48min",
  "Drei Blöcke, jeder schneller. Trainiert das Gefühl für gleichmäßig hartes Tempo.":
    "Three blocks, each faster. Trains the feel for evenly hard pace.",
  "Hügelsprints 8x20s": "Hill sprints 8x20s",
  "Kraft und Laufökonomie bei minimaler Ermüdung — der günstigste Weg zu schnellerem 10k-Tempo.":
    "Strength and running economy at minimal fatigue — the cheapest way to a faster 10k pace.",
  "Langer Lauf 80min": "Long run 80min",
  "Aerobe Basis. Bei zwei bis drei Einheiten pro Woche die einzige echte Volumenquelle.":
    "Aerobic base. With two or three sessions a week, the only real source of volume.",
  "Locker 40min + Steigerungen": "Easy 40min + strides",
  "Locker heißt locker. Die Steigerungen am Ende halten die Beine schnell.":
    "Easy means easy. The strides at the end keep the legs fast.",
  "Schwelle kompakt 3x1km": "Threshold compact 3x1km",
  "Die 40-Minuten-Version, wenn der Tag eng ist. Reiz bleibt, Umfang fällt.":
    "The 40-minute version for a tight day. The stimulus stays, the volume drops.",
  "Regenerationslauf 30min": "Recovery run 30min",
  "Ganz locker, gerne auf weichem Untergrund. Kein Blick auf die Uhr.":
    "Very easy, on soft ground if you can. No looking at the watch.",
  "Langer Lauf 100min": "Long run 100min",
  "Zwanzig Minuten mehr als die Stufe davor. Das Tempo bleibt, die Zeit macht die Arbeit.":
    "Twenty minutes more than the level before. The pace stays, the time does the work.",
  "Langer Lauf 2h mit schnellem Ende": "Long run 2h with a fast finish",
  "Die letzten zehn Minuten zügig, nicht schnell. Wer sie nicht mehr laufen kann, war vorher zu schnell unterwegs.":
    "The last ten minutes brisk, not fast. If you can no longer run them, you went too fast before.",
  "Schnelleres Ende": "Faster finish",
  "Renntempo 4x1,5km": "Race pace 4x1.5km",
  "Das Tempo, das am Wettkampftag zählt — einen Tick über der Schwelle, mit kurzen Pausen, damit es sich anfühlt wie das Rennen.":
    "The pace that counts on race day — a touch above threshold, with short rests so it feels like the race.",
  "Renntempo 3x2,5km": "Race pace 3x2.5km",
  "Längere Stücke bei gleichem Tempo. Wenn das dritte noch sitzt, sitzt auch das Rennen.":
    "Longer pieces at the same pace. If the third still holds, so will the race.",
  "Einschwimmen": "Warm-up",
  "Die Standardeinheit an der kritischen Schwimmgeschwindigkeit. Gleichmäßig, letzte 100 nicht schneller als die erste.":
    "The standard session at critical swim speed. Even, the last 100 no faster than the first.",
  "Technik": "Technique",
  "Längere Intervalle, gleicher Reiz. Näher am Renntempo für alles ab 750 m.":
    "Longer intervals, same stimulus. Closer to race pace for anything from 750 m up.",
  "Kurz und schnell bei sauberer Technik. Sobald der Zug zerfällt, ist die Serie zu Ende — egal wie viele übrig sind.":
    "Short and fast with clean technique. As soon as the stroke falls apart the set is over — no matter how many are left.",
  "Aerober Block ohne die Kosten harter Intervalle. Gut am Tag nach einer harten Lauf- oder Radeinheit.":
    "Aerobic block without the cost of hard intervals. Good the day after a hard run or ride.",
  "Technik 40min": "Technique 40min",
  "Im Schwimmen kommt der Fortschritt aus dem Wasserwiderstand, nicht aus der Kraft. Technik ist hier keine Zusatzeinheit, sondern die eigentliche Arbeit.":
    "In swimming, progress comes from drag, not from strength. Technique is not an extra session here but the actual work.",
  "Umsetzen": "Apply",
  "Grundlage 1500m": "Endurance 1500m",
  "Durchgehend locker. Auf gleichmäßige Zugfrequenz achten, nicht auf die Uhr.":
    "Easy throughout. Watch for an even stroke rate, not the clock.",
  "CSS kompakt 6x100m": "CSS compact 6x100m",
  "Die 35-Minuten-Version, wenn die Bahn nur kurz frei ist.":
    "The 35-minute version for when the lane is free only briefly.",
  "Lockeres Schwimmen 800m": "Easy swim 800m",
  "Regeneration im Wasser entlastet die Beine vollständig — nach harten Lauftagen oft die bessere Wahl als ein Regenerationslauf.":
    "Recovery in the water takes the load off the legs completely — after hard run days often the better choice than a recovery run.",
  "Standortbestimmung FTP 20min": "Threshold test FTP 20min",
  "So hart, wie du 20 min gleichmäßig halten kannst. Der Bereich in der Grafik ist nur eine Orientierung. Nicht die ersten fünf Minuten verheizen. Die FTP sind 95 % der Durchschnittsleistung über die 20 Minuten. Nur so ein Wert nach oben begrenzt die Schätzung; Intervalle können das nicht.":
    "As hard as you can hold evenly for 20 min. The range in the chart is only a guide. Don't burn the first five minutes. FTP is 95 % of the average power over the 20 minutes. Only a value like this bounds the estimate from above; intervals cannot.",
  "Maximal, gleichmäßig": "Maximal, even",
  "Standortbestimmung Schwelle 20min": "Threshold test run 20min",
  "So schnell, wie du 20 min gleichmäßig halten kannst. Der Bereich in der Grafik ist nur eine Orientierung. Flache Runde, nicht die ersten Minuten verschenken. Deine Schwellenpace liegt etwa 5 % über der Durchschnittszeit dieser 20 Minuten — schneller gelaufen heißt also auch: neue Zielpaces für alles danach.":
    "As fast as you can hold evenly for 20 min. The range in the chart is only a guide. Flat loop, don't give away the first minutes. Your threshold pace is about 5 % above the average time of these 20 minutes — running faster therefore also means: new target paces for everything after.",
  "Standortbestimmung CSS 400/200": "Threshold test CSS 400/200",
  "Zwei maximale Strecken: erst 400 m, dann nach lockerem Schwimmen 200 m, beide gleichmäßig und so schnell wie möglich. Die Bereiche in der Grafik sind nur eine Orientierung. Aus der Zeitdifferenz ergibt sich deine CSS: (Zeit 400 − Zeit 200) ÷ 2 pro 100 m.":
    "Two maximal efforts: first 400 m, then after easy swimming 200 m, both even and as fast as possible. The ranges in the chart are only a guide. The time difference gives your CSS: (time 400 − time 200) ÷ 2 per 100 m.",
  "Steigern": "Build",
  "Locker": "Easy",
  "Kniebeuge / Beinpresse": "Squat / leg press",
  "~85 % 1RM": "~85 % 1RM",
  "Rumänisches Kreuzheben": "Romanian deadlift",
  "3 × 6 je Seite": "3 × 6 per side",
  "Einbeiniges Wadenheben": "Single-leg calf raise",
  "Rumpf (Plank, Pallof Press)": "Core (plank, Pallof press)",
  "2 Sätze": "2 sets",
  "Vorweg: Hops / Drop Jumps": "First: hops / drop jumps",
  "Körpergewicht": "Bodyweight",
  "4 × 6 je Seite": "4 × 6 per side",
  "Einbeiniges Kreuzheben": "Single-leg deadlift",
  "3 × 8 je Seite": "3 × 8 per side",
  "Wadenheben einbeinig, Ferse erhöht": "Single-leg calf raise, heel elevated",
  "4 × 10 je Seite": "4 × 10 per side",
  "Step-up auf hohe Stufe": "Step-up onto a high step",
  "Vorweg: Drop Jumps / Bounding": "First: drop jumps / bounding",
  "Einbeinige Kniebeuge zum Stuhl": "Single-leg squat to a chair",
  "3s abwärts": "3s down",
  "Nordic Hamstring Curl (Füße fixiert)": "Nordic hamstring curl (feet fixed)",
  "so langsam wie möglich": "as slowly as possible",
  "4 × 15 je Seite": "4 × 15 per side",
  "3 × 30s je Seite": "3 × 30s per side",
  "tiefe Position halten": "hold the low position",
  "Rumpf (Plank, Pallof Press mit Band)": "Core (plank, Pallof press with band)",
  "Bei leichten Hanteln entsteht der Reiz durch die einbeinige Ausführung — die letzte Wiederholung muss hart sein, sonst geht das Gewicht hoch oder die Stufe höher.":
    "With light dumbbells the stimulus comes from doing it on one leg — the last rep has to be hard, otherwise the weight goes up or the step higher.",
  "Ohne Zusatzgewicht tragen die langsame Absenkphase und die Sprünge den Reiz. Sprünge immer ausgeruht zu Beginn, nie am Ende der Einheit.":
    "Without added weight the slow lowering phase and the jumps carry the stimulus. Jumps always fresh at the start, never at the end of the session.",
  "Einstieg: nur zwei Übungen, moderate Last. Muskelkater darf die nächste Qualitätseinheit nicht treffen.":
    "Introduction: only two exercises, moderate load. Soreness must not hit the next quality session.",
  "Volles Programm, zweimal pro Woche. 2 Wiederholungen in Reserve, kein Muskelversagen — Ziel ist neuromuskuläre Anpassung, nicht Masse.":
    "Full programme, twice a week. 2 reps in reserve, no failure — the aim is neuromuscular adaptation, not mass.",
  "Erhalt: einmal pro Woche genügt jetzt. Die frei werdende Zeit gehört wieder der Ausdauer.":
    "Maintenance: once a week is enough now. The time freed belongs to endurance again.",
  "Krafttraining": "Strength training",
  "{0}{1} Am selben Tag wie die harte Ausdauereinheit — direkt danach oder mindestens 6h später, nie am Tag davor.":
    "{0}{1} On the same day as the hard endurance session — right after it or at least 6h later, never the day before.",
  "Aufbau": "Build",
  "Spezifisch": "Specific",
  "Tapering": "Taper",
  "Erholungswoche": "Recovery week",
  "auf {0}": "over {0}",
  "{0} — Erholungswoche: das Rennen nur freiwillig, die Alternative bleibt locker":
    "{0} — recovery week: the race is optional only, the alternative stays easy",
  "{0} · {1} nur, wenn es sich gut anfühlt": "{0} · {1} only if it feels good",
  "Achtung: die letzte harte Einheit ist keine 48 h her.":
    "Careful: the last hard session was less than 48 h ago.",
  "{0} — Rennen oder eine gleichwertige Qualitätseinheit.{1}":
    "{0} — race or an equivalent quality session.{1}",
  "Morgen {0} — heute locker mit kurzen Antritten, damit die Beine wach sind":
    "Tomorrow {0} — easy today with short efforts so the legs are awake",
  "{0} · geschätzt {1} min mit Aufwärmen, {2} TSS{3}":
    "{0} · estimated {1} min with warm-up, {2} TSS{3}",
  "· freiwillig": "· optional",
  "HRV {0} deutlich unter Baseline ({1})": "HRV {0} clearly below baseline ({1})",
  "HRV {0} unter Baseline ({1})": "HRV {0} below baseline ({1})",
  "Ruhepuls {0} deutlich über Baseline ({1})": "Resting HR {0} clearly above baseline ({1})",
  "Ruhepuls {0} über Baseline ({1})": "Resting HR {0} above baseline ({1})",
  "Nur {0}h Schlaf": "Only {0}h of sleep",
  "Subjektiv sehr müde / schwere Beine": "Subjectively very tired / heavy legs",
  "Subjektiv müde": "Subjectively tired",
  "Form {0} — deutliche Überlastung": "Form {0} — clear overload",
  "Form {0} — hohe Ermüdung": "Form {0} — high fatigue",
  "Keine Warnsignale": "No warning signs",
  "Gekürzte Fassung: gleiche Intervalllänge, gleiche Zielwerte, weniger Volumen. Der Reiz bleibt, die Zeit nicht.":
    "Shortened version: same interval length, same targets, less volume. The stimulus stays, the time does not.",
  "Verlängerte Fassung: Intervalle und Zielwerte bleiben, wie sie sind — die zusätzliche Zeit ist lockere Grundlage, kein zweiter Reiz.":
    "Extended version: intervals and targets stay as they are — the extra time is easy endurance, not a second stimulus.",
  "die Schwelle": "threshold",
  "{0} · {1} von {2} im Ziel {3}": "{0} · {1} of {2} on target {3}",
  "{0} · {1} min": "{0} · {1} min",
  "Im Ziel {0} von {1}": "On target {0} of {1}",
  "intervals.icu misst {0}, eingestellt sind {1} — {2} %":
    "intervals.icu measures {0}, the setting is {1} — {2} %",
  "{0} besser. Diese Leistung hast du nachweislich erbracht, deine Vorgaben sind also zu leicht geworden.":
    "{0} better. You have demonstrably produced this power, so your targets have become too easy.",
  "{0} schwächer. Der Schätzwert kann aber nur abbilden, was du versucht hast — fehlen maximale Belastungen, sinkt er von selbst. Bestätige ihn mit der Standortbestimmung, bevor du den Wert senkst.":
    "{0} weaker. But the estimate can only reflect what you attempted — without maximal efforts it sinks by itself. Confirm it with the threshold test before you lower the value.",
  "Aus deiner Standortbestimmung: {0} statt {1}.": "From your threshold test: {0} instead of {1}.",
  "Das ist gemessen, nicht geschätzt — alle Vorgaben sollten jetzt darauf stehen.":
    "That is measured, not estimated — all targets should now be based on it.",
  "Weniger als 1 % Unterschied: deine Vorgaben passen, spürbar ändert sich nichts.":
    "Less than 1 % apart: your targets fit, nothing changes noticeably.",
  "{0} % besser. Übernimm den Wert, sonst sind deine Vorgaben ab jetzt zu leicht.":
    "{0} % better. Adopt the value, or your targets are too easy from now on.",
  "{0} % schwächer. Ein Test kann an einem schlechten Tag liegen: warst du frisch, übernimm ihn, sonst wiederhole ihn in zwei, drei Wochen.":
    "{0} % weaker. A test can fall on a bad day: if you were fresh, adopt it; otherwise repeat it in two or three weeks.",
  "400 m und 200 m ergeben eine CSS von {0}, eingestellt sind {1}.":
    "The 400 m and the 200 m give a CSS of {0}; the setting is {1}.",
  "Deine besten 20 Minuten lagen bei {0} % der Schwelle. Das war kein durchgezogener Test, daraus lese ich keinen neuen Wert ab.":
    "Your best 20 minutes were at {0} % of threshold. That was not a test held to the end, so no new value is read from it.",
  "20 min im Schnitt {0}, das ergibt eine FTP von {1}. Eingestellt sind {2}.":
    "20 min at {0} on average, which gives an FTP of {1}. The setting is {2}.",
  "20 min im Schnitt {0}, das ergibt eine Schwellenpace von {1}. Eingestellt sind {2}.":
    "20 min at {0} on average, which gives a threshold pace of {1}. The setting is {2}.",
  "Ergebnis:":
    "Result:",
  "{0} übernehmen":
    "Adopt {0}",
  "✓ Übernommen: deine Vorgaben stehen ab jetzt auf {0}, auch in intervals.icu.":
    "✓ Adopted: your targets are set to {0} from now on, in intervals.icu too.",
  "Fazit:":
    "Verdict:",
  "Intervall {0} nach {1} von {2} min beendet.":
    "Interval {0} ended after {1} of {2} min.",
  "Intervall {0} vorzeitig beendet.":
    "Interval {0} ended early.",
  "Intervall {0} nicht {1}.":
    "Interval {0} not {1}.",
  "Intervall {0} unter dem Korridor.":
    "Interval {0} below the target range.",
  "Der Puls lag schon in Intervall {0} bei {1} % deiner HFmax.":
    "Your heart rate was already at {1} % of your max HR in interval {0}.",
  "Die Stufe bleibt: aufgestiegen wird erst, wenn alle Intervalle halten.":
    "The level stays: you move up once every interval holds.",
  "Liegt auch die nächste Intervalleinheit so weit darunter, schlägt der Plan vor, deine Schwelle mit der Standortbestimmung zu prüfen.":
    "If the next interval session sits this far below as well, the plan suggests checking your threshold with the threshold test.",
  "Die Intervalle lagen im Schnitt {0} Punkte über dem Korridor. Liegt auch die nächste Intervalleinheit so weit darüber, schlägt der Plan dir eine höhere Schwelle vor.":
    "The intervals sat {0} points above the target range on average. If the next interval session sits this far above as well, the plan suggests a higher threshold.",
  "Intervall {0} etwas über dem Korridor, das passt.":
    "Interval {0} a little above the target range, that is fine.",
  "Alle Intervalle im Korridor.":
    "Every interval in the target range.",
  "Für die nächste Stufe zählt nur die volle Fassung der Einheit.":
    "Only the full version of the session counts towards the next level.",
  "Als Nächstes in dieser Reihe: {0}.":
    "Next in this series: {0}.",
  "Das ist die höchste Stufe dieser Reihe.":
    "This is the top level of this series.",
  "Locker geblieben, wie geplant.":
    "Stayed easy, as planned.",
  "Locker geplant, aber {0} min über {1}. Das kostet Erholung für die nächste harte Einheit; nächstes Mal unter {2} bleiben.":
    "Planned easy, but {0} min above {1}. That costs recovery for the next hard session; next time stay below {2}.",
  "Locker geplant, aber {0} min schneller als {1}. Das kostet Erholung für die nächste harte Einheit; nächstes Mal langsamer als {2} bleiben.":
    "Planned easy, but {0} min faster than {1}. That costs recovery for the next hard session; next time stay slower than {2}.",
  "Entkopplung {0} %: In der zweiten Hälfte kostete dieselbe Leistung mehr Puls. Über 5 % trägt die Grundlage diese Dauer noch nicht ganz; bleib bei dieser Länge, bis es darunter liegt.":
    "Decoupling {0} %: in the second half the same power took more heart rate. Above 5 % your base does not quite carry this duration yet; stay at this length until it is below.",
  "Entkopplung {0} %: In der zweiten Hälfte kostete dasselbe Tempo mehr Puls. Über 5 % trägt die Grundlage diese Dauer noch nicht ganz; bleib bei dieser Länge, bis es darunter liegt.":
    "Decoupling {0} %: in the second half the same pace took more heart rate. Above 5 % your base does not quite carry this duration yet; stay at this length until it is below.",
  "Entkopplung {0} %: Puls und Leistung blieben beieinander. Die Grundlage trägt diese Dauer.":
    "Decoupling {0} %: heart rate and power stayed together. Your base carries this duration.",
  "Entkopplung {0} %: Puls und Tempo blieben beieinander. Die Grundlage trägt diese Dauer.":
    "Decoupling {0} %: heart rate and pace stayed together. Your base carries this duration.",
  "{0} statt {1} min, {2} statt {3} TSS.":
    "{0} instead of {1} min, {2} instead of {3} TSS.",
  "{0} statt {1} min.":
    "{0} instead of {1} min.",
  "Die fehlende Zeit holt der Plan nicht nach; ab morgen rechnet er mit dem, was du wirklich gemacht hast.":
    "The plan does not make up the missing time; from tomorrow it works with what you actually did.",
  "und": "and",
  "Deine Intervalle am {0} lagen im Schnitt {1} Punkte über dem Zielbereich.":
    "Your intervals on {0} were on average {1} points above the target range.",
  "Das passt zu einer Schwelle von {0} statt {1} — die Vorgaben sind zu leicht geworden.":
    "That fits a threshold of {0} instead of {1} — the targets have become too easy.",
  "Deine Intervalle am {0} lagen im Schnitt {1} Punkte unter dem Zielbereich.":
    "Your intervals on {0} were on average {1} points below the target range.",
  "Rechnerisch wären das {0} statt {1}. Müde Beine sehen genauso aus — bestätige es mit der Standortbestimmung, bevor du den Wert senkst.":
    "By the numbers that would be {0} instead of {1}. Tired legs look just the same — confirm it with the threshold test before you lower the value.",
  "Standortbestimmung: deine Schwelle ist bisher nie gemessen worden. Aus Intervallen lässt sie sich nur nach unten begrenzen, nie nach oben — alle Vorgaben hängen aber daran.":
    "Threshold test: your threshold has never been measured so far. Intervals can only bound it from below, never from above — yet every target depends on it.",
  "Standortbestimmung: die letzte liegt {0} Wochen zurück. Zeit, den Wert wieder zu belegen statt ihn fortzuschreiben.":
    "Threshold test: the last one was {0} weeks ago. Time to prove the value again instead of carrying it forward.",
  "Rad": "Bike",
  "Laufen": "Run",
  "Schwimmen": "Swim",
  "Schwelle": "Threshold",
  "Antritte": "Sprints",
  "Grundlage": "Endurance",
  "Lange Einheit": "Long session",
  "Regeneration": "Recovery",
  "lang": "long",
  "mehr Zeit": "more time",
  "Punkterennen": "Points race",
  "Mannschaftszeitfahren": "Team time trial",
  "Studio / Langhantel": "Gym / barbell",
  "Kurzhanteln bis 10 kg": "Dumbbells up to 10 kg",
  "Nur Körpergewicht": "Bodyweight only",
  "{0} auf {1} min": "{0} to {1} min",
  "{0}{1} statt {2}{3} Intervalle": "{0}{1} instead of {2}{3} intervals",
  "Hauptteil {0} statt {1} min": "Main set {0} instead of {1} min",
  "{0} + {1}min Grundlage": "{0} + {1}min endurance",
  "{0} min lockere Grundlage vor dem Hauptteil, Intervalle ab Minute {1}":
    "{0} min easy endurance before the main set, intervals from minute {1}",
  "{0} min lockere Grundlage nach dem Hauptteil": "{0} min easy endurance after the main set",
  "Du bist ausgeruht": "You are rested",
  "Belastung und Erholung halten sich die Waage": "Load and recovery are in balance",
  "Du trägst etwas Ermüdung mit, das gehört zum Training":
    "You are carrying some fatigue, that is part of training",
  "Du bist deutlich ermüdet": "You are clearly fatigued",
  "Du bist überlastet": "You are overloaded",
  "{0} (Form {1}, Fitness {2}, Ermüdung {3}).": "{0} (form {1}, fitness {2}, fatigue {3}).",
  "Heute schon trainiert – der Rest des Tages gehört der Erholung.":
    "Already trained today – the rest of the day belongs to recovery.",
  "Dein Körper braucht Erholung – heute ist Pause.":
    "Your body needs recovery – today is a rest day.",
  "Heute ist Pause – Erholung gehört zum Training.":
    "Today is a rest day – recovery is part of training.",
  "Deine Erholungswerte sind schwach – heute nur ganz locker.":
    "Your recovery values are weak – only very easy today.",
  "Du bist stark ermüdet – heute nur ganz locker.":
    "You are heavily fatigued – only very easy today.",
  "Heute nur ganz locker – Regeneration hat Vorrang.":
    "Only very easy today – recovery comes first.",
  "Deine Erholungswerte liegen unter normal – heute locker.":
    "Your recovery values are below normal – easy today.",
  "Du bist müde vom Training – heute locker.": "You are tired from training – easy today.",
  "Heute locker – die nächste harte Einheit kommt bald.":
    "Easy today – the next hard session is coming soon.",
  "Deine Erholungswerte sind schwach – hart nur, wenn du dich wirklich gut fühlst.":
    "Your recovery values are weak – go hard only if you really feel good.",
  "Kleine Warnsignale – hart nur, wenn es sich gut anfühlt.":
    "Small warning signs – go hard only if it feels good.",
  "Du bist erholt – heute darf es hart sein.": "You are recovered – today may be hard.",
  "Du bist bereit – heute darf es hart sein.": "You are ready – today may be hard.",
  "Format offen": "Format open",
  "Grobe Schätzung — es fehlen eigene Rennen dieser Art oder die Route. Nach dem Rennen wird sie genauer.":
    "Rough estimate — races of your own of this kind, or the route, are missing. After the race it gets more accurate.",
  "Geschätzt aus {0} deiner Rennen dieser Art. Nicht dabei? Die Alternative daneben hält die Woche genauso.":
    "Estimated from {0} of your races of this kind. Not racing? The alternative next to it keeps the week just as well.",
  "Aufwärmen": "Warm-up",
  "Ansicht": "View",
  "Plan": "Plan",
  "Verlauf": "Progress",
  "Unbekannter Fehler": "Unknown error",
  "Erneut versuchen": "Try again",
  "Einen Moment…": "One moment…",
  "Schwelle 4 × 6′": "Threshold 4 × 6′",
  "Sweetspot 2 × 10′ · Kurzfassung": "Sweetspot 2 × 10′ · short version",
  "Beispiel: so sieht ein Tag in Etmal aus":
    "Example: this is what a day in Etmal looks like",
  "Heute · Beispiel": "Today · example",
  "Qualitätstag": "Quality day",
  "oder": "or",
  "Derselbe Reiz, egal welche du nimmst.": "The same stimulus, whichever you take.",
  "Der heutige Tag: jede Sportart zur Wahl, darunter die Einheit mit Pace und den Minuten jedes Blocks":
    "Today: each sport to choose from, below it the session with its pace and the minutes of every block",
  "Eine Radeinheit mit drei Intervallen über den Zielkorridoren, je Intervall die gehaltene Prozentzahl":
    "A ride with three intervals over the target corridors, with the percentage held for each interval",
  "Der Leistungsstand: geschätzte FTP und Halbmarathonzeit, je mit dem Trend zum Ziel":
    "Where you stand: estimated FTP and half-marathon time, each with the trend towards the goal",
  "Anmelden": "Sign in",
  "Ein Klick über intervals.icu. Kein neues Passwort, keine API-Schlüssel zum Kopieren.":
    "One click via intervals.icu. No new password, no API keys to copy.",
  "Einrichten": "Set up",
  "Sportarten wählen, dazu wie oft und wie lange du realistisch trainierst. Ein Ziel ist optional: Wettkampf, FTP oder einfach fit bleiben.":
    "Choose your sports, and how often and how long you realistically train. A goal is optional: a race, FTP or simply staying fit.",
  "Loslegen": "Go",
  "Jeden Morgen stehen die nächsten drei Tage bereit. Einheit wählen, per Klick auf Uhr, Radcomputer oder Rolle.":
    "Every morning the next three days are ready. Choose a session, send it to watch, bike computer or trainer with one click.",
  "Zugriff wurde abgelehnt. Ohne Freigabe kann der Plan deine Daten nicht lesen.":
    "Access was denied. Without permission the plan cannot read your data.",
  "Ohne Einwilligung in die Verarbeitung deiner Gesundheitsdaten ist keine Anmeldung möglich.":
    "Without consent to the processing of your health data no sign-in is possible.",
  "Deine Anmeldung ist abgelaufen. Bitte melde dich neu an.":
    "Your sign-in has expired. Please sign in again.",
  "Die Anmeldung ist fehlgeschlagen. Bitte noch einmal versuchen.":
    "The sign-in failed. Please try again.",
  "Das hat nicht geklappt.": "That did not work.",
  "Fast geschafft.": "Almost there.",
  "Wir haben dir eine Mail geschickt — erst mit dem Klick darin stehst du auf der Liste.":
    "We have sent you an email — only the click in it puts you on the list.",
  "Sag mir Bescheid, wenn Etmal offen ist": "Tell me when Etmal opens",
  "Der Trainingsplan für Wochen mit wenig Zeit.": "The training plan for weeks with little time.",
  "Jede Einheit gibt es auch als Kurzfassung, die den Trainingsreiz hält. Fällt ein Tag aus, rechnet Etmal am nächsten Morgen mit dem, was wirklich passiert ist.":
    "Every session also comes as a short version that keeps the training stimulus. If a day falls through, Etmal works the next morning with what really happened.",
  "Der Trainingsplan, bei dem du jeden Tag wählst.":
    "The training plan that lets you choose every day.",
  "Etmal liest deine Einheiten und Erholungswerte aus intervals.icu und schlägt jeden Morgen eine Einheit für jede deiner Sportarten vor: Rad, Laufen, Schwimmen, jeweils komplett und als Kurzfassung.":
    "Etmal reads your sessions and recovery values from intervals.icu and proposes one session for each of your sports every morning: bike, run, swim, each complete and as a short version.",
  "Wahl statt Plan": "Choice instead of a plan",
  "Auf die Warteliste": "Join the waitlist",
  "Etmal, zur Startseite": "Etmal, to the home page",
  "Plan, Soll-Ist und Verlauf in einer App": "Plan, planned versus actual and progress in one app",
  "Etmal zeigt, was heute dran ist, wie die Einheit lief und ob die Wochen dich weiterbringen.":
    "Etmal shows what is due today, how the session went and whether the weeks are taking you forward.",
  "Jeden Morgen neu geplant": "Planned afresh every morning",
  "Jede deiner Sportarten als Wahl, komplett oder kurz, mit Watt oder Pace und den Minuten jedes Blocks.":
    "Each of your sports as a choice, complete or short, with watts or pace and the minutes of every block.",
  "Soll und Ist, Intervall für Intervall": "Planned and actual, interval by interval",
  "Nach der Einheit siehst du, ob du im Ziel warst, und teilst den Vergleich als Bild.":
    "After the session you see whether you hit the target, and share the comparison as a picture.",
  "Wo du stehst":
    "Where you stand",
  "Geschätzte FTP und Wettkampfzeit, mit dem Trend der letzten Wochen zum Ziel.":
    "Estimated FTP and race time, with the trend of the last weeks towards the goal.",
  "Eine Einheit pro Sportart, derselbe Trainingsreiz":
    "One session per sport, the same training stimulus",
  "Zeit ist der eigentliche Engpass. Welche Sportart und welche Länge du wählst, ändert den Weg, nicht den Plan. Dafür rechnet Etmal jeden Morgen mit diesen Werten:":
    "Time is the real bottleneck. Which sport and which length you choose changes the way, not the plan. For that, Etmal works with these values every morning:",
  "Fitness, Ermüdung und Form": "Fitness, fatigue and form",
  "Aus all deinen Einheiten, Rad, Laufen und Schwimmen.":
    "From all your sessions: bike, run and swim.",
  "HRV, Ruhepuls und Schlaf": "HRV, resting heart rate and sleep",
  "Im Vergleich zu deiner eigenen Baseline der letzten 30 Tage.":
    "Against your own baseline of the last 30 days.",
  "48 Stunden Abstand": "48 hours apart",
  "Mindestens so viel Zeit liegt zwischen zwei harten Einheiten.":
    "At least that much time lies between two hard sessions.",
  "Periodisierung auf dein Ziel": "Periodisation towards your goal",
  "Auf dein Zieldatum, sonst in Blöcken; jede vierte Woche ist leichter.":
    "Towards your goal date, otherwise in blocks; every fourth week is easier.",
  "Dein Zeitbudget": "Your time budget",
  "Keine 90-Minuten-Einheit, wenn du 45 Minuten hast.":
    "No 90-minute session when you have 45 minutes.",
  "Watt, Pace und 100 m": "Watts, pace and 100 m",
  "Vorgaben fürs Rad in Watt, mit Wattmesser oder Smart-Trainer; fürs Laufen als Pace, fürs Schwimmen pro 100 m.":
    "Bike targets in watts, with a power meter or smart trainer; running as pace, swimming per 100 m.",
  "In drei Schritten zum ersten Plan": "Three steps to your first plan",
  "Deine Daten und was Etmal damit darf": "Your data and what Etmal may do with it",
  "Die Anmeldung läuft über intervals.icu. Etmal fragt vier Berechtigungen an, nicht mehr. Trainings- und Gesundheitsdaten holt Etmal bei jedem Aufruf frisch und speichert sie nicht.":
    "You sign in through intervals.icu. Etmal asks for four permissions, no more. Etmal fetches training and health data fresh on every visit and does not store them.",
  "Kein Zugriff auf dein Passwort, und Etmal löscht nichts. Du kannst die Freigabe jederzeit in deinen intervals.icu-Einstellungen widerrufen.":
    "No access to your password, and Etmal deletes nothing. You can revoke access at any time in your intervals.icu settings.",
  "Aktivitäten lesen": "Read activities",
  "Deine Einheiten, um Fitness und Ermüdung zu berechnen.":
    "Your sessions, to calculate fitness and fatigue.",
  "Erholungswerte lesen": "Read recovery values",
  "HRV, Ruhepuls und Schlaf für deine Tagesform.":
    "HRV, resting heart rate and sleep for how you are today.",
  "Einheiten in deinen Kalender schreiben": "Write sessions to your calendar",
  "Damit die gewählte Einheit auf Uhr, Radcomputer oder Rolle landet.":
    "So the chosen session reaches your watch, bike computer or trainer.",
  "Einstellungen ändern": "Change settings",
  "Schwellen und Geräte liest Etmal; ändern tut es sie nur, wenn du es anklickst.":
    "Etmal reads thresholds and devices; it changes them only when you click to.",
  "Etmal ist in der Beta kostenlos.": "Etmal is free during the beta.",
  "Trag dich ein, dann bekommst du eine Mail, sobald Etmal für alle offen ist.":
    "Sign up and you will get an email as soon as Etmal is open to everyone.",
  "Melde dich mit intervals.icu an und richte deine Sportarten ein.":
    "Sign in with intervals.icu and set up your sports.",
  "Rechtliches": "Legal",
  "deine@mail.de": "you@mail.com",
  "Eintragen": "Enter",
  "Website": "Website",
  "Eine Mail zum Start, sonst nichts. Du bestätigst per Link, abmelden geht jederzeit. Mehr in der":
    "One email at launch, nothing else. You confirm by link, and can unsubscribe at any time. More in the",
  "Datenschutzerklärung": "privacy policy",
  "Ich willige ein, dass meine Trainings- und Gesundheitsdaten aus intervals.icu — Herzfrequenz, Herzratenvariabilität, Ruhepuls und Schlaf — zur Berechnung meines Trainingsplans verarbeitet werden (Art. 9 Abs. 2 lit. a DSGVO). Widerruf jederzeit möglich. Näheres in der":
    "I consent to my training and health data from intervals.icu — heart rate, heart-rate variability, resting heart rate and sleep — being processed to calculate my training plan (Art. 9(2)(a) GDPR). Consent can be withdrawn at any time. Details in the",
  "Mit intervals.icu anmelden": "Sign in with intervals.icu",
  "Kostenlos in der Beta. Du brauchst ein intervals.icu-Konto, fürs Rad einen Wattmesser.":
    "Free during the beta. You need an intervals.icu account, and a power meter for the bike.",
  "Etmal": "Etmal",
  "Bestätigt.": "Confirmed.",
  "Du stehst auf der Liste und hörst von uns, sobald Etmal offen ist.":
    "You are on the list and will hear from us as soon as Etmal opens.",
  "Datenschutz": "Privacy",
  "Impressum": "Imprint",
  "Kein konkretes Ziel – fit bleiben": "No specific goal – stay fit",
  "Wettkampf – eine Zielzeit": "Race – a target time",
  "FTP steigern": "Raise FTP",
  "Bitte die markierten Felder prüfen.": "Please check the marked fields.",
  "Wähl mindestens eine Sportart.": "Choose at least one sport.",
  "Speichern fehlgeschlagen": "Saving failed",
  "Kurz einrichten": "Quick setup",
  "Zwei Minuten. Alles lässt sich später ändern.": "Two minutes. Everything can be changed later.",
  "Was trainierst du": "What do you train",
  "Der Plan zeigt für jeden Tag zu jeder gewählten Sportart eine Einheit — du nimmst die, für die du Zeit hast. FTP, Laufpace und CSS holt er, wenn möglich, aus deinen intervals.icu-Einstellungen.":
    "For every day the plan shows one session for each sport chosen — you take the one you have time for. Where possible it fetches FTP, run pace and CSS from your intervals.icu settings.",
  "Gewicht (kg)": "Weight (kg)",
  "Krafttraining mit": "Strength training with",
  "Was willst du erreichen": "What do you want to achieve",
  "Der Plan wechselt Grundlage und Aufbau in Vier-Wochen-Blöcken und setzt ab und zu eine Standortbestimmung. Ein Ziel kannst du jederzeit in den Einstellungen anlegen.":
    "The plan alternates base and build in four-week blocks and schedules a threshold test now and then. You can add a goal in the settings at any time.",
  "Wie viel Zeit hast du": "How much time do you have",
  "Das Minimum ist dein Vorsatz — der Plan sagt dir, wenn du drunter liegst. Das Maximum steuert, wie viele harte Einheiten pro Woche eingeplant werden.":
    "The minimum is your resolution — the plan tells you when you fall below it. The maximum controls how many hard sessions are scheduled per week.",
  "Einheiten / Woche mindestens": "Sessions / week at least",
  "Einheiten / Woche höchstens": "Sessions / week at most",
  "Minuten — schaffe ich immer": "Minutes — I always manage",
  "Minuten — normalerweise": "Minutes — normally",
  "Minuten — wenn viel Zeit ist": "Minutes — when there is plenty of time",
  "Plan erstellen": "Create plan",
  "Anmeldung fehlgeschlagen": "Sign-in failed",
  "Ein Trainingsplaner, der die nächsten drei Tage aus dem plant, was wirklich trainiert wurde. Die Demo zeigt ihn an einer erfundenen Athletin mit einem Jahr Beispieldaten. Was du änderst, siehst nur du, und nach zwei Stunden ist es wieder vergessen.":
    "A training planner that plans the next three days from what was really trained. The demo shows it on an invented athlete with a year of sample data. What you change only you see, and after two hours it is forgotten again.",
  "Angemeldet bleibst du 30 Tage. Jeder Besuch verlängert das wieder — nach einem Monat ohne Nutzung fragt der Coach erneut.":
    "You stay signed in for 30 days. Every visit extends that — after a month without use the coach asks again.",
  "Passwort": "Password",
  "Demo öffnen": "Open demo",
  "Demo-Passwort": "Demo password",
  "Wie geplant": "As planned",
  "Hart": "Hard",
  "Lade Daten von intervals.icu…": "Loading data from intervals.icu…",
  "Wie soll heute werden?": "How should today be?",
  "Stand:": "As of:",
  "Angemeldet als": "Signed in as",
  "Einwilligung": "Consent",
  "Rechtliches und Konto": "Legal and account",
  "Abmelden": "Sign out",
  "30 Tage": "30 days",
  "90 Tage": "90 days",
  "180 Tage": "180 days",
  "1 Jahr": "1 year",
  "Stufe nicht gespeichert": "Level not saved",
  "Lade Verlauf von intervals.icu…": "Loading progress from intervals.icu…",
  "Zeitraum": "Period",
  "Noch am Anfang": "Early days",
  "Nach etwa zwei Wochen Training siehst du hier, wie sich deine Fitness entwickelt, wie viel du pro Woche trainierst und auf welcher Stufe du je Trainingsart stehst. Bis dahin reicht der Plan: einfach die Einheit des Tages machen.":
    "After about two weeks of training you will see here how your fitness develops, how much you train per week and which level you are on for each kind of training. Until then the plan is enough: just do the session of the day.",
  "Erreicht": "Achieved",
  "Tage": "days",
  "Einheiten": "Sessions",
  "Stunden": "Hours",
  "Load gesamt": "Total load",
  "Tage trainiert": "Days trained",
  "Längste Pause": "Longest break",
  "Ø pro Woche": "Avg per week",
  "Fehler": "Error",
  "Pause beenden": "End break",
  "Längere Pause": "Longer break",
  "Grund": "Reason",
  "Trägt ein…": "Entering…",
  "Abbrechen": "Cancel",
  "Solange sie läuft, plant der Coach nichts Hartes und rechnet die Woche nicht als verpasst. Danach kommt die Intensität schrittweise zurück, nicht auf einen Schlag.":
    "While it runs the coach plans nothing hard and does not count the week as missed. Afterwards intensity comes back step by step, not all at once.",
  "Deine Aktivitäten kommen bei diesem Plan nicht an":
    "Your activities are not reaching this plan",
  "von": "of",
  "Einheiten der letzten 180 Tage stammen aus Strava. Strava untersagt intervals.icu, diese Daten über die API weiterzugeben — sie kommen hier als leere Hülle an, ohne Sportart und ohne Trainingsbelastung. Deshalb stehen Fitness, Ermüdung und Form auf 0, obwohl in intervals.icu selbst alles korrekt steht.":
    "sessions of the last 180 days come from Strava. Strava forbids intervals.icu to pass this data on through the API — it arrives here as an empty shell, without sport and without training load. That is why fitness, fatigue and form stand at 0, although everything is correct in intervals.icu itself.",
  "So behebst du es:": "How to fix it:",
  "verbinde deine Uhr direkt mit intervals.icu, statt den Umweg über Strava zu nehmen — in den":
    "connect your watch directly to intervals.icu instead of taking the detour via Strava — in the",
  "intervals.icu-Einstellungen": "intervals.icu settings",
  "unter Garmin Connect, Wahoo, Polar oder Suunto. Direkt importierte Aktivitäten unterliegen der Sperre nicht. Deine Strava-Verbindung kannst du daneben bestehen lassen.":
    "under Garmin Connect, Wahoo, Polar or Suunto. Directly imported activities are not subject to the block. You can keep your Strava connection alongside.",
  "Keine Trainingsbelastung in deinen Einheiten": "No training load in your sessions",
  "Heute": "Today",
  "Morgen": "Tomorrow",
  "Kein Vorschlag": "No proposal",
  "Ausblick: so sieht der Tag aus, wenn bis dahin alles wie geplant läuft. Was du vorher trainierst oder auslässt, verschiebt ihn.":
    "Outlook: this is what the day looks like if everything goes as planned until then. What you train or skip before shifts it.",
  "Hintergrund": "Background",
  "Einheit wählen": "Choose session",
  "min": "min",
  "TSS": "TSS",
  "empfohlen": "recommended",
  "Heute ist Pause.": "Today is a rest day.",
  "Tippe eine Sportart an, wenn du trotzdem los willst.": "Tap a sport if you want to go anyway.",
  "Löschen fehlgeschlagen": "Deleting failed",
  "Konto": "Account",
  "Gelöscht werden dein Zugangs-Token, deine Ziele und Einstellungen sowie das Protokoll deiner Krafteinheiten, und Etmal gibt die Freigabe bei intervals.icu zurück. Deine Daten bei intervals.icu bleiben unberührt — auch bereits in den Kalender geschriebene Einheiten. Das lässt sich nicht rückgängig machen.":
    "Deleted are your access token, your goals and settings and the log of your strength sessions, and Etmal returns its permission at intervals.icu. Your data at intervals.icu stays untouched — including sessions already written to the calendar. This cannot be undone.",
  "Löscht…": "Deleting…",
  "Endgültig löschen": "Delete for good",
  "Löscht alles, was diese App über dich gespeichert hat, und widerruft damit deine Einwilligung. Ohne Löschung geschieht das automatisch zwölf Monate nach deinem letzten Besuch.":
    "Deletes everything this app has stored about you, and thereby withdraws your consent. Without deletion this happens automatically twelve months after your last visit.",
  "Konto und Daten löschen": "Delete account and data",
  "Erfundene Athletin, erfundene Einheiten. Deine Änderungen verfallen nach zwei Stunden.":
    "Invented athlete, invented sessions. Your changes expire after two hours.",
  "Demo mit Beispieldaten": "Demo with sample data",
  "nur Kalender": "calendar only",
  "Übertragen an, pro Sportart": "Send to, per sport",
  "✓ Erledigt": "✓ Done",
  "min ·": "min ·",
  "~{0} TSS geschätzt": "~{0} TSS estimated",
  "· {0} % Übereinstimmung": "· {0} % compliance",
  "· {0} von {1} Sätzen erkannt": "· {0} of {1} sets found",
  "Die Vorschläge unten stehen so, wie sie heute vor der Einheit geplant waren. Was du trainiert hast, zählt ab morgen.":
    "The proposals below stand as they were planned today before the session. What you trained counts from tomorrow.",
  "Die Ansicht konnte nicht aufgebaut werden": "The view could not be built",
  "Neu laden hilft meistens. Bleibt es dabei, hilft der genaue Text oben beim Finden der Ursache.":
    "Reloading usually helps. If it stays, the exact text above helps to find the cause.",
  "Neu laden": "Reload",
  "Steht jetzt in der Beschreibung auf Strava.": "Now in the description on Strava.",
  "Auf Strava nicht gefunden — ist die Einheit dort schon hochgeladen?":
    "Not found on Strava — has the session been uploaded there yet?",
  "Strava hat gerade nicht geantwortet. Später noch einmal versuchen.":
    "Strava did not answer just now. Try again later.",
  "Bild teilen": "Share image",
  "Auf Strava erneuern": "Renew on Strava",
  "Auf Strava ergänzen": "Add on Strava",
  "Auf Strava ✓": "On Strava ✓",
  "Bild ließ sich nicht erzeugen.": "The image could not be created.",
  "im Ziel": "on target",
  "zu hart": "too hard",
  "zu leicht": "too easy",
  "nicht eindeutig": "unclear",
  "nicht gefunden": "not found",
  "Ohne Watt und Puls aufgezeichnet. Belastung und Sätze sind aus Tempo und Höhenprofil geschätzt":
    "Recorded without power and heart rate. Load and sets are estimated from speed and elevation profile",
  "Sätzen erkannt": "sets found",
  "Satz": "Set",
  "ab": "from",
  "(Ziel": "(target",
  "Wind und Sitzposition sind unbekannt: bei Wind können die Watt um ein Drittel daneben liegen, die Lage der Sätze kaum.":
    "Wind and riding position are unknown: with wind the watts can be off by a third, the position of the sets hardly at all.",
  "{0} Intervalle geplant, {1} im Zielbereich": "{0} intervals planned, {1} in the target range",
  "Intervall {0}: {1}, {2} von {3}{4}": "Interval {0}: {1}, {2} of {3}{4}",
  "nicht {0}": "not {0}",
  ", mit Unterbrechung": ", with an interruption",
  ", abgebrochen": ", abandoned",
  "Soll-Ist-Vergleich gerade nicht verfügbar.": "Planned vs. actual is not available right now.",
  "Soll-Ist-Vergleich wird geladen…": "Loading planned vs. actual…",
  "Ziel {0}–{1} %": "Target {0}–{1} %",
  "Soll und Ist: {0}": "Planned and actual: {0}",
  "Im Zielbereich": "In the target range",
  "Inter­vall­zeit": "Interval time",
  "Dauer": "Duration",
  "Belastung": "Load",
  "Zielkorridor": "Target corridor",
  "Zeit im Korridor": "Time in corridor",
  "-s-Mittel": " s average",
  "Puls": "Heart rate",
  "Puls geschätzt": "Heart rate estimated",
  "daneben": "off target",
  "Intervall für Intervall": "Interval by interval",
  "{0} über {1} Minuten": "{0} over {1} minutes",
  ", {0} von {1} Intervallen im Zielbereich": ", {0} of {1} intervals in the target range",
  "Tippen oder darüberfahren für Werte": "Tap or hover for values",
  "Fitness und Ermüdung": "Fitness and fatigue",
  "Fitness heute {0}, Höchstwert {1} am {2}.": "Fitness today {0}, peak {1} on {2}.",
  "Fitness sinkt": "Fitness is falling",
  "Fitness flacht ab": "Fitness is levelling off",
  "Bei der Last der letzten vier Wochen ({0} h pro Woche) sinkt deine Fitness Richtung {1}.":
    "At the load of the last four weeks ({0} h a week) your fitness is falling towards {1}.",
  "Bei der Last der letzten vier Wochen ({0} h pro Woche) pendelt sich deine Fitness bei etwa {1} ein — ohne mehr Training ist keine weitere Verbesserung zu erwarten.":
    "At the load of the last four weeks ({0} h a week) your fitness settles at about {1} — without more training, expect no further improvement.",
  "Die nächsten vier Wochen bringen nur noch +{0}.": "The next four weeks bring only +{0} more.",
  "Etwa {0} min lockeres Training mehr pro Woche heben das Niveau auf {1} — mehr Umfang, nicht mehr Härte.":
    "About {0} min more easy training a week lifts the level to {1} — more volume, not more intensity.",
  "Dein Zeitbudget (bis {0} h pro Woche) reicht dafür nicht: In den Einstellungen mehr oder längere Einheiten freigeben.":
    "Your time budget (up to {0} h a week) does not cover that: allow more or longer sessions in the settings.",
  "Dein Zeitbudget (bis {0} h pro Woche) lässt das zu: eine Einheit mehr, oder an freien Tagen mit dem Regler „Zeit“ verlängern.":
    "Your time budget (up to {0} h a week) allows it: one more session, or lengthen sessions on free days with the “Time” slider.",
  "Ermüdung heute {0}. Form {1} {2}.": "Fatigue today {0}. Form {1} {2}.",
  "Fitness": "Fitness",
  "Ermüdung": "Fatigue",
  "Form": "Form",
  "· Bestwert": "· best",
  "Teilweise abgeleitet aus Daten von Garmin-Geräten: {0}":
    "Partly derived from data from Garmin devices: {0}",
  "Teilweise abgeleitet aus Daten von Garmin-Geräten":
    "Partly derived from data from Garmin devices",
  "Bezeichnung": "Name",
  "wird aus den Werten gebildet": "is formed from the values",
  "FTP-Ziel (W)": "FTP goal (W)",
  "· jetzt {0} W": "· now {0} W",
  "Sportart": "Sport",
  "Distanz (": "Distance (",
  "aktuelle Zeit": "current time",
  "aktuelle Zeit (optional)": "current time (optional)",
  "38:00 oder 1:45:00": "38:00 or 1:45:00",
  "geschätzt {0}": "estimated {0}",
  "Zielzeit": "Target time",
  "36:00 oder 1:39:00": "36:00 or 1:39:00",
  "bis wann (optional)": "by when (optional)",
  "Priorität": "Priority",
  "A – Hauptziel": "A – main goal",
  "B – Nebenziel": "B – secondary goal",
  "Ziel entfernen": "Remove goal",
  "nicht realistisch": "not realistic",
  "ohne Zieldatum": "no target date",
  "Ziele": "Goals",
  "Kein konkretes Ziel – fit bleiben. Der Plan wechselt Grundlage und Aufbau in Vier-Wochen-Blöcken; ein Ziel legst du in den Einstellungen an.":
    "No specific goal – stay fit. The plan alternates base and build in four-week blocks; you add a goal in the settings.",
  "Das hat nicht geklappt. Bitte versuch es noch einmal.": "That did not work. Please try again.",
  "Der Schnitt der Einheit wird {0} statt {1} bpm.":
    "The session average becomes {0} instead of {1} bpm.",
  "Puls in intervals.icu korrigiert.": "Heart rate corrected in intervals.icu.",
  "Ein Vermerk an der Aktivität sagt, was geändert wurde.":
    "A note on the activity says what was changed.",
  "Der Vermerk an der Aktivität ließ sich nicht anlegen.":
    "The note on the activity could not be created.",
  "Puls in intervals.icu korrigieren": "Correct heart rate in intervals.icu",
  "Überschreibt in intervals.icu den Puls der":
    "Overwrites, in intervals.icu, the heart rate of the",
  "gestörten Minuten mit der Schätzung; der Rest der Aufzeichnung, Leistung und Tempo bleiben, wie sie sind.":
    "disturbed minutes with the estimate; the rest of the recording, power and pace stay as they are.",
  "In der App lässt sich das nicht rückgängig machen.": "This cannot be undone in the app.",
  "Überschreiben": "Overwrite",
  "In intervals.icu korrigieren": "Correct in intervals.icu",
  "geplant und absolviert": "planned and done",
  "anders trainiert als geplant": "trained differently than planned",
  "geplant, nicht absolviert": "planned, not done",
  "heute, noch offen": "today, still open",
  "spontan trainiert": "trained spontaneously",
  "geplant: {0}": "planned: {0}",
  "nichts geplant": "nothing planned",
  "~{0} TSS, aus Tempo geschätzt": "~{0} TSS, estimated from speed",
  "kein Training": "no training",
  "Letzte 7 Tage": "Last 7 days",
  "Legende": "Legend",
  "Zahl: Belastung (TSS), ~ geschätzt": "Number: load (TSS), ~ estimated",
  "Zuletzt geplant:": "Last planned:",
  "am": "on",
  "absolviert": "done",
  "({0} % Übereinstimmung)": "({0} % compliance)",
  "stattdessen": "instead",
  "nicht absolviert": "not done",
  "Sprache": "Language",
  "{0} · oberste Stufe": "{0} · top level",
  "{0} · selbst gewählt, erreicht ist Stufe {1}": "{0} · chosen by you, level {1} is reached",
  "Stufen": "Levels",
  "gesteigert": "raised",
  "Stufe {0} von {1} angeboten": "Level {0} of {1} offered",
  "Stufe für {0} wählen": "Choose level for {0}",
  "Stufe folgt den gelaufenen und gefahrenen Intervallen":
    "Level follows the intervals run and ridden",
  "Auto": "Auto",
  "Stufe": "Level",
  "speichert…": "saving…",
  "Die nächste Stufe wird frei, sobald du in einer Einheit jedes Intervall voll und mindestens im Zielbereich fährst. Zu hart gefahren hebt die Schwelle, nicht die Stufe. Auf der obersten steigern sich die Einheiten über die Schwellenwerte. Du kannst die Stufe auch selbst wählen — nach oben wie nach unten; mit „Auto“ entscheiden wieder die Intervalle.":
    "The next level opens as soon as you ride every interval of a session in full and at least in the target range. Riding too hard raises the threshold, not the level. On the top level the sessions grow through the thresholds. You can also choose the level yourself — up as well as down; with “Auto” the intervals decide again.",
  "(heute)": "(today)",
  "(gestern)": "(yesterday)",
  "(vor {0} Tagen)": "({0} days ago)",
  "Kennzahlen": "Metrics",
  "Rampe / Woche": "Ramp / week",
  "Load 7 Tage": "Load 7 days",
  "Hart diese Woche": "Hard this week",
  "letzte harte": "last hard",
  "vor {0} T.": "{0} d ago",
  "Zuletzt gesehen:": "Last seen:",
  "mit Belastung von": "with load out of",
  "Einträgen (180 Tage)": "entries (180 days)",
  "Keine Einheiten in den letzten 180 Tagen gefunden.": "No sessions found in the last 180 days.",
  "Zeit": "Time",
  "wie immer": "as usual",
  "Kern ab": "Core from",
  "Saison": "Season",
  "{0} Wochen bis zum Ziel": "{0} weeks to the goal",
  "{0} Wochen voraus": "{0} weeks ahead",
  "Phasen der kommenden Wochen": "Phases of the coming weeks",
  "Woche ab {0} — {1}{2}": "Week from {0} — {1}{2}",
  ", Zielwoche": ", goal week",
  "aktuelle Woche": "current week",
  "Zielwoche ab": "Goal week from",
  "bis": "to",
  "Route noch offen": "Route still open",
  "Runde": "lap",
  "Runden": "laps",
  "grobe Schätzung": "rough estimate",
  "geschätzt aus {0} Rennen": "estimated from {0} races",
  "★ empfohlen": "★ recommended",
  "Dauer wählen": "Choose duration",
  "Schritte im Detail": "Steps in detail",
  "Warum diese Einheit": "Why this session",
  ". Intervalle und Zielwerte bleiben unverändert — die zusätzliche Zeit ist lockere Grundlage, kein zweiter Reiz.":
    ". Intervals and targets stay unchanged — the extra time is easy endurance, not a second stimulus.",
  ". Intervalllänge und Zielwerte bleiben unverändert — nur das Volumen sinkt. Fehlen dabei Intervalle, zählt sie nicht für die nächste Stufe.":
    ". Interval length and targets stay unchanged — only the volume drops. If intervals are missing in it, it does not count towards the next level.",
  "✓ Diese Fassung ist im Kalender": "✓ This version is in the calendar",
  "→ Kalender + {0}": "→ Calendar + {0}",
  "→ Kalender": "→ Calendar",
  "Wird an den Kalender gesendet…": "Sending to the calendar…",
  "Diese Fassung ist jetzt im Kalender.": "This version is now in the calendar.",
  "Min. — schaffe ich immer": "Min — I always manage",
  "Min. — normalerweise": "Min — normally",
  "Min. — wenn viel Zeit ist": "Min — when there is plenty of time",
  "Einstellungen": "Settings",
  "Schließen": "Close",
  "Einheiten / Woche (mindestens)": "Sessions / week (at least)",
  "Einheiten / Woche (höchstens)": "Sessions / week (at most)",
  "Planstart": "Plan start",
  "Kein konkretes Ziel – fit bleiben.": "No specific goal – stay fit.",
  "Wettkampfziel hinzufügen": "Add race goal",
  "FTP-Ziel hinzufügen": "Add FTP goal",
  "Speichern": "Save",
  "Schwellen von intervals.icu holen": "Fetch thresholds from intervals.icu",
  "Schwellenpace": "Threshold pace",
  "min/100 m": "min/100 m",
  "FTP in Watt, z. B. 250": "FTP in watts, e.g. 250",
  "Pace als m:ss pro km, z. B. 4:30": "Pace as m:ss per km, e.g. 4:30",
  "CSS als m:ss pro 100 m, z. B. 1:50": "CSS as m:ss per 100 m, e.g. 1:50",
  "Lädt…": "Loading…",
  "Aktualisieren": "Refresh",
  "Noch offen": "Still open",
  "bisher nicht": "not yet",
  "seit {0} Tagen": "for {0} days",
  "Lange Einheit steht.": "Long session is done.",
  "Strava ist verbunden.": "Strava is connected.",
  "Auf Strava abgebrochen — nichts verbunden.": "Cancelled on Strava — nothing connected.",
  "Ohne das Recht, Aktivitäten zu bearbeiten, kann die App auf Strava nichts ergänzen. Beim Verbinden bitte alle Häkchen gesetzt lassen.":
    "Without the right to edit activities the app cannot add anything on Strava. Please leave all boxes ticked when connecting.",
  "Die Verbindung mit Strava ist fehlgeschlagen. Bitte noch einmal versuchen.":
    "Connecting to Strava failed. Please try again.",
  "Trennen fehlgeschlagen": "Disconnecting failed",
  "Strava": "Strava",
  "Verbunden als": "Connected as",
  ". Nach jeder erkannten Einheit steht der Soll-Ist-Vergleich in ihrer Beschreibung auf Strava; dein eigener Text bleibt stehen. Hochladen tut weiter dein Gerät.":
    ". After every recognised session the planned vs. actual comparison is in its description on Strava; your own text stays. Uploading is still done by your device.",
  "Strava trennen": "Disconnect Strava",
  "Schreibt nach jeder erkannten Einheit den Soll-Ist-Vergleich in die Beschreibung der Aktivität auf Strava. Bilder nimmt Strava von anderen Apps nicht an — dafür gibt es unter jeder Einheit „Bild teilen“.":
    "After every recognised session, writes the planned vs. actual comparison into the description of the activity on Strava. Strava does not accept images from other apps — for that there is “Share image” under every session.",
  "Connect with Strava": "Connect with Strava",
  "Compatible with Strava": "Compatible with Strava",
  "Einstieg": "Introduction",
  "Volles Programm": "Full programme",
  "Erhalt": "Maintenance",
  "Kraft": "Strength",
  "Erledigt — zählt für die Progression": "Done — counts towards progression",
  "(Erklärung)": "(explanation)",
  "Darstellung": "Appearance",
  "Einplanen fehlgeschlagen": "Scheduling failed",
  "Übernehmen fehlgeschlagen": "Adopting failed",
  "Deine Schwellenwerte stimmen nicht mehr": "Your thresholds are no longer right",
  "Sämtliche Watt- und Pace-Vorgaben werden aus diesen Werten berechnet — und intervals.icu rechnet Belastung und Übereinstimmung mit seinen eigenen. Übernehmen setzt beide Seiten auf denselben Wert.":
    "All watt and pace targets are calculated from these values — and intervals.icu calculates load and compliance with its own. Adopting sets both sides to the same value.",
  "✓ Im Kalender": "✓ In the calendar",
  "{0} einplanen": "Schedule {0}",
  "Übernimmt…": "Adopting…",
  "Übernehmen und synchronisieren": "Adopt and sync",
  "Trotzdem übernehmen": "Adopt anyway",
  "Wochenlast": "Weekly load",
  "Wochenlast der letzten {0} Wochen, Höchstwert {1} TSS, Durchschnitt {2} TSS":
    "Weekly load of the last {0} weeks, peak {1} TSS, average {2} TSS",
  "{0} — {1} TSS aus {2} Einheiten{3}": "{0} — {1} TSS from {2} sessions{3}",
  "(Woche läuft noch)": "(week still running)",
  "höchste Woche": "highest week",
  "laufende Woche, noch nicht vorbei": "current week, not over yet",
  "KW": "Wk",
  ", reduziert": ", reduced",
  "noch heute": "today left",
  "noch {0} Tage": "{0} days left",
  "{0} von {1} harten Einheiten": "{0} of {1} hard sessions",
  "{0} von {1} Einheiten{2}": "{0} of {1} sessions{2}",
  ", bis {0}": ", up to {0}",
  "− Nur die nächsten drei Tage": "− Only the next three days",
  "+ Ganze Woche zeigen": "+ Show the whole week",
  "Profil über {0} Minuten, {1} Abschnitte,": "Profile over {0} minutes, {1} segments,",
  "{0}, Spitze bei {1} Prozent der Schwelle.": "{0}, peak at {1} percent of threshold.",
  "keiner davon hart": "none of them hard",
  "{0} davon hart": "{0} of them hard",
  "Routenliste nicht erreichbar — Routen lassen sich gerade nicht eintragen.":
    "Route list unreachable — routes cannot be entered right now.",
  "Zwift Racing League": "Zwift Racing League",
  "ZRL-Termine im Trainingsplan berücksichtigen":
    "Take ZRL dates into account in the training plan",
  "Taper: Tag vor dem Rennen locker mit kurzen Antritten":
    "Taper: the day before the race easy with short efforts",
  "Eingeschaltet wird jeder Dienstag ein Renntag — ein Qualitätstag, die Alternative steht immer daneben, ob du fährst, entscheidest du am Tag selbst. Ohne Eintrag ist die Schätzung grob; Format und Route stehen bei WTRL oder Zwift Insider. Zwischen zwei Runden ausschalten.":
    "When switched on, every Tuesday becomes a race day — a quality day, the alternative always stands next to it, and whether you race you decide on the day. Without an entry the estimate is rough; format and route are listed at WTRL or Zwift Insider. Switch off between two rounds.",
  "Erstes Rennen": "First race",
  "Wochen": "weeks",
  "Termine anlegen": "Create dates",
  "Format": "Format",
  "wählen…": "choose…",
  "Route": "Route",
  "noch offen": "still open",
  "Rennen entfernen": "Remove race",
  "✓ Gespeichert": "✓ Saved",
  "Runde speichern": "Save round",
  "Keine Verbindung. Prüf dein Netz und versuch es noch einmal.":
    "No connection. Check your network and try again.",
  "intervals.icu oder Strava antwortet gerade nicht. Bitte versuch es gleich noch einmal.":
    "intervals.icu or Strava is not answering right now. Please try again in a moment.",
  "Da ist bei uns etwas schiefgelaufen. Bitte versuch es gleich noch einmal.":
    "Something went wrong on our side. Please try again in a moment.",
  "Du bist nicht mehr angemeldet. Bitte melde dich neu an.":
    "You are no longer signed in. Please sign in again.",
  "Gerade zu viele Anfragen. Bitte versuch es in ein paar Minuten noch einmal.":
    "Too many requests just now. Please try again in a few minutes.",
  "Zeit als mm:ss oder h:mm:ss, z. B. 38:30 oder 1:45:00":
    "Time as mm:ss or h:mm:ss, e.g. 38:30 or 1:45:00",
  "Bitte eine Zeit eintragen": "Please enter a time",
  "Fitness (CTL)": "Fitness (CTL)",
  "Deine durchschnittliche Trainingsbelastung der letzten etwa sechs Wochen.":
    "Your average training load of roughly the last six weeks.",
  "Steigt sie langsam, wirst du belastbarer.": "If it rises slowly, you can take more load.",
  "Ermüdung (ATL)": "Fatigue (ATL)",
  "Deine durchschnittliche Belastung der letzten etwa sieben Tage.":
    "Your average load of roughly the last seven days.",
  "Sie zeigt, wie viel frisches Training noch in den Beinen steckt.":
    "It shows how much fresh training is still in your legs.",
  "Form (TSB)": "Form (TSB)",
  "Fitness minus Ermüdung.": "Fitness minus fatigue.",
  "Im Plus bist du frisch, tief im Minus steigt das Risiko für Überlastung.":
    "In the plus you are fresh, deep in the minus the risk of overload rises.",
  "Rampe": "Ramp",
  "Wie stark deine Fitness in der letzten Woche gestiegen ist.":
    "How much your fitness rose in the last week.",
  "Mehr als etwa +6 pro Woche ist ein Warnsignal für Verletzungen.":
    "More than about +6 per week is a warning sign for injuries.",
  "TSS / Load": "TSS / load",
  "Die Belastung einer Einheit aus Dauer und Intensität; eine Stunde an der Schwelle sind etwa 100.":
    "The load of a session from duration and intensity; one hour at threshold is about 100.",
  "Daraus rechnet der Plan Fitness, Ermüdung und Form.":
    "From it the plan calculates fitness, fatigue and form.",
  "Die Leistung in Watt, die du etwa eine Stunde lang halten kannst.":
    "The power in watts you can hold for about an hour.",
  "Alle Wattvorgaben auf dem Rad sind Prozent davon.":
    "All watt targets on the bike are percentages of it.",
  "Das Lauftempo, das du etwa eine Stunde lang halten kannst.":
    "The running pace you can hold for about an hour.",
  "Alle Pace-Vorgaben beim Laufen richten sich danach.":
    "All pace targets in running are based on it.",
  "Critical Swim Speed: dein Schwellentempo im Wasser pro 100 m.":
    "Critical Swim Speed: your threshold pace in the water per 100 m.",
  "Alle Vorgaben beim Schwimmen richten sich danach.": "All targets in swimming are based on it.",
  "Die Schwankung zwischen deinen Herzschlägen, morgens in Ruhe gemessen.":
    "The variation between your heartbeats, measured at rest in the morning.",
  "Liegt sie deutlich unter deinem Normalwert, bist du noch nicht erholt.":
    "If it is clearly below your normal value, you are not recovered yet.",
  "Bitte ein gültiges Datum wählen": "Please choose a valid date",
  "Das Datum liegt in der Vergangenheit": "The date is in the past",
  "Ein FTP-Ziel braucht Rad mit FTP bei den Sportarten":
    "An FTP goal needs the bike with an FTP among the sports",
  "FTP-Ziel in Watt, z. B. 300": "FTP goal in watts, e.g. 300",
  "Bitte die Distanz in {0} eintragen": "Please enter the distance in {0}",
  "{0} {1} in {2}": "{0} {1} in {2}",
  "Geplant und ausgewertet mit Etmal · etmal.coach":
    "Planned and analysed with Etmal · etmal.coach",
  "IM ZIEL": "ON TARGET",
  "BELASTUNG": "LOAD",
  "DAUER": "DURATION",
  "Dieser Browser kann kein Bild zeichnen": "This browser cannot draw an image",
  "Bild konnte nicht erzeugt werden": "The image could not be created",
  "Hell": "Light",
  "Dunkel": "Dark",
  "aus intervals.icu übernommen": "taken from intervals.icu",
  "Schätzwert – bitte prüfen": "estimate – please check",
  "⚑ Rennen": "⚑ race",
  "↔ anders": "↔ different",
  "✕ nicht absolviert": "✕ not done",
  "+ spontan": "+ spontaneous",
  "{0}: Format fehlt": "{0}: format missing",
  "{0}: Route „{1}\" nicht gefunden": "{0}: route “{1}\" not found",
  "Der Demo-Betrieb läuft ohne Zugang zu echten Konten. Bitte entfernen: {0}.":
    "The demo runs without access to real accounts. Please remove: {0}.",
  "Nicht konfiguriert: DEMO_PASSWORD fehlt.": "Not configured: DEMO_PASSWORD is missing.",
  "DEMO_TODAY ist kein Datum der Form JJJJ-MM-TT: {0}.": "DEMO_TODAY is not a date of the form YYYY-MM-DD: {0}.",
  "Zu viele Fehlversuche. Bitte in 15 Minuten erneut versuchen.":
    "Too many failed attempts. Please try again in 15 minutes.",
  "Passwort falsch": "Wrong password",
  "Nicht angemeldet": "Not signed in",
  "Zu viele Anfragen auf einmal. Bitte eine Minute warten.":
    "Too many requests at once. Please wait a minute.",
  "Demo-Sitzung fehlt": "Demo session missing",
  "In der Demo nicht verfügbar": "Not available in the demo",
  "Anmeldung ist nicht konfiguriert": "Sign-in is not configured",
  "Die Anmeldung läuft über intervals.icu": "Sign-in runs through intervals.icu",
  "Nicht konfiguriert": "Not configured",
  "Die Warteliste ist noch nicht eingerichtet.": "The waitlist is not set up yet.",
  "Das sieht nicht nach einer E-Mail-Adresse aus.": "That does not look like an email address.",
  "Zu viele Versuche. Bitte in einer Stunde erneut.":
    "Too many attempts. Please try again in an hour.",
  "Das Eintragen hat gerade nicht geklappt. Bitte versuch es später noch einmal.":
    "Signing up did not work just now. Please try again later.",
  "Nicht konfiguriert. Entweder INTERVALS_CLIENT_ID, INTERVALS_CLIENT_SECRET und SESSION_SECRET":
    "Not configured. Either set INTERVALS_CLIENT_ID, INTERVALS_CLIENT_SECRET and SESSION_SECRET",
  "für den Mehrbenutzer-Betrieb setzen, oder INTERVALS_API_KEY, INTERVALS_ATHLETE_ID und APP_PASSWORD":
    "for multi-user mode, or INTERVALS_API_KEY, INTERVALS_ATHLETE_ID and APP_PASSWORD",
  "für den Einzelbetrieb.": "for single-user mode.",
  "Nur im Mehrbenutzer-Betrieb": "Multi-user mode only",
  "Token-Austausch fehlgeschlagen ({0})": "Token exchange failed ({0})",
  "Antwort enthielt kein access_token": "The answer contained no access_token",
  "Athletenprofil nicht lesbar ({0})": "Athlete profile not readable ({0})",
  "Athletenprofil ohne id": "Athlete profile without id",
  "Strava ist nicht eingerichtet": "Strava is not set up",
  "templateId und date (YYYY-MM-DD) fehlen": "templateId and date (YYYY-MM-DD) are missing",
  "Strava ist nicht verbunden": "Strava is not connected",
  "Strava hat abgelehnt ({0})": "Strava refused ({0})",
  "Strava-Anmeldung fehlgeschlagen ({0})": "Strava sign-in failed ({0})",
  "Strava hat kein vollständiges Token geschickt": "Strava sent no complete token",
  "Strava hat kein Athletenprofil geschickt": "Strava sent no athlete profile",
  "noch 1 Tag": "1 day left",
  "vor 1 Tag": "1 day ago",
  "vor {0} Tagen": "{0} days ago",
  "Pause nach harter Einheit — für die fehlende 1 Einheit bleiben noch {0} Tage":
    "Rest after a hard session — {0} days remain for the 1 session still missing",
  "Pause nach harter Einheit — für die fehlenden {0} Einheiten bleiben noch {1} Tage":
    "Rest after a hard session — {1} days remain for the {0} sessions still missing",
  "letzte {0} Tage": "last {0} days",
  "noch 1 Tag · bis": "1 day left · until",
  "noch {0} Tage · bis": "{0} days left · until",
  "Alle {0} Einheiten der letzten 180 Tage kommen ohne Trainingsbelastung an. intervals.icu berechnet diese nur, wenn eine Einheit Herzfrequenz- oder Leistungsdaten enthält. Ohne sie kann der Plan Fitness und Ermüdung nicht bestimmen.":
    "All {0} sessions of the last 180 days arrive without training load. intervals.icu only calculates it when a session contains heart-rate or power data. Without it the plan cannot determine fitness and fatigue.",
  "Nicht {0}: Intervall {1}.": "Not {0}: interval {1}.",
  "noch 1 Woche · bis {0}": "1 week left · until {0}",
  "noch {0} Wochen · bis {1}": "{0} weeks left · until {1}",
  "gefahren": "ridden",
  "gelaufen": "run",
  "geschwommen": "swum",
  "{0} eingetragen, {1} — heute nichts. {2}": "{0} entered, {1} — nothing today. {2}",
  "{0} eingetragen, {1} — höchstens locker, freiwillig. {2}": "{0} entered, {1} — easy at most, optional. {2}",
  "Ruhetag": "Rest day",
  "Sende…": "Sending…",
  "Speichert…": "Saving…",
  "Beendet…": "Ending…",
  "Schreibt…": "Writing…",
  "Trennt…": "Disconnecting…",
  "Zeichnet…": "Drawing…",
  "realistisch": "realistic",
  "ambitioniert": "ambitious",
  "{0} — Wettkampftag. Heute zählt nur das Rennen.": "{0} — race day. Today only the race counts.",
  "{0} — Wettkampftag.": "{0} — race day.",
  "Morgen {0} — heute locker mit kurzen Steigerungen, in keiner Sportart etwas Hartes":
    "{0} tomorrow — easy today with a few short strides, nothing hard in any sport",
  "In zwei Tagen {0} — ab jetzt keine harte Einheit mehr, auch nicht in der anderen Sportart":
    "{0} in two days — no more hard sessions from here, not in the other sport either",
  "{0}Zielzeit {1}, aus deiner Form geschätzt {2}. Den Anfang bewusst nicht schneller als die Zielpace angehen.":
    "{0}Target {1}, estimated from your form at {2}. Start no faster than target pace.",
  "Vorbelastung vor dem Wettkampf": "Openers before the race",
  "Kurz und locker, die Steigerungen nur so schnell wie das Renntempo. Danach sollen sich die Beine frisch anfühlen, nicht müde.":
    "Short and easy, the strides no faster than race pace. Afterwards the legs should feel fresh, not tired.",
  "Tapern: die Woche davor reduziert, in allen Sportarten": "Taper: the week before is reduced, in every sport",
  "Tapern: die zwei Tage davor locker, in allen Sportarten": "Taper: the two days before are easy, in every sport",
  "{0}{1} W in 4 Wochen": "{0}{1} W in 4 weeks",
  "Gleich wie vor 4 Wochen": "Same as 4 weeks ago",
  "{0} schneller als vor 4 Wochen": "{0} faster than 4 weeks ago",
  "{0} langsamer als vor 4 Wochen": "{0} slower than 4 weeks ago",
  "Ziel erreicht": "Goal reached",
  "Bei diesem Trend ungefähr am {0}": "At this trend around {0}",
  "Bei diesem Trend erst ungefähr am {0}": "At this trend not before around {0}",
  "Der Trend der letzten acht Wochen zeigt nicht zum Ziel": "The trend of the last eight weeks does not point to the goal",
  "Geschätzte FTP (eFTP) von intervals.icu": "Estimated FTP (eFTP) from intervals.icu",
  "Aus Tempo und Puls deiner Läufe der letzten sechs Wochen": "From pace and heart rate of your runs over the last six weeks",
  "Deine eingetragene FTP — für eine Schätzung fehlt die eFTP": "Your FTP as entered — there is no eFTP to estimate from",
  "Aus deiner eingetragenen Schwellenpace — für eine Schätzung fehlen Läufe mit Puls": "From your threshold pace as entered — there are no runs with heart rate to estimate from",
  "Noch kein Trend messbar. Mit typischem Fortschritt ungefähr am {0}": "No trend to measure yet. With typical progress around {0}",
  "Noch kein Trend messbar. Mit typischem Fortschritt erst ungefähr am {0}": "No trend to measure yet. With typical progress not before around {0}",
  "Noch kein Trend messbar. Mit typischem Fortschritt nicht in den nächsten zwei Jahren": "No trend to measure yet. With typical progress not within the next two years",
  "Gemessen in deinem Rennen am {0}": "Measured in your race on {0}",
  "Umgerechnet aus deinem Rennen am {0} ({1})": "Worked out from your race on {0} ({1})",
  "{0}: von {1} am {2} auf {3} heute.": "{0}: from {1} on {2} to {3} today.",
  "Ziel {0}": "Goal {0}",
  "bis {0}": "by {0}",
  "Leistungsstand": "Current level",
  "geschätzt, nicht getestet": "estimated, not tested",
  "im Rennen gemessen": "measured in a race",
  "teils gemessen, teils geschätzt": "partly measured, partly estimated",
  "Ein Test oder ein Rennen misst genauer als jede Schätzung.": "A test or a race measures more precisely than any estimate.",
  "+{0} W pro Woche": "+{0} W per week",
  "{0} s schneller pro Woche": "{0} s faster per week",
  "Ziel nicht gespeichert": "Goal not saved",
  "Realistisch mit deinem Trend ({0}):": "Realistic at your trend ({0}):",
  "Dein Trend zeigt gerade nicht nach oben. Mit typischem Fortschritt ({0}):": "Your trend is not rising right now. With typical progress ({0}):",
  "Noch kein Trend messbar. Mit typischem Fortschritt ({0}):": "No trend to measure yet. With typical progress ({0}):",
  "{0} bis {1}": "{0} by {1}",
  "Ziel anpassen, Datum bleibt": "Adjust the goal, keep the date",
  "Ziel bleibt, Datum verschieben": "Keep the goal, move the date",
  "als Zieldatum setzen": "set as goal date",
  "Unbekanntes Ziel: {0}": "Unknown goal: {0}",
  // Dashboard
  "Dashboard": "Dashboard",
  "Lade Fahrten von intervals.icu…": "Loading rides from intervals.icu…",
  "{0} Warnungen": "{0} warnings",
  "Trainings-Cockpit": "Training cockpit",
  "Radfahrten · {0} Wochen · intervals.icu": "Rides · {0} weeks · intervals.icu",
  "{0} Wo": "{0} wk",
  "Keine Warnung": "No warning",
  "Effekte an": "Effects on",
  "Ruhig": "Calm",
  "Load diese Woche · läuft": "Load this week · in progress",
  "Load diese Woche": "Load this week",
  "Erste Blockhälfte": "First half of block",
  "Basis aus {0} Fahrten": "Baseline from {0} rides",
  "Zweite Blockhälfte": "Second half of block",
  "Diese Fahrt, erste Hälfte": "This ride, first half",
  "Noch keine Fahrt mit ruhigem Block gelesen.": "No ride with a steady block read yet.",
  "Messreihen gelesen": "Streams read",
  "Dazu zählen Fahrten der {0} Tage vor dem Zeitraum. Sie dienen nur als Basis.": "This includes rides from the {0} days before the range. They only serve as baseline.",
  "{0} Fahrten aus Strava gibt intervals.icu nicht weiter. Sie fehlen in allen Zahlen.": "intervals.icu does not pass on {0} rides from Strava. They are missing from all numbers.",
  "Weiterlesen": "Continue reading",
  "Fahrt": "Ride",
  "Wo": "Where",
  "Ruhiger Block": "Steady block",
  "Status": "Status",
  "Wechselnd": "Variable",
  "Fahrtverlauf": "Ride trace",
  "Keine Fahrt gewählt": "No ride selected",
  "Puls bpm": "HR bpm",
  "Fahrtzeit": "Ride time",
  "Leistung W": "Power W",
  "Puls pro Watt": "HR per watt",
  "Minutenmittel": "Minute means",
  "Kein ruhiger Block": "No steady block",
  "Keine Leistungs- und Pulsdaten in dieser Fahrt.": "No power and heart-rate data in this ride.",
  "Lese Messreihe…": "Reading stream…",
  "Load je Woche über {0} Wochen, Linie: Mittel der vier Wochen davor": "Load per week over {0} weeks, line: mean of the four weeks before",
  "Diese Woche (läuft)": "This week (in progress)",
  "Diese Woche": "This week",
  "Load": "Load",
  "Mittel 4 Wo": "4-wk mean",
  "Fahrten": "Rides",
  "Effizienz": "Efficiency",
  "Arbeit kJ": "Work kJ",
  "Balken: Load je Woche. Linie: Mittel der 4 Wochen davor.": "Bars: load per week. Line: mean of the 4 weeks before.",
  "Befunde": "Findings",
  "Messreihen {0} von {1}": "Streams {0} of {1}",
  "Puls-Drift": "HR drift",
  "Puls über Basis": "HR above baseline",
  "Indoor": "Indoor",
  "Draußen": "Outdoor",
  "Warnung": "Warning",
  "Ohne Basis": "No baseline",
  "Kein Block": "No block",
  "Lädt": "Loading",
  "Nicht lesbar": "Unreadable",
  "Ausgelassen": "Skipped",
  "Puls stieg im Block": "HR rose in the block",
  "Puls über deiner Basis": "HR above your baseline",
  "{0} zweite Blockhälfte": "{0} second half of block",
  "{0} über {1} vergleichbare Fahrten": "{0} above {1} comparable rides",
  "Warnung {0} · {1}": "Warning {0} · {1}",
  "Prüfung · verworfen": "Check · dismissed",
  "Kein ruhiger Block, Regeln greifen nicht": "No steady block, rules do not apply",
  "wechselnde Leistung": "variable power",
  "VI {0} · wechselnde Leistung": "VI {0} · variable power",
  "Prüfung · ruhig": "Check · calm",
  "Puls pro Watt stabil": "HR per watt stable",
  "beide Regeln geprüft, kein Treffer": "both rules checked, no hit",
  "Drift geprüft, Basis fehlt noch": "drift checked, baseline still missing",
  "Doppelt auffällig: Der Puls pro Watt lag schon zu Beginn {0} über deiner Basis und stieg im Block weiter um {1}.": "Flagged twice: HR per watt was already {0} above your baseline at the start and rose a further {1} in the block.",
  "Bei gleicher Leistung stieg der Puls pro Watt in der zweiten Blockhälfte um {0}, das Aufwärmen ist ausgelassen. Die Linie bei {1} % ist eine Konvention aus der Trainingspraxis, kein geprüfter Grenzwert.": "At the same power, HR per watt rose by {0} in the second half of the block; the warm-up is skipped. The line at {1} % is a convention from training practice, not a validated limit.",
  "Schon die erste Blockhälfte lag {0} über dem Mittel von {1} vergleichbaren Fahrten der letzten {2} Tage (gleiche Umgebung, Leistung ±{3} %). Das spricht für einen anderen Tag, nicht für eine ermüdende Fahrt.": "The first half of the block was already {0} above the mean of {1} comparable rides from the last {2} days (same setting, power ±{3} %). That points to a different day, not a tiring ride.",
  "Beide Regeln geprüft, kein Treffer: Drift {0}, und der Puls pro Watt liegt im Rahmen deiner vergleichbaren Fahrten.": "Both rules checked, no hit: drift {0}, and HR per watt is within the range of your comparable rides.",
  "Drift geprüft: {0}. Für den Vergleich mit früheren Fahrten fehlen noch {1} vergleichbare Fahrten in derselben Umgebung.": "Drift checked: {0}. Comparing with earlier rides still needs {1} comparable rides in the same setting.",
  "Nach dem Aufwärmen gibt es keine {0} Minuten mit gleichmäßiger Leistung. Bei wechselnder Last schwankt der Puls pro Watt mit der Last, nicht mit dem Körper: keine Aussage.": "After the warm-up there are no {0} minutes of steady power. Under variable load, HR per watt follows the load, not the body: no verdict.",
  "Die Messreihe dieser Fahrt ließ sich nicht lesen. Die Regeln haben sie ausgelassen.": "This ride's stream could not be read. The rules skipped it.",
  "Die Messreihe wird noch gelesen.": "The stream is still being read.",
  "Kürzer als {0} Minuten oder ohne Leistung und Puls: zu wenig für einen ruhigen Block.": "Shorter than {0} minutes or without power and heart rate: too little for a steady block.",
  "voll geprüft": "fully checked",
  "ohne Basis": "no baseline",
  "ohne Block": "no block",
  "zu kurz": "too short",
  "lädt": "loading",
  "nicht lesbar": "unreadable",
  "Hinweis, keine Diagnose. Hitze, Trinken, Schlaf und Koffein misst niemand. Indoor und draußen werden nie miteinander verglichen.": "A hint, not a diagnosis. Nobody measures heat, drinking, sleep or caffeine. Indoor and outdoor are never compared.",
  "Lese Messreihen {0}/{1}": "Reading streams {0}/{1}",
  "Vorherige Kachel": "Previous tile",
  "Nächste Kachel": "Next tile",
  "Woche mit Warnung": "Week with a warning",
  "Mittel der 4 Wochen davor": "Mean of the 4 weeks before",
  "Arbeit diese Woche, kJ": "Work this week, kJ",
  "Fahrten · Stunden · km": "Rides · hours · km",
  "Load je Woche": "Load per week",
  "Load der Woche": "Load of the week",
  "Woche und Mittel stehen nebeneinander, nie als Verhältnis.": "Week and mean stand side by side, never as a ratio.",
  "Wochen mit Wert": "Weeks with a value",
  "Effizienzfaktor je Woche": "Efficiency factor per week",
  "Die Achse beginnt nicht bei null: Sie zeigt nur den Bereich im Zeitraum, kleine Ausschläge wirken deshalb groß.": "The axis does not start at zero: it shows only the span in the range, so small swings look large.",
  "Regeln aktiv": "Active rules",
  "Ohne ruhigen Block gibt es kein Urteil: Bei wechselnder Last schwankt der Puls pro Watt mit der Last, nicht mit dem Körper.": "Without a steady block there is no verdict: under variable load, HR per watt follows the load, not the body.",
  "Ein Klick öffnet den Fahrtverlauf mit Urteil und Zahlen.": "A click opens the ride trace with verdict and numbers.",
  "Ein Klick auf eine Fahrt öffnet ihren Verlauf. Indoor und draußen werden nie miteinander verglichen.": "A click on a ride opens its trace. Indoor and outdoor are never compared.",
  "Die Regel rechnet mit Puls pro Watt, bpm/W": "The rule works on HR per watt, bpm/W",
  "{0} weitere": "{0} more",
  "Noch keine gleichmäßige Fahrt": "No steady ride yet",
  "Fahrten voll geprüft": "rides fully checked",
  "Keine Fahrten im Zeitraum": "No rides in the range",
  "Puls pro Watt, bpm/W · nur im ruhigen Block": "HR per watt, bpm/W · steady block only",
  "Fahrtzeit wählen": "Choose ride time",
  "Aufwärmen, ausgelassen": "Warm-up, skipped",
  "Ruhiger Block, {0} min": "Steady block, {0} min",
  "Blockmitte": "Block midpoint",
  "Mittel je Blockhälfte": "Mean of each half",
  "Deine Basis": "Your baseline",
  "Leistung, W": "Power, W",
  "Puls, bpm": "HR, bpm",
  "Abdeckung": "Coverage",
  "1 Warnung": "1 warning",
  "{0} von {1} Fahrten voll geprüft": "{0} of {1} rides fully checked",
  "Ungültige Aktivitäten": "Invalid activities",
  "Dauer mal Härte aller Fahrten. Mehr ist nicht besser, nur mehr Belastung.": "Duration times intensity of all rides. More is not better, only more strain.",
  "Die Messlatte. Langsam darüber heißt aufbauen, weit darüber ist ein großer Sprung, darunter Erholung.": "The yardstick. Slightly above means building, far above is a big jump, below is recovery.",
  "Etwa die verbrannten kcal. Zeigt Umfang, nicht Form.": "Roughly the kcal burned. Shows volume, not form.",
  "Umfang. Stunden sagen mehr als km, die hängen an Wind und Strecke.": "Volume. Hours tell more than km, which depend on wind and route.",
  "EF {0}, W/bpm": "EF {0}, W/bpm",
  "Nur Wochen mit mindestens einer gleichmäßigen Fahrt.": "Only weeks with at least one steady ride.",
  "EF {0}": "EF {0}",
  "Normalisierte Leistung pro Herzschlag, nur gleichmäßige Fahrten. Steigt er über Wochen, wird deine Ausdauer besser. Ein Trend, kein Alarm.": "Normalized power per heartbeat, steady rides only. If it rises over weeks, your endurance is improving. A trend, not an alarm.",
  "Indoor und draußen getrennt: Drinnen fehlt der Fahrtwind, der Puls liegt meist höher.": "Indoor and outdoor apart: indoors there is no airflow, so heart rate usually runs higher.",
  "Puls-Drift je ruhigem Block": "Heart rate drift per steady block",
  "Warnlinie {0}": "Warning line {0}",
  "Vergleiche nur Blöcke mit ähnlicher Dauer und Leistung. Beides zeigt der Punkt unter dem Mauszeiger, ein Klick öffnet die Fahrt.": "Compare only blocks of similar duration and power. A dot shows both under the pointer, a click opens the ride.",
  "Weniger Drift bei gleicher Dauer und Leistung, oder gleiche Drift länger oder härter: Deine Ausdauer wird besser.": "Less drift at the same duration and power, or the same drift for longer or harder: your endurance is improving.",
  "Bis {0} % über deiner Basis ist normale Tagesform. Darüber: Müdigkeit, Hitze, wenig Schlaf oder Stress.": "Up to {0} % above your baseline is normal day-to-day form. Above: fatigue, heat, little sleep or stress.",
  "Unter {0} % hält deine Ausdauer diese Dauer bei dieser Leistung. Darüber: an der Grenze, oder Hitze, zu wenig getrunken, Müdigkeit.": "Below {0} % your endurance holds this duration at this power. Above: at the limit, or heat, too little to drink, fatigue.",
  "Wie hart die Fahrt war, Spitzen zählen stärker.": "How hard the ride was, peaks count more.",
  "Bis 1,05 gleichmäßig, nur dann vergleichbar.": "Up to 1.05 is steady, only then comparable.",
  "Nur bei gleichmäßigen Fahrten.": "Only for steady rides.",
  "Vergleiche nur mit anderen Fahrten drinnen.": "Compare only with other indoor rides.",
  "Vergleiche nur mit anderen Fahrten draußen.": "Compare only with other outdoor rides.",
  "kein Trend": "no trend",
  "EF in W/bpm · 4 Wochen zu den 4 davor": "EF in W/bpm · 4 weeks against the 4 before",
  "höher ist": "higher is",
  "niedriger ist": "lower is",
  "besser": "better",
  "{0}: zu wenig gleichmäßige Fahrten für einen Trend. Nötig sind je {1} in den letzten {2} Wochen und den {3} davor, da sind {4} und {5}.": "{0}: too few steady rides for a trend. It takes {1} each in the last {2} weeks and the {3} before, there are {4} and {5}.",
  "{0}: EF der letzten {1} Wochen {2} gegenüber den {3} Wochen davor, aus {4} und {5} Fahrten.": "{0}: EF of the last {1} weeks {2} against the {3} weeks before, from {4} and {5} rides.",
  "{0} · {1} · {2} min bei {3} W · Drift {4}": "{0} · {1} · {2} min at {3} W · drift {4}",
  "{0} in {1} Tagen — statt VO2max kurz Renntempo: das Tempo einprägen, ohne müde zu werden": "{0} in {1} days — race pace instead of VO2max: lock in the pace without getting tired",
  "Renntempo 3x1km ({0}/km)": "Race pace 3x1km ({0}/km)",
  "Kein Training mehr für die Form, nur Erinnerung ans Tempo. Jeder Kilometer in {0}/km, nicht schneller. Danach sollst du dich frischer fühlen als vorher.": "No more training for fitness, just a reminder of the pace. Every kilometre at {0}/km, no faster. Afterwards you should feel fresher than before.",
  "Steigerung": "Stride",
  "Renntempo": "Race pace",
  "Traben": "Jog",
  "Warm-up {0}": "Warm-up {0}",
  "Fertig etwa 10 Minuten vor dem Start, danach warm anziehen und in Bewegung bleiben. Fühlt sich das Renntempo leicht an, hat der Taper gewirkt.": "Done about 10 minutes before the start, then dress warm and keep moving. If race pace feels easy, the taper has worked.",
  "Lauf-ABC": "Running drills",
  "Traben, dann zum Start": "Jog, then to the start",
  "{0} ist {1} schneller als die {2} aus deiner Schwelle. Möglich an einem sehr guten Tag. Sicherer: im Tempo für {3} ({4}/km) anlaufen und ab der Hälfte entscheiden.": "{0} is {1} faster than the {2} your threshold says. Possible on a very good day. Safer: start at the pace for {3} ({4}/km) and decide from halfway.",
  "{0} passt zu deiner Schwelle ({1}). Gleichmäßig laufen, hinten raus zulegen.": "{0} fits your threshold ({1}). Run evenly, pick it up towards the end.",
  "Deine Schwelle sagt {0}, {1} schneller als {2}. Du hast Luft: ab der Hälfte darfst du schneller werden.": "Your threshold says {0}, {1} faster than {2}. You have room: from halfway you may speed up.",
  "Letztes Ergebnis {0}, Ziel {1}.": "Last result {0}, goal {1}.",
  "gleichmäßig laufen.": "run evenly.",
  "Empfehlung: {0} {1}": "Recommendation: {0} {1}",
  "Start kontrolliert": "Controlled start",
  "Mitte Zieltempo": "Middle at target pace",
  "Schluss zulegen": "Pick up the finish",
  "Rennplan {0} {1}": "Race plan {0} {1}",
  "Ziel {0}, im Schnitt {1}/km.": "Target {0}, on average {1}/km.",
  "passt zur Form": "fits your form",
  "mit Luft": "with room",
  "Form sagt {0}": "form says {0}",
  "zuletzt {0}": "last {0}",
  "Übernehmen": "Apply",
  "Empfehlung {0} übernehmen": "Apply recommendation {0}",
  "Zurück zum Ziel {0}": "Back to goal {0}",
  "targetSec muss eine Zeit in Sekunden oder null sein": "targetSec must be a time in seconds or null",
  "Kein Wettkampfziel: {0}": "Not a race goal: {0}",
  "{0} · Erholung nach {1}, Tag {2} von {3}": "{0} · recovery after {1}, day {2} of {3}",
  "Erholung nach {0}, Tag {1} von {2} — nur locker, in jeder Sportart. Das Rennen steckt länger in den Muskeln, als Puls und HRV zeigen.":
    "Recovery after {0}, day {1} of {2} — easy only, in every sport. The race stays in the muscles longer than heart rate and HRV show.",
  "Deine Standortbestimmung ergibt {0}/km, dein Rennen am {1} aber {2}/km. Ein Test kann an einem schlechten Tag liegen — wiederhole ihn, bevor du die Schwelle senkst.": "Your threshold test gives {0}/km, but your race on {1} {2}/km. A test can be a bad day — repeat it before you lower the threshold.",
  "Deine Standortbestimmung am {0} ergibt {1}/km, dein Rennen am {2} aber {3}/km. Ein Test kann an einem schlechten Tag liegen — wiederhole ihn, bevor du die Schwelle senkst.": "Your threshold test on {0} gives {1}/km, but your race on {2} {3}/km. A test can be a bad day — repeat it before you lower the threshold.",
  "Aus deinem Rennen {0}: Schwelle {1}/km statt {2}/km. Ein Rennen ist gemessen, nicht geschätzt — alle Laufvorgaben sollten jetzt darauf stehen.":
    "From your race {0}: threshold {1}/km instead of {2}/km. A race is measured, not estimated — every running target should now be set from it.",
  "Stufe ändern": "Change level",
  "Stärkste Woche": "Strongest week",
  "Fitness-Bestwert": "Fitness best",
  "Stufen ganz oben": "Levels at the top",
  "Meilensteine": "Milestones",
  "{0} von {1} erreicht": "{0} of {1} reached",
  "Wochen in Folge trainiert": "weeks in a row with training",
  "Eine ruhige Woche zählt mit, eine ganz ohne Einheit nicht.": "An easy week counts, one without any session does not.",
  "Als Nächstes: {0} Einheiten": "Next: {0} sessions",
  "Als Nächstes: {0} Stunden": "Next: {0} hours",
  "Du bist stärker geworden": "You have got stronger",
  "Woche als Bild teilen": "Share the week as a picture",
  "System": "System",
  "MEINE WOCHE": "MY WEEK",
  "1 Tag trainiert": "1 day trained",
  "{0} Tage trainiert": "{0} days trained",
  "TSS BELASTUNG": "TSS LOAD",
  "WIE GEPLANT": "AS PLANNED",
  "Form der Strecke, ohne Karte": "Shape of the route, without a map",
  "hart": "hard",
  "locker": "easy",
  "Nur die Form – ohne Karte, ohne Ort.": "The shape only – no map, no place.",
  "Erledigt für heute – jetzt essen, trinken, Beine hoch.": "Done for today – now eat, drink, feet up.",
  "Heute schon trainiert – gut gemacht, Feierabend.": "Already trained today – well done, that is it for the day.",
  "Haken dran – der Rest des Tages gehört dir.": "Ticked off – the rest of the day is yours.",
  "Heute ist Pause – dein Körper hat darum gebeten.": "Rest today – your body asked for it.",
  "Heute ist Pause – schneller wirst du gerade auf dem Sofa.": "Rest today – right now the sofa is where you get faster.",
  "Ruhetag – Füße hoch, das ist eine Anweisung.": "Rest day – feet up, and that is an instruction.",
  "Heute frei – die Form entsteht in der Pause, nicht im Intervall.": "Day off – form is built in the break, not in the interval.",
  "Pause heute – auch Nichtstun will gekonnt sein.": "Rest today – doing nothing is a skill too.",
  "Ruhetag – der Körper baut um, bitte nicht stören.": "Rest day – rebuilding in progress, please do not disturb.",
  "Da steckt viel Training in dir – heute nur ganz locker.": "There is a lot of training in you – today only very easy.",
  "Heute ganz locker – Beine ausschütteln, mehr nicht.": "Very easy today – shake the legs out, nothing more.",
  "Regeneration heute – Bummeln ist ausdrücklich erlaubt.": "Recovery today – dawdling is expressly allowed.",
  "Heute nur ganz locker – Kaffeefahrt-Tempo.": "Only very easy today – café ride pace.",
  "Dein Körper ist noch nicht ganz zurück – heute locker.": "Your body is not quite back yet – easy today.",
  "Die Beine melden Arbeit – heute nur locker.": "The legs report work done – easy only today.",
  "Das Training steckt in den Knochen – heute locker bleiben.": "The training is in your bones – stay easy today.",
  "Müde ist erlaubt – heute zählt nur locker.": "Tired is allowed – today only easy counts.",
  "Heute locker – wer jetzt bremst, ist später schneller.": "Easy today – brake now, be faster later.",
  "Lockerer Tag – so langsam, dass es sich fast albern anfühlt.": "Easy day – so slow it feels almost silly.",
  "Heute rollen lassen – Tempo gibt es ein andermal.": "Just roll today – speed is for another day.",
  "Heute locker – Plaudertempo, auch wenn keiner zuhört.": "Easy today – chatting pace, even if nobody is listening.",
  "Ruhig angehen – Grundlage entsteht nicht im roten Bereich.": "Take it steady – a base is not built in the red.",
  "Die Beine sind frisch – lass es krachen.": "The legs are fresh – let it rip.",
  "Akku voll – heute wird abgeliefert.": "Battery full – today you deliver.",
  "Ausgeruht und ohne Ausrede – heute zählt es.": "Rested and out of excuses – today it counts.",
  "Frische Beine, harter Tag – genau so war das gedacht.": "Fresh legs, hard day – exactly as intended.",
  "Heute bist du dran – die Intervalle fragen schon, wo du bleibst.": "Your turn today – the intervals are already asking where you are.",
  "Alles auf Grün – gib Gas.": "All lights green – go.",
  "Du bist erholt – heute darf geschnauft werden.": "You are recovered – heavy breathing is allowed today.",
  "Nicht taufrisch, aber bereit – heute wird gearbeitet.": "Not daisy-fresh, but ready – today is for work.",
  "Die Form trägt – heute geht es zur Sache.": "The form holds – today gets serious.",
  "Bereit genug – die Intervalle warten nicht.": "Ready enough – the intervals will not wait.",
  "Heute ein harter Tag – du hast das drauf.": "A hard day today – you have got this.",
  "Etwas Training in den Beinen, genug Kraft für heute – los.": "Some training in the legs, enough strength for today – go.",
  "Erholt und im Wochenbudget — Platz für eine harte Einheit": "Recovered and within the weekly budget — room for a hard session",
  "Erholt und im Wochenbudget — heute darf es brennen": "Recovered and within the weekly budget — today it may burn",
  "Erholt und im Wochenbudget — Zeit für Qualität": "Recovered and within the weekly budget — time for quality",
  "Sportarten und Schwellen": "Sports and thresholds",
  "Aus der Schwelle werden alle Watt- und Pace-Vorgaben berechnet.": "Every watt and pace target is worked out from the threshold.",
  "Deine Zeit": "Your time",
  "Wie oft und wie lange du trainieren kannst – der Plan bleibt in diesem Rahmen.": "How often and how long you can train – the plan stays within this.",
  "Kein aktuelles Ziel – der Plan hält dich fit, bis du ein neues setzt.": "No current goal – the plan keeps you fit until you set a new one.",
  "Vorbei": "Behind you",
  "Alle aufräumen": "Clear all",
  "war am {0}": "was on {0}",
  "Noch einmal": "Once more",
  "Aufräumen": "Clear away",
  "Kraft, Körper und Plan": "Strength, body and plan",
  "Dein Ziel liegt hinter dir – seitdem wechselt der Plan Grundlage und Aufbau in Vier-Wochen-Blöcken. Was als Nächstes kommt, legst du in den Einstellungen an.": "Your goal is behind you – since then the plan alternates base and build in four-week blocks. What comes next is set in the settings.",
  "{0} Einheiten im gewählten Zeitraum.": "{0} sessions in the span shown.",
  "{0} Stunden im gewählten Zeitraum.": "{0} hours in the span shown.",
  "Deine stärkste abgeschlossene Woche: {0} TSS.": "Your strongest finished week: {0} TSS.",
  "Noch keine abgeschlossene Woche.": "No finished week yet.",
  "Höchster Fitnesswert im Zeitraum: {0}, heute {1}.": "Highest fitness in the span: {0}, today {1}.",
  "{0} deiner Stufen sind ganz oben.": "{0} of your levels are at the top.",
  "Alle Marken erreicht.": "Every mark reached.",
  "Noch {0} bis {1}: jede absolvierte Einheit zählt, auch die kurze und die lockere.": "{0} more to {1}: every session done counts, the short and the easy one too.",
  "Noch {0} bis {1}: jede trainierte Stunde zählt, in jeder Sportart.": "{0} more to {1}: every hour trained counts, in any sport.",
  "Eine neue Bestmarke gibt es für eine abgeschlossene Woche mit mehr als {0} TSS. Die kommt mit dem Plan – eine Woche extra vollzupacken bringt nur Müdigkeit.": "A new best takes a finished week above {0} TSS. It comes with the plan – cramming a week only brings fatigue.",
  "Ein neuer Bestwert braucht {0} Punkte mehr als heute. Fitness steigt, wenn du über Wochen regelmäßig trainierst; sie fällt in Pausen und beim Tapern, und das ist gewollt.": "A new best needs {0} points more than today. Fitness rises when you train regularly over weeks; it falls in breaks and in a taper, and that is intended.",
  "Alle Stufen sind oben – die Einheiten wachsen jetzt über die Schwelle.": "Every level is at the top – the sessions now grow through the threshold.",
  "Noch {0} bis alle {1} oben sind: eine Stufe steigt, sobald du in einer Einheit jedes Intervall voll und im Zielbereich hältst.": "{0} more until all {1} are at the top: a level rises once you hold every interval of a session in full and in its target band.",
  "erreicht": "reached",
  "Abzeichen antippen oder überfahren: was es bedeutet und wie du das nächste erreichst.": "Tap or hover a badge: what it means and how to reach the next.",
  "Alle Meilensteine": "All milestones",
  "Richtwert: rund {0} W über die 20 Minuten. Das ergäbe eine FTP von ≈ {1} W ({2}).":
    "Aim for about {0} W over the 20 minutes. That would give an FTP of ≈ {1} W ({2}).",
  "Im Test zu erwarten": "To expect in a test",
  "Im Test wären das rund {0} W über die 20 Minuten.": "In a test that would be about {0} W over the 20 minutes.",
  "Dein Test am {0} ergab {1} W.": "Your test on {0} gave {1} W.",
  "Dein bester Nachweis der letzten Wochen sind {0} W am {1}.":
    "The best you have shown in the last weeks is {0} W on {1}.",
  "eine harte Radeinheit": "one hard ride",
  "{0} harte Radeinheiten": "{0} hard rides",
  "eine Woche ohne Training": "one week without training",
  "{0} Wochen ohne Training": "{0} weeks without training",
  "Seitdem: {0}.": "Since then: {0}.",
  "Leistungsprofil Rad": "Power profile, cycling",
  "gut belegt": "well supported",
  "grob": "rough",
  "noch kein Wert": "no value yet",
  "Critical Power": "Critical power",
  "W′ (Reserve darüber)": "W′ (reserve above it)",
  "Die Grenze, unter der eine Belastung stabil bleibt. Sie liegt meist etwas über der FTP und ersetzt sie nicht.": "The limit below which an effort stays stable. It is usually a little above FTP and does not replace it.",
  "Für Anstiege, Attacken und kurze Intervalle. Bei {0} W wäre sie nach rund {1} min aufgebraucht.": "For climbs, attacks and short intervals. At {0} W it would be used up after about {1} min.",
  "{0} s": "{0} s",
  "Es fehlt eine kurze Belastung, die wirklich voll gefahren ist. Fahr ausgeruht einmal {0} so hart du kannst, dann lassen sich Critical Power und W′ berechnen.": "A short effort that was really all out is missing. Ride {0} once as hard as you can while rested, and critical power and W′ can be worked out.",
  "Es fehlt eine längere Belastung, die wirklich voll gefahren ist. Fahr ausgeruht einmal {0} so hart du kannst, dann lassen sich Critical Power und W′ berechnen.": "A longer effort that was really all out is missing. Ride {0} once as hard as you can while rested, and critical power and W′ can be worked out.",
  "Dein Bestwert über {0} ist älter als sechs Wochen. Fahr ihn ausgeruht neu; nach dieser Rechnung wären rund {1} W drin.": "Your best over {0} is more than six weeks old. Ride it again while rested; by this calculation about {1} W would be possible.",
  "Bisher tragen nur zwei Belastungen den Wert. Fahr ausgeruht einmal {0} voll: Liegst du nahe {1} W, stimmt er.": "So far only two efforts carry this value. Ride {0} all out once while rested: if you land near {1} W, it holds.",
  "Bestwerte der letzten 90 Tage": "Bests of the last 90 days",
  "Gefahren": "Ridden",
  "Möglich": "Possible",
  "Datum": "Date",
  "Aus deinen Bestwerten der letzten 90 Tage, ohne Laktatmessung. Graue Werte lagen deutlich unter dem Möglichen und zählen nicht mit.": "From your bests of the last 90 days, without measuring lactate. Values in grey were clearly below what is possible and do not count.",
  "Aus deinen Bestwerten der letzten 90 Tage, ohne Laktatmessung.": "From your bests of the last 90 days, without measuring lactate.",
  "CP-Test 3min": "CP test 3min",
  "CP-Test 5min": "CP test 5min",
  "CP-Test 8min": "CP test 8min",
  "CP-Test 12min": "CP test 12min",
  "Von Anfang bis Ende so hart, wie du es über die ganze Dauer gerade noch gleichmäßig schaffst. Der Bereich in der Grafik ist nur eine Orientierung. Auf dem Smarttrainer den ERG-Modus ausschalten, sonst bestimmt die Rolle die Leistung und nicht du. Danach darfst du locker weiterfahren.": "From start to finish as hard as you can just about hold evenly for the whole duration. The range in the chart is only a guide. Switch ERG mode off on a smart trainer, or the trainer sets the power and not you. Afterwards you may ride on easily.",
  "Richtwert: rund {0} W.": "Aim for about {0} W.",
  "CP-Test: In deinem Leistungsprofil fehlen {0} min, die wirklich voll gefahren sind. Damit lassen sich Critical Power und W′ berechnen.{1}": "CP test: your power profile lacks {0} min that were really all out. With them, critical power and W′ can be worked out.{1}",
  "CP-Test: Dein Bestwert über {0} min ist älter als sechs Wochen, und dein Leistungsprofil hängt daran.{1}": "CP test: your best over {0} min is more than six weeks old, and your power profile rests on it.{1}",
  "CP-Test: Eine dritte Belastung zeigt, ob dein Leistungsprofil stimmt.{0}": "CP test: a third effort shows whether your power profile holds.{0}",
  "{0} min im Schnitt {1} W. Der Wert steht jetzt in deinem Leistungsprofil unter „Verlauf“. Deine FTP bleibt, wie sie ist.": "{0} min at {1} W on average. The value is now in your power profile under “Progress”. Your FTP stays as it is.",
  "{0} min im Schnitt {1} W. Voll gefahren wäre mehr zu erwarten; dein Leistungsprofil rechnet nur mit Belastungen, die dazu passen.": "{0} min at {1} W on average. All out, more would be expected; your power profile only counts efforts that fit.",
  "Der Plan schlägt den Test an einem passenden Qualitätstag vor.": "The plan suggests the test on a suitable quality day.",
}
