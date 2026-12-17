import type { IntervalsSource } from './source.ts'
import type { Completion } from '../src/coach/progression.ts'
import type { CoachConfig, Sport, ThresholdSuggestion } from '../src/coach/types.ts'
import { diffDays } from '../src/coach/dates.ts'
import { RESULT_TEST_DAYS } from '../src/coach/replan.ts'
import { findTemplate } from '../src/coach/library.ts'
import type { Measurement } from '../src/coach/forecast.ts'
import { TEST_INTERVAL_WEEKS } from '../src/coach/threshold-test.ts'
import { HELD_PERCENT, thresholdFromStreams, thresholdFromTest } from '../src/coach/test-result.ts'
import { thresholdFor } from '../src/coach/thresholds.ts'
import { measuredSuggestion } from '../src/coach/threshold-drift.ts'

/** How long a completed test still speaks for itself before the estimate takes over. */
const TEST_RESULT_DAYS = 21
/** Below this the prescribed block was not actually held, so it measured nothing. */
const MIN_TEST_COMPLIANCE = 75
/**
 * A recognised test was never sent as a structured workout, so an ordinary
 * threshold session ridden on test day looks just like one — and reads about
 * five percent low. From such a ride only a result near or above the current
 * value is believed; a real drop still shows up in the intervals.icu estimate.
 */
const MAX_RECOGNISED_DROP_PERCENT = 3

export type TestResults = {
  /** Without the recognised tests that did not hold up, so the test clock is not reset by them. */
  readonly completions: readonly Completion[]
  readonly suggestions: readonly ThresholdSuggestion[]
}

type Reading = {
  readonly completion: Completion
  readonly sport: Sport
  readonly value: number | null
}

export const isTest = (completion: Completion): boolean =>
  findTemplate(completion.templateId)?.measures === 'threshold'

/** Older recognised tests no longer hold the test clock back, so they are not worth a call. */
const worthReading = (completion: Completion, today: string): boolean =>
  completion.evidence === 'calendar'
    ? diffDays(completion.date, today) <= TEST_RESULT_DAYS &&
      (completion.compliance ?? 0) >= MIN_TEST_COMPLIANCE
    : diffDays(completion.date, today) < TEST_INTERVAL_WEEKS * 7

const read = async (
  source: IntervalsSource,
  config: CoachConfig,
  completion: Completion,
  sport: Sport,
): Promise<Reading> => {
  // One extra call, only for a test that was actually done: the recording for a
  // ride or a run, as under the session itself; the detected intervals for the pool.
  const threshold = thresholdFor(config.profile, sport)
  const streams =
    threshold && sport !== 'Swim' ? await source.streams(completion.activityId, sport).catch(() => null) : null
  const recorded = streams && threshold ? thresholdFromStreams(sport, streams, threshold) : null
  if (recorded && recorded.percent < HELD_PERCENT) return { completion, sport, value: null }
  const result =
    recorded ?? thresholdFromTest(sport, await source.workIntervals(completion.activityId).catch(() => []))
  if (!result) return { completion, sport, value: null }
  const drift = measuredSuggestion(config.profile, sport, result.value)?.driftPercent ?? 0
  const believed = completion.evidence === 'calendar' || drift >= -MAX_RECOGNISED_DROP_PERCENT
  return { completion, sport, value: believed ? result.value : null }
}

/**
 * Reads the threshold off the tests the athlete actually completed. The app
 * prescribed the maximal block, so it knows which effort was the measurement —
 * waiting for someone else's estimate to move would defeat the point of testing.
 */
export const readThresholdTests = async (
  source: IntervalsSource,
  config: CoachConfig,
  completions: readonly Completion[],
  today: string,
): Promise<TestResults> => {
  const readings = await Promise.all(
    completions
      .filter(isTest)
      .filter((completion) => worthReading(completion, today))
      .flatMap((completion) => {
        const sport = findTemplate(completion.templateId)?.sport
        return sport ? [read(source, config, completion, sport)] : []
      }),
  )

  const discarded = readings
    .filter((reading) => reading.completion.evidence !== 'calendar' && reading.value === null)
    .map((reading) => reading.completion.activityId)

  const newestPerSport = new Map<Sport, { readonly value: number; readonly date: string }>()
  for (const reading of [...readings].sort((left, right) =>
    right.completion.date.localeCompare(left.completion.date),
  )) {
    const recent = diffDays(reading.completion.date, today) <= TEST_RESULT_DAYS
    if (reading.value !== null && recent && !newestPerSport.has(reading.sport)) {
      newestPerSport.set(reading.sport, { value: reading.value, date: reading.completion.date })
    }
  }

  return {
    completions: completions.filter(
      (completion) => !(isTest(completion) && discarded.includes(completion.activityId)),
    ),
    suggestions: [...newestPerSport].flatMap(([sport, { value, date }]) => {
      const suggestion = measuredSuggestion(config.profile, sport, value)
      return suggestion === null ? [] : [{ ...suggestion, measuredOn: date }]
    }),
  }
}

const measure = async (source: IntervalsSource, completion: Completion): Promise<Measurement | null> => {
  const sport = findTemplate(completion.templateId)?.sport
  if (!sport) return null
  const efforts = await source.workIntervals(completion.activityId).catch(() => [])
  const result = thresholdFromTest(sport, efforts)
  return result ? { sport, date: completion.date, value: result.value } : null
}

/** The last test of a sport around a date with what it measured: how an FTP goal ended. */
export const readTestNear = async (
  source: IntervalsSource,
  completions: readonly Completion[],
  sport: Sport,
  date: string,
): Promise<Measurement | null> => {
  const last = completions
    .filter((completion) => isTest(completion) && findTemplate(completion.templateId)?.sport === sport)
    .filter((completion) => Math.abs(diffDays(date, completion.date)) <= RESULT_TEST_DAYS)
    .sort((left, right) => left.date.localeCompare(right.date))
    .at(-1)
  return last ? measure(source, last) : null
}

/**
 * The first and the last test of each sport with what they measured, for the
 * forecast: how fast this athlete really improves. Only tests sent as a
 * structured workout count, and only the two ends are read, so a history full
 * of tests costs two calls per sport and a single test none.
 */
export const readMeasurements = async (
  source: IntervalsSource,
  completions: readonly Completion[],
): Promise<readonly Measurement[]> => {
  const tests = completions
    .filter((completion) => isTest(completion) && completion.evidence === 'calendar')
    .filter((completion) => (completion.compliance ?? 0) >= MIN_TEST_COMPLIANCE)
    .sort((left, right) => left.date.localeCompare(right.date))
  const sportOf = (completion: Completion) => findTemplate(completion.templateId)?.sport
  const ends = [...new Set(tests.map(sportOf))].flatMap((sport) => {
    const own = tests.filter((test) => sportOf(test) === sport)
    return own.length > 1 ? [own[0]!, own[own.length - 1]!] : []
  })
  const readings = await Promise.all(ends.map((completion) => measure(source, completion)))
  return readings.filter((reading): reading is Measurement => reading !== null)
}
