import type { Fitness, Goal, Sport } from './types.ts'
import type { Completion } from './progression.ts'
import { ladderDone } from './progression.ts'
import type { SeasonPosition } from './season.ts'
import { addDays } from './dates.ts'
import { thresholdTestFor } from './library.ts'
import { benchmarkDue } from './benchmark.ts'
import { LAYOFF_DAYS, TEST_INTERVAL_WEEKS, daysSinceLast, thresholdTestDue } from './threshold-test.ts'

/**
 * Which measurement a hard day takes, if any.
 *
 * Measuring belongs to the first week of a block: the legs are fresh from the
 * reduced week and the result sets the numbers for the four weeks that follow.
 * The threshold test comes every second block, the reference session in the
 * blocks between. A measurement that was skipped stays due on the next hard day.
 * The entry weeks before the first block are for getting going, not for measuring.
 * A ladder that is climbed out does not wait for the calendar: only a new
 * threshold moves its sessions on, so the test comes a block early.
 */

/** In a block's first week a test counts as due two weeks early: the next chance is a block away. */
const FIRST_WEEK_INTERVAL_DAYS = (TEST_INTERVAL_WEEKS - 2) * 7
/** A reference session this soon after a test would compare against nothing new. */
const REFERENCE_GAP_DAYS = 21
/** A ladder climbed out waits one block for its test, not two. */
const EARLY_TEST_DAYS = 28
const LADDER_REASON =
  'Standortbestimmung: Du hast die oberste Stufe zweimal gehalten. Der Test zeigt, wo deine Schwelle jetzt liegt. Danach beginnen die Stufen zwei tiefer, mit den neuen Werten.'
/** Fewer runs than this in six weeks: the legs are not ready for an effort at the limit. */
const NOVICE_RUNS = 6

export type MeasurementContext = {
  readonly completions: readonly Completion[]
  readonly date: string
  readonly fitness: Fitness
  readonly season: SeasonPosition
  readonly returning: boolean
  readonly budgetMinutes: number
  readonly daysSinceAnySession: number
  readonly runsLast6Weeks: number
  readonly goals: readonly Goal[]
  readonly planStart: string
}

export type Measurement = {
  readonly templateId: string
  readonly reason: string
}

/**
 * A race or a goal test in this block is the block's measurement. One whose day
 * passed without a result measured nothing, so the block measures as usual.
 */
const goalInBlock = (goals: readonly Goal[], sport: Sport, season: SeasonPosition, date: string): boolean => {
  const end = addDays(season.blockStart, season.blockWeeks * 7)
  return goals.some(
    (goal) =>
      goal.sport === sport &&
      goal.targetDate !== undefined &&
      goal.targetDate >= season.blockStart &&
      goal.targetDate < end &&
      (goal.outcome !== undefined || goal.targetDate >= date),
  )
}

export const measurementDue = (
  sport: Sport,
  context: MeasurementContext,
  /** First day of an open FTP goal week in this sport: there the test is the race. */
  goalWeekFrom: string | null,
): Measurement | null => {
  const { completions, date, season, returning, budgetMinutes } = context
  if (sport === 'Run' && context.runsLast6Weeks < NOVICE_RUNS) return null
  // The first session back says more about the time away than about the form.
  if (context.daysSinceAnySession >= LAYOFF_DAYS) return null

  const firstWeek =
    season.block !== 'ENTRY' &&
    season.blockWeek === 0 &&
    season.phase !== 'RECOVERY' &&
    season.phase !== 'TAPER'
  const template = thresholdTestFor(sport)
  const sinceTest = template ? daysSinceLast(completions, template.id, date) : null
  const raced = goalInBlock(context.goals, sport, season, date)
  const climbed = sinceTest !== null && ladderDone(sport, completions, budgetMinutes)

  // Never measured is never replaced: every target hangs on that number.
  if (!raced || sinceTest === null || goalWeekFrom !== null) {
    const test = thresholdTestDue(
      sport,
      completions,
      date,
      context.fitness,
      season.phase,
      returning,
      budgetMinutes,
      context.daysSinceAnySession,
      goalWeekFrom,
      climbed ? EARLY_TEST_DAYS : firstWeek ? FIRST_WEEK_INTERVAL_DAYS : undefined,
    )
    if (test) return climbed && goalWeekFrom === null ? { ...test, reason: LADDER_REASON } : test
  }
  if (raced) return null
  // The reference session sits between two tests: without a first one there is no between.
  if (template && sinceTest === null) return null
  if (sinceTest !== null && sinceTest <= REFERENCE_GAP_DAYS) return null
  return benchmarkDue(sport, completions, date, context.planStart, season.phase, returning, budgetMinutes, firstWeek)
}
