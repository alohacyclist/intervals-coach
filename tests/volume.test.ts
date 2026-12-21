import { describe, expect, it } from 'vitest'
import { sessionsLast6Weeks, weeklyMinutes } from '../src/coach/volume.ts'
import { activity, TODAY } from './fixtures.ts'

describe('minutes trained per week', () => {
  it('sums complete calendar weeks and leaves the running week out', () => {
    const activities = [
      activity(16, 'Ride'), // Monday 17.08.
      activity(12, 'Run', { movingTimeSec: 1800 }),
      activity(10, 'Ride', { movingTimeSec: 5400 }),
      activity(3, 'Run'),
      activity(1, 'Ride'), // this week
    ]
    expect(weeklyMinutes(activities, TODAY)).toEqual([
      { start: '2026-08-17', minutes: 180, runMinutes: 30 },
      { start: '2026-08-24', minutes: 60, runMinutes: 60 },
    ])
  })

  it('counts a session without load: it was trained all the same', () => {
    expect(weeklyMinutes([activity(9, 'Run', { load: 0, averageHr: null })], TODAY)).toEqual([
      { start: '2026-08-24', minutes: 60, runMinutes: 60 },
    ])
  })

  it('drops the week the history is cut into', () => {
    // Friday 21.08. is the earliest day: its week is not known in full.
    expect(weeklyMinutes([activity(12, 'Ride'), activity(3, 'Ride')], TODAY)).toEqual([
      { start: '2026-08-24', minutes: 60, runMinutes: 0 },
    ])
  })

  it('keeps an empty week between two trained ones', () => {
    const weeks = weeklyMinutes([activity(23, 'Ride'), activity(3, 'Ride')], TODAY)
    expect(weeks.map((week) => week.minutes)).toEqual([60, 0, 60])
  })

  it('is empty without history', () => {
    expect(weeklyMinutes([], TODAY)).toEqual([])
  })
})

describe('sessions of the last six weeks', () => {
  it('counts per sport, up to day 41', () => {
    const counts = sessionsLast6Weeks(
      [activity(0, 'Run'), activity(41, 'Run'), activity(42, 'Run'), activity(5, 'Ride')],
      TODAY,
    )
    expect([counts.Run, counts.Ride, counts.Swim]).toEqual([2, 1, 0])
  })
})
