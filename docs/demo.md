# Demo-Zugang

Etmal mit Beispieldaten, zum Zeigen in Bewerbungen und Gesprächen. Eine erfundene
Athletin (Rad, Lauf, Schwimmen) mit einem Jahr Training: ruhige Grundlage, danach zwölf
strukturierte Wochen im 3:1-Rhythmus mit Schwellentests, einer Erkältung
als eingetragener Pause und einer ausgefallenen Qualitätseinheit kurz vor heute. Am
Plan sieht man so, wie die App nach einem Ausfall umplant. Ein B-Rennen über 10 km vom
vorletzten Sonntag hat kein Ergebnis: über dem Plan steht deshalb die Karte Neue Planung. Alles liegt relativ zu
„heute“, die Demo wirkt also an jedem Tag aktuell, und derselbe Tag ergibt immer
dieselben Daten.

Keine echten Trainingsdaten, auch nicht vom Betreiber. Die Demo ruft intervals.icu nie auf
und braucht keinen API-Key.

## Wie sie gebaut ist

- **Eigener Worker** (`formkurve-demo`, Umgebung `demo` in `wrangler.jsonc`) mit eigenem
  KV-Namespace. Mit dem echten Worker teilt er nichts.
- **Dieselben Routen, andere Datenquelle.** Plan, Verlauf und Soll/Ist laufen durch
  `server/routes.ts` wie bei echten Nutzern. Statt `httpSource` (intervals.icu) steckt
  `fixtureSource` (`server/demo/`) hinter der Schnittstelle `IntervalsSource`.
- **Strikte Trennung.** `worker/demo.ts` importiert weder Nutzerspeicher noch OAuth noch
  Strava. Ist neben `DEMO_MODE` ein intervals.icu- oder Strava-Zugang (oder `APP_PASSWORD`)
  gesetzt, verweigert der Worker den Start und nennt den Namen der Variable.
- **Sandbox je Besucher.** Jede Anmeldung bekommt eine eigene Kopie der Einstellungen.
  Pausen, „Heute hart/locker/Pause“ und Einstellungen funktionieren, verfallen aber zwei
  Stunden nach der letzten Änderung (KV-TTL). Danach gilt wieder der Ausgangszustand.
  Was ein Besucher ändert, sieht kein anderer.
- **Kein Schreiben nach außen.** „In den Kalender“, Schwelle übernehmen nach intervals.icu
  und Puls korrigieren antworten mit „Demo mit Beispieldaten: hier wird nichts an
  intervals.icu gesendet.“ Strava, Warteliste und Konto löschen gibt es in der Demo nicht.
- **Hinweis in der UI.** „Demo mit Beispieldaten“ steht in der Kopfzeile jeder Ansicht.

## Einmalig einrichten

```bash
npm run deploy:demo                                  # legt Worker und KV-Namespace an
npx wrangler secret put DEMO_PASSWORD --env demo     # frei wählbar
```

Den KV-Namespace legt Wrangler beim ersten Deploy selbst an (automatisches Provisioning,
deshalb steht in `wrangler.jsonc` keine id). Bis `DEMO_PASSWORD` gesetzt ist, antwortet
die Demo mit „Nicht konfiguriert“. Das Secret wirkt sofort, ein zweiter Deploy ist nicht nötig.

Die Demo läuft unter **https://demo.etmal.coach/**; ohne eigene Adresse liegt sie unter
`https://formkurve-demo.<dein-subdomain>.workers.dev`. Für eine
eigene Adresse (z. B. `demo.etmal.coach`) im Cloudflare-Dashboard beim Worker
`formkurve-demo` unter *Settings → Domains & Routes* eine Custom Domain hinzufügen.

Der GitHub-Workflow deployt bei jedem Push auf `main` auch die Demo (Job *Demo-Worker*),
mit demselben Cloudflare-Token wie die Produktion; sie bleibt damit auf dem Stand der App.
Ist in GitHub das Secret `DEMO_PASSWORD` gesetzt, geht es mit; sonst bleibt das Passwort,
das beim Worker liegt. Von Hand geht es weiter mit `npm run deploy:demo`.

**Nicht setzen** in der Umgebung `demo`: `INTERVALS_*`, `APP_PASSWORD`, `STRAVA_*`. Optional
ist `SESSION_SECRET`. Dann signiert er die Sitzungen statt des Demo-Passworts, und ein
Passwortwechsel beendet sie nicht mehr.

## Zugang weitergeben

Adresse und Demo-Passwort, zum Beispiel im Anschreiben:

> Etmal lässt sich mit Beispieldaten ausprobieren: demo.etmal.coach, Passwort `…`

Jeder, der sich anmeldet, landet in seiner eigenen Sandbox. Ein Passwort für alle reicht
also. Pro Bewerbungsrunde ein eigenes Passwort zu nehmen, schadet aber nicht.

## Zurücksetzen

- **Automatisch:** Änderungen eines Besuchers verfallen zwei Stunden nach seiner letzten
  Änderung.
- **Alle Sitzungen beenden:** Demo-Passwort ändern
  (`npx wrangler secret put DEMO_PASSWORD --env demo`). Alte Cookies werden damit ungültig
  (außer `SESSION_SECRET` ist gesetzt).
- **Alle Sandboxen sofort löschen:**

  ```bash
  npx wrangler kv key list --binding COACH_CONFIG --env demo --remote --prefix demo-sandbox: \
    | jq -r '.[].name' \
    | xargs -I{} npx wrangler kv key delete --binding COACH_CONFIG --env demo --remote {}
  ```

- **Demo abschalten:** `npx wrangler delete --env demo`. Die Produktion bleibt davon
  unberührt.

## Lokal

```bash
cp .dev.vars.demo.example .dev.vars.demo   # nur DEMO_PASSWORD, keine echten Secrets
npm run cf:demo                            # wrangler dev --env demo
npm run demo:preview                       # Plan und Verlauf der Demo als Text
npm run demo:preview -- 2026-12-24         # … an einem beliebigen Tag
```

Die Demo legt alles um heute herum an. Mit der Variable `DEMO_TODAY` (JJJJ-MM-TT) gilt ein
fester Tag statt der Uhr. Die Browser-Tests in `playwright.config.ts` setzen so einen Tag mit
Intervallkern, damit sie nicht vom Datum abhängen.

## Dateien

| Datei | Inhalt |
|---|---|
| `server/source.ts` | Schnittstelle `IntervalsSource`, `httpSource` für intervals.icu |
| `server/demo/fixtures.ts` | Generator der Beispieldaten (Seed, relativ zu heute) |
| `server/demo/source.ts` | `fixtureSource`: dieselbe Schnittstelle, ohne Netz |
| `worker/demo.ts` | Demo-App: Login, Sandbox, Trennung |
| `src/ui/components/DemoBadge.tsx` | Hinweis „Demo mit Beispieldaten“ |
| `tests/demo-*.test.ts`, `tests/worker-demo.test.ts` | Fixtures, Planer, Demo Ende zu Ende |
