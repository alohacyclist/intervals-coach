import { describe, expect, it } from 'vitest'
import { phaseAt, seasonAt, seasonBand, seasonNote } from '../src/coach/season.ts'
import type { VolumeHistory } from '../src/coach/season.ts'
import { measurementDue } from '../src/coach/measurement.ts'
import type { MeasurementContext } from '../src/coach/measurement.ts'
import type { Completion } from '../src/coach/progression.ts'
import { addDays } from '../src/coach/dates.ts'
import type { CoachConfig, Goal } from '../src/coach/types.ts'
import { config } from './fixtures.ts'

// The plan start of the fixtures, a Monday.
const START = '2026-08-31'
const [ftpGoal, runGoal] = config.goals as [Goal, Goal]

const noGoal: CoachConfig = { ...config, goals: [] }

/** One A goal on the Sunday that closes a season of `total` weeks. */
const goalInWeeks = (total: number, goal: Goal = ftpGoal): CoachConfig => ({
  ...config,
  goals: [{ ...goal, targetDate: addDays(START, (total - 1) * 7 + 6) }],
})

const week = (index: number): string => addDays(START, index * 7)

/** The blocks of the first `weeks` weeks as `KIND:weeks`. */
const outline = (cfg: CoachConfig, weeks: number, history?: VolumeHistory): readonly string[] => {
  const counts = new Map<string, { kind: string; weeks: number }>()
  for (let index = 0; index < weeks; index += 1) {
    const position = seasonAt(cfg, week(index), history)
    const seen = counts.get(position.blockStart)
    counts.set(position.blockStart, { kind: position.block, weeks: (seen?.weeks ?? 0) + 1 })
  }
  return [...counts.values()].map((block) => `${block.kind}:${block.weeks}`)
}

const phases = (cfg: CoachConfig, from: number, count: number): readonly string[] =>
  Array.from({ length: count }, (_unused, index) => phaseAt(cfg, week(from + index)))

const minutesFrom = (from: string, minutes: readonly number[]) =>
  minutes.map((value, index) => ({ start: addDays(from, index * 7), minutes: value, runMinutes: 0 }))

describe('the season as four-week blocks', () => {
  it('fills 39 weeks with cycles instead of one long base phase', () => {
    const cfg = goalInWeeks(39)
    expect(outline(cfg, 39)).toEqual([
      'ENTRY:3',
      'VOLUME:4',
      'BUILD:4',
      'VOLUME:4',
      'BUILD:4',
      'VOLUME:4',
      'BUILD:4',
      'BUILD:4',
      'BUILD:4',
      'RACE:4',
    ])
    expect(phases(cfg, 0, 39).filter((phase) => phase === 'BASE')).toHaveLength(12)
  })

  it('closes a volume and a build block with a reduced week and the race block with the taper', () => {
    const cfg = goalInWeeks(16)
    expect(outline(cfg, 16)).toEqual(['VOLUME:4', 'BUILD:4', 'BUILD:4', 'RACE:4'])
    expect(phases(cfg, 0, 4)).toEqual(['BASE', 'BASE', 'BASE', 'RECOVERY'])
    expect(phases(cfg, 4, 4)).toEqual(['BUILD', 'BUILD', 'BUILD', 'RECOVERY'])
    expect(phases(cfg, 12, 4)).toEqual(['SPECIFIC', 'SPECIFIC', 'SPECIFIC', 'TAPER'])
  })

  it('drops the volume block first when time is short, and says so', () => {
    const cfg = goalInWeeks(6)
    expect(outline(cfg, 6)).toEqual(['ENTRY:2', 'RACE:4'])
    expect(seasonNote(cfg, START)).toBe('Für einen Grundlagenblock reicht die Zeit nicht.')
    expect(seasonNote(cfg, week(2))).toBeNull()
    expect(outline(goalInWeeks(12), 12)).toEqual(['BUILD:4', 'BUILD:4', 'RACE:4'])
    expect(seasonNote(goalInWeeks(16), START)).toBeNull()
  })

  it('shrinks the race block when the goal is nearer than four weeks', () => {
    const cfg = goalInWeeks(3)
    expect(outline(cfg, 3)).toEqual(['RACE:3'])
    expect(phases(cfg, 0, 3)).toEqual(['SPECIFIC', 'SPECIFIC', 'TAPER'])
  })

  it('tapers two weeks for a race longer than ninety minutes', () => {
    const short = goalInWeeks(8, runGoal)
    const long = goalInWeeks(8, { ...runGoal, targetValue: 5700 })
    expect(phases(short, 4, 4)).toEqual(['SPECIFIC', 'SPECIFIC', 'SPECIFIC', 'TAPER'])
    expect(phases(long, 4, 4)).toEqual(['SPECIFIC', 'SPECIFIC', 'TAPER', 'TAPER'])
  })

  it('tapers the last seven days when the goal falls on a Monday', () => {
    // The fixture goal is Monday 30.11.: its own week alone would be a one-day taper.
    expect(phaseAt(config, '2026-11-23')).toBe('SPECIFIC')
    expect(phaseAt(config, '2026-11-24')).toBe('TAPER')
    expect(phaseAt(config, '2026-11-30')).toBe('TAPER')
  })

  it('repeats volume and build blocks from the plan start without a date', () => {
    expect(outline(noGoal, 16)).toEqual(['VOLUME:4', 'BUILD:4', 'VOLUME:4', 'BUILD:4'])
    const openEnded = { ...config, goals: [{ ...ftpGoal, targetDate: undefined }] }
    expect(outline(openEnded, 16)).toEqual(outline(noGoal, 16))
  })

  it('starts the blocks over in the week after a goal', () => {
    const raced = { ...config, goals: [{ ...ftpGoal, targetDate: '2026-09-20' }] }
    const after = seasonAt(raced, '2026-09-23')
    expect(after.blockStart).toBe('2026-09-21')
    expect(after.blockWeek).toBe(0)
    expect(after.phase).toBe('BASE')
  })
})

describe('the main stimulus of a build block', () => {
  it('takes turns and ends on VO2max before the race block', () => {
    const cfg = goalInWeeks(39)
    const focus = [7, 15, 23, 27, 31].map((index) => seasonAt(cfg, week(index)).focus)
    expect(focus).toEqual(['VO2', 'THRESHOLD', 'VO2', 'THRESHOLD', 'VO2'])
    expect(seasonAt(cfg, START).focus).toBeNull()
    expect(seasonAt(cfg, week(3)).focus).toBeNull()
    expect(seasonAt(cfg, week(38)).focus).toBeNull()
  })

  it('starts on threshold when there is no date', () => {
    expect(seasonAt(noGoal, week(4)).focus).toBe('THRESHOLD')
    expect(seasonAt(noGoal, week(12)).focus).toBe('VO2')
  })
})

describe('a volume block needs room in the budget', () => {
  // Budget 180 min: three sessions of sixty minutes.
  const used: VolumeHistory = { today: START, weeklyMinutes: minutesFrom(addDays(START, -21), [170, 170, 170]) }
  const roomy: VolumeHistory = { today: START, weeklyMinutes: minutesFrom(addDays(START, -21), [130, 130, 130]) }

  it('keeps the volume block when the budget is 15 % above the trained average', () => {
    const position = seasonAt(noGoal, START, roomy)
    expect([position.block, position.phase, position.focus, position.replaced]).toEqual(['VOLUME', 'BASE', null, false])
    expect(seasonNote(noGoal, START, roomy)).toBeNull()
  })

  it('replaces it with a build block of the other stimulus, and says so', () => {
    const position = seasonAt(noGoal, START, used)
    expect([position.block, position.phase, position.focus, position.replaced]).toEqual([
      'BUILD',
      'BUILD',
      'THRESHOLD',
      true,
    ])
    expect(seasonAt(noGoal, week(4), used).focus).toBe('VO2')
    expect(seasonAt(noGoal, week(3), used).phase).toBe('RECOVERY')
    expect(seasonNote(noGoal, START, used)).toBe(
      'Statt mehr Umfang folgt ein Aufbau-Block: Dein Wochenbudget ist schon ausgeschöpft.',
    )
  })

  it('decides at the block start: weeks inside the block do not flip it', () => {
    const missed: VolumeHistory = {
      today: week(2),
      weeklyMinutes: minutesFrom(addDays(START, -21), [170, 170, 170, 0, 40]),
    }
    const overdone: VolumeHistory = {
      today: week(2),
      weeklyMinutes: minutesFrom(addDays(START, -21), [130, 130, 130, 300, 300]),
    }
    expect(seasonAt(noGoal, week(2), missed).block).toBe('BUILD')
    expect(seasonAt(noGoal, week(2), overdone).block).toBe('VOLUME')
  })

  it('leaves reduced weeks out of the average', () => {
    // Weeks from 14.09.; the 21.09. and the 19.10. are reduced weeks of their blocks.
    const history: VolumeHistory = {
      today: week(8),
      weeklyMinutes: minutesFrom('2026-09-14', [170, 60, 170, 170, 170, 60]),
    }
    expect(seasonAt(noGoal, week(8), history).replaced).toBe(true)
  })

  it('never reads less than the profile promises', () => {
    const idle: VolumeHistory = { today: START, weeklyMinutes: minutesFrom(addDays(START, -21), [20, 20, 20]) }
    const full = { ...noGoal, profile: { ...noGoal.profile, weeklySessions: { min: 3, max: 3 } } }
    expect(seasonAt(full, START, idle).replaced).toBe(true)
    expect(seasonAt(noGoal, START, idle).replaced).toBe(false)
  })
})

describe('the season band', () => {
  it('carries block and stimulus, and keeps the reduced week inside its block', () => {
    const band = seasonBand(goalInWeeks(16), START)
    expect(band).toHaveLength(16)
    expect(band.map((entry) => entry.block).filter((_unused, index) => index % 4 === 0)).toEqual([
      'VOLUME',
      'BUILD',
      'BUILD',
      'RACE',
    ])
    expect([band[4]?.focus, band[8]?.focus]).toEqual(['THRESHOLD', 'VO2'])
    expect(band.flatMap((entry, index) => (entry.recovery ? [index] : []))).toEqual([3, 7, 11])
    expect([band[3]?.phase, band[7]?.phase, band[15]?.phase]).toEqual(['BASE', 'BUILD', 'TAPER'])
    expect(band[15]?.goalWeek).toBe(true)
  })
})

describe('when a block measures', () => {
  const fitness = { ctl: 40, atl: 42, tsb: -2 }
  const BIKE_TEST = 'test-bike-ftp20'
  const RUN_TEST = 'test-run-thr20'

  const done = (templateId: string, date: string): Completion => ({
    templateId,
    date,
    compliance: 95,
    activityId: 'a',
    variant: 'full',
    evidence: 'calendar',
  })

  const context = (
    cfg: CoachConfig,
    date: string,
    completions: readonly Completion[] = [],
    overrides: Partial<MeasurementContext> = {},
  ): MeasurementContext => ({
    completions,
    date,
    fitness,
    season: seasonAt(cfg, date),
    returning: false,
    budgetMinutes: 90,
    daysSinceAnySession: 2,
    runsLast6Weeks: 12,
    goals: cfg.goals,
    planStart: cfg.planStart,
    ...overrides,
  })

  // Without a goal the second block starts on 28.09.
  const BLOCK_START = '2026-09-29'
  const SECOND_WEEK = '2026-10-06'
  const tested = (date: string, daysAgo: number) => [done(BIKE_TEST, addDays(date, -daysAgo))]

  it('measures a threshold that was never measured, in any load week', () => {
    expect(measurementDue('Ride', context(noGoal, '2026-09-09'), null)?.templateId).toBe(BIKE_TEST)
  })

  it('tests in the first week of a block once six weeks have passed', () => {
    const due = measurementDue('Ride', context(noGoal, BLOCK_START, tested(BLOCK_START, 44)), null)
    expect(due?.templateId).toBe(BIKE_TEST)
  })

  it('waits for the next block start in the weeks after', () => {
    expect(measurementDue('Ride', context(noGoal, SECOND_WEEK, tested(SECOND_WEEK, 44)), null)).toBeNull()
  })

  it('catches up on a test that is eight weeks old in any load week', () => {
    const due = measurementDue('Ride', context(noGoal, SECOND_WEEK, tested(SECOND_WEEK, 60)), null)
    expect(due?.templateId).toBe(BIKE_TEST)
  })

  it('takes the reference session in the block between two tests', () => {
    const due = measurementDue('Ride', context(noGoal, BLOCK_START, tested(BLOCK_START, 28)), null)
    expect(due?.templateId).toBe('bench-bike-4x4')
  })

  it('pulls the test forward once the top level was held twice', () => {
    // 90 minutes fit every level of the threshold ladder: 2x25 is its top.
    const held = [done('bike-thr-2x25', addDays(BLOCK_START, -9)), done('bike-thr-2x25', addDays(BLOCK_START, -2))]
    const due = measurementDue('Ride', context(noGoal, SECOND_WEEK, [...tested(SECOND_WEEK, 30), ...held]), null)
    expect(due?.templateId).toBe(BIKE_TEST)
    expect(due?.reason).toContain('oberste Stufe zweimal gehalten')
    // Held once is not climbed out: the calendar decides.
    const once = [...tested(SECOND_WEEK, 30), ...held.slice(1)]
    expect(measurementDue('Ride', context(noGoal, SECOND_WEEK, once), null)?.templateId).not.toBe(BIKE_TEST)
  })

  it('leaves a block between two tests even on the top level', () => {
    const held = [done('bike-thr-2x25', addDays(SECOND_WEEK, -9)), done('bike-thr-2x25', addDays(SECOND_WEEK, -2))]
    const early = [...tested(SECOND_WEEK, 20), ...held]
    expect(measurementDue('Ride', context(noGoal, SECOND_WEEK, early), null)?.templateId).not.toBe(BIKE_TEST)
  })

  it('keeps the early test out of the reduced week', () => {
    const reduced = '2026-09-22'
    const held = [done('bike-thr-2x25', addDays(reduced, -9)), done('bike-thr-2x25', addDays(reduced, -2))]
    expect(measurementDue('Ride', context(noGoal, reduced, [...tested(reduced, 30), ...held]), null)).toBeNull()
  })

  it('skips the reference session right after a test', () => {
    expect(measurementDue('Ride', context(noGoal, BLOCK_START, tested(BLOCK_START, 14)), null)).toBeNull()
  })

  it('keeps the reference session out of the entry weeks', () => {
    const entry = goalInWeeks(6)
    expect(seasonAt(entry, week(0)).block).toBe('ENTRY')
    expect(measurementDue('Ride', context(entry, week(0), tested(week(0), 28)), null)).toBeNull()
  })

  it('takes no reference session before the first test', () => {
    // Too little time for the test: the shorter reference session does not step in.
    const short = context(noGoal, BLOCK_START, [], { budgetMinutes: 30 })
    expect(measurementDue('Ride', short, null)).toBeNull()
    const tired = context(noGoal, BLOCK_START, [], { fitness: { ctl: 40, atl: 62, tsb: -22 } })
    expect(measurementDue('Ride', tired, null)).toBeNull()
  })

  it('measures nothing on the first days back', () => {
    const back = context(noGoal, BLOCK_START, tested(BLOCK_START, 28), { daysSinceAnySession: 12 })
    expect(measurementDue('Ride', back, null)).toBeNull()
  })

  it('measures nothing in the reduced week', () => {
    expect(measurementDue('Ride', context(noGoal, '2026-09-22'), null)).toBeNull()
  })

  it('gives a run novice no all-out test', () => {
    const novice = context(noGoal, BLOCK_START, [], { runsLast6Weeks: 5 })
    const runner = context(noGoal, BLOCK_START, [], { runsLast6Weeks: 6 })
    expect(measurementDue('Run', novice, null)).toBeNull()
    expect(measurementDue('Run', runner, null)?.templateId).toBe(RUN_TEST)
    expect(measurementDue('Ride', novice, null)?.templateId).toBe(BIKE_TEST)
  })

  describe('with a race in the block', () => {
    const racing: CoachConfig = {
      ...config,
      goals: [
        { ...ftpGoal, targetDate: undefined },
        { ...runGoal, priority: 'B', targetDate: '2026-10-11' },
      ],
    }
    const runTested = [done(RUN_TEST, addDays(BLOCK_START, -44))]

    it('lets the race stand in for the test and the reference session', () => {
      expect(measurementDue('Run', context(racing, BLOCK_START, runTested), null)).toBeNull()
      expect(measurementDue('Run', context(noGoal, BLOCK_START, runTested), null)?.templateId).toBe(RUN_TEST)
    })

    it('measures as usual once the race day passed without a result', () => {
      const yesterday = addDays(BLOCK_START, -1)
      const missed: CoachConfig = {
        ...racing,
        goals: [racing.goals[0]!, { ...racing.goals[1]!, targetDate: yesterday }],
      }
      const run: CoachConfig = {
        ...racing,
        goals: [racing.goals[0]!, { ...racing.goals[1]!, targetDate: yesterday, outcome: { date: yesterday, value: 2700 } }],
      }
      expect(measurementDue('Run', context(missed, BLOCK_START, runTested), null)?.templateId).toBe(RUN_TEST)
      expect(measurementDue('Run', context(run, BLOCK_START, runTested), null)).toBeNull()
    })

    it('still measures the other sport', () => {
      const due = measurementDue('Ride', context(racing, BLOCK_START, tested(BLOCK_START, 44)), null)
      expect(due?.templateId).toBe(BIKE_TEST)
    })

    it('still measures a threshold that was never measured', () => {
      expect(measurementDue('Run', context(racing, BLOCK_START), null)?.templateId).toBe(RUN_TEST)
    })
  })
})
