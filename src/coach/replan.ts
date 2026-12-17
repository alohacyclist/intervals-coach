import type { Activity, CoachConfig, Goal, Replan } from './types.ts'
import { diffDays } from './dates.ts'
import type { Measurement } from './forecast.ts'
import { ftpOf } from './thresholds.ts'

/**
 * When a goal is over. A plan that keeps steering at a race that was run last
 * week is aimed at nothing, so the plan says so once and asks what comes next.
 * The result is read from the data where the data is clear, and asked for
 * where it is not: a wrong time adopted silently would feed every forecast after it.
 */

/** A watch and a measured course never agree to the metre; a different race does not fit. */
const DISTANCE_TOLERANCE = 0.03
/** A goal dated the day before or after the race still means that race. */
const RACE_DAY_SLACK = 1
/** A test this close to the goal date is the test the goal was aimed at. */
export const RESULT_TEST_DAYS = 7

type Result = NonNullable<Replan['result']>

const overDistance = (goal: Goal, activities: readonly Activity[]): readonly Activity[] => {
  const distanceKm = goal.distanceKm
  if (distanceKm === undefined) return []
  return activities.filter(
    (activity) =>
      activity.sport === goal.sport &&
      Math.abs(activity.distanceM / 1000 - distanceKm) <= distanceKm * DISTANCE_TOLERANCE,
  )
}

const fastest = (activities: readonly Activity[]): Result | null => {
  const best = [...activities].sort((left, right) => left.movingTimeSec - right.movingTimeSec)[0]
  return best ? { date: best.date, value: best.movingTimeSec } : null
}

const raceResult = (goal: Goal, date: string, activities: readonly Activity[]): Result | null =>
  fastest(overDistance(goal, activities).filter((activity) => Math.abs(diffDays(date, activity.date)) <= RACE_DAY_SLACK))

const testResult = (goal: Goal, date: string, measurements: readonly Measurement[]): Result | null => {
  const last = measurements
    .filter((entry) => entry.sport === goal.sport && Math.abs(diffDays(date, entry.date)) <= RESULT_TEST_DAYS)
    .sort((left, right) => left.date.localeCompare(right.date))
    .at(-1)
  return last ? { date: last.date, value: Math.round(last.value) } : null
}

/** Reached ahead of any date. A dated race stays the goal until race day, however training went. */
const reached = (goal: Goal, config: CoachConfig, activities: readonly Activity[], today: string): Result | null => {
  if (goal.kind === 'ftp') {
    const ftp = ftpOf(config.profile)
    return ftp !== null && ftp >= goal.targetValue ? { date: today, value: ftp } : null
  }
  if (goal.targetDate !== undefined) return null
  const since = overDistance(goal, activities).filter((activity) => activity.date >= config.planStart)
  return fastest(since.filter((activity) => activity.movingTimeSec <= goal.targetValue))
}

const passed = (
  goal: Goal,
  activities: readonly Activity[],
  today: string,
  measurements: readonly Measurement[],
): Replan | null => {
  const date = goal.targetDate
  if (date === undefined || date > today) return null
  const result = goal.kind === 'ftp' ? testResult(goal, date, measurements) : raceResult(goal, date, activities)
  // On the day itself only a race that is already recorded ends the goal.
  if (date === today && (goal.kind === 'ftp' || result === null)) return null
  return { goalId: goal.id, label: goal.label, reason: 'passed', result }
}

/** The first goal that is over and has no outcome yet; null while every goal is still ahead. */
export const replanFor = (
  config: CoachConfig,
  activities: readonly Activity[],
  today: string,
  measurements: readonly Measurement[] = [],
): Replan | null => {
  for (const goal of config.goals) {
    if (goal.outcome !== undefined) continue
    const result = reached(goal, config, activities, today)
    if (result) return { goalId: goal.id, label: goal.label, reason: 'reached', result }
    const over = passed(goal, activities, today, measurements)
    if (over) return over
  }
  return null
}
