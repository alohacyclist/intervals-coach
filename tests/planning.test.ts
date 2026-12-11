import { describe, expect, it } from 'vitest'
import { recentHours, timeAnswersFrom, timeBudgetFrom, usualWeek } from '../src/coach/planning.ts'
import { addDays, startOfWeek } from '../src/coach/dates.ts'
import { activity, config, TODAY } from './fixtures.ts'

const weeks = (...minutes: readonly number[]) => ({
  today: TODAY,
  weeklyMinutes: minutes.map((value, index) => ({
    start: addDays(startOfWeek(TODAY), -7 * (minutes.length - index)),
    minutes: value,
    runMinutes: 0,
  })),
})

describe('the time budget from three answers', () => {
  it('spreads the hours over the sessions and keeps the longest as given', () => {
    expect(timeBudgetFrom({ hoursPerWeek: 5, longestMinutes: 120, maxSessions: 4 })).toEqual({
      weeklySessions: { min: 3, max: 4 },
      sessionMinutes: { min: 55, normal: 75, max: 120 },
      weeklyHours: 5,
    })
  })

  it('never plans a normal session longer than the longest one', () => {
    const budget = timeBudgetFrom({ hoursPerWeek: 6, longestMinutes: 60, maxSessions: 3 })
    expect(budget.sessionMinutes).toEqual({ min: 45, normal: 60, max: 60 })
  })

  it('holds no more hours than the sessions can take', () => {
    expect(timeBudgetFrom({ hoursPerWeek: 10, longestMinutes: 90, maxSessions: 3 }).weeklyHours).toBe(4.5)
  })

  it('keeps one session a week one session', () => {
    const budget = timeBudgetFrom({ hoursPerWeek: 1, longestMinutes: 30, maxSessions: 1 })
    expect(budget.weeklySessions).toEqual({ min: 1, max: 1 })
    expect(budget.sessionMinutes).toEqual({ min: 25, normal: 30, max: 30 })
  })

  it('reads the answers back from a stored profile', () => {
    expect(timeAnswersFrom(config.profile)).toEqual({ hoursPerWeek: 3, longestMinutes: 75, maxSessions: 3 })
    const answers = { hoursPerWeek: 5.5, longestMinutes: 120, maxSessions: 4 }
    expect(timeAnswersFrom({ ...config.profile, ...timeBudgetFrom(answers) })).toEqual(answers)
  })
})

describe('what was trained lately', () => {
  it('averages the last three complete weeks in hours', () => {
    expect(recentHours(weeks(600, 180, 240, 60))).toBe(2.7)
  })

  it('has nothing to say without a trained week', () => {
    expect(recentHours(weeks())).toBeNull()
    expect(recentHours(weeks(0, 0, 0))).toBeNull()
  })

  it('leaves weeks without any recording out of the recent hours', () => {
    expect(recentHours(weeks(360, 0, 0))).toBe(6)
  })

  it('takes sessions a week and the longest one from the last six weeks', () => {
    const activities = [
      ...Array.from({ length: 13 }, (_unused, index) => activity(index * 3 + 1, 'Ride')),
      activity(41, 'Run', { movingTimeSec: 5520 }),
      activity(42, 'Run', { movingTimeSec: 9000 }),
      activity(2, 'Ride', { sport: 'Other', movingTimeSec: 9000 }),
    ]
    expect(usualWeek(activities, TODAY)).toEqual({ sessionsPerWeek: 3, longestMinutes: 90 })
  })

  it('leaves both open without training on record', () => {
    expect(usualWeek([activity(60, 'Ride')], TODAY)).toEqual({ sessionsPerWeek: null, longestMinutes: null })
  })
})
