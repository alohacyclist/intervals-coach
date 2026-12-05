import { describe, expect, it } from 'vitest'
import { goalForSport, phaseForSport, primaryGoal } from '../src/coach/phase.ts'
import { goalRaceAround } from '../src/coach/goal-race.ts'
import { ftpGoalWeekFrom, thresholdTestDue } from '../src/coach/threshold-test.ts'
import { planDays } from '../src/coach/engine.ts'
import { buildState } from '../src/coach/state.ts'
import { addDays } from '../src/coach/dates.ts'
import type { CoachConfig, Goal } from '../src/coach/types.ts'
import { activity, baselineWellness, config, TODAY, wellness } from './fixtures.ts'

const [ftpGoal, runGoal] = config.goals as [Goal, Goal]

const withGoals = (...goals: readonly Goal[]): CoachConfig => ({ ...config, goals })

/** The FTP goal stays the A goal; the 10 km becomes a B race `daysOut` days away. */
const bRaceIn = (daysOut: number): CoachConfig =>
  withGoals(ftpGoal, { ...runGoal, priority: 'B', targetDate: addDays(TODAY, daysOut) })

const tested = (daysAgo: number, templateId = 'test-bike-ftp20') => [
  {
    templateId,
    date: addDays(TODAY, -daysAgo),
    compliance: 95,
    activityId: `a-${templateId}`,
    variant: 'full' as const,
    evidence: 'calendar' as const,
  },
]

describe('which goal steers the plan', () => {
  it('keeps the A goal in charge while a B race is nearer', () => {
    const { goals } = bRaceIn(18)
    expect(primaryGoal(goals, TODAY)?.id).toBe('ftp-300')
  })

  it('lets a B goal steer once no A goal is left', () => {
    const { goals } = bRaceIn(120)
    expect(primaryGoal(goals, addDays(ftpGoal.targetDate!, 1))?.id).toBe('10k-sub36')
  })

  it('ranks an open-ended A goal above a dated B goal', () => {
    const goals = [
      { ...runGoal, priority: 'B' as const, targetDate: addDays(TODAY, 18) },
      { ...ftpGoal, targetDate: undefined },
    ]
    expect(primaryGoal(goals, TODAY)?.id).toBe('ftp-300')
  })

  it('still names the B goal as the goal of its own sport', () => {
    expect(goalForSport(bRaceIn(18).goals, 'Run', TODAY)?.id).toBe('10k-sub36')
  })

  it('does not taper the run for a B race while the A goal is still building', () => {
    const cfg = bRaceIn(5)
    expect(phaseForSport(cfg, 'Run', TODAY)).toBe(phaseForSport(cfg, 'Ride', TODAY))
    expect(phaseForSport(cfg, 'Run', TODAY)).not.toBe('TAPER')
  })

  it('tapers for a B race that is the only goal', () => {
    const cfg = withGoals({ ...runGoal, priority: 'B', targetDate: addDays(TODAY, 5) })
    expect(phaseForSport(cfg, 'Run', TODAY)).toBe('TAPER')
  })
})

describe('the days before a B race', () => {
  const sports = ['Ride', 'Run'] as const

  it('keeps training normal until two days before', () => {
    expect(goalRaceAround(bRaceIn(5), sports, TODAY)).toBeNull()
    expect(goalRaceAround(bRaceIn(3), sports, TODAY)).toBeNull()
  })

  it('keeps the last two days easy and the race day a race', () => {
    expect(goalRaceAround(bRaceIn(2), sports, TODAY)?.daysOut).toBe(2)
    expect(goalRaceAround(bRaceIn(1), sports, TODAY)?.daysOut).toBe(1)
    expect(goalRaceAround(bRaceIn(0), sports, TODAY)?.daysOut).toBe(0)
  })

  it('sharpens for a B race that is the only goal', () => {
    const cfg = withGoals({ ...runGoal, priority: 'B', targetDate: addDays(TODAY, 4) })
    expect(goalRaceAround(cfg, sports, TODAY)?.daysOut).toBe(4)
  })
})

describe('the test in the week of an FTP goal', () => {
  const fit = { ctl: 40, atl: 42, tsb: -2 }
  const goalIn = (daysOut: number): readonly Goal[] => [{ ...ftpGoal, targetDate: addDays(TODAY, daysOut) }]

  it('opens the goal week six days before the date', () => {
    expect(ftpGoalWeekFrom(goalIn(6), 'Ride', TODAY)).toBe(TODAY)
    expect(ftpGoalWeekFrom(goalIn(0), 'Ride', TODAY)).toBe(addDays(TODAY, -6))
    expect(ftpGoalWeekFrom(goalIn(7), 'Ride', TODAY)).toBeNull()
    expect(ftpGoalWeekFrom(goalIn(-1), 'Ride', TODAY)).toBeNull()
    expect(ftpGoalWeekFrom(goalIn(3), 'Run', TODAY)).toBeNull()
    expect(ftpGoalWeekFrom([{ ...runGoal, targetDate: addDays(TODAY, 3) }], 'Run', TODAY)).toBeNull()
  })

  it('is due in the taper, however recent the last test', () => {
    const from = addDays(TODAY, -2)
    const due = thresholdTestDue('Ride', tested(20), TODAY, fit, 'TAPER', false, 90, 2, from)
    expect(due?.templateId).toBe('test-bike-ftp20')
    expect(due?.reason).toContain('Zielwoche')
  })

  it('is asked for once, not again after it was ridden in the goal week', () => {
    const from = addDays(TODAY, -2)
    expect(thresholdTestDue('Ride', tested(1), TODAY, fit, 'TAPER', false, 90, 2, from)).toBeNull()
    expect(thresholdTestDue('Ride', tested(3), TODAY, fit, 'TAPER', false, 90, 2, from)).not.toBeNull()
  })

  it('still yields to fatigue, a break and the time budget', () => {
    const from = addDays(TODAY, -2)
    const tired = { ctl: 40, atl: 62, tsb: -22 }
    expect(thresholdTestDue('Ride', [], TODAY, tired, 'TAPER', false, 90, 2, from)).toBeNull()
    expect(thresholdTestDue('Ride', [], TODAY, fit, 'TAPER', true, 90, 2, from)).toBeNull()
    expect(thresholdTestDue('Ride', [], TODAY, fit, 'TAPER', false, 40, 2, from)).toBeNull()
  })

  it('puts the test into the plan of the goal week', () => {
    const cfg: CoachConfig = {
      ...withGoals({ ...ftpGoal, targetDate: addDays(TODAY, 5) }, runGoal),
      profile: { ...config.profile, sessionMinutes: { min: 45, normal: 60, max: 90 } },
    }
    const rested = [
      activity(9, 'Ride', { load: 60, intensity: 70 }),
      activity(11, 'Run', { load: 50, intensity: 70 }),
    ]
    const state = buildState(rested, [wellness(0), ...baselineWellness()], TODAY)
    const completions = [...tested(20), ...tested(20, 'test-run-thr20')]
    const offered = planDays(state, cfg, 6, completions).flatMap((day) =>
      day.options.map((option) => option.template.id),
    )
    expect(offered.filter((id) => id === 'test-bike-ftp20')).toHaveLength(1)
  })
})
