import type { IntervalsSource } from './source.ts'
import type { Activity, CoachConfig, Replan } from '../src/coach/types.ts'
import { addDays } from '../src/coach/dates.ts'
import { matchedCompletions, mergeCompletions } from '../src/coach/matching.ts'
import type { PlanningPrefill } from '../src/coach/planning.ts'
import { usualWeek } from '../src/coach/planning.ts'
import type { Completion } from '../src/coach/progression.ts'
import { completionsFrom } from '../src/coach/progression.ts'
import { replanFor } from '../src/coach/replan.ts'
import { weeklyMinutes } from '../src/coach/volume.ts'
import { isTest, readMeasurements, readTestNear } from './threshold-tests.ts'

/**
 * Whether a goal is over. An FTP goal's result is the test ridden around its
 * date, which costs one call and is only read once the date has passed.
 */
export const readReplan = async (
  source: IntervalsSource,
  config: CoachConfig,
  activities: readonly Activity[],
  completions: readonly Completion[],
  today: string,
): Promise<Replan | null> => {
  const first = replanFor(config, activities, today)
  const goal = config.goals.find((entry) => entry.id === first?.goalId)
  if (!first || first.result || goal?.kind !== 'ftp' || goal.targetDate === undefined) return first
  // Optional like the other extras: without the reading the card asks instead.
  const test = await readTestNear(source, completions, goal.sport, goal.targetDate).catch(() => null)
  return test ? replanFor(config, activities, today, [test]) : first
}

export type PrefillWindow = { readonly activityDays: number; readonly eventDays: number }

/** What the planning questions start from. `config` is null before onboarding. */
export const readPlanningPrefill = async (
  source: IntervalsSource,
  config: CoachConfig | null,
  today: string,
  window: PrefillWindow,
): Promise<PlanningPrefill> => {
  const [activities, events] = await Promise.all([
    source.activities(addDays(today, -window.activityDays), today),
    source.events(addDays(today, -window.eventDays), today),
  ])
  const calendar = completionsFrom(events, activities)
  const completions = config
    ? mergeCompletions(calendar, matchedCompletions(config.proposals, activities, config.profile), activities, config.profile)
    : calendar
  return {
    history: { today, weeklyMinutes: weeklyMinutes(activities, today) },
    ...usualWeek(activities, today),
    completions: completions.filter(isTest),
    // Optional: without two tests the forecast assumes a rate.
    measurements: await readMeasurements(source, completions).catch(() => []),
  }
}
