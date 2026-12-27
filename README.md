# Etmal

A training planner for endurance athletes. It reads the last months of training and
wellness data from [intervals.icu](https://intervals.icu) and plans the next three days
of cycling, running and swimming. Each day shows every sport as an equal alternative,
recommends the one that helps most today, and offers each session in a shorter version
for days that turn out busier than planned.

I built it for my own training and use it myself. The repository and the Cloudflare
Worker are still called `intervals-coach`.

## Screenshots

| Plan | Progress | Settings |
|---|---|---|
| ![The week as a line of days: today with one session per sport, the days ahead as an outlook](docs/screenshots/plan.png) | ![Fitness and fatigue, the season's phases, weekly load and progression levels](docs/screenshots/progress.png) | ![Sports with thresholds, time budgets and goals](docs/screenshots/settings-dark.png) |

Taken from the demo, which runs on synthetic data for a fictional athlete.

After a session, planned and actual are compared interval by interval; the comparison can
be shared as a picture:

<img src="public/landing/en/soll-ist.png" alt="Planned versus actual for a ride with three intervals: the power held over the target corridors" width="420" />

## What it does

- **Plans from what actually happened.** Fitness and fatigue (CTL/ATL/TSB), a readiness
  score from HRV, resting heart rate and sleep against a 30-day baseline, and a training
  phase derived from the next goal. A missed week or a spontaneous hard day shifts the
  plan instead of breaking it.
- **Three time budgets instead of one limit.** Every session comes in an "always works",
  a "normal" and a "good day" version, shortened by rules that keep the training stimulus.
  A time slider adds easy base to the session on a day with more time — never more
  intervals — for as long as the time set, saying where that goes past what fitness and
  recent long sessions suggest. A second slider sets the minute the intervals begin.
- **Recognises completed sessions** from time in zones, unlocks the next progression
  level, schedules a 20-minute all-out threshold test every ten weeks — no check-ups in
  between, the plan already adapts to every session — and suggests threshold updates.
- **Shows where you stand:** estimated FTP and the race time over the goal distance, read
  from pace and heart rate of every run, with the trend of the last weeks towards the goal.
- **Reads critical power and W′ from your best rides** of the last ninety days — and checks
  the efforts first: where one was not all out it shows no number, but names the effort that
  is missing, and the plan puts that one test (3 to 20 minutes) on a suitable quality day.
- **Says when the same training will not bring more.** Fitness closes in on the average
  daily load and stops there, so the last four weeks already show where the curve will
  flatten. Before it does, the progress page names that level, how many minutes of easy
  training a week lift it, and whether the time budget leaves room for them.
- **Checks heart-rate recordings** against the work done, flags wrist-sensor artefacts
  and estimates the affected segments, clearly marked as estimates.
- **Reads rides recorded without power or heart rate** from speed and the elevation
  profile: estimates the load so the ride counts, and finds the sets of the session it
  was paired with — marked as an estimate, never enough on its own to unlock a level.
- **Sends workouts** to the intervals.icu calendar and on to Zwift, Wahoo or Garmin, and
  optionally writes a summary to the matching Strava activity.
- **The whole week on request.** The plan stands for three days; one tap shows seven,
  with the days past the third marked as an outlook that shifts with what is trained
  until then.
- **A dashboard for rides** at `/dashboard`: weekly load, efficiency and two heart-rate
  rules on the steady block of each ride. Wide screens get six tiles on one screen; a click
  lifts one to the front, and a ride is read with a slider. Efficiency is split indoor and
  outdoor with a four-week trend, and the numbers that have a better direction say so.
  Phones get a simple view.
- **German and English.** The interface and everything the coach writes — reasons, notes,
  workout names, the text sent to the calendar — follow the browser's language or the
  switch at the top, and so does the summary written to Strava. The legal pages are
  German only.
- **Installs as an app.** A service worker keeps the program files, so it opens at once
  and says so when it is offline. Training and health data are never cached.
- **Single-user and multi-user mode:** a password-protected personal deployment, or
  "Sign in with intervals.icu" via OAuth.

## Stack

React 19 · TypeScript · Vite · Hono · Cloudflare Workers + KV · Vitest · Playwright · Biome · GitHub Actions

## Getting started

```bash
cp .env.example .env        # intervals.icu API key + athlete ID
npm install
npm run dev                 # API on :8787, UI on :5173
npm test                    # Vitest
npm run lint                # Biome
npm run e2e                 # Playwright against the local demo Worker
npm run demo:preview        # plan from synthetic data, no API access needed
```

Deployment to Cloudflare Workers (`npm run deploy`), the GitHub Actions workflow and the
multi-user setup are described in the full documentation (German):
[docs/README.de.md](docs/README.de.md).

**Demo:** a separate Worker, deployed with every push to `main`, runs the app on synthetic data for a
fictional athlete, without intervals.icu and without any real data. Every visitor gets
their own sandbox that expires after two hours. Details (German): [docs/demo.md](docs/demo.md).

**Try it: [demo.etmal.coach](https://demo.etmal.coach/)** (password on request).


## What mattered to me

- **Testable domain logic.** All training logic lives in `src/coach/` without any I/O.
  It is covered by around 85 Vitest files, and a failing test blocks the deployment.
  Browser tests drive the demo Worker end to end.
- **Honest UX.** Estimated values are marked as such, optional sessions are labelled
  optional, and nothing is written back to intervals.icu without an explicit
  confirmation that says what will change.
- **Privacy by design.** HRV, resting heart rate and sleep are health data. Training and
  health data are fetched on each request and never stored; OAuth tokens are encrypted
  with AES-GCM; sessions use signed `HttpOnly` cookies; logins are rate-limited; OAuth
  scopes are kept minimal; fonts are self-hosted so no visitor IP goes to third parties.
- **A deliberate visual direction** ("measuring instrument"), with light and dark mode
  applied before the first render.

## License

All rights reserved. The source code is visible but not licensed for use, copying or
modification.
