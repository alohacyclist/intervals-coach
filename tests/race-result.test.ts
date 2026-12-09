import { describe, expect, it } from 'vitest'
import { planDays } from '../src/coach/engine.ts'
import { buildState } from '../src/coach/state.ts'
import { daysSinceMeasuringRace, raceResults, raceSuggestion, thresholdPaceFromRace } from '../src/coach/race-result.ts'
import { thresholdTestDue } from '../src/coach/threshold-test.ts'
import type { CoachConfig, Goal } from '../src/coach/types.ts'
import { TODAY, activity, baselineWellness, config, wellness } from './fixtures.ts'

/** Ran on Sunday, three days before TODAY. */
const tenK = (overrides: Partial<Goal> = {}): Goal => ({
  id: 'ten',
  sport: 'Run',
  kind: 'raceTime',
  label: 'Stadtlauf',
  targetValue: 2220,
  currentValue: 2280,
  distanceKm: 10,
  targetDate: '2026-08-30',
  priority: 'B',
  ...overrides,
})

const raced = (minutes: number, seconds: number, metres = 10080) =>
  activity(3, 'Run', { id: 'race', movingTimeSec: minutes * 60 + seconds, distanceM: metres, elevationM: 20 })

const withGoal = (goal: Goal): CoachConfig => ({ ...config, goals: [...config.goals, goal] })

describe('the threshold a race proves', () => {
  it('is the pace of an all-out hour at the fitness the race showed', () => {
    // 36:46 over 10 km is a VDOT of about 57; Daniels puts its threshold near 3:49.
    expect(Math.round(thresholdPaceFromRace(10000, 2206))).toBe(227)
    expect(Math.round(thresholdPaceFromRace(5000, 20 * 60))).toBeGreaterThan(250)
    expect(thresholdPaceFromRace(21097, 3600 * 1.5)).toBeGreaterThan(thresholdPaceFromRace(10000, 2400))
  })
})

describe('the run of a race goal', () => {
  it('is found on the race day, with the race’s own distance', () => {
    const results = raceResults([tenK()], [raced(36, 46), activity(3, 'Ride')], TODAY)
    expect(results).toEqual([{ goal: tenK(), activityId: 'race', date: '2026-08-30', seconds: 2206 }])
  })

  it('is not a recording that ran on well past the finish, nor a race long ago', () => {
    expect(raceResults([tenK()], [raced(46, 0, 12100)], TODAY)).toEqual([])
    expect(raceResults([tenK({ targetDate: '2026-08-01' })], [activity(32, 'Run', { distanceM: 10000 })], TODAY)).toEqual([])
  })

  it('measures nothing beyond a half marathon or below three kilometres', () => {
    const marathon = tenK({ distanceKm: 42.195 })
    expect(raceResults([marathon], [raced(180, 0, 42400)], TODAY)).toEqual([])
    expect(raceResults([tenK({ distanceKm: 1.5 })], [raced(5, 0, 1500)], TODAY)).toEqual([])
  })
})

describe('the suggestion from a race', () => {
  it('moves the running threshold up to what the race proved', () => {
    const suggestion = raceSuggestion(withGoal(tenK()), raceResults([tenK()], [raced(36, 46)], TODAY))
    expect(suggestion).toMatchObject({ sport: 'Run', metric: 'pace', configured: 236, action: 'adopt' })
    expect(Math.round(suggestion!.observed)).toBe(227)
    expect(suggestion!.message).toContain('Stadtlauf (10 km in 36:46)')
    expect(suggestion!.message).toContain('3:47/km statt 3:56/km')
  })

  it('never lowers it: a slow race is a hot day as often as lost form', () => {
    expect(raceSuggestion(withGoal(tenK()), raceResults([tenK()], [raced(41, 0)], TODAY))).toBeNull()
  })
})

describe('the test clock after a race', () => {
  const fit = { ctl: 60, atl: 55, tsb: 5 }

  it('starts over from a measuring run race, and from nothing else', () => {
    expect(daysSinceMeasuringRace(withGoal(tenK()), 'Run', TODAY)).toBe(3)
    expect(daysSinceMeasuringRace(withGoal(tenK()), 'Ride', TODAY)).toBeNull()
    expect(daysSinceMeasuringRace(withGoal(tenK({ distanceKm: 42.195 })), 'Run', TODAY)).toBeNull()
    expect(thresholdTestDue('Run', [], TODAY, fit, 'BUILD', false, 90, 2, { measuredDaysAgo: 3 })).toBeNull()
    expect(thresholdTestDue('Run', [], TODAY, fit, 'BUILD', false, 90, 2, { measuredDaysAgo: 75 })).not.toBeNull()
    expect(thresholdTestDue('Run', [], TODAY, fit, 'BUILD', false, 90, 2)).not.toBeNull()
  })

  it('keeps any test a week away from a race, as from another test', () => {
    const state = buildState(
      [activity(9, 'Ride', { load: 60, intensity: 70 }), activity(11, 'Run', { load: 50, intensity: 70 })],
      [wellness(0), ...baselineWellness()],
      TODAY,
    )
    // A ride race on Monday: its two easy days are over, a test would be due.
    const ride = tenK({ sport: 'Ride', distanceKm: 40, targetDate: '2026-08-31' })
    const days = planDays(state, withGoal(ride), 5)
    const testDays = days.filter((day) => day.options.some((option) => option.template.measures === 'threshold'))
    expect(testDays.map((day) => day.date).filter((date) => date < '2026-09-07')).toEqual([])
  })
})
