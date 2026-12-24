import { describe, expect, it } from 'vitest'
import { currentGoals, isPastGoal, pastGoals } from '../src/coach/goals.ts'
import type { Goal } from '../src/coach/types.ts'

const goal = (id: string, targetDate?: string): Goal => ({
  id,
  sport: 'Run',
  kind: 'raceTime',
  label: id,
  targetValue: 2400,
  currentValue: 2500,
  distanceKm: 10,
  priority: 'A',
  ...(targetDate === undefined ? {} : { targetDate }),
})

describe('goals whose day has passed', () => {
  const goals = [goal('spring', '2026-05-10'), goal('autumn', '2026-11-30'), goal('today', '2026-12-24'), goal('next', '2027-05-01'), goal('open')]

  it('still aims at a goal on its own day, and at one without a date', () => {
    expect(isPastGoal(goal('today', '2026-12-24'), '2026-12-24')).toBe(false)
    expect(isPastGoal(goal('open'), '2026-12-24')).toBe(false)
    expect(isPastGoal(goal('autumn', '2026-12-23'), '2026-12-24')).toBe(true)
  })

  it('splits the goals in two without losing one', () => {
    expect(currentGoals(goals, '2026-12-24').map((entry) => entry.id)).toEqual(['today', 'next', 'open'])
    expect(pastGoals(goals, '2026-12-24').map((entry) => entry.id)).toEqual(['autumn', 'spring'])
  })
})
