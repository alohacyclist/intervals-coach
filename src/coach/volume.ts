import type { Activity, AthleteProfile, Sport, WeekMinutes } from './types.ts'
import { ALL_SPORTS } from './types.ts'
import { addDays, diffDays, startOfWeek } from './dates.ts'

/** Six weeks: long enough to tell a runner from someone who ran twice. */
const RECENT_SESSION_DAYS = 42

export const minutesOf = (activities: readonly Activity[]): number =>
  Math.round(activities.reduce((sum, activity) => sum + activity.movingTimeSec, 0) / 60)

/** Minutes a week the athlete has: the hours they named, else their sessions at the usual length. */
export const weeklyBudgetMinutes = (profile: AthleteProfile): number =>
  profile.weeklyHours !== undefined
    ? Math.round(profile.weeklyHours * 60)
    : profile.weeklySessions.max * profile.sessionMinutes.normal

/** Minutes a week the profile promises, whatever was recorded. */
export const weeklyFloorMinutes = (profile: AthleteProfile): number =>
  Math.min(weeklyBudgetMinutes(profile), profile.weeklySessions.min * profile.sessionMinutes.normal)

/**
 * Minutes trained per complete calendar week, oldest first, up to the week
 * before today's. Minutes rather than load: a session recorded without heart
 * rate carries no load and was trained all the same.
 */
export const weeklyMinutes = (activities: readonly Activity[], today: string): readonly WeekMinutes[] => {
  const thisWeek = startOfWeek(today)
  const trained = activities.filter((activity) => activity.sport !== 'Other' && activity.date < thisWeek)
  const earliest = trained.map((activity) => activity.date).sort()[0]
  if (earliest === undefined) return []
  // The history is fetched from a date, not from a Monday: a week it cuts into is not a week.
  const monday = startOfWeek(earliest)
  const first = monday === earliest ? monday : addDays(monday, 7)
  const count = Math.max(0, diffDays(first, thisWeek) / 7)
  return Array.from({ length: count }, (_unused, index) => {
    const start = addDays(first, index * 7)
    const end = addDays(start, 7)
    const week = trained.filter((activity) => activity.date >= start && activity.date < end)
    return {
      start,
      minutes: minutesOf(week),
      runMinutes: minutesOf(week.filter((activity) => activity.sport === 'Run')),
    }
  })
}

/** Sessions per sport over the last six weeks, whether or not they carry a load. */
export const sessionsLast6Weeks = (activities: readonly Activity[], today: string): Record<Sport, number> =>
  Object.fromEntries(
    ALL_SPORTS.map((sport) => [
      sport,
      activities.filter((activity) => {
        const age = diffDays(activity.date, today)
        return activity.sport === sport && age >= 0 && age < RECENT_SESSION_DAYS
      }).length,
    ]),
  ) as Record<Sport, number>
