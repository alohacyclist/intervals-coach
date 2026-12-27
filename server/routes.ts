import { currentGoals } from '../src/coach/goals.ts'
import { Hono } from 'hono'
import { languageMiddleware } from './lang.ts'
import type { Context } from 'hono'
import type { ConfigStore } from '../src/coach/config-schema.ts'
import {
  MissingConfigError,
  ValidationError,
  validateConfig,
  validateZrlRaces,
  isIsoDate,
  MAX_ZRL_RACES,
} from '../src/coach/config-schema.ts'
import { IntervalsError, ReauthRequiredError } from './intervals.ts'
import type { IntervalsSource } from './source.ts'
import { SourceReadOnlyError } from './source.ts'
import { correctionNote } from '../src/coach/heart-check.ts'
import { addDays } from '../src/coach/dates.ts'
import { buildState } from '../src/coach/state.ts'
import { planFromMorning } from '../src/coach/today.ts'
import { assessGoals } from '../src/coach/feasibility.ts'
import { weekOutlook } from '../src/coach/week.ts'
import { seasonBand } from '../src/coach/phase.ts'
import { buildHistory } from '../src/coach/adherence.ts'
import {
  chosenLevel,
  completionsFrom,
  familyLevels,
  pushedOf,
  scheduledFrom,
  toJudge,
  withHeld,
  withOfferedLong,
  withProvenWork,
} from '../src/coach/progression.ts'
import { isRacePlan } from '../src/coach/race-pace.ts'
import type { IntervalVerdict } from '../src/coach/progression.ts'
import { executionSuggestions, readHeld } from './work-readings.ts'
import { buildStanding } from '../src/coach/standing.ts'
import { EXPECTED_LOOKBACK_DAYS, expectedFtp } from '../src/coach/expected-ftp.ts'
import { goalOptions, relabel } from '../src/coach/goal-options.ts'
import {
  buildProgress,
  DEFAULT_PROGRESS_SPAN,
  FITNESS_WARMUP_DAYS,
  isProgressSpan,
  weeksFor,
} from '../src/coach/progress.ts'
import type { ProgressSpan } from '../src/coach/progress.ts'
import { adoptThreshold, thresholdSuggestions } from '../src/coach/threshold-drift.ts'
import type { ObservedThresholds } from '../src/coach/threshold-drift.ts'
import { matchedCompletions, mergeCompletions, withScheduled } from '../src/coach/matching.ts'
import { withProposal } from '../src/coach/proposals.ts'
import type { DayProposal, ExpectedFtp, PlannedDay, Sport } from '../src/coach/types.ts'
import { readThresholdTests } from './threshold-tests.ts'
import { raceResults, raceSuggestion, rankSuggestions, weighTestsAgainstRace } from '../src/coach/race-result.ts'
import { garminAttribution } from '../src/coach/attribution.ts'
import { ZWIFT_ROUTES, findRoute } from './zwift-routes.ts'
import { isZrlRace } from '../src/coach/zrl.ts'
import { ALL_BREAK_KINDS } from '../src/coach/types.ts'
import type { SessionTier } from '../src/coach/types.ts'

const TIERS: readonly SessionTier[] = ['min', 'normal', 'max', 'extra']
import { activeBreak, endedBefore } from '../src/coach/breaks.ts'
import { findTemplate, thresholdTestFor } from '../src/coach/library.ts'
import { ftpOf } from '../src/coach/thresholds.ts'
import { buildSession } from '../src/coach/session.ts'
import { loadExecution } from './execution-load.ts'
import { readRideEstimates, rememberRideEstimates, withRideEstimates } from './ride-estimates.ts'
import { loadBlocks, loadDashboardSummary, loadRideTrace } from './dashboard-load.ts'
import { BLOCK_BATCH, DEFAULT_DASHBOARD_WEEKS, isDashboardWeeks } from '../src/coach/dashboard.ts'
import type { CoachConfig, Intent, Plan, PowerBest, PowerNeed, Progress } from '../src/coach/types.ts'
import { PROFILE_DAYS, PROFILE_SECONDS, powerProfile } from '../src/coach/power-profile.ts'
import { withCpTests } from '../src/coach/cp-test.ts'
import { t } from '../src/coach/lang.ts'

const ACTIVITY_ID = /^[A-Za-z0-9_-]{1,40}$/

export const DEFAULT_TIMEZONE = 'Europe/Berlin'
/** Longer than this is not a break any more, it is a different training year. */
const MAX_BREAK_DAYS = 120
/** A race-day target beyond a day is a typo, not a race. */
const MAX_RACE_SEC = 24 * 3600
const ACTIVITY_HISTORY_DAYS = 180
const WELLNESS_HISTORY_DAYS = 60
const ADHERENCE_DAYS = 7
/** A whole league season, September to April, so last season's races inform this one. */
const RACE_HISTORY_DAYS = 400
/** Progression looks further back than the visible history strip. */
const PROGRESSION_DAYS = 120

/** Local calendar date in the athlete's timezone — sv-SE formats as YYYY-MM-DD. */
export const localToday = (now: Date = new Date(), timeZone: string = DEFAULT_TIMEZONE): string =>
  now.toLocaleDateString('sv-SE', { timeZone })

/** An IANA zone the runtime knows, or null — the profile is external data. */
export const validTimeZone = (value: unknown): string | null => {
  if (typeof value !== 'string' || value.length === 0 || value.length > 64) return null
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
    return value
  } catch {
    return null
  }
}

/** Local hour, 0 to 23, in the athlete's timezone. */
export const localHour = (now: Date, timeZone: string = DEFAULT_TIMEZONE): number =>
  Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(now))

export type RouteDeps = {
  readonly source: IntervalsSource
  readonly store: ConfigStore
  /** From the athlete's intervals.icu profile; Berlin where it is unknown. */
  readonly timezone?: string
  /** A fixed day instead of the clock's: only the demo sets it, for browser tests. */
  readonly today?: string
}

/** "Today" is the athlete's day, not the server's. */
const todayFor = (deps: RouteDeps): string => deps.today ?? localToday(new Date(), deps.timezone)

/**
 * Resolves per-request dependencies: fixed under Node, derived from the signed
 * session and the Worker bindings in the hosted multi user setup.
 */
export type DepsResolver = (context: Context) => Promise<RouteDeps>

/** `?frisch=1` is the refresh button: whatever intervals.icu says now, not a few minutes ago. */
const resolveFor = async (resolve: DepsResolver, context: Context): Promise<RouteDeps> => {
  const deps = await resolve(context)
  return context.req.query('frisch') === '1' ? { ...deps, source: deps.source.fresh() } : deps
}

/**
 * What intervals.icu currently measures. The estimated FTP comes from actual
 * rides, so it beats the manually entered value; pace has no estimate and falls
 * back to the athlete's own setting.
 */
const observedThresholds = (
  wellness: readonly { readonly eftpBySport: Partial<Record<Sport, number>> }[],
  settings: { readonly thresholdPaceSecPerKm: number | null; readonly cssSecPer100m: number | null } | null,
): ObservedThresholds => {
  const latestEftp = [...wellness]
    .reverse()
    .find((entry) => Object.keys(entry.eftpBySport).length > 0)?.eftpBySport
  return {
    ...(latestEftp ?? {}),
    ...(settings?.thresholdPaceSecPerKm ? { Run: settings.thresholdPaceSecPerKm } : {}),
    ...(settings?.cssSecPer100m ? { Swim: settings.cssSecPer100m } : {}),
  }
}

/**
 * Re-reads the stored config before writing, so a settings change saved while
 * the plan was being built is not rolled back by this write.
 */
const rememberProposals = async (store: ConfigStore, days: readonly PlannedDay[]): Promise<void> => {
  const latest = await store.load()
  const proposals = days.reduce(withProposal, latest.proposals)
  if (proposals !== latest.proposals) await store.save(validateConfig({ ...latest, proposals }))
}

/**
 * What the power profile is read from: always the same ninety days, on both pages, so
 * the plan asks for the very effort the profile names. Optional: without it there is no
 * profile and no CP test, and everything else stands.
 */
const readPowerBests = async (source: IntervalsSource, config: CoachConfig, today: string): Promise<readonly PowerBest[]> =>
  ftpOf(config.profile) === null
    ? []
    : source.powerBests(addDays(today, -PROFILE_DAYS), today, PROFILE_SECONDS).catch((error: unknown) => {
        console.error('Leistungsprofil nicht gelesen', error)
        return []
      })

/** The first weekly reading of a run needs six weeks of runs before it. */
const STANDING_WARMUP_DAYS = 42

/**
 * The development view. Deliberately lighter than the plan: it needs the same
 * activity history the plan already reads, and wellness only for the standing,
 * but not the calendar ahead, because nothing here is about today.
 */
const buildProgressView = async (deps: RouteDeps, span: ProgressSpan): Promise<Progress> => {
  const today = todayFor(deps)
  const config = await deps.store.load()
  const [recorded, events, wellness, settings, powerBests] = await Promise.all([
    // Levels judge the same history as the plan, whatever span is shown.
    deps.source.activities(addDays(today, -Math.max(ACTIVITY_HISTORY_DAYS, span + FITNESS_WARMUP_DAYS)), today),
    deps.source.events(addDays(today, -PROGRESSION_DAYS), today),
    // The estimated FTP over the span, and resting heart rate for reading the runs. Optional:
    // without it the standing falls back to the athlete's own values rather than taking the page down.
    // Never less than the expected FTP looks back, so that number does not change with the span shown.
    deps.source
      .wellness(addDays(today, -Math.max(span + STANDING_WARMUP_DAYS, EXPECTED_LOOKBACK_DAYS)), today)
      .catch(() => []),
    deps.source.sportSettings().catch(() => null),
    readPowerBests(deps.source, config, today),
  ])
  // Rides without power are read by the plan; here what it kept stands in.
  const activities = withRideEstimates(recorded, config.rideEstimates ?? [])
  const recognised = mergeCompletions(
    completionsFrom(events, activities),
    matchedCompletions(withScheduled(config.proposals, scheduledFrom(events)), activities, config.profile),
    activities,
    config.profile,
  )
  // The ladder judges the intervals, as the plan does.
  const held = await readHeld(deps.source, config.profile, toJudge(recognised), activities).catch(
    () => new Map<string, IntervalVerdict>(),
  )
  const completions = withHeld(recognised, held)
  // A goal whose day has passed is neither assessed nor offered for adjustment: there is nothing left to aim at.
  const aimedAt = currentGoals(config.goals, today)
  const feasibility = assessGoals(aimedAt, config.profile, today)
  const standing = buildStanding(
    activities,
    wellness,
    {
      ...config.profile,
      maxHr: config.profile.maxHr ?? settings?.maxHr ?? null,
      lthr: config.profile.lthr ?? settings?.lthr ?? null,
    },
    config.goals,
    config.profile.sports.map((setting) => setting.sport),
    today,
    span,
    // A race is the measurement the card's own note asks for: it stands for today, not an estimate.
    raceResults(config.goals, activities, today),
    completions,
  )
  const season = seasonBand(config, today)
  const thisWeek = season.find((week) => week.current)
  const progress = buildProgress(activities, completions, today, span, weeksFor(span), {
    feasibility,
    sports: config.profile.sports.map((setting) => setting.sport),
    season,
    levelChoices: config.levelChoices,
    standing,
    goalOptions: goalOptions(aimedAt, standing, feasibility, today),
    ceiling: {
      profile: config.profile,
      breaks: config.breaks,
      // The band's own week: a recovery week or a taper flattens the curve on purpose.
      phase: thisWeek?.recovery ? 'RECOVERY' : (thisWeek?.phase ?? 'BASE'),
    },
  })
  return {
    ...progress,
    powerProfile: powerProfile(powerBests, config.profile.weightKg, today),
    garmin: garminAttribution(activities),
  }
}

/** An FTP test is ridden blind without a number to aim at: the one the training since the last proof suggests. */
const withTestTarget = (days: readonly PlannedDay[], target: ExpectedFtp | null): readonly PlannedDay[] => {
  const test = thresholdTestFor('Ride')?.id
  if (target === null || test === undefined) return days
  return days.map((day) => ({
    ...day,
    options: day.options.map((session) => (session.template.id === test ? { ...session, testTarget: target } : session)),
  }))
}

/** More time today: whole minutes, within what one session can sensibly be. */
const minutesWish = (raw: unknown): number | undefined => {
  if (raw === undefined || raw === null || raw === '') return undefined
  const value = Number(raw)
  return Number.isInteger(value) && value >= 30 && value <= 360 ? value : undefined
}

/** The minute the work of a lengthened session should begin: whole minutes within the day. */
const coreWish = (raw: unknown): number | undefined => {
  if (raw === undefined || raw === null || raw === '') return undefined
  const value = Number(raw)
  return Number.isInteger(value) && value >= 0 && value <= 360 ? value : undefined
}

const buildPlan = async (
  deps: RouteDeps,
  days: number,
  intent?: Intent,
  minutesToday?: number,
  coreAt?: number,
): Promise<Plan> => {
  const today = todayFor(deps)
  const config = await deps.store.load()
  const [recorded, wellness, events, settings, destinations, powerBests] = await Promise.all([
    deps.source.activities(addDays(today, -ACTIVITY_HISTORY_DAYS), today),
    deps.source.wellness(addDays(today, -WELLNESS_HISTORY_DAYS), today),
    // Ahead too, so the plan knows which versions are already on the calendar.
    deps.source.events(addDays(today, -PROGRESSION_DAYS), addDays(today, days)),
    // Optional: a missing scope must not take the whole plan down.
    deps.source.sportSettings().catch(() => null),
    deps.source.destinations().catch(() => []),
    readPowerBests(deps.source, config, today),
  ])
  // A day's proposal rests on what was ridden before it, so today's stays what it was in the morning.
  const powerNeed = (date: string): PowerNeed | null =>
    powerProfile(
      powerBests.filter((best) => best.date < date),
      config.profile.weightKg,
      today,
    )?.need ?? null
  // A ride without power and heart rate has no load on intervals.icu: read from speed and the climb, once.
  const readRides = await readRideEstimates(deps.source, config, recorded, events, today).catch((error: unknown) => {
    console.error('Fahrten ohne Leistung nicht gelesen', error)
    return []
  })
  if (readRides.length > 0) {
    await rememberRideEstimates(deps.store, readRides).catch((error: unknown) =>
      console.error('Schätzungen nicht gespeichert', error),
    )
  }
  const activities = withRideEstimates(recorded, [...(config.rideEstimates ?? []), ...readRides])
  // Only an athlete with races entered pays for the extra history; without it the estimate is rougher, not wrong.
  const olderRaces =
    config.zrlRaces.length === 0
      ? []
      : await deps.source.activities(addDays(today, -RACE_HISTORY_DAYS), addDays(today, -ACTIVITY_HISTORY_DAYS - 1)).then(
          (older) => older.filter(isZrlRace),
          () => [],
        )
  const raceActivities = [...olderRaces, ...activities]
  const calendar = completionsFrom(events, activities)
  const scheduled = scheduledFrom(events)
  // Levels are earned by the intervals: read once, for the newest sessions of every family and level.
  const held = await readHeld(
    deps.source,
    config.profile,
    toJudge(
      mergeCompletions(
        calendar,
        matchedCompletions(withScheduled(config.proposals, scheduled), activities, config.profile),
        activities,
        config.profile,
      ),
    ),
    activities,
  ).catch(() => new Map<string, IntervalVerdict>())
  const recognised = (proposals: readonly DayProposal[]) =>
    withCpTests(
      withHeld(
        mergeCompletions(
          calendar,
          matchedCompletions(withScheduled(proposals, scheduled), activities, config.profile),
          activities,
          config.profile,
        ),
        held,
      ),
      withScheduled(proposals, scheduled),
      powerBests,
      ftpOf(config.profile),
    )

  // What counts as hard spaces the days: a session that held its intervals does, whatever its zones add up to.
  const known = recognised(config.proposals)
  const judged = withOfferedLong(withProvenWork(activities, known), known)
  const state = buildState(judged, wellness, today, raceActivities)

  // Today has to be on record before training done today can be recognised against it.
  const [morning] = planFromMorning(
    judged,
    wellness,
    recognised(config.proposals),
    config,
    today,
    1,
    intent,
    raceActivities,
    minutesToday,
    coreAt,
    powerNeed,
  )
  const proposals = morning ? withProposal(config.proposals, morning) : config.proposals

  const tests = await readThresholdTests(deps.source, config, recognised(proposals), today)
  const completions = tests.completions
  const estimated = thresholdSuggestions(config.profile, observedThresholds(wellness, settings))
  // Optional like the other extras: a failed read must not take the plan down.
  const executed = await executionSuggestions(deps.source, config, completions, activities, today).catch(() => [])
  const races = raceResults(config.goals, activities, today)
  const raced = raceSuggestion(config, races)
  const suggestions = rankSuggestions(
    weighTestsAgainstRace(tests.suggestions, races),
    raced,
    executed,
    estimated,
    races.map((race) => race.goal.sport),
  )

  const planned = planFromMorning(
    judged,
    wellness,
    completions,
    config,
    today,
    days,
    intent,
    raceActivities,
    minutesToday,
    coreAt,
    powerNeed,
  )
  // The days ahead are kept too: training on a day the app was not opened is still recognised.
  if (planned.reduce(withProposal, proposals) !== config.proposals) {
    await rememberProposals(deps.store, planned).catch((error: unknown) =>
      console.error('Vorschläge nicht gespeichert', error),
    )
  }

  return {
    generatedAt: new Date().toISOString(),
    state,
    history: buildHistory(events, activities, today, ADHERENCE_DAYS, proposals, completions),
    thresholdSuggestions: suggestions,
    destinations,
    // From the wellness the plan reads anyway: a test further back is still known from the calendar.
    days: withTestTarget(planned, expectedFtp(activities, wellness, completions, ftpOf(config.profile), today)),
    scheduled: scheduled.filter((entry) => entry.date >= today),
    week: weekOutlook(state, config),
    garmin: garminAttribution(activities, wellness, destinations),
  }
}

/**
 * One mapping from failure to answer, shared with the Worker around these
 * routes. Only messages written for the athlete reach the browser; anything
 * unexpected is logged and answered in general terms.
 */
export const apiErrorResponse = (error: Error, context: Context): Response => {
  if (error instanceof MissingConfigError) {
    return context.json({ error: error.message, needsOnboarding: true }, 409)
  }
  if (error instanceof ValidationError) return context.json({ error: error.message, issues: error.issues }, 400)
  if (error instanceof ReauthRequiredError) return context.json({ error: error.message, needsLogin: true }, 401)
  // Written for the athlete (a missing scope says to sign in again), unlike a gateway's own 502.
  if (error instanceof IntervalsError) return context.json({ error: error.message, forAthlete: true }, 502)
  if (error instanceof SourceReadOnlyError) return context.json({ error: error.message, forAthlete: true }, 403)
  if (error instanceof SyntaxError) return context.json({ error: t('Ungültige Anfrage') }, 400)
  console.error(error)
  return context.json({ error: t('Unerwarteter Fehler. Bitte später noch einmal versuchen.') }, 500)
}

/**
 * The target is in a race plan's id, so a plan sent for another target is another
 * event and would stand beside the new one with its old paces. One already run stays.
 */
const replacedRacePlans = async (source: IntervalsSource, date: string, templateId: string): Promise<readonly string[]> => {
  if (!isRacePlan(templateId)) return []
  const events = await source.events(date, date)
  return events
    .filter((event) => {
      const pushed = pushedOf(event)
      return event.pairedActivityId === null && pushed !== null && isRacePlan(pushed.templateId) && pushed.templateId !== templateId
    })
    .map((event) => event.id)
}

export const createApiRoutes = (resolve: DepsResolver): Hono => {
  const app = new Hono()

  app.use('*', languageMiddleware)

  // Plan data changes as soon as an activity syncs, so the browser must never keep it.
  // The Worker's own few minutes of memory are cleared by every write and skipped by `frisch=1`.
  app.use('/api/*', async (context, next) => {
    await next()
    context.header('Cache-Control', 'no-store, max-age=0')
  })

  app.onError(apiErrorResponse)

  app.get('/api/health', (context) => context.json({ ok: true, today: localToday() }))

  app.get('/api/config', async (context) => context.json(await (await resolve(context)).store.load()))

  app.put('/api/config', async (context) => {
    const { store } = await resolve(context)
    const body = (await context.req.json()) as Record<string, unknown>
    // Kept by their own endpoints; a settings form holding an older copy must not roll them back.
    // Only a missing config means there is nothing to keep; any other failure must not erase it.
    const owned = await store.load().then(
      (stored) => ({
        proposals: stored.proposals,
        zrlRaces: stored.zrlRaces,
        zrl: stored.zrl,
        ...(stored.rideEstimates ? { rideEstimates: stored.rideEstimates } : {}),
        ...(stored.levelChoices ? { levelChoices: stored.levelChoices } : {}),
      }),
      (error: unknown) => {
        if (error instanceof MissingConfigError) return { proposals: [], zrlRaces: [] }
        throw error
      },
    )
    return context.json(await store.save(validateConfig({ ...body, ...owned })))
  })

  app.get('/api/progress', async (context) => {
    const requested = Number(context.req.query('days') ?? DEFAULT_PROGRESS_SPAN)
    const span = isProgressSpan(requested) ? requested : DEFAULT_PROGRESS_SPAN
    return context.json(await buildProgressView(await resolveFor(resolve, context), span))
  })

  app.get('/api/plan', async (context) => {
    const requested = Number(context.req.query('days') ?? 3)
    const days = Number.isFinite(requested) ? Math.min(Math.max(Math.trunc(requested), 1), 7) : 3
    const wish = context.req.query('intent')
    const intent = wish === 'hard' || wish === 'easy' || wish === 'rest' ? wish : undefined
    const minutesToday = minutesWish(context.req.query('minutes'))
    const coreAt = coreWish(context.req.query('coreAt'))
    return context.json(await buildPlan(await resolveFor(resolve, context), days, intent, minutesToday, coreAt))
  })

  /** Pulls FTP and threshold pace from intervals.icu into the stored profile. */
  app.post('/api/sync-settings', async (context) => {
    const { source, store } = await resolve(context)
    // The athlete asked for what intervals.icu holds now.
    const settings = await source.fresh().sportSettings()
    const config = await store.load()
    // Only the sports the athlete actually trains are updated; the rest is theirs.
    const synced = config.profile.sports.map((setting) => {
      if (setting.sport === 'Ride' && settings.ftp) {
        return { ...setting, threshold: { metric: 'power' as const, ftp: settings.ftp } }
      }
      if (setting.sport === 'Run' && settings.thresholdPaceSecPerKm) {
        return {
          ...setting,
          threshold: { metric: 'pace' as const, thresholdSecPerKm: settings.thresholdPaceSecPerKm },
        }
      }
      if (setting.sport === 'Swim' && settings.cssSecPer100m) {
        return {
          ...setting,
          threshold: { metric: 'swimPace' as const, cssSecPer100m: settings.cssSecPer100m },
        }
      }
      return setting
    })

    const merged = validateConfig({
      ...config,
      profile: {
        ...config.profile,
        sports: synced,
        lthr: settings.lthr ?? config.profile.lthr,
        maxHr: settings.maxHr ?? config.profile.maxHr,
      },
    })
    return context.json({ config: await store.save(merged), settings })
  })

  app.get('/api/dashboard', async (context) => {
    const requested = Number(context.req.query('wochen') ?? DEFAULT_DASHBOARD_WEEKS)
    const weeks = isDashboardWeeks(requested) ? requested : DEFAULT_DASHBOARD_WEEKS
    const deps = await resolveFor(resolve, context)
    return context.json(await loadDashboardSummary(deps.source, todayFor(deps), weeks))
  })

  /** Steady blocks of up to BLOCK_BATCH rides: `?ids=a,b,c`. */
  app.get('/api/dashboard/blocks', async (context) => {
    const ids = (context.req.query('ids') ?? '').split(',').filter((id) => id.length > 0)
    // Each id becomes part of a path on intervals.icu, so only an id's own characters get through.
    if (ids.length === 0 || ids.length > BLOCK_BATCH || !ids.every((id) => ACTIVITY_ID.test(id))) {
      return context.json({ error: t('Ungültige Aktivitäten') }, 400)
    }
    const deps = await resolveFor(resolve, context)
    return context.json(await loadBlocks(deps.source, ids))
  })

  /** One ride per minute for its chart, read when the athlete opens it. */
  app.get('/api/dashboard/ride/:activityId', async (context) => {
    const activityId = context.req.param('activityId')
    if (!ACTIVITY_ID.test(activityId)) return context.json({ error: t('Ungültige Aktivität') }, 400)
    const deps = await resolveFor(resolve, context)
    return context.json(await loadRideTrace(deps.source, activityId))
  })

  /**
   * One completed session set against the proposal it fulfilled. Loaded when the
   * athlete looks at it, not with the plan: three extra calls to intervals.icu are
   * worth it for the session in question and not for every morning.
   */
  app.get('/api/execution/:activityId', async (context) => {
    const activityId = context.req.param('activityId')
    // It becomes part of a path on intervals.icu, so only an id's own characters get through.
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(activityId)) {
      return context.json({ error: t('Ungültige Aktivität') }, 400)
    }
    const template = findTemplate(context.req.query('template') ?? '')
    if (!template || template.occasion !== undefined) {
      return context.json({ error: t('Zu dieser Einheit gibt es keinen Plan zum Vergleichen') }, 404)
    }
    const date = context.req.query('date')

    const deps = await resolve(context)
    const { source, store } = deps
    const config = await store.load()
    const day = isIsoDate(date) ? date : null
    const loaded = await loadExecution(source, config.profile, activityId, template, day, true)
    const estimate = (config.rideEstimates ?? []).find(
      (entry) => entry.activityId === activityId && entry.templateId === template.id,
    )?.estimate
    // Without power intervals.icu measured nothing; the estimate is what there is, marked as such.
    const execution =
      estimate && loaded.activity.load <= 0
        ? {
            ...loaded.execution,
            load: { ...loaded.execution.load, actual: estimate.load },
            compliance: null,
            estimate,
          }
        : loaded.execution
    return context.json(execution)
  })

  /**
   * Writes the estimated heart rate over the faulty stretches back to
   * intervals.icu, after the athlete confirmed it on the card. The estimate is
   * made again here rather than taken from the browser, and written only if it
   * is still the one the athlete saw: the recording may have changed meanwhile.
   */
  app.post('/api/execution/:activityId/heart', async (context) => {
    const activityId = context.req.param('activityId')
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(activityId)) {
      return context.json({ error: t('Ungültige Aktivität') }, 400)
    }
    const body = (await context.req.json()) as {
      readonly templateId?: unknown
      readonly date?: unknown
      readonly expected?: { readonly faultySeconds?: unknown; readonly correctedAverage?: unknown }
    }
    const template = findTemplate(typeof body.templateId === 'string' ? body.templateId : '')
    if (!template || template.occasion !== undefined) {
      return context.json({ error: t('Zu dieser Einheit gibt es keinen Plan zum Vergleichen') }, 404)
    }
    const { source, store } = await resolve(context)
    if (!source.canRewriteStreams) {
      return context.json({ error: t('Zurückschreiben geht nur mit einem API-Key von intervals.icu.'), forAthlete: true }, 403)
    }
    const config = await store.load()
    const day = isIsoDate(body.date) ? body.date : null
    const loaded = await loadExecution(source, config.profile, activityId, template, day)
    const heart = loaded.execution.heart
    if (!heart?.writable || !loaded.correctedHeartRate) {
      return context.json({ error: t('An dieser Aufzeichnung gibt es nichts mehr zu korrigieren.'), forAthlete: true }, 409)
    }
    if (
      body.expected?.faultySeconds !== heart.faultySeconds ||
      body.expected?.correctedAverage !== heart.correctedAverage
    ) {
      return context.json({ error: t('Die Aufzeichnung hat sich geändert. Bitte neu laden und noch einmal prüfen.'), forAthlete: true }, 409)
    }

    try {
      await source.replaceHeartRate(activityId, loaded.correctedHeartRate)
    } catch (error) {
      if (error instanceof IntervalsError && error.status === 403) {
        return context.json(
          {
            error: t('intervals.icu hat das Überschreiben abgelehnt. Streams ändern dürfen dort nur Supporter.'),
            forAthlete: true,
          },
          403,
        )
      }
      throw error
    }
    // The note is the record of the edit; a lost note must not report the edit as failed.
    const noted = await source.addActivityNote(activityId, correctionNote(heart)).then(
      () => true,
      () => false,
    )
    return context.json({ status: 'written', noted })
  })

  /** Raw sport settings, used to prefill onboarding before any config exists. */
  app.get('/api/sport-settings', async (context) => {
    const { source } = await resolve(context)
    return context.json(await source.sportSettings())
  })

  /** Adopts one drifted threshold, leaving every other sport untouched. */
  app.post('/api/threshold', async (context) => {
    const body = (await context.req.json()) as { sport?: string; observed?: number }
    if (body.sport !== 'Ride' && body.sport !== 'Run' && body.sport !== 'Swim') {
      return context.json({ error: t('sport muss Ride, Run oder Swim sein') }, 400)
    }
    if (typeof body.observed !== 'number' || body.observed <= 0) {
      return context.json({ error: 'observed muss > 0 sein' }, 400)
    }
    const { source, store } = await resolve(context)
    const config = await store.load()
    const saved = await store.save(
      validateConfig({ ...config, profile: adoptThreshold(config.profile, body.sport, body.observed) }),
    )
    // Keep intervals.icu in step, but never let a failed write lose the local change.
    const synced = await source.updateThreshold(body.sport, body.observed).then(
      () => true,
      () => false,
    )
    return context.json({ ...saved, syncedToIntervals: synced })
  })

  /** Every rideable Zwift route, for entering a league round. Not athlete data. */
  app.get('/api/zwift-routes', (context) => context.json(ZWIFT_ROUTES))

  /** The race-day target of a race goal; null goes back to the goal time. */
  app.put('/api/race-target', async (context) => {
    const { store } = await resolve(context)
    const { goalId, targetSec } = (await context.req.json()) as { goalId?: unknown; targetSec?: unknown }
    if (targetSec !== null && !(typeof targetSec === 'number' && targetSec > 0 && targetSec < MAX_RACE_SEC)) {
      return context.json({ error: t('targetSec muss eine Zeit in Sekunden oder null sein') }, 400)
    }
    const config = await store.load()
    const goal = config.goals.find((entry) => entry.id === goalId && entry.kind === 'raceTime')
    if (!goal) return context.json({ error: t`Kein Wettkampfziel: ${String(goalId)}` }, 404)
    const { raceDayTargetSec: _previous, ...rest } = goal
    const updated = targetSec === null ? rest : { ...rest, raceDayTargetSec: Math.round(targetSec) }
    const goals = config.goals.map((entry) => (entry.id === goal.id ? updated : entry))
    return context.json(await store.save(validateConfig({ ...config, goals })))
  })

  /** Replaces the entered Zwift Racing League dates; route details come from the route list, not the client. */
  app.put('/api/zrl-settings', async (context) => {
    const { store } = await resolve(context)
    const body = (await context.req.json()) as Record<string, unknown>
    const { enabled, taper } = body
    if (typeof enabled !== 'boolean' || typeof taper !== 'boolean') {
      return context.json({ error: t('enabled und taper müssen true oder false sein') }, 400)
    }
    const config = await store.load()
    return context.json(await store.save(validateConfig({ ...config, zrl: { enabled, taper } })))
  })

  app.put('/api/zrl', async (context) => {
    const body = (await context.req.json()) as { races?: unknown }
    if (!Array.isArray(body.races)) return context.json({ error: t('races muss eine Liste sein') }, 400)
    if (body.races.length > MAX_ZRL_RACES) {
      return context.json({ error: t`Höchstens ${MAX_ZRL_RACES} Rennen` }, 400)
    }

    const issues: string[] = []
    const races = body.races.map((entry: unknown, index: number) => {
      const raw = (entry ?? {}) as Record<string, unknown>
      const where = typeof raw['date'] === 'string' ? raw['date'] : t`Eintrag ${index + 1}`
      const route = raw['routeId'] == null ? null : findRoute(Number(raw['routeId']))
      if (raw['routeId'] != null && route === null) issues.push(t`${where}: Route unbekannt`)
      const race = { date: raw['date'], format: raw['format'], laps: raw['laps'], route }
      if (validateZrlRaces([race]).length === 0) issues.push(t`${where}: Datum, Format oder Runden ungültig`)
      return race
    })
    const dates = races.map((race) => String(race.date))
    if (new Set(dates).size !== dates.length) issues.push(t('Ein Datum ist doppelt eingetragen'))
    if (issues.length > 0) return context.json({ error: issues.join('; ') }, 400)

    const { store } = await resolve(context)
    const config = await store.load()
    return context.json(await store.save(validateConfig({ ...config, zrlRaces: validateZrlRaces(races) })))
  })

  /** Chooses the level of one progression family, or hands it back to the intervals with null. */
  app.put('/api/level', async (context) => {
    const body = (await context.req.json()) as { family?: unknown; level?: unknown }
    const family = typeof body.family === 'string' ? body.family : ''
    if (!(family in familyLevels())) return context.json({ error: t('Unbekannte Trainingsfamilie') }, 400)
    if (body.level !== null && chosenLevel(family, { [family]: Number(body.level) }) === null) {
      return context.json({ error: t('Diese Stufe gibt es in der Familie nicht') }, 400)
    }
    const { store } = await resolve(context)
    const config = await store.load()
    const { [family]: _dropped, ...others } = config.levelChoices ?? {}
    const levelChoices = body.level === null ? others : { ...others, [family]: Number(body.level) }
    return context.json(await store.save(validateConfig({ ...config, levelChoices })))
  })

  /** Records or removes a completed strength session; progression follows the log. */
  app.post('/api/strength', async (context) => {
    const body = (await context.req.json()) as { date?: string; done?: boolean }
    if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
      return context.json({ error: 'date muss YYYY-MM-DD sein' }, 400)
    }
    const { store } = await resolve(context)
    const config = await store.load()
    const strengthLog =
      body.done === false
        ? config.strengthLog.filter((entry) => entry !== body.date)
        : [...config.strengthLog, body.date]
    return context.json(await store.save(validateConfig({ ...config, strengthLog })))
  })

  /** Takes one of the ways out the progress page offered for a goal: another target, or another date. */
  app.post('/api/goal-adjust', async (context) => {
    const body = (await context.req.json()) as { goalId?: string; targetValue?: number; targetDate?: string }
    const deps = await resolve(context)
    const value = body.targetValue === undefined ? undefined : Number(body.targetValue)
    if (value !== undefined && !(Number.isFinite(value) && value > 0)) {
      return context.json({ error: 'targetValue muss eine positive Zahl sein' }, 400)
    }
    if (body.targetDate !== undefined && !(isIsoDate(body.targetDate) && body.targetDate >= todayFor(deps))) {
      return context.json({ error: 'targetDate muss ein Datum ab heute sein (YYYY-MM-DD)' }, 400)
    }
    if (value === undefined && body.targetDate === undefined) {
      return context.json({ error: 'targetValue oder targetDate fehlt' }, 400)
    }
    const config = await deps.store.load()
    const goal = config.goals.find((entry) => entry.id === body.goalId)
    if (!goal) return context.json({ error: t`Unbekanntes Ziel: ${body.goalId ?? ''}` }, 404)
    const target = value === undefined ? goal.targetValue : Math.round(value)
    const adjusted = {
      ...goal,
      targetValue: target,
      label: relabel(goal, target),
      ...(body.targetDate === undefined ? {} : { targetDate: body.targetDate }),
    }
    const goals = config.goals.map((entry) => (entry.id === goal.id ? adjusted : entry))
    return context.json(await deps.store.save(validateConfig({ ...config, goals })))
  })

  /** Declares a break: illness, a vaccination, an injury, or plain absence. */
  app.post('/api/break', async (context) => {
    const body = (await context.req.json()) as { kind?: string; days?: number }
    const kind = ALL_BREAK_KINDS.find((known) => known === body.kind)
    const days = Math.round(Number(body.days))
    if (!kind) {
      return context.json({ error: t`kind muss eines von ${ALL_BREAK_KINDS.join(', ')} sein` }, 400)
    }
    if (!Number.isFinite(days) || days < 1 || days > MAX_BREAK_DAYS) {
      return context.json({ error: t`days muss zwischen 1 und ${MAX_BREAK_DAYS} liegen` }, 400)
    }

    const deps = await resolve(context)
    const today = todayFor(deps)
    const config = await deps.store.load()
    // A new break replaces one already running; two at once would only conflict.
    const kept = config.breaks.filter((entry) => entry.until < today)
    const entry = { id: `${kind}-${today}`, kind, from: today, until: addDays(today, days - 1) }
    return context.json(await deps.store.save(validateConfig({ ...config, breaks: [...kept, entry] })))
  })

  /** Ends the running break from today, for an athlete who recovered early. */
  app.post('/api/break/end', async (context) => {
    const deps = await resolve(context)
    const { store } = deps
    const today = todayFor(deps)
    const config = await store.load()
    const running = activeBreak(config.breaks, today)
    if (!running) return context.json({ error: t('Keine Pause eingetragen') }, 400)

    const shortened = endedBefore(running, today)
    const breaks = config.breaks
      .filter((entry) => entry.id !== running.id)
      .concat(shortened ? [shortened] : [])
    return context.json(await store.save(validateConfig({ ...config, breaks })))
  })

  app.post('/api/push', async (context) => {
    const body = (await context.req.json()) as {
      date?: string
      templateId?: string
      variant?: string
      intent?: string
      minutes?: number
      coreAt?: number
    }
    if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
      return context.json({ error: 'date muss YYYY-MM-DD sein' }, 400)
    }
    if (body.variant !== undefined && !TIERS.includes(body.variant as SessionTier)) {
      return context.json({ error: t`variant muss eines von ${TIERS.join(', ')} sein` }, 400)
    }

    const resolved = await resolve(context)
    // Whether this version is already on the calendar must come from the calendar as it is now.
    // Everything else is the plan the athlete just saw, from the same recent reads: asking
    // intervals.icu afresh for months of activities and every interval read cost the Worker
    // more than its share of time, and the send failed with a gateway page instead of an answer.
    const deps = { ...resolved, source: { ...resolved.source, events: resolved.source.fresh().events } }
    // The plan as the athlete saw it: today's wish changes what today offers.
    const intent = body.intent === 'hard' || body.intent === 'easy' || body.intent === 'rest' ? body.intent : undefined
    const plan = await buildPlan(deps, 7, intent, minutesWish(body.minutes), coreWish(body.coreAt))
    const config = await deps.store.load()
    // Race sessions are built for their day and exist in the plan alone, not in the library.
    const planned = plan.days
      .find((day) => day.date === body.date)
      ?.options.find((option) => option.template.id === body.templateId)
    const template = planned?.template ?? (body.templateId ? findTemplate(body.templateId) : undefined)
    if (!template) return context.json({ error: t`Unbekanntes Workout: ${body.templateId}` }, 400)
    // Rebuilt, the plan may no longer offer what was tapped — new data, another
    // day. The versions follow from the template and the profile alone, so the
    // one on screen is built here rather than refused.
    const session = planned ?? buildSession(template, config, t('manuell ausgewählt'), body.date)

    const chosen = session.variants.find((variant) => variant.tier === body.variant)
    if (body.variant !== undefined && !chosen) {
      return context.json({ error: t`Keine ${body.variant}-Fassung für ${template.name}` }, 400)
    }
    // Shortened, or on a day with more time lengthened by base.
    const resized = chosen && chosen.minutes !== template.minutes ? chosen : undefined
    const minutes = resized?.minutes ?? template.minutes
    // A renamed version already says what it is; one whose name has no counts gets its length.
    const name = !resized ? template.name : resized.name !== template.name ? resized.name : `${template.name} (${minutes} min)`

    // Each version may go on the calendar once; sending several is the athlete's way of deciding later.
    const alreadyScheduled = plan.scheduled.some(
      (entry) => entry.date === body.date && entry.templateId === template.id && entry.minutes === minutes,
    )
    // Read before the new one is sent, removed after: a failed send leaves the old plan standing.
    const replaced = await replacedRacePlans(deps.source, body.date, template.id)

    if (!alreadyScheduled) {
      // intervals.icu forwards per athlete: the switches are set to this sport's
      // destinations first, so a run does not land on the turbo trainer.
      const wanted = config.destinations[template.sport]
      if (wanted) await deps.source.applyDestinations(wanted)

      await deps.source.createWorkout({
        date: body.date,
        sport: template.sport,
        templateId: template.id,
        name,
        description: resized?.description ?? session.description,
        minutes,
      })
    }
    // Also when already sent, so a removal that failed before is done on the next tap.
    await Promise.all(replaced.map((eventId) => deps.source.deleteWorkout(eventId)))

    return context.json({ ok: true, date: body.date, name, alreadyScheduled })
  })

  return app
}
