import { describe, expect, it } from 'vitest'
import { replanFor } from '../src/coach/replan.ts'
import { forecastGoals, outcomeMeasurements, projectedRaceTime } from '../src/coach/forecast.ts'
import { primaryGoal } from '../src/coach/phase.ts'
import { addDays } from '../src/coach/dates.ts'
import type { CoachConfig, Goal } from '../src/coach/types.ts'
import { activity, config, TODAY } from './fixtures.ts'

const [ftpGoal, runGoal] = config.goals as [Goal, Goal]

const withGoals = (...goals: readonly Goal[]): CoachConfig => ({ ...config, goals })

/** The 10 km, dated `daysAgo` days back. */
const raced = (daysAgo: number): Goal => ({ ...runGoal, targetDate: addDays(TODAY, -daysAgo) })

const tenK = (daysAgo: number, distanceM = 10000, movingTimeSec = 2292) =>
  activity(daysAgo, 'Run', { distanceM, movingTimeSec })

describe('a goal that is over', () => {
  it('stays quiet while every goal is still ahead', () => {
    expect(replanFor(config, [tenK(3)], TODAY)).toBeNull()
  })

  it('adopts the race run on the goal date when the distance fits within 3 %', () => {
    expect(replanFor(withGoals(raced(3)), [tenK(3, 10250), activity(3, 'Ride')], TODAY)).toEqual({
      goalId: '10k-sub36',
      label: '10km sub 36',
      reason: 'passed',
      result: { date: addDays(TODAY, -3), value: 2292 },
    })
  })

  it('asks instead of guessing when the distance is off by more than 3 %', () => {
    expect(replanFor(withGoals(raced(3)), [tenK(3, 10500)], TODAY)?.result).toBeNull()
  })

  it('asks when nothing was recorded around the goal date', () => {
    expect(replanFor(withGoals(raced(10)), [tenK(3)], TODAY)?.result).toBeNull()
  })

  it('takes a race dated one day off as that race', () => {
    expect(replanFor(withGoals(raced(3)), [tenK(2)], TODAY)?.result?.date).toBe(addDays(TODAY, -2))
  })

  it('waits on race day until the race is on record', () => {
    expect(replanFor(withGoals(raced(0)), [], TODAY)).toBeNull()
    expect(replanFor(withGoals(raced(0)), [tenK(0)], TODAY)?.result?.value).toBe(2292)
  })

  it('leaves a finished goal alone', () => {
    const finished = { ...raced(3), outcome: { date: addDays(TODAY, -3), value: 2292 } }
    expect(replanFor(withGoals(finished), [tenK(3)], TODAY)).toBeNull()
  })

  it('does not call a dated race reached because training was fast', () => {
    expect(replanFor(withGoals(runGoal), [tenK(1, 10000, 2100)], TODAY)).toBeNull()
  })

  it('calls a race time without a date reached once it was run since the plan began', () => {
    const { targetDate: _open, ...undated } = runGoal
    expect(replanFor(withGoals(undated), [tenK(5, 10000, 2100)], TODAY)).toBeNull()
    expect(replanFor(withGoals(undated), [tenK(1, 10000, 2100)], TODAY)).toMatchObject({
      reason: 'reached',
      result: { value: 2100 },
    })
  })

  it('calls an FTP goal reached when the threshold is there', () => {
    const profile = { ...config.profile, sports: [{ sport: 'Ride' as const, threshold: { metric: 'power' as const, ftp: 302 } }] }
    expect(replanFor({ ...config, profile, goals: [ftpGoal] }, [], TODAY)).toMatchObject({
      reason: 'reached',
      result: { date: TODAY, value: 302 },
    })
  })

  it('reads a passed FTP goal from the test of its week, and asks without one', () => {
    const passed = withGoals({ ...ftpGoal, targetDate: addDays(TODAY, -4) })
    const test = { sport: 'Ride' as const, date: addDays(TODAY, -6), value: 291.6 }
    const old = { sport: 'Ride' as const, date: addDays(TODAY, -40), value: 285 }
    expect(replanFor(passed, [], TODAY, [old, test])?.result).toEqual({ date: test.date, value: 292 })
    expect(replanFor(passed, [], TODAY, [old])).toMatchObject({ reason: 'passed', result: null })
  })
})

describe('a finished goal', () => {
  const finished: Goal = { ...ftpGoal, outcome: { date: addDays(TODAY, -3), value: 296 } }

  it('no longer steers the plan', () => {
    expect(primaryGoal([finished, { ...runGoal, priority: 'B' }], TODAY)?.id).toBe('10k-sub36')
    expect(primaryGoal([finished], TODAY)).toBeUndefined()
  })

  it('gets no forecast', () => {
    const forecast = forecastGoals(withGoals(finished, runGoal), { today: TODAY })
    expect(forecast.map((entry) => entry.goalId)).toEqual(['10k-sub36'])
  })

  it('is a measurement: watts as they are, a race time as the threshold pace behind it', () => {
    const time = projectedRaceTime(config.profile, 'Run', 10)!
    const race = { ...runGoal, outcome: { date: '2026-08-30', value: time } }
    const [watts, pace] = outcomeMeasurements([finished, race, runGoal])
    expect(watts).toEqual({ sport: 'Ride', date: addDays(TODAY, -3), value: 296 })
    // The projected time is rounded to the second.
    expect(pace?.value).toBeCloseTo(236, 1)
    expect(outcomeMeasurements([runGoal])).toEqual([])
  })
})
