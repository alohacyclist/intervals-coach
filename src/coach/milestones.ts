import type { Progress, WeekLoad } from './types.ts'

/**
 * What the athlete has put together, counted from the numbers the progress page already
 * holds. Nothing here rewards more load for its own sake: a step is reached by turning
 * up, by a level the intervals earned, or by a goal the readings confirm.
 */

export type MilestoneKind = 'sessions' | 'hours' | 'week' | 'fitness' | 'levels'

export type Milestone = {
  readonly kind: MilestoneKind
  /** The figure on the badge. */
  readonly value: number
  readonly reached: boolean
}

export type NextStep = {
  readonly kind: 'sessions' | 'hours'
  readonly current: number
  readonly target: number
}

const SESSION_STEPS = [10, 25, 50, 100, 150, 200, 300, 400] as const
const HOUR_STEPS = [10, 25, 50, 100, 150, 200, 300, 400] as const

/** The highest step at or below the count, and the first one above it. */
const around = (steps: readonly number[], count: number): { readonly reached: number | null; readonly next: number | null } => ({
  reached: [...steps].reverse().find((step) => step <= count) ?? null,
  next: steps.find((step) => step > count) ?? null,
})

/**
 * Weeks in a row with training, counted back from now. The running week counts once
 * something was trained in it and never breaks the row before it is over. A recovery
 * week with one easy session keeps the row: what counts is turning up, not load.
 */
export const weekStreak = (weeks: readonly WeekLoad[]): number => {
  const newestFirst = [...weeks].reverse()
  const [latest, ...earlier] = newestFirst
  if (!latest) return 0
  const counted = latest.partial && latest.sessions === 0 ? earlier : newestFirst
  const broken = counted.findIndex((week) => week.sessions === 0)
  return broken < 0 ? counted.length : broken
}

export const milestonesOf = (progress: Progress): readonly Milestone[] => {
  const sessions = around(SESSION_STEPS, progress.totals.sessions)
  const hours = around(HOUR_STEPS, progress.totals.hours)
  const strongest = Math.max(0, ...progress.weeks.filter((week) => !week.partial).map((week) => week.load))
  const best = Math.max(0, ...progress.fitness.map((point) => point.ctl))
  const top = progress.levels.filter((entry) => entry.earned >= entry.top).length

  return [
    { kind: 'sessions', value: sessions.reached ?? sessions.next ?? 0, reached: sessions.reached !== null },
    { kind: 'hours', value: hours.reached ?? hours.next ?? 0, reached: hours.reached !== null },
    { kind: 'week', value: Math.round(strongest), reached: strongest > 0 },
    { kind: 'fitness', value: Math.round(best), reached: best > 0 },
    { kind: 'levels', value: top, reached: top > 0 },
  ]
}

/** The step closest to being reached, by share of the way there. */
export const nextStep = (progress: Progress): NextStep | null => {
  const candidates: readonly NextStep[] = [
    { kind: 'sessions' as const, current: progress.totals.sessions, target: around(SESSION_STEPS, progress.totals.sessions).next },
    { kind: 'hours' as const, current: Math.floor(progress.totals.hours), target: around(HOUR_STEPS, progress.totals.hours).next },
  ].flatMap((entry) => (entry.target === null ? [] : [{ ...entry, target: entry.target }]))
  return [...candidates].sort((left, right) => right.current / right.target - left.current / left.target)[0] ?? null
}
