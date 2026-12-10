import type { Activity, CoachConfig, Goal, Sport, ThresholdSuggestion } from './types.ts'
import { diffDays, formatClock, formatSeconds } from './dates.ts'
import { breakLimit } from './breaks.ts'
import { formatDistance } from './format.ts'
import { oxygenCost, sustainable, vdotOfEffort } from './standing.ts'
import { thresholdFor } from './thresholds.ts'
import { t } from './lang.ts'

/**
 * A run race is a measurement the athlete has already made, and a better one
 * than the test: run on fresh legs, paced against others, to the limit. So the
 * goal race's own run is read for the threshold, as a test would be, and the
 * test clock starts over from it.
 */

/** How long a race result still speaks for itself, as a test result does. */
export const RACE_RESULT_DAYS = 21
/**
 * The distances whose time says something about the threshold. Below this a
 * race is mostly VO2max; beyond it fuelling and the last ten kilometres decide.
 */
const MIN_MEASURING_KM = 3
const MAX_MEASURING_KM = 21.1
/** How far the recording may miss the race distance: GPS adds some, a forgotten stop button more. */
const DISTANCE_TOLERANCE = 0.1

export type RaceResult = {
  readonly goal: Goal
  readonly activityId: string
  readonly date: string
  readonly seconds: number
}

const measures = (goal: Goal): goal is Goal & { readonly distanceKm: number; readonly targetDate: string } =>
  goal.kind === 'raceTime' &&
  goal.sport === 'Run' &&
  goal.targetDate !== undefined &&
  goal.distanceKm !== undefined &&
  goal.distanceKm >= MIN_MEASURING_KM &&
  goal.distanceKm <= MAX_MEASURING_KM

/** Days since the newest measuring race before `today`; the run is taken as given, as the taper takes it. */
export const daysSinceMeasuringRace = (config: CoachConfig, sport: Sport, today: string): number | null => {
  if (sport !== 'Run' || thresholdFor(config.profile, 'Run')?.metric !== 'pace') return null
  const ages = config.goals
    .filter(measures)
    .filter((goal) => breakLimit(config.breaks, goal.targetDate) === null)
    .map((goal) => diffDays(goal.targetDate, today))
    .filter((age) => age > 0)
  return ages.length === 0 ? null : Math.min(...ages)
}

/** Days since the newest goal race in any sport before `today`: a maximal effort a test must keep its distance from. */
export const daysSinceGoalRace = (config: CoachConfig, today: string): number => {
  const ages = config.goals
    .filter((goal) => goal.kind === 'raceTime' && goal.targetDate !== undefined)
    .filter((goal) => breakLimit(config.breaks, goal.targetDate!) === null)
    .map((goal) => diffDays(goal.targetDate!, today))
    .filter((age) => age > 0)
  return ages.length === 0 ? Number.POSITIVE_INFINITY : Math.min(...ages)
}

/**
 * The run of each recent measuring race: on its date, as long as the race give
 * or take the tolerance, the closest to it where there are several. The time
 * is the recording's; the distance is the race's own, which GPS overstates.
 */
export const raceResults = (goals: readonly Goal[], activities: readonly Activity[], today: string): readonly RaceResult[] =>
  goals.filter(measures).flatMap((goal) => {
    const age = diffDays(goal.targetDate, today)
    if (age < 0 || age > RACE_RESULT_DAYS) return []
    const metres = goal.distanceKm * 1000
    const miss = (activity: Activity) => Math.abs(activity.distanceM - metres) / metres
    const run = activities
      .filter((activity) => activity.sport === 'Run' && activity.date === goal.targetDate && activity.movingTimeSec > 0)
      .filter((activity) => miss(activity) <= DISTANCE_TOLERANCE)
      .sort((left, right) => miss(left) - miss(right))[0]
    return run ? [{ goal, activityId: run.id, date: goal.targetDate, seconds: run.movingTimeSec }] : []
  })

/**
 * Threshold pace from a race: the pace of an all-out hour at the running
 * fitness the race proved (Daniels & Gilbert), in seconds per kilometre.
 */
export const thresholdPaceFromRace = (metres: number, seconds: number): number => {
  const cost = vdotOfEffort(metres, seconds) * sustainable(60)
  // oxygenCost is quadratic in speed; this is its positive root.
  const [a, b, c] = [0.000104, 0.182258, -4.6 - cost]
  const metresPerMinute = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a)
  // Guards the inverse against drifting from the formula it inverts.
  if (Math.abs(oxygenCost(metresPerMinute) - cost) > 0.01) throw new Error('race pace inversion failed')
  return 60000 / metresPerMinute
}

/**
 * The newest race result as a threshold suggestion, adopted as a test result
 * would be. Only ever upwards: heat, hills, a crowded start or one too fast
 * make a race slow, and none of them is a loss of form — the test and the
 * intervals.icu estimate are there to say that.
 */
export const raceSuggestion = (config: CoachConfig, results: readonly RaceResult[]): ThresholdSuggestion | null => {
  const result = [...results].sort((left, right) => right.date.localeCompare(left.date))[0]
  const threshold = thresholdFor(config.profile, 'Run')
  if (!result || threshold?.metric !== 'pace') return null
  const distanceKm = result.goal.distanceKm!
  const observed = thresholdPaceFromRace(distanceKm * 1000, result.seconds)
  const configured = threshold.thresholdSecPerKm
  if (Math.round(observed) === Math.round(configured)) return null
  const driftPercent = ((configured - observed) / configured) * 100
  if (driftPercent <= 0) return null
  const race = `${result.goal.label} (${formatDistance('Run', distanceKm)} in ${formatClock(result.seconds)})`
  return {
    sport: 'Run',
    metric: 'pace',
    configured,
    observed,
    driftPercent: Math.round(driftPercent * 10) / 10,
    action: 'adopt',
    measuredOn: result.date,
    message: t`Aus deinem Rennen ${race}: Schwelle ${formatSeconds(observed)}/km statt ${formatSeconds(configured)}/km. Ein Rennen ist gemessen, nicht geschätzt — alle Laufvorgaben sollten jetzt darauf stehen.`,
  }
}

/**
 * A test drop this far below the threshold a race proved is a bad day, a test
 * not run to the limit, or legs not yet back from the race — until a second
 * test says otherwise.
 */
const RACE_CONFLICT_PERCENT = 3

const dayMonth = (date: string): string => `${date.slice(8, 10)}.${date.slice(5, 7)}.`

/**
 * The run test held against the newest race. Both are measurements, so the
 * newer one speaks for today: a test run before the race has been overtaken by
 * it, whatever it said. A test after the race that reads well below what the
 * race proved is not adopted blindly but checked — as a drop from an estimate
 * or from the sessions already is.
 */
export const weighTestsAgainstRace = (
  tests: readonly ThresholdSuggestion[],
  results: readonly RaceResult[],
): readonly ThresholdSuggestion[] => {
  const race = [...results].sort((left, right) => right.date.localeCompare(left.date))[0]
  if (!race) return tests
  const distanceKm = race.goal.distanceKm!
  const proven = thresholdPaceFromRace(distanceKm * 1000, race.seconds)
  return tests.flatMap((test): readonly ThresholdSuggestion[] => {
    if (test.sport !== 'Run' || test.metric !== 'pace') return [test]
    if (test.measuredOn !== undefined && test.measuredOn < race.date) return []
    // Pace: slower is a larger number.
    const below = ((test.observed - proven) / proven) * 100
    if (below <= RACE_CONFLICT_PERCENT) return [test]
    const result = `${formatDistance('Run', distanceKm)} in ${formatClock(race.seconds)}`
    const tested = formatSeconds(test.observed)
    const raced = `${dayMonth(race.date)} (${result})`
    const message =
      test.measuredOn === undefined
        ? t`Deine Standortbestimmung ergibt ${tested}/km, dein Rennen am ${raced} aber ${formatSeconds(proven)}/km. Ein Test kann an einem schlechten Tag liegen — wiederhole ihn, bevor du die Schwelle senkst.`
        : t`Deine Standortbestimmung am ${dayMonth(test.measuredOn)} ergibt ${tested}/km, dein Rennen am ${raced} aber ${formatSeconds(proven)}/km. Ein Test kann an einem schlechten Tag liegen — wiederhole ihn, bevor du die Schwelle senkst.`
    return [{ ...test, action: 'verify', message }]
  })
}

/**
 * One suggestion per sport, from the best evidence there is: a test, then a
 * race, then what the sessions show, then an estimate. A sport with a fresh
 * race is held by it even once the race is adopted and suggests nothing more:
 * no session or estimate speaks over a measurement that recent.
 */
export const rankSuggestions = (
  tests: readonly ThresholdSuggestion[],
  race: ThresholdSuggestion | null,
  executed: readonly ThresholdSuggestion[],
  estimated: readonly ThresholdSuggestion[],
  racedSports: readonly Sport[],
): readonly ThresholdSuggestion[] => {
  const measured = [tests, race ? [race] : []]
  const inferred = [executed, estimated].map((level) => level.filter((entry) => !racedSports.includes(entry.sport)))
  const ranked = [...measured, ...inferred]
  return ranked.flatMap((level, rank) =>
    level.filter((entry) => !ranked.slice(0, rank).some((above) => above.some((hit) => hit.sport === entry.sport))),
  )
}
