import type { AthleteProfile, Goal, Phase, Sport } from './types.ts'
import { diffDays } from './dates.ts'
import { perLang, pick, t } from './lang.ts'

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

/** Still to come: not finished, and its day has not passed. */
export const goalAhead = (goal: Goal, today: string): boolean =>
  // Days, not weeks: a goal six days past rounds up to -0 weeks, which is not below zero.
  goal.outcome === undefined && (goal.targetDate === undefined || diffDays(today, goal.targetDate) >= 0)

/** Goals that are finished or whose date has passed no longer steer the plan. */
const active = (goals: readonly Goal[], today: string): readonly Goal[] =>
  goals.filter((goal) => goalAhead(goal, today))

export const primaryGoal = (goals: readonly Goal[], today: string): Goal | undefined =>
  [...active(goals, today)].sort(byRank(today))[0]

export const goalForSport = (
  goals: readonly Goal[],
  sport: Sport,
  today: string,
): Goal | undefined =>
  [...active(goals, today)].filter((goal) => goal.sport === sport).sort(byRank(today))[0]

/** Absent means yes: a goal is tapered for unless the athlete says otherwise. */
export const tapers = (goal: Goal): boolean => goal.taper !== false

const PHASE_HARD_BUDGET: Readonly<Record<Phase, number>> = {
  BASE: 2,
  BUILD: 3,
  SPECIFIC: 3,
  TAPER: 2,
  RECOVERY: 1,
}

/**
 * Hard sessions per week. At most every second session: with four a week, three
 * hard ones leave a single easy day to carry all of the volume.
 */
export const weeklyHardBudget = (phase: Phase, profile: AthleteProfile): number =>
  Math.min(PHASE_HARD_BUDGET[phase], Math.ceil(profile.weeklySessions.max / 2))

export const PHASE_LABELS: Readonly<Record<Phase, string>> = perLang(() => ({
  BASE: pick('Grundlage', 'Base'),
  BUILD: t('Aufbau'),
  SPECIFIC: t('Spezifisch'),
  TAPER: t('Tapering'),
  RECOVERY: t('Erholungswoche'),
}))
