import type { Goal } from './types.ts'

/**
 * A goal whose day is behind us. It stays in the config — the race it stood for is
 * still read for the threshold, and the recovery rhythm counts from it — but it no
 * longer steers the plan and is not assessed, offered for adjustment or counted down.
 */
export const isPastGoal = (goal: Goal, today: string): boolean =>
  goal.targetDate !== undefined && goal.targetDate < today

export const currentGoals = (goals: readonly Goal[], today: string): readonly Goal[] =>
  goals.filter((goal) => !isPastGoal(goal, today))

/** Newest first: the one just raced is the one the athlete thinks of. */
export const pastGoals = (goals: readonly Goal[], today: string): readonly Goal[] =>
  goals
    .filter((goal) => isPastGoal(goal, today))
    .sort((left, right) => (right.targetDate ?? '').localeCompare(left.targetDate ?? ''))
