# Etmal

Repository und Worker heißen weiterhin `intervals-coach`; die App selbst heißt Etmal.

Browser-App, die auf Basis der letzten Trainingseinheiten aus intervals.icu die nächsten
drei Tage plant. Jeder Tag zeigt **jede gewählte Sportart** (Rad, Lauf, Schwimmen) als
gleichwertige Alternative plus eine Empfehlung, welche davon heute am meisten bringt —
und jede Einheit zusätzlich als Kurzfassung, falls der Tag knapper wird als gedacht.

Der Plan hält sich an das, was tatsächlich passiert ist: eine andere Sportart, eine
ausgefallene Woche oder ein spontaner harter Tag verschieben ihn, statt ihn zu brechen.

## Setup

```bash
cp .env.example .env       # API-Key + Athlete-ID eintragen
npm install
npm run dev                # API :8787, UI :5173
```

API-Key: intervals.icu → Settings → Developer → API Key.
Athlete-ID: steht in der URL der Settings-Seite (`i123456`).

`npm run dev` startet den Node-Server für lokale Entwicklung (Hot Reload der UI).
Produktiv läuft die App als Cloudflare Worker, siehe unten.

## Deployment (Cloudflare Workers)

Die App ist von überall erreichbar, kostenlos im Free-Tier, und komplett hinter einem
Passwort. Einmalig:

```bash
npx wrangler login
npx wrangler kv namespace create COACH_CONFIG   # ID in wrangler.jsonc eintragen
npx wrangler secret put INTERVALS_API_KEY
npx wrangler secret put INTERVALS_ATHLETE_ID
npx wrangler secret put APP_PASSWORD            # frei wählbar, lang
npm run deploy
```

Danach liegt die App auf `https://intervals-coach.<dein-subdomain>.workers.dev`.
Jedes weitere Deployment ist nur noch `npm run deploy`.

**Zugangsschutz:** die App fragt beim ersten Aufruf nach `APP_PASSWORD` und tauscht es
gegen ein Sitzungs-Cookie (30 Tage, gleitend verlängert — siehe *Sitzungen* unten). Ohne
gültiges Cookie liefert keine `/api/`-Route Daten. Das ist kein Komfort-Feature: der
intervals.icu-API-Key hat Vollzugriff auf den Account, eine ungeschützte URL würde ihn
effektiv weiterreichen. Öffentlich erreichbar sind nur die Programmdateien der Oberfläche
und die Rechtstexte — beide enthalten keine Daten und keine Zugangsdaten.

Zehn Fehlversuche pro IP-Adresse sperren die Anmeldung für 15 Minuten. Das Passwort wird
in konstanter Zeit verglichen, landet nie im Browser-Speicher und wird bei jedem Aufruf
neu gegen das Secret geprüft. `APP_USER` wird nicht mehr gebraucht.

**Deployment per GitHub Actions:** `.github/workflows/deploy.yml` fährt auf jedem Pull
Request Tests und Build, und bei jedem Push auf `main` zusätzlich `wrangler deploy` — ein
roter Test hält das Deployment auf. Dafür braucht das Repository zwei Secrets unter
*Settings → Secrets and variables → Actions*:

| Secret | Woher |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Cloudflare → My Profile → API Tokens → *Edit Cloudflare Workers* |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare-Dashboard, rechts in der Übersicht des Accounts |

Der Token braucht nur Workers-Rechte: Schreibzugriff auf Workers Scripts und den
KV-Namespace, sonst nichts. Ein Deployment von Hand bleibt jederzeit möglich
(`npm run deploy`), und im Actions-Tab lässt sich der Workflow über *Run workflow* auch
ohne Commit auslösen.

**Worker lokal testen:** `cp .dev.vars.example .dev.vars`, ausfüllen, dann `npm run cf`.
`.dev.vars` ist gitignored.

**Konfiguration in Produktion:** `config/athlete.json` gibt es im Worker nicht — die
Konfiguration liegt in Workers KV unter dem Schlüssel `athlete-config` und wird beim
ersten Aufruf aus den Defaults angelegt. Bearbeitet wird sie wie lokal über die
Einstellungen in der App.

## Wie geplant wird

1. **Zustand** — 180 Tage Aktivitäten und 60 Tage Wellness werden geladen. Daraus
   entstehen CTL/ATL/TSB gesamt und je Sportart, Abstand zur letzten harten Einheit,
   Rampenrate und ein Readiness-Score aus HRV-, Ruhepuls-, Schlaf- und Formabweichung
   gegenüber der 30-Tage-Baseline.
2. **Saison** — Vier-Wochen-Blöcke, rückwärts vom steuernden Ziel gerechnet (A-Ziel vor
   B-Ziel, dann Datum): der Wettkampf-Block endet in der Zielwoche, zwei Aufbau-Blöcke
   führen hinein, davor wechseln Umfang und Aufbau. Die vierte Woche eines Blocks ist
   Erholungswoche, das Tapering zählt tagesgenau und lässt sich je Ziel abschalten. Nach
   einem Hauptrennen ist die Kalenderwoche danach Erholungswoche, und die Blöcke zählen von
   der Woche darauf neu. Ohne Termin wiederholen sich Umfang und Aufbau. Mehr dazu unter
   [Saison, Wochenziel, Sport-Anteil](#saison-wochenziel-sport-anteil).
   Nach jedem Wettkampfziel, Haupt- oder Nebenziel, sind die folgenden
   Tage in jeder Sportart nur locker: beim Laufen 0,6 Tage je Rennkilometer (mindestens 3,
   höchstens 14 — sechs nach einem 10er), sonst 2.
3. **Tagestyp** — Regeln in dieser Reihenfolge: Readiness rot → Regeneration/Ruhe;
   Form < −30 → Regeneration; weniger als 48 h seit der letzten harten Einheit → locker;
   Wochenbudget harter Einheiten erschöpft → locker; sonst Qualitätstag. Nach zwei vollen
   Ruhetagen kippt die Budgetregel: ist die Form gut, wird trotzdem eine Qualitätseinheit
   angeboten — als freiwillig markiert, nicht eingeplant. Drei Ruhetage am Stück kann der
   Plan nicht vorschlagen, das wäre Formverlust statt Erholung.
4. **Auswahl** — pro Sportart wird aus der Workout-Bibliothek der Reiz gewählt, der am
   längsten zurückliegt, zur Phase passt und ins Zeitbudget fällt. Zuletzt absolvierte
   und bereits vorgeschlagene Workouts werden abgewertet, damit sich nichts wiederholt.
5. **Simulation** — Tag 2 und 3 werden auf Basis der für Tag 1 empfohlenen Einheit
   gerechnet, damit nie zwei harte Tage hintereinander stehen.

Das Wochenbudget harter Einheiten leitet sich aus `weeklySessions` ab: bei drei Einheiten
pro Woche zwei Qualitätseinheiten plus eine lockere oder lange. Die Obergrenze bestimmt,
was *eingeplant* wird — nicht, was der Körper verträgt: alles darüber erscheint weiter,
nur als freiwillig markiert.

**Reiz-Erkennung.** Ob eine vergangene Einheit hart war, entscheidet die Zeit in den
Zonen, nicht die Durchschnittsintensität — ein Intervalltraining hat über die ganze
Einheit gemittelt oft nur 85 %, enthält aber 25 Minuten an der Schwelle. Ohne die
Zonenauswertung würden genau die Einheiten übersehen, die zählen. Umgekehrt macht Länge
allein keine Einheit hart: zwei lockere Stunden mit Zonendaten sind eine lange Ausfahrt,
kein Qualitätstag — so plant der Coach sie auch. Erst ab 150 Load, mehr als jede lange
Einheit der Bibliothek, zählt ein Tag allein wegen seiner Größe als hart. Fehlen die
Zonen, gilt weiter die vorsichtigere Grenze von 90 Load, denn dann ist eine lange Fahrt
mit Intervallen darin nicht von einer lockeren zu unterscheiden.

**Heute anders.** Über „Heute hart / locker / Pause“ lässt sich der Tagestyp überschreiben.
Der Wunsch gilt nur für heute; was er kostet, rechnen die Folgetage mit ein.

**Heute mehr Zeit.** Mit dem Regler „Zeit“ sagt man, wie viel Zeit heute ist — von der
üblichen Obergrenze bis fünf Stunden, in Viertelstunden. Der Plan fragt erst neu, wenn der
Regler stillsteht. Der Tagestyp ändert sich dadurch nicht, nur die Länge — und die Einheit
dauert so lange wie eingestellt:

- An einem **Qualitätstag** bleibt die harte Einheit, wie sie ist: gleiche Intervalle,
  gleiche Zielwerte. Die zusätzliche Zeit kommt als lockere Grundlage nach dem Hauptteil
  und vor dem Ausfahren dazu. Aus 40/20 in 55 Minuten wird „40/20 + 65 min Grundlage“.
- **Kern ab:** Wer lieber erst einrollt, stellt mit dem zweiten Regler ein, ab welcher Minute
  die Intervalle beginnen. So viel Grundlage, wie dafür nötig ist, kommt nach dem Einfahren
  vor den Hauptteil, der Rest danach. Später als die zusätzliche Zeit erlaubt geht es nicht.
- An einem **lockeren Tag** wird die Grundlage selbst länger, und die Bibliothek wird bis zur
  neuen Länge durchsucht, so dass auch lange Ausfahrten in Frage kommen.
- **Was empfohlen wäre**, sagt der Tag dazu, wenn die eingestellte Zeit darüber liegt — es
  begrenzt aber nichts. Beim Rad: eine Fahrt, deren Load dem Dreifachen der Fitness (CTL)
  entspricht, die längste Fahrt der letzten zwölf Wochen oder ein Viertel über die längste
  der letzten sechs, das Großzügigste davon. Beim Laufen: ein Zehntel über den längsten Lauf
  der letzten sechs Wochen, mindestens zehn Minuten — Sehnen und Knochen wachsen langsamer
  mit als der Kreislauf. Steigt die Fitness gerade schnell (Rampe über 6/Woche), ist es die
  längste Einheit selbst. Schwimmen wird in Metern geplant und nicht verlängert.
- **Gar nicht** verlängert wird an Ruhe- und Regenerationstagen, an Tagen, die die
  Erholungswerte, die Ermüdung oder eine eingetragene Pause locker halten, rund um ein
  Rennen und bei Tests.

Wofür die Zeit verwendet wird und wo sie über das Empfohlene geht, steht in Stichworten unter
dem Grund des Tages („Mehr Zeit: lockere Grundlage nach den Intervallen · Laufen: mehr als
empfohlen (55 min)“), die Begründung dazu im aufklappbaren Hintergrund. Die verlängerte
Fassung ist vorausgewählt, die üblichen bleiben daneben. Gerechnet werden die Folgetage mit
ihrer Belastung (eine lockere Stunde ≈ 46 Load auf dem Rad, 55 beim Laufen). Der Wunsch gilt
nur für heute.

**Längere Pausen** — Krankheit, Impfung, Verletzung oder schlicht keine Zeit — werden
eingetragen und schlagen jede Messung: eine Impfreaktion zeigt sich in der HRV erst, wenn
die Einheit längst gelaufen ist. Solange die Pause läuft, plant der Coach nichts Hartes,
zeigt Lockeres nur als freiwillig an und zählt die Woche nicht als verpasst. Wie lange gar
nichts vorgeschlagen wird und wie lange danach die Intensität zurückgehalten wird, hängt
vom Grund ab: bei Krankheit drei Tage nichts und eine Woche Rücksicht danach, bei einer
Impfung zwei Tage und drei. Wer früher wieder fit ist, beendet die Pause mit einem Klick.

## Saison, Wochenziel, Sport-Anteil

- **Blöcke.** Einstieg, Umfang, Aufbau (Hauptreiz Schwelle oder VO₂max), Wettkampf. Nichts
  wird gespeichert: der Block folgt aus Kalender, Ziel und den trainierten Wochen davor.
- **Umfang-Block** nur mit 15 % Luft im Wochenbudget, sonst folgt ein Aufbau-Block. Reichen
  die Wochen bis zum Ziel nicht, entfällt die Grundlage, und die App sagt das in einem Satz.
- **Wochenziel.** Startet beim Schnitt der zuletzt trainierten Wochen, nicht beim Budget.
  Nur ein Umfang-Block hebt es: 8 % je Belastungswoche, nie über das Budget. Erholungswoche
  65 %, Tapering 50 %. Es schlägt die Länge einer Einheit vor und sperrt nichts.
- **Lauf-Deckel.** Höchstens 15 % über der stärksten der letzten drei Lauf-Wochen.
- **Sport-Anteil.** Die harten Tage gehören der Sportart des steuernden Ziels. Eine zweite
  Sportart mit eigenem Ziel bekommt eine harte Einheit pro Woche, ohne Ziel nur lockere Tage.
- **Messen.** Schwellentest alle acht Wochen in der ersten Blockwoche. Ein Rennen im Block
  ersetzt ihn, solange es ansteht oder ein Ergebnis hat.
- **Stufen.** Ein Schwellentest setzt die harten Leitern zwei Stufen zurück. Wer die oberste
  erreichbare Stufe zweimal gehalten hat, testet nach vier statt acht Wochen.

Warum so: [adr/0002-season-planning.md](adr/0002-season-planning.md).

## Drei Zeitfenster statt einer Obergrenze

Eine Zahl war nie die Wahrheit. Konfiguriert werden drei: die Zeit, die **immer** geht,
die **normale** und die für einen **guten Tag**. Jede Einheit wird in allen dreien
angeboten; vorausgewählt ist die normale.

Die Bibliothek wird bis zur Obergrenze durchsucht, damit auch die langen Einheiten
erreichbar bleiben — die kürzeren Fassungen entstehen daraus. Was gekürzt wird, hängt am
Reiz: Intervalltrainings behalten Intervalllänge und Zielwerte und verlieren
Wiederholungen, Dauerbelastungen werden schlicht kürzer — dort *ist* die Dauer der Reiz.
Auf- und Auswärmen geht zuerst.

Vier Regeln halten das ehrlich: nichts verliert mehr als die Hälfte von sich; eine Einheit
wird nie gestreckt, nur getrimmt — mehr Zeit an einem Tag bringt lockere Grundlage dazu,
nie mehr Intervalle (siehe *Heute mehr Zeit*); zwei Fassungen, die weniger als zwölf Minuten
auseinanderliegen, sind dieselbe Einheit und werden zu einer; und Tests werden gar nicht
gekürzt, weil sie sonst etwas anderes messen würden.
Eine gekürzte Fassung schaltet keine Progressionsstufe frei.

## Progression, Kraft, Tests

**Stufen.** Workouts gehören zu Familien (`bike-threshold`, `run-vo2`, …). Die nächste
Stufe wird frei, wenn die vorige ganz absolviert wurde: mit mindestens 75 % Compliance, falls
sie als Kalendereintrag gepaart ist, sonst wenn die Aktivität genau den Reiz der Einheit
geliefert hat.

**Erkennen ohne Kalender.** Die App merkt sich, was sie an jedem Tag angeboten hat — jede
Option, die zu sehen war, auch nach einem Wunsch nach „härter" oder „lockerer". Eine
Aktivität gilt als diese Einheit, wenn Sportart und Tag stimmen, die Dauer zwischen 40 % und
150 % liegt und der Reiz passt — oder, wenn nichts Näheres passt, die Aktivität deutlich
länger ist, aber die Arbeit der Einheit vollständig enthält: die 40/20 in einer
Zwei-Stunden-Ausfahrt. Grundlage und lange Einheiten, die einfach länger wurden, zählen auch
dann; Tests und Regeneration nicht. Der Reiz muss passen: *genau*, wenn der Reiz der Einheit in den Zonen steckt,
*ähnlich*, wenn nur die Härte passt. Ähnlich reicht für „erledigt" und den Verlauf, nicht
für Progression. Tests brauchen immer den genauen Reiz; ein erkannter
Test zählt nur, wenn ein durchgehaltener Block darin steckt und das Ergebnis nicht mehr als
3 % unter dem eingestellten Wert liegt — sonst war es eine normale Schwelleneinheit. Ein
gepaarter Kalendereintrag bleibt der direktere Beleg und gewinnt.

**Heute bleibt heute.** Der Vorschlag für heute wird aus dem Stand vor der ersten Einheit
des Tages berechnet und springt nicht um, sobald sie synchronisiert ist. Die Einheit wird
als erledigt markiert; zählen tut sie ab morgen, dort mit dem, was tatsächlich trainiert
wurde.

**Krafttraining** erscheint optional an geeigneten Tagen (nie am Tag vor einer harten
Einheit) und passt sich an die vorhandene Ausrüstung an: Studio, Kurzhanteln bis 10 kg
oder nur Körpergewicht. Ohne Gewichte übernehmen einbeinige Arbeit, langsame Absenkphasen
und Plyometrie die Rolle der Last.

**Keine Zwischenkontrollen.** Gemessen wird nur, was eine Zahl setzt: die Schwelle, mit
einem maximalen Test (siehe *Standortbestimmung*). Eine wiederholte Vergleichseinheit
dazwischen, die nur den Puls bei gleicher Arbeit vergleicht, gibt es nicht — der Puls
schwankt von Tag zu Tag stärker als der Fortschritt in acht Wochen, und der Plan passt sich
ohnehin an jede absolvierte Einheit an (Stufen, *Vorgaben gegen Ausführung*).

**Vorgaben gegen Ausführung.** Liegen die letzten zwei erkannten Intervalleinheiten einer
Sportart (höchstens 28 Tage alt, keine Tests oder Rennen) beide im Schnitt mindestens 3
Punkte über ihrem Zielbereich, schlägt die App die Schwelle vor, bei der die Arbeit mittig im
Band gelegen hätte — zum Übernehmen, wie jeden anderen Vorschlag. Liegen beide 3 Punkte
darunter, wird nur zur Prüfung geraten: müde Beine sehen genauso aus. Ein Test geht diesem
Vorschlag vor, und dieser Vorschlag geht dem Schätzwert von intervals.icu vor.
Nicht in Tapering- oder Erholungswochen, nicht über dem Zeitbudget, nicht direkt nach einer
Pause und nie am selben Tag wie ein Schwellentest.

**Standortbestimmung.** Jede Schätzung einer Schwelle ist durch das begrenzt, was der
Athlet versucht hat: Intervalle belegen eine Untergrenze, nie eine Obergrenze. Wer gut
trainiert, aber nie testet, sieht seinen Schätzwert deshalb sinken — und bekommt dann zu
leichte Vorgaben, die den nächsten Schätzwert weiter drücken. Die App plant den Ausweg
selbst ein: einen 20-Minuten-Maximalblock, alle 8 Wochen und immer auf einem Qualitätstag.
Nicht in Tapering- oder Erholungswochen, nicht bei Form unter −15, nicht direkt nach einer
Pause, nie über dem angegebenen Zeitbudget und mit mindestens sieben Tagen Abstand zum
letzten Maximaltest in irgendeiner Sportart — gleich, wo die Kalenderwoche endet, und
bereits absolvierte Tests mitgezählt. Ein geplanter, noch nicht absolvierter Test gilt in der
Vorschau als erledigt, damit derselbe Test nicht zweimal hintereinander auftaucht.

**Danach** liest die App das Ergebnis selbst aus: sie holt die Intervalle der absolvierten
Einheit, nimmt den längsten Block ab 15 Minuten und rechnet daraus die Schwelle — 95 % der
Durchschnittsleistung beim Rad, 5 % langsamer als die Testpace beim Laufen. Der Vorschlag
sagt dann „gemessen, nicht geschätzt" und schlägt jeden Schätzwert für dieselbe Sportart.
Übernehmen schreibt den Wert auch nach intervals.icu zurück. Ist kein durchgehaltener Block
in der Einheit, wird nichts hineingelesen — dann war es kein Test.

**Rennen als Messung.** Ein Laufrennen zwischen 3 km und Halbmarathon, das als Wettkampfziel
eingetragen ist, misst die Schwelle ebenso: die App sucht am Renntag den Lauf, der höchstens
10 % von der Renndistanz abweicht, nimmt dessen Zeit über die offizielle Distanz und rechnet
über VDOT (Daniels & Gilbert) die Pace einer vollen Stunde aus. Vorgeschlagen wird nur eine
schnellere Schwelle, bis 21 Tage nach dem Rennen. Test und Rennen sind beides Messungen, also
zählt die neuere: ein Test vor dem Rennen ist von ihm überholt. Liegt ein Test nach dem Rennen
mehr als 3 % unter der Schwelle, die das Rennen bewiesen hat, heißt es „prüfen" statt
„übernehmen". Solange ein Rennen frisch ist, schlagen auch Einheiten und Schätzungen für das
Laufen nichts vor, selbst wenn das Rennen schon übernommen ist. Der Lauftest
zählt seine 8 Wochen ab dem Rennen neu, und jeder Test hält zu einem Wettkampfziel dieselben
sieben Tage Abstand wie zu einem anderen Test.

**Schwellenwerte.** Weichen die in intervals.icu beobachteten Werte von den eingestellten
ab, schlägt die App eine Korrektur vor — Zuwächse ab 3 %, Rückgänge erst ab 6 %. Eine
Schätzung beweist eine Untergrenze, nie eine Obergrenze: dass eine Leistung *nicht*
erreicht wurde, kann auch heißen, dass sie nie versucht wurde. Übernommene Werte werden
nach intervals.icu zurückgeschrieben (`ftp` und `indoor_ftp` gemeinsam).

## Ziele

Gerechnet wird von heute bis zum Stichtag, nicht vom Wert bei Planstart: Ausgangspunkt ist,
was jetzt gemessen ist — die FTP aus dem Profil, die Zielzeit aus der Schwellenpace über
Riegel (`T = 3600 × (D / D₆₀)^1,06`) hochgerechnet. Die Prognose ist eine Spanne, keine Zahl:

- Zuwachs in zwölf Wochen: FTP 2–6 %, Rennzeit 1–3 % (Erfahrungswerte, keine Studie).
- Jede weiteren zwölf Wochen bringen das 0,6-Fache der vorigen.
- Ein alter Bestwert (höchstens drei Jahre alt) verdoppelt den oberen Rand, bis er erreicht ist.
- Gleicher Umfang wie bisher: untere Hälfte der Spanne. Ab 25 % mehr: obere Hälfte.
- Zwei eigene Schwellentests mit acht Wochen Abstand ersetzen die Erfahrungswerte.
- CTL fließt nicht ein: ohne Pulsgurt fällt er, obwohl trainiert wurde.

Liegt das Ziel in der unteren Hälfte der geltenden Spanne, heißt es „wahrscheinlich", in der
oberen „möglich", darüber „unwahrscheinlich". Dann nennt die App die Auswege: mehr Zeit, Ziel
anpassen, später.

**Planungs-Abfrage.** Drei Schritte: Ziel, Zeit, Einschätzung. Die Zeit ist mit dem gefüllt,
was zuletzt trainiert wurde; Stufe und Historie werden gelesen, nicht gefragt. Die
Einschätzung zeigt die Spanne als Schätzung, jeder Ausweg ist ein Knopf, der neu rechnet.
„Kein konkretes Ziel" ist eine eigene Wahl.

**Neue Planung.** Ist ein Ziel erreicht oder sein Termin vorbei, steht über dem Plan eine
Karte: Ergebnis eintragen (optional), dann dieselbe Abfrage. Ein Rennen aus den Aktivitäten
oder ein Schwellentest füllt das Ergebnis vor. Mit Ergebnis bleibt das Ziel als Messung für
die Prognose, ohne fällt es weg. Bis dahin steuert es nichts mehr: keine Phase, keine
Prognose.

**Leistungsstand.** Oben auf der Verlauf-Seite steht, was heute ginge, wenn es darauf ankäme —
geschätzt aus dem Training, und als Schätzung gekennzeichnet:

- **Rad:** die geschätzte FTP (eFTP), die intervals.icu täglich aus den Leistungsdaten
  rechnet, Woche für Woche über den gewählten Zeitraum. Ohne eFTP die eingetragene FTP.
- **Laufen:** die Zeit über die Distanz des Laufziels (ohne Ziel 10 km). Jeder Lauf ab 20
  Minuten und 3 km verrät aus Tempo und Puls die Leistungsfähigkeit: der Anteil an der
  Pulsreserve ist der Anteil an der Sauerstoffreserve (Swain), der Sauerstoffbedarf des Tempos
  kommt aus Daniels' Formel. Gezählt wird das obere Viertel der Läufe der letzten sechs
  Wochen — Hitze, Pulsdrift und müde Beine lassen einen Lauf nur schlechter aussehen, nie
  besser. Was ein Lauf tatsächlich bewiesen hat (ein Rennen, ein durchgezogener Tempolauf),
  ist die Untergrenze. Hügelige Läufe (über 20 Höhenmeter/km) bleiben draußen, weil die
  Formel den Anstieg nicht kennt. Ohne Puls, Maximal- und Ruhepuls: aus der Schwellenpace.
  Ein Laufrennen der letzten drei Wochen (das Rennziel, 3 km bis Halbmarathon) ist gemessen
  statt geschätzt und steht für heute, über eine andere Distanz umgerechnet (Daniels &
  Gilbert) — aber nur, wenn es schneller ist als die Schätzung: ein langsames Rennen ist der
  Tag, nicht die Form.
- **Trend:** eine Gerade durch die letzten acht Wochen sagt, wann das Ziel bei diesem Tempo
  erreicht wäre — rechtzeitig, zu spät, oder gar nicht, wenn sie nicht zum Ziel zeigt. Bis
  eine Woche nach dem Zieldatum gilt als rechtzeitig: genauer als die wöchentlichen Punkte
  ist die Prognose nicht. Zu wenige Punkte für eine Gerade sind kein Trend, auch kein flacher:
  dann rechnet die Karte mit typischem Fortschritt und sagt das so („Noch kein Trend messbar").

Ziele, die der Leistungsstand schon zeigt, stehen darunter nicht ein zweites Mal.

**Ziele anpassen.** Ein Ziel, das so nicht klappt — der Trend kommt zu spät an, zeigt nicht
zum Ziel, oder ohne Trend nennt die Prognose es „möglich“ oder „unwahrscheinlich“ —, bekommt zwei Auswege, einen Tipp
entfernt: der Wert, den das Datum hergibt („270 W bis 24.01.“), oder das Datum, das der Wert
braucht („300 W bis ~14.03.“). Gerechnet wird mit dem eigenen Fortschritt der letzten acht
Wochen, höchstens mit dem Doppelten des typischen (ein kurzer Aufschwung hält nicht ewig);
steigt der Trend nicht, mit dem typischen Fortschritt, und die Karte sagt das. Watt werden
auf Fünfer abgerundet, Zeiten auf Viertelminuten aufgerundet — immer zur erreichbaren Seite.
Ein Ausweg hebt die Latte nie, und ein Datum über zwei Jahre hinaus wird nicht angeboten.
Nennt der Name des Ziels den Wert („FTP 300 W“, „10 km unter 36:00“), zieht er mit.
Ein Ziel ohne Datum bekommt das realistische Datum als Vorschlag.

## Zwift Racing League

Eine Runde wird einmal eingetragen (Einstellungen → Zwift Racing League): pro Dienstag
Format — Scratch, Punkterennen, Mannschaftszeitfahren, Race of Truth — sowie Route und
Runden, sobald WTRL sie veröffentlicht. Routen, Distanzen und Höhenmeter kommen aus
[`zwift-data`](https://github.com/andipaetzold/zwift-data) (MIT); eine offizielle
Schnittstelle für Rennplan oder Anmeldung gibt es nicht, deshalb weiß die App nie, ob
jemand wirklich startet.

Der Plan ist für beide Ausgänge gebaut. Der Renntag ist ein Qualitätstag: das Rennen steht
zuerst, daneben je eine harte Alternative, die die Woche genauso hält. Der Tag davor ist
locker mit kurzen Antritten auf dem Rad. Keine Standortbestimmung am Renntag oder am Tag
davor, kein Krafttraining am Renntag. Eine eingetragene Pause, die heute noch läuft, geht
vor; in der Erholungswoche wird das Rennen nur freiwillig und nach einer lockeren
Alternative angeboten; bei roten Erholungswerten bleibt die Entscheidung des Plans stehen.
Ein eigener Wunsch („Heute locker") gewinnt immer.

**Belastung.** Veröffentlichte Werte je Format gibt es nicht, also schätzt die App aus den
eigenen Rennen der letzten Saison (am Aktivitätsnamen „Zwift Racing League" erkannt):
Median-IF je Art — Massenstart oder Zeitfahren; Race of Truth wie Zeitfahren, bis zwei
eigene vorliegen —, Geschwindigkeit aus einer Geraden über Höhenmeter pro Kilometer,
Streckenlänge aus Route × Runden + Anfahrt + 2,75 km (so viel länger war die Aufzeichnung
im Median als die Strecke), dazu 20 Minuten Aufwärmen. Mit weniger als zwei eigenen Rennen
oder ohne Route heißt die Schätzung „grob". Ein gefahrenes Rennen zählt als harte Einheit,
schaltet aber nie eine Progressionsstufe frei und erscheint im Verlauf als Rennen.

## Workouts in den Kalender

Optional, nur um eine Einheit auf Rolle oder Uhr zu bekommen — erkannt wird Training auch
ohne. Jede Fassung einer Einheit lässt sich einzeln senden, auch alle nebeneinander, wenn
noch offen ist, was der Tag hergibt. Dieselbe Fassung am selben Tag landet nur einmal im
Kalender; die Dauer steht dafür in der `external_id` (`coach:<datum>:<vorlage>:<minuten>`).
Der Server erzeugt ein `WORKOUT`-Event mit Beschreibung in intervals.icu-Syntax.
Zielangaben sind Prozentwerte von FTP bzw. Schwellenpace, damit intervals.icu immer mit
den dort hinterlegten Werten rechnet; die App zeigt zusätzlich die absoluten Watt- und
Pace-Bereiche an.

**Zielgeräte je Sportart.** intervals.icu leitet je Konto weiter, nicht je Einheit — es gibt
dort nur einen Schalter pro Plattform. Die App hält die Zuordnung deshalb selbst (Laufen →
Garmin, Rad → Zwift und Wahoo, beliebig kombinierbar) und stellt die Schalter unmittelbar
vor jedem Senden auf die Sportart der Einheit um. Eine Sportart ohne Zuordnung bleibt
unangetastet. Geschrieben wird immer nur das einzelne Feld: ein PUT mit dem kompletten
Athletenprofil lehnt intervals.icu mit 403 ab.

## Darstellung

Hell, dunkel oder nach Systemeinstellung, umschaltbar in der Kopfzeile jeder Ansicht. Die
Wahl liegt im `localStorage` und wird vor dem ersten Rendern angewendet, damit die Seite
nie kurz im falschen Modus aufblitzt. Die Schrift (Overpass)
ist mit ausgeliefert und wird nicht von Google geladen — bei Gesundheitsdaten auf der
Seite wäre die Übertragung der Besucher-IP an Dritte nicht vertretbar.

## Ganze Woche

Der Plan steht für drei Tage. „+ Ganze Woche zeigen“ unter der Linie zeigt sieben; die
Wahl merkt sich der Browser. Die Tage ab dem vierten sind als **Ausblick** markiert: sie
werden mit denselben Regeln gerechnet (nie zwei harte Tage hintereinander, nie drei
Ruhetage am Stück), setzen aber voraus, dass bis dahin alles wie geplant läuft. Was vorher
trainiert oder ausgelassen wird, verschiebt sie.

## Sprache

Die App gibt es deutsch und englisch. Ohne Wahl entscheidet die Sprache des Browsers
(deutsch für deutsche Browser, sonst englisch), der Schalter DE/EN in der Kopfzeile
überschreibt das und wird im Browser gemerkt.

- **Ein Satz, eine Stelle.** Jeder Satz steht deutsch im Code und geht durch `t()`; die
  englische Fassung liegt in `src/coach/i18n/en.ts` unter genau diesem deutschen Satz als
  Schlüssel. Die Logik und ihre Tests lesen sich dadurch wie vorher. Fehlt eine
  Übersetzung, bleibt der Satz deutsch, und `tests/i18n-catalogue.test.ts` schlägt fehl,
  bis sie ergänzt ist (`npx tsx scripts/i18n-keys.ts` listet, was fehlt).
- **Sprache je Anfrage.** Auch der Server schreibt Sätze (Begründungen, Hinweise, Namen der
  Einheiten). Der Browser schickt seine Sprache im Header `X-Etmal-Lang` mit; sie gilt
  über `AsyncLocalStorage` für genau diese Anfrage (`server/lang.ts`, im Worker über das
  Flag `nodejs_als`). `tests/i18n-plan.test.ts` prüft, dass der Plan in beiden Sprachen
  dasselbe entscheidet.
- **Namen der Einheiten.** Eine Einheit landet in der Sprache im Kalender, in der sie
  gesendet wurde. Erkannt wird sie in beiden (`namesOf` in `library.ts`), ein Wechsel der
  Sprache bricht also nichts.
- **Strava-Zusammenfassung.** Der Cron hat keine Anfrage und damit keine Sprache. Er
  schreibt in der Sprache, in der die App zuletzt gelesen wurde: sie wird an der
  Strava-Verbindung gemerkt (`lang` in `worker/strava-store.ts`), ohne Eintrag deutsch.
  Ein Absatz der App wird in beiden Sprachen als ihrer erkannt und ersetzt.
- **Nicht übersetzt:** Datenschutzerklärung und Impressum — die deutsche Fassung gilt, die
  englische Ansicht sagt das dazu.

## Als App installieren, offline

Ein Service Worker (`src/sw/`) hält die Programmdateien: Skript, Styles, Schriften und die
Seite selbst. Die App öffnet dadurch sofort und lässt sich installieren. Ohne Verbindung
öffnet sie aus diesen Dateien, sagt, dass sie offline ist, und macht von selbst weiter,
sobald das Netz zurück ist. **Trainings- und Gesundheitsdaten werden nie gehalten:**
`/api/`, `/auth/` und `/healthz` gehen immer an den Server (`src/sw/strategy.ts`, getestet).

## Tests und Lint

`npm test` (Vitest), `npm run lint` (Biome, nur Lint, kein Formatter) und `npm run e2e`
(Playwright). Die Browser-Tests bauen die App, starten den Demo-Worker lokal und prüfen
Anmeldung, Plan, ganze Woche, Sprachwechsel und Offline-Verhalten. Im Workflow laufen sie
als eigener Job und halten das Deployment nicht auf.

## Warteliste (Brevo)

Solange die App im Einzelbetrieb läuft, zeigt `etmal.coach` Besuchern die Landingpage mit
einer Warteliste; der Betreiber meldet sich unter `/login` an. Im Mehrbenutzer-Betrieb steht
dort stattdessen „Mit intervals.icu anmelden".

Die Adresse wird nicht gespeichert, sondern per `POST /v3/contacts/doubleOptinConfirmation`
direkt an Brevo gegeben. Brevo schickt die Bestätigungsmail (Double-Opt-In), nimmt die Adresse
erst nach dem Klick in die Liste auf, hält den Einwilligungsnachweis und den Abmeldelink. Der
Bestätigungslink führt zurück auf `/warteliste/bestaetigt`. Die Route ist ohne Sitzung
erreichbar, nimmt nur eine Adresse an, erlaubt fünf Versuche pro IP und Stunde und hat ein
unsichtbares Köderfeld gegen Bots. Ohne die drei Secrets antwortet sie „noch nicht eingerichtet".

```bash
npx wrangler secret put BREVO_API_KEY           # Brevo → SMTP & API → API-Schlüssel
npx wrangler secret put BREVO_LIST_ID           # Zahl, Kontakte → Listen
npx wrangler secret put BREVO_DOI_TEMPLATE_ID   # Zahl, Vorlage mit Double-Opt-In-Link
```

Alternativ als gleichnamige Secrets im GitHub-Repository: der Deploy-Workflow gibt gesetzte
`BREVO_*`-Secrets mit jedem Deployment an den Worker weiter.

Ein Anzeigen-Link kann einen Code mitgeben, etwa `https://etmal.coach/?c=rd-b-de`. Steht unter
seinen Teilen ein `b`, zeigt die Landingpage die Überschrift zur Anzeige über kurze Einheiten
(„Der Trainingsplan für Wochen mit wenig Zeit."), sonst die über die tägliche Wahl. Gezählt wird
dabei nichts.

Die Bilder der Landingpage (`public/landing/de/` und `public/landing/en/`, je Sprache dieselben drei
Dateien) sind aus synthetischen Daten der Demo erzeugt, nie aus
einem echten Konto.

## Mehrbenutzer-Betrieb

Die App kennt zwei Modi und schaltet automatisch um:

| | Einzelbetrieb | Mehrbenutzer |
|---|---|---|
| Aktiv wenn | `INTERVALS_API_KEY` gesetzt | `INTERVALS_CLIENT_ID`, `INTERVALS_CLIENT_SECRET`, `SESSION_SECRET` gesetzt |
| Zugang | ein gemeinsames Passwort, dann Sitzungs-Cookie | „Mit intervals.icu anmelden" (OAuth) |
| Zugangsdaten | ein persönlicher API-Key im Secret | pro Nutzer ein OAuth-Token, verschlüsselt in KV |
| Konfiguration | ein Datensatz | ein Datensatz je Athlet |

intervals.icu verlangt für Apps mit mehreren Nutzern ausdrücklich OAuth. Der Client wird
über das Formular unter `https://intervals.icu/oauth/apply` beantragt (angemeldet als der
Athlet, dem die App gehören soll) — mit App-Name, Beschreibung, Website-URL, quadratischem
Logo (≥128 px), Datenschutz-URL und den Redirect-URIs. Bis zur Freigabe steht die App auf
„Pending“ und der OAuth-Flow funktioniert noch nicht; Client-ID und Secret gibt es aber
sofort unter „Manage App“ in `/settings/apps`. Text für den Antrag:
[docs/oauth-request-email.md](oauth-request-email.md).

Angefragte Scopes, kommagetrennt wie intervals.icu sie erwartet:
`ACTIVITY:READ,WELLNESS:READ,CALENDAR:WRITE,SETTINGS:WRITE` — lesen, Einheiten planen und
auf Klick Schwellen und Geräte-Uploads in den Einstellungen setzen, nichts löschen.
`GET /athlete/{id}` (Profil, Zeitzone, Geräte) braucht laut David `SETTINGS:READ`
([Forum, Beitrag 47](https://forum.intervals.icu/t/intervals-icu-oauth-support/2759/47)).

Sobald der Client da ist:

```bash
npx wrangler secret put INTERVALS_CLIENT_ID
npx wrangler secret put INTERVALS_CLIENT_SECRET
npx wrangler secret put SESSION_SECRET      # z. B. openssl rand -base64 32
npm run deploy
```

Der Redirect-URI wird aus der Request-Origin abgeleitet, dieselbe Codebasis funktioniert
also unter `localhost` und in Produktion. Solange `INTERVALS_CLIENT_ID` fehlt, bleibt der
Einzelbetrieb unverändert aktiv — ein bestehendes Deployment bricht nicht.

**Gespeichert wird:** OAuth-Token (AES-GCM-verschlüsselt mit `SESSION_SECRET`) und die
Zielkonfiguration je Athlet. Trainings- und Gesundheitsdaten werden bei jedem Aufruf frisch
von intervals.icu geholt und nicht abgelegt.

**Sitzungen:** in beiden Modi dasselbe HMAC-signierte Cookie — `HttpOnly` (für
JavaScript unsichtbar, also auch für fremdes), `Secure`, `SameSite=Lax` (kein Versand bei
Anfragen von fremden Seiten), `Path=/`, 30 Tage Laufzeit. Es enthält nur Athlet und
Ablaufzeitpunkt; ohne gültige Signatur ist es wertlos. Jeder Aufruf schiebt den Ablauf
wieder auf 30 Tage vor (höchstens einmal täglich neu gesetzt), eine Sitzung ohne Nutzung
endet also nach einem Monat von selbst. „Abmelden" löscht das Cookie sofort.

Signiert wird im Mehrbenutzer-Betrieb mit `SESSION_SECRET`. Im Einzelbetrieb genügt
`APP_PASSWORD` als Schlüssel — eine Passwortänderung beendet dadurch alle Sitzungen.
Optional lässt sich auch dort `SESSION_SECRET` setzen, dann überleben Sitzungen den
Passwortwechsel. Der OAuth-`state` läuft über ein eigenes kurzlebiges Cookie gegen CSRF.

**Rechtliches:** HRV, Ruhepuls und Schlaf sind Gesundheitsdaten nach Art. 9 DSGVO.
`/datenschutz` und `/impressum` liegen als Entwurf bei und müssen vor der Veröffentlichung
mit echten Angaben gefüllt werden.

## Soll und Ist, Strava

Unter jeder erkannten Einheit steht der Soll-Ist-Vergleich. Liefert intervals.icu die Streams
(Leistung, beim Laufen Tempo, dazu Puls), zeichnet die Karte den **Verlauf**: die Kurve über den
Zielkorridoren, gefüllt dort, wo sie im Korridor lag, der Puls als eigener Streifen darunter. Der
Worker dampft die Streams auf höchstens 720 Punkte ein (Rad 10-s-, Lauf 30-s-Mittel). Ohne
Streams — Becken, keine Leistungsmessung, Intervalle ohne Position — bleibt der Blockstreifen.
„Bild teilen“ zeichnet dieselbe Ansicht als 1080 × 1080-PNG fürs Teilen-Menü des Handys.

**Pulsaufzeichnung prüfen.** Eine Uhr am Handgelenk zeichnet nicht immer den Puls auf: sie zählt
die Schritte statt der Herzschläge, sitzt zu locker und misst viel zu wenig, oder verliert minutenlang
den Kontakt. Die Karte prüft deshalb den Puls gegen die Arbeit (`src/coach/heart-check.ts`). Der
Puls folgt Leistung bzw. Tempo verzögert (15 bis 90 Sekunden, nach harter Arbeit fällt er
langsamer, als er steigt), steigt über der Schwelle minutenlang weiter und driftet über die Einheit
nach oben. Dieser Zusammenhang wird an der Einheit selbst angepasst — nur an den drei Fünfteln, die
am besten passen, damit eine lange Störung ihn nicht zu sich herüberzieht. Wo die Messung länger als
anderthalb Minuten in eine Richtung um mehr als 10 Schläge (bzw. das Dreifache des eigenen Rauschens)
danebenliegt, war es nicht das Herz. Beim Laufen wird das Tempo vorher um die Steigung bereinigt
(Energiekosten nach Minetti), sonst sähe jeder Anstieg wie ein Messfehler aus; dafür liest die App
bei Läufen zusätzlich Höhe und Strecke.

Ab zwei Minuten Störung steht unter der Einheit ein Vermerk: wo, wie lange, in welche Richtung. Sind
mindestens zehn Minuten und zwei Fünftel der Einheit sauber, schätzt die App den Puls der gestörten
Abschnitte aus dem angepassten Zusammenhang, an den Rändern an die echte Messung angeschlossen.
Geschätztes ist in der Kurve gestrichelt und an den Zahlen mit „~“ markiert, und der Vermerk nennt
den bereinigten Schnitt neben dem aufgezeichneten. Reicht die saubere Messung nicht, wird der Puls
dort ausgeblendet statt falsch gezeigt.

**Zurückschreiben.** Unter dem Vermerk steht „In intervals.icu korrigieren“. Der erste Tipp sagt,
was sich ändert (wie viele Minuten, der Schnitt vorher und nachher) und dass die App es nicht
rückgängig machen kann; erst „Überschreiben“ schreibt. Der Server schätzt dafür neu, statt die Werte
des Browsers zu nehmen, und schreibt nur, wenn die Schätzung noch die bestätigte ist — sonst 409.
Geschrieben wird per `PUT /activity/{id}/streams` nur der Stream `heartrate`, Probe für Probe gleich
lang wie die Aufzeichnung: saubere Proben unverändert, gestörte durch die Schätzung ersetzt. Leistung,
Tempo und alles andere bleiben unangetastet. Dazu kommt ein Vermerk an der Aktivität
(`POST /activity/{id}/messages`), damit die Änderung nie für die Aufzeichnung gehalten wird. Danach
liest sich die Aufzeichnung sauber, und der Knopf verschwindet.

Nur im Einzelbetrieb: der persönliche API-Key darf Aktivitäten schreiben, der OAuth-Zugriff fragt
bewusst nicht nach `ACTIVITY:WRITE`, weil dieser Scope auch das Löschen von Aktivitäten erlaubt.
Ist der Puls zu kaputt für eine Schätzung, wird nichts geschrieben — auf der Karte ausblenden ist
in Ordnung, upstream löschen nicht. Streams hochladen dürfen bei intervals.icu laut Forum nur
Supporter; lehnt intervals.icu ab, sagt die Karte das.

**Fahrten ohne Watt und Puls.** Fährt man draußen ohne Wattmesser und ohne Pulsgurt, hat die
Fahrt bei intervals.icu keinen Load — und eine Aktivität ohne Load zählt hier für nichts: nicht als
erledigt, nicht für Fitness und Ermüdung. Solche Fahrten liest die App aus Tempo und Höhenprofil
(`src/coach/speed-power.ts`): Rollwiderstand, Luft und Steigung bremsen, was der Fahrer darüber
hinaus leistet, steckt in der Beschleunigung. Aus der geschätzten Leistung kommen Load und Zeit in
den Zonen. Ist die Fahrt mit einer gesendeten Einheit gekoppelt, sucht die App deren Sätze: jedes
Muster (etwa 6 × 40/20) wird Sekunde für Sekunde über die Fahrt geschoben, in Reihenfolge und ohne
Überlappung, dort, wo die Arbeit am deutlichsten über den Pausen liegt. Ein Satz gilt als
*erkannt*, wenn seine Arbeit mindestens 30 % der FTP über den Pausen und bei drei Vierteln des
Ziels liegt; Abfahrten, Bremsen und Ampeln zählen nicht mit.

Wind und Sitzposition kennt die App nicht. Die Lage der Sätze ist davon kaum berührt, die Watt
schon: bei Wind liegen sie leicht um ein Drittel daneben, und zwar eher zu hoch — Rückenwind hebt
das Tempo mehr, als Gegenwind es senkt. Deshalb gewichtet der Load die 30-Sekunden-Mittel im
Quadrat statt in der vierten Potenz wie die normalisierte Leistung, die sonst vor allem den Wind
gewichten würde. Alles daraus ist als geschätzt markiert („~70 TSS geschätzt“); eine so erkannte
Einheit gilt höchstens als *ähnlich*, die Übereinstimmung von intervals.icu (ohne Watt nur die
Dauer) fällt weg, und eine Stufe schaltet sie allein nicht frei.

Gelesen werden Fahrten draußen (nicht auf der Rolle) der letzten 14 Tage, höchstens zwei neue pro
Plan, jede genau einmal: das Ergebnis liegt in der Konfiguration (`rideEstimates`), damit die Fahrt
auch später für die Fitness zählt, ohne die Streams erneut zu laden.

**Strava** ist optional und in beiden Modi möglich. Das Gerät lädt weiter selbst zu Strava hoch;
die App schreibt nur die Auswertung als Absatz in die Beschreibung der passenden Aktivität
(gleiche Sportart, Start höchstens zehn Minuten auseinander). Eigener Text bleibt stehen, ein
zweiter Lauf ersetzt nur den eigenen Absatz. Bilder nimmt die öffentliche Strava-API nicht an —
daher der Verlauf als Zeile aus Blockzeichen. Puls steht bewusst nicht darin: Strava lässt ihn
pro Aktivität verbergen, eine Beschreibung würde ihn trotzdem zeigen.

Geschrieben wird automatisch per Cron und auf Knopfdruck unter jeder Einheit. Der Cron läuft
alle 30 Minuten, fragt intervals.icu aber nur für Tage, für die die App eine Einheit
vorgeschlagen hat, und nur ab 6 Uhr Ortszeit (gestern bis mittags). Eine geschriebene
Auswertung schließt den Tag nicht ab, denn auf das Schwimmen am Morgen kann abends ein Lauf
folgen. Je länger nichts geschrieben wird, desto seltener schaut er: nach 30, 60, dann alle
120 Minuten, gezählt ab 6 Uhr oder ab der zuletzt geschriebenen Auswertung
(`worker/strava-schedule.ts`). Gespeichert wird dafür nichts, denn ein KV-Schreibzugriff pro
Blick würde das Tageskontingent des Gratis-Plans (1.000) schon bei wenigen Dutzend
Strava-Nutzern aufbrauchen. So kostet ein Strava-Nutzer rund 20–30 statt 144
intervals.icu-Anfragen am Tag. Einrichtung:

1. Strava-Abo (seit Juni 2026 Voraussetzung für API-Zugang) und unter
   <https://www.strava.com/settings/api> eine App anlegen. *Authorization Callback Domain* =
   Domain des Workers, z. B. `intervals-coach.example.com`.
2. Secrets setzen und deployen:

   ```bash
   npx wrangler secret put STRAVA_CLIENT_ID
   npx wrangler secret put STRAVA_CLIENT_SECRET
   npm run deploy
   ```

3. In der App: Einstellungen → Strava → „Mit Strava verbinden“.

Neue Strava-Apps bedienen einen Athleten, per Self-Upgrade bis zehn; darüber verlangt Strava
ein Review. Scopes: `activity:read_all` (auch private Aktivitäten finden) und `activity:write`.
Die Verbindung liegt verschlüsselt in KV und folgt derselben Frist wie das Konto; die Schreibzugriffe
des Crons verlängern sie nicht. „Strava trennen“ und das Löschen des Kontos entziehen der App auch
auf Strava den Zugriff.

## Dashboard

`/dashboard` zeigt Radfahrten der letzten 8, 12 oder 26 Wochen: Wochenlast mit Mittel der vier
Wochen davor, Effizienz getrennt nach drinnen und draußen mit Trend über 4 Wochen, Kennzahlen je Fahrt und zwei Puls-Regeln auf dem ruhigen Block einer
Fahrt (Puls-Drift, Puls über der eigenen Basis). Fahrten ohne ruhigen Block bekommen keine
Aussage; die Abdeckung sagt, wie viele das sind. Ab 1100 px Breite ein Cockpit aus sechs
Kacheln, ein Klick holt eine groß nach vorn; schmaler eine einfache Ansicht. Wo eine Zahl eine
Richtung hat, steht „↑ besser“ oder „↓ besser“ daneben. Warum so: [adr/0001-dashboard.md](adr/0001-dashboard.md).

## Demo

Ein eigener Worker mit Beispieldaten zum Zeigen, ohne intervals.icu und ohne echte
Daten: eine erfundene Athletin, ein Jahr Training, eine ausgefallene Einheit kurz vor heute
und ein B-Rennen vom vorletzten Sonntag ohne Ergebnis, also mit der Karte Neue Planung.
Zugang mit `DEMO_PASSWORD`, jeder Besucher in seiner eigenen Sandbox, die nach zwei Stunden
verfällt. Einrichten, zurücksetzen, weitergeben: [docs/demo.md](demo.md).

```bash
npm run deploy:demo     # Umgebung "demo" in wrangler.jsonc, nie automatisch
npm run demo:server     # dieselben Daten lokal auf :8787, ohne Anmeldung; dazu npm run dev:web
npm run demo:server -- fresh   # ohne Konfiguration: zeigt Onboarding und Planungs-Abfrage
```

## Struktur

```
src/coach/     reine Trainingslogik, ohne IO — hier liegt die gesamte Fachlichkeit
  fitness.ts   CTL/ATL/TSB, Reiz-Erkennung aus vergangenen Aktivitäten
  readiness.ts HRV-, Ruhepuls-, Schlaf- und Form-Flags gegen die 30-Tage-Baseline
  phase.ts     Rang der Ziele und Budget harter Einheiten
  season.ts    Saison als Vier-Wochen-Blöcke, rückwärts vom steuernden Ziel
  volume.ts    trainierte Minuten je Woche, Wochenbudget
  week-target.ts  Wochenziel in Minuten, Lauf-Deckel, vorgeschlagene Länge
  measurement.ts  wann ein Block misst: Schwellentest oder Rennen
  library.ts   Workout-Bibliothek (Rad, Lauf, Schwimmen) und Kraftübungen
  variant.ts   leitet aus jeder Einheit die Kurzfassung ab
  engine.ts    Regel-Engine für die nächsten Tage
  progression.ts  Stufen je Workout-Familie, aus tatsächlich absolvierten Einheiten
  adherence.ts absolviert, getauscht, ausgefallen — die letzten sieben Tage
  heart-check.ts  Pulsaufzeichnung gegen die Arbeit prüfen, Störungen schätzen
  speed-power.ts  Leistung aus Tempo und Höhenprofil, Sätze in Fahrten ohne Wattmessung
  threshold-drift.ts  Abgleich der Schwellenwerte mit intervals.icu
  config-schema.ts    Validierung und Migration der gespeicherten Konfiguration
  forecast.ts     Prognose der Ziele als Spanne, mit Auswegen
  planning.ts     Planungs-Abfrage: Entwurf aus Ziel und Zeit
  replan.ts       Neue Planung nach einem erreichten oder vergangenen Ziel
  steady-block.ts ruhiger Block einer Fahrt und die zwei Puls-Regeln darauf
  dashboard.ts Wochen, Fahrten und Auswertung für das Dashboard
  standing.ts     Leistungsstand: eFTP und Laufzeit aus Tempo und Puls, Trend zum Ziel
  goal-options.ts Auswege für Ziele, die so nicht klappen: anderer Wert oder anderes Datum
server/        intervals.icu-Client, HTTP-Routen, Node-Entry für die Entwicklung
  source.ts    IntervalsSource: was die Routen lesen und schreiben, ohne das Wie
  demo/        Beispieldaten für die Demo und ihre Quelle hinter derselben Schnittstelle
worker/        Cloudflare-Worker-Entry
  oauth.ts     intervals.icu OAuth: Authorize-URL, Code-Tausch, Refresh
  session.ts   signierte Session-Cookies, OAuth-state
  login-throttle.ts  Fehlversuche pro IP, 15-Minuten-Fenster
  crypto.ts    HMAC-Signatur und AES-GCM-Verschlüsselung (Web Crypto)
  users.ts     Nutzer- und Konfigurationsspeicher in KV, je Athlet
  strava*.ts   Strava: OAuth und API, Speicher, Abgleich, Routen, Cron
  demo.ts      Demo-Betrieb: eigener Login, Sandbox je Besucher, keine echten Zugänge
src/ui/        React-Oberfläche
  styles/      Designrichtung „Messgerät“, Tokens für hell und dunkel
  theme.ts     Moduswahl, gespeichert je Browser
  dashboard/   Cockpit für breite Bildschirme, einfache Ansicht fürs Handy
  language.ts  Sprache des Browsers, vor dem ersten Rendern gesetzt
src/coach/lang.ts     t(): jeder Satz steht deutsch im Code, das Englische im Katalog
src/coach/i18n/en.ts  der englische Katalog, Schlüssel ist der deutsche Satz
src/sw/        Service Worker: hält nur die Programmdateien, nie Daten
server/lang.ts Sprache je Anfrage (AsyncLocalStorage)
tests/         Vitest (npm test)
e2e/           Playwright gegen den lokalen Demo-Worker (npm run e2e)
scripts/demo-preview.ts  was der Demo-Zugang an einem Tag zeigt, durch die echten Routen
scripts/demo-server.ts   API mit den Demo-Daten für die lokale Entwicklung, ohne Anmeldung
scripts/i18n-keys.ts     listet Sätze ohne englische Fassung
```

## Konfiguration

`config/athlete.json` wird beim ersten Start angelegt und ist über die Einstellungen in
der App editierbar (FTP, Schwellenpace, Gewicht, Einheiten pro Woche, Zeitbudget, Ziele
mit optionalem Zieldatum). „FTP & Pace von intervals.icu holen“ übernimmt die Werte aus
den dortigen Sport-Settings.

Einstellbar sind außerdem die trainierten Sportarten samt Schwellenwert je Sportart, die
Ausrüstung fürs Krafttraining und ein Bereich statt einer festen Zahl an Einheiten pro
Woche (`min`/`max`).

## Lizenz

**Alle Rechte vorbehalten.** Der Quellcode ist einsehbar, aber nicht zur Nutzung,
Vervielfältigung oder Abwandlung freigegeben. Ohne ausdrückliche Lizenz gilt das
gesetzliche Urheberrecht.
