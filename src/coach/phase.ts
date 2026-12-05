import type { AthleteProfile, Goal, Phase, Sport } from './types.ts'
import { diffDays } from './dates.ts'

/** Weeks remaining until a goal date, or null for open-ended goals. */
export const weeksToGoal = (goal: Goal, today: string): number | null =>
  goal.targetDate ? Math.ceil(diffDays(today, goal.targetDate) / 7) : null

/**
 * Rank first, date second: a B goal is a stop on the way, so it never takes
 * the plan away from an A goal, however much nearer it is.
 */
const byRank = (today: string) => (left: Goal, right: Goal): number => {
  if (left.priority !== right.priority) return left.priority === 'A' ? -1 : 1
  const leftWeeks = weeksToGoal(left, today) ?? Number.POSITIVE_INFINITY
  const rightWeeks = weeksToGoal(right, today) ?? Number.POSITIVE_INFINITY
  return leftWeeks - rightWeeks
}

/** Goals whose date has passed no longer steer the plan. */
const active = (goals: readonly Goal[], today: string): readonly Goal[] =>
  // Days, not weeks: a goal six days past rounds up to -0 weeks, which is not below zero.
  goals.filter((goal) => goal.targetDate === undefined || diffDays(today, goal.targetDate) >= 0)

export const primaryGoal = (goals: readonly Goal[], today: string): Goal | undefined =>
  [...active(goals, today)].sort(byRank(today))[0]

export const goalForSport = (
  goals: readonly Goal[],
  sport: Sport,
  today: string,
): Goal | undefined =>
  [...active(goals, today)].filter((goal) => goal.sport === sport).sort(byRank(today))[0]

const PHASE_HARD_BUDGET: Readonly<Record<Phase, number>> = {
  BASE: 2,
  BUILD: 3,
  SPECIFIC: 3,
  TAPER: 2,
  RECOVERY: 1,
}

/**
 * Hard sessions per week. Capped by what the athlete can actually fit in, since
 * low-volume plans need at least one easy or long session as a base.
 */
export const weeklyHardBudget = (phase: Phase, profile: AthleteProfile): number => {
  const phaseBudget = PHASE_HARD_BUDGET[phase]
  const volumeBudget = Math.max(1, profile.weeklySessions.max - 1)
  return Math.min(phaseBudget, volumeBudget)
}

export const PHASE_LABELS: Readonly<Record<Phase, string>> = {
  BASE: 'Grundlage',
  BUILD: 'Aufbau',
  SPECIFIC: 'Spezifisch',
  TAPER: 'Tapering',
  RECOVERY: 'Erholungswoche',
}
