import type { Activity, AthleteProfile } from './types.ts'
import { addDays } from './dates.ts'
import type { Measurement } from './forecast.ts'
import type { Completion } from './progression.ts'
import type { VolumeHistory } from './season.ts'
import { weeklyBudgetMinutes } from './volume.ts'

/**
 * The planning questions ask for three numbers an athlete knows — hours a
 * week, the longest session, how many sessions at most — and the five the
 * profile holds follow from them. All five stay editable in the settings.
 */

const ROUND_TO = 5
/** Below this a session is a warm-up. */
const SHORTEST_MINUTES = 20
const SHORT_SHARE = 0.75
const RECENT_WEEKS = 3
const USUAL_DAYS = 42

export type TimeAnswers = {
  readonly hoursPerWeek: number
  readonly longestMinutes: number
  readonly maxSessions: number
}

export type TimeBudget = Required<Pick<AthleteProfile, 'weeklySessions' | 'sessionMinutes' | 'weeklyHours'>>

/** What the planning questions start from; readable before any config exists. */
export type PlanningPrefill = {
  readonly history: VolumeHistory
  /** A usual recent week; null without any training on record. */
  readonly sessionsPerWeek: number | null
  readonly longestMinutes: number | null
  /** Threshold tests only: they say whether the forecast is a first estimate. */
  readonly completions: readonly Completion[]
  readonly measurements: readonly Measurement[]
}

const rounded = (minutes: number): number => Math.round(minutes / ROUND_TO) * ROUND_TO

export const timeBudgetFrom = ({ hoursPerWeek, longestMinutes, maxSessions }: TimeAnswers): TimeBudget => {
  const longest = Math.max(SHORTEST_MINUTES, Math.round(longestMinutes))
  const normal = Math.min(longest, Math.max(SHORTEST_MINUTES, rounded((hoursPerWeek * 60) / maxSessions)))
  const short = Math.min(normal, Math.max(SHORTEST_MINUTES, rounded(normal * SHORT_SHARE)))
  return {
    weeklySessions: { min: Math.max(1, maxSessions - 1), max: maxSessions },
    sessionMinutes: { min: short, normal, max: longest },
    // More hours than the sessions can hold are hours nobody trains.
    weeklyHours: Math.min(hoursPerWeek, (maxSessions * longest) / 60),
  }
}

export const timeAnswersFrom = (profile: AthleteProfile): TimeAnswers => ({
  hoursPerWeek: Math.round(weeklyBudgetMinutes(profile) / 6) / 10,
  longestMinutes: profile.sessionMinutes.max,
  maxSessions: profile.weeklySessions.max,
})

/** Hours a week over the last recorded weeks, to one decimal; null without a trained week. */
export const recentHours = (history: VolumeHistory): number | null => {
  const weeks = history.weeklyMinutes.filter((week) => week.minutes > 0).slice(-RECENT_WEEKS)
  const minutes = weeks.reduce((sum, week) => sum + week.minutes, 0)
  return minutes > 0 ? Math.round(minutes / weeks.length / 6) / 10 : null
}

/** Sessions a week and the longest one over the last six weeks, as a first answer to edit. */
export const usualWeek = (
  activities: readonly Activity[],
  today: string,
): Pick<PlanningPrefill, 'sessionsPerWeek' | 'longestMinutes'> => {
  const from = addDays(today, -USUAL_DAYS)
  const recent = activities.filter((activity) => activity.sport !== 'Other' && activity.date > from)
  if (recent.length === 0) return { sessionsPerWeek: null, longestMinutes: null }
  return {
    sessionsPerWeek: Math.ceil(recent.length / (USUAL_DAYS / 7)),
    longestMinutes: rounded(Math.max(...recent.map((activity) => activity.movingTimeSec)) / 60),
  }
}
