import { describe, expect, it } from 'vitest'
import { milestoneDetails, milestonesOf, nextStep, weekStreak } from '../src/coach/milestones.ts'
import type { Progress, WeekLoad } from '../src/coach/types.ts'

const week = (sessions: number, partial = false, load = sessions * 60): WeekLoad => ({
  start: '2026-11-02',
  end: '2026-11-08',
  load,
  sessions,
  partial,
})

const progress = (overrides: Partial<Progress> = {}): Progress => ({
  today: '2026-12-02',
  historyDays: 180,
  fitness: [
    { date: '2026-11-01', ctl: 38.8, atl: 40 },
    { date: '2026-12-02', ctl: 31.9, atl: 21.9 },
  ],
  ceiling: null,
  weeks: [week(4, false, 343), week(3, false, 250), week(1, true, 40)],
  levels: [],
  feasibility: [],
  standing: [],
  goalOptions: [],
  season: [],
  totals: { sessions: 114, load: 6148, hours: 118, days: 114, sessionsBySport: {}, longestBreak: 3 },
  ...overrides,
})

describe('weeks in a row', () => {
  it('counts back from now until a week without a session', () => {
    expect(weekStreak([week(3), week(0), week(2), week(1), week(4)])).toBe(3)
  })

  it('keeps the row through a running week that has not been trained in yet', () => {
    expect(weekStreak([week(2), week(3), week(0, true)])).toBe(2)
  })

  it('counts the running week once something was trained in it', () => {
    expect(weekStreak([week(2), week(3), week(1, true)])).toBe(3)
  })

  it('is broken by a finished week without training, and empty without weeks', () => {
    expect(weekStreak([week(2), week(0)])).toBe(0)
    expect(weekStreak([])).toBe(0)
  })
})

describe('milestones', () => {
  it('shows the highest step passed, and the strongest finished week', () => {
    const marks = Object.fromEntries(milestonesOf(progress()).map((mark) => [mark.kind, mark]))
    expect(marks['sessions']).toEqual({ kind: 'sessions', value: 100, reached: true })
    expect(marks['hours']).toEqual({ kind: 'hours', value: 100, reached: true })
    expect(marks['week']).toEqual({ kind: 'week', value: 343, reached: true })
    expect(marks['fitness']).toEqual({ kind: 'fitness', value: 39, reached: true })
    expect(marks['levels']).toEqual({ kind: 'levels', value: 0, reached: false })
  })

  it('shows the first step as still ahead for an athlete who has just begun', () => {
    const early = progress({ totals: { sessions: 3, load: 150, hours: 2.5, days: 3, sessionsBySport: {}, longestBreak: 1 } })
    const marks = Object.fromEntries(milestonesOf(early).map((mark) => [mark.kind, mark]))
    expect(marks['sessions']).toEqual({ kind: 'sessions', value: 10, reached: false })
    expect(marks['hours']).toEqual({ kind: 'hours', value: 10, reached: false })
  })

  it('counts a level as reached only where the intervals earned the top, not where it was chosen', () => {
    const level = { family: 'f', sport: 'Ride' as const, label: 'VO2max', top: 2, current: null, next: null }
    const marks = milestonesOf(progress({ levels: [{ ...level, level: 2, earned: 1, chosen: 2 }, { ...level, family: 'g', level: 2, earned: 2, chosen: null }] }))
    expect(marks.find((mark) => mark.kind === 'levels')).toEqual({ kind: 'levels', value: 1, reached: true })
  })

  it('names the step closest to being reached', () => {
    expect(nextStep(progress())).toEqual({ kind: 'hours', current: 118, target: 150 })
  })
})

describe('the overview of milestones', () => {
  const details = Object.fromEntries(milestoneDetails(progress()).map((detail) => [detail.kind, detail]))

  it('lays out every step of what is counted, with what is still missing to the next', () => {
    expect(details['sessions']).toMatchObject({ current: 114, next: 150, missing: 36 })
    expect(details['sessions']!.steps!.filter((step) => step.reached).map((step) => step.value)).toEqual([10, 25, 50, 100])
    expect(details['hours']).toMatchObject({ current: 118, next: 150, missing: 32 })
  })

  it('gives a personal best only itself to beat', () => {
    expect(details['week']).toMatchObject({ current: 343, steps: null, next: 344 })
    expect(details['fitness']).toMatchObject({ current: 39, today: 32, next: 40, missing: 8 })
  })

  it('has nothing next once every level is at the top, and counts what is missing before', () => {
    const level = { family: 'f', sport: 'Ride' as const, label: 'VO2max', top: 2, current: null, next: null, chosen: null }
    const some = milestoneDetails(progress({ levels: [{ ...level, level: 2, earned: 2 }, { ...level, family: 'g', level: 1, earned: 1 }] }))
    expect(some.find((detail) => detail.kind === 'levels')).toMatchObject({ current: 1, next: 2, missing: 1 })
    const all = milestoneDetails(progress({ levels: [{ ...level, level: 2, earned: 2 }] }))
    expect(all.find((detail) => detail.kind === 'levels')).toMatchObject({ current: 1, next: null, missing: null })
  })
})
