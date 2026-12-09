import { describe, expect, it } from 'vitest'
import { sizedFor, targetNote, weekTarget } from '../src/coach/week-target.ts'
import type { WeekProgress } from '../src/coach/week-target.ts'
import { seasonAt } from '../src/coach/season.ts'
import type { VolumeHistory } from '../src/coach/season.ts'
import { buildSession } from '../src/coach/session.ts'
import { findTemplate } from '../src/coach/library.ts'
import { buildState } from '../src/coach/state.ts'
import { weekOutlook } from '../src/coach/week.ts'
import { planDays } from '../src/coach/engine.ts'
import { intensityClass } from '../src/coach/library.ts'
import { addDays } from '../src/coach/dates.ts'
import type { CoachConfig, Goal } from '../src/coach/types.ts'
import { activity, baselineWellness, config, TODAY, wellness } from './fixtures.ts'

// The plan start of the fixtures, a Monday. Budget 180 min, promised 120 min.
const START = '2026-08-31'
const [ftpGoal] = config.goals as [Goal, Goal]

const noGoal: CoachConfig = { ...config, goals: [] }

/** One A goal on the Sunday that closes a season of `total` weeks. */
const goalInWeeks = (total: number): CoachConfig => ({
  ...config,
  goals: [{ ...ftpGoal, targetDate: addDays(START, (total - 1) * 7 + 6) }],
})

const week = (index: number): string => addDays(START, index * 7)

/** The weeks before the plan start, oldest first, as [minutes, running among them]. */
const trained = (weeks: readonly (readonly [number, number])[]): VolumeHistory => ({
  today: START,
  weeklyMinutes: weeks.map(([minutes, runMinutes], index) => ({
    start: addDays(START, (index - weeks.length) * 7),
    minutes,
    runMinutes,
  })),
})

const steady = (minutes: number, runMinutes = 0): VolumeHistory =>
  trained([
    [minutes, runMinutes],
    [minutes, runMinutes],
    [minutes, runMinutes],
  ])

describe('the minutes a week should hold', () => {
  // Twelve weeks to the goal: two build blocks and the race block, no volume block.
  const build = goalInWeeks(12)

  it('starts at what was trained, not at what the settings allow', () => {
    expect(seasonAt(build, START, steady(150)).block).toBe('BUILD')
    expect(weekTarget(build, START, steady(150)).minutes).toBe(150)
  })

  it('gives a new athlete what the profile promises', () => {
    expect(weekTarget(build, START).minutes).toBe(120)
    expect(weekTarget(build, START, { today: START, weeklyMinutes: [] }).minutes).toBe(120)
    expect(weekTarget(build, START, steady(40)).minutes).toBe(120)
  })

  it('adds 8 % a week in a volume block, up to the budget', () => {
    const history = steady(150)
    expect(seasonAt(noGoal, START, history).block).toBe('VOLUME')
    expect([0, 1, 2].map((index) => weekTarget(noGoal, week(index), history).minutes)).toEqual([160, 175, 180])
  })

  it('holds the volume in a build block', () => {
    expect([0, 1, 2].map((index) => weekTarget(build, week(index), steady(150)).minutes)).toEqual([150, 150, 150])
  })

  it('takes a third off in the reduced week and half in the taper', () => {
    expect(seasonAt(build, week(3)).phase).toBe('RECOVERY')
    expect(weekTarget(build, week(3), steady(150)).minutes).toBe(100)
    expect(seasonAt(build, week(11)).phase).toBe('TAPER')
    expect(weekTarget(build, week(11), steady(150)).minutes).toBe(75)
  })

  it('follows an athlete who trains more than they set, and says so once', () => {
    const more = weekTarget(build, START, steady(240))
    expect(more.minutes).toBe(240)
    expect(targetNote(more)).toBe('Du trainierst mehr als eingestellt.')
    expect(targetNote(weekTarget(build, START, steady(190)))).toBeNull()
    expect(targetNote(weekTarget(build, START))).toBeNull()
  })

  it('reads the budget from the weekly hours once they are set', () => {
    const fiveHours: CoachConfig = { ...noGoal, profile: { ...config.profile, weeklyHours: 5 } }
    const history = steady(250)
    expect(weekTarget(fiveHours, START, history).budget).toBe(300)
    expect(seasonAt(fiveHours, START, history).block).toBe('VOLUME')
    expect(weekTarget(fiveHours, week(2), history).minutes).toBe(300)
  })
})

describe('the running a week should stay within', () => {
  it('lets running grow 15 % past the strongest of the last three weeks', () => {
    const history = trained([
      [300, 200],
      [240, 100],
      [240, 120],
      [240, 90],
    ])
    expect(weekTarget(noGoal, START, history).runCap).toBe(138)
  })

  it('opens with two short runs for an athlete without running weeks', () => {
    expect(weekTarget(noGoal, START).runCap).toBe(90)
    expect(weekTarget(noGoal, START, steady(180, 0)).runCap).toBe(90)
  })

  it('does not read weeks without any recording as weeks without running', () => {
    const history = trained([
      [300, 200],
      [0, 0],
      [0, 0],
      [0, 0],
    ])
    expect(weekTarget(noGoal, START, history).runCap).toBe(230)
  })

  it('sets no cap for an athlete who does not run', () => {
    const rider: CoachConfig = {
      ...noGoal,
      profile: { ...config.profile, sports: config.profile.sports.filter((entry) => entry.sport !== 'Run') },
    }
    expect(weekTarget(rider, START, steady(180, 60)).runCap).toBeNull()
  })
})

describe('the length a session is proposed in', () => {
  const session = (id: string) => buildSession(findTemplate(id)!, config, 'reason', TODAY)
  const tiers = { min: 45, normal: 60, max: 75 }
  const target = (minutes: number, runCap: number | null = null) => ({ minutes, average: minutes, budget: 180, runCap })
  const fresh: WeekProgress = { minutes: 0, runMinutes: 0, sessionsLeft: 3 }
  const proposed = (id: string, minutes: number, progress = fresh, runCap: number | null = null) =>
    sizedFor(session(id), target(minutes, runCap), progress, tiers).suggestedTier

  it('opens with the usual length', () => {
    expect(session('bike-endurance-75').suggestedTier).toBe('normal')
  })

  it('shares what the week still asks for among the sessions left', () => {
    expect(proposed('bike-endurance-75', 135)).toBe('min')
    expect(proposed('bike-endurance-75', 180)).toBe('normal')
    expect(proposed('bike-endurance-75', 225)).toBe('max')
    expect(proposed('bike-endurance-75', 180, { minutes: 120, runMinutes: 0, sessionsLeft: 1 })).toBe('normal')
    expect(proposed('bike-endurance-75', 180, { minutes: 30, runMinutes: 0, sessionsLeft: 2 })).toBe('max')
  })

  it('moves the volume through easy minutes: the intervals keep their usual length', () => {
    const usual = session('bike-thr-3x12').suggestedTier
    expect(proposed('bike-thr-3x12', 300)).toBe(usual)
    expect(proposed('bike-thr-3x12', 90)).toBe(usual)
  })

  it('gives the long session what the others can spare', () => {
    expect(proposed('run-long-80', 180)).toBe('max')
    expect(proposed('run-long-80', 150)).toBe('normal')
    expect(proposed('run-long-80', 135)).toBe('min')
  })

  it('keeps a run inside what the legs are used to', () => {
    const ran = { minutes: 60, runMinutes: 50, sessionsLeft: 2 }
    expect(proposed('run-long-80', 240, ran)).toBe('max')
    expect(proposed('run-long-80', 240, ran, 100)).toBe('min')
  })

  it('leaves a test whole in a week that is already full', () => {
    const test = session('test-bike-ftp20')
    const full = { minutes: 120, runMinutes: 0, sessionsLeft: 0 }
    const sized = sizedFor(test, target(100), full, tiers)
    expect(sized.variants).toHaveLength(1)
    expect(sized.suggestedTier).toBe(test.suggestedTier)
    expect(sized.variants[0]?.minutes).toBe(test.variants[0]?.minutes)
  })
})

describe('the target in the plan', () => {
  const stateFrom = (activities: Parameters<typeof buildState>[0]) =>
    buildState(activities, [wellness(0), ...baselineWellness()], TODAY)

  it('counts a session without heart rate and without load with its minutes', () => {
    const silent = activity(1, 'Run', { load: 0, averageHr: null, movingTimeSec: 2700 })
    const state = stateFrom([silent, activity(0, 'Ride')])
    expect([state.minutesThisWeek, state.runMinutesThisWeek]).toEqual([105, 45])
    expect(weekOutlook(state, config).minutes).toEqual({ done: 105, target: 120 })
  })

  it('proposes the long version to an athlete whose weeks are long', () => {
    // Three complete weeks of three 75-minute rides; the week before them is cut.
    const long = [4, 6, 8, 11, 13, 15, 18, 20, 22, 25].map((daysAgo) =>
      activity(daysAgo, 'Ride', { movingTimeSec: 4500, intensity: 70 }),
    )
    const state = stateFrom(long)
    expect(weekOutlook(state, config).minutes.target).toBe(225)
    const options = planDays(state, config, 5).flatMap((day) => day.options)
    const sized = options.filter((option) => option.variants.length > 1)
    const easy = sized.filter((option) => intensityClass(option.template.stimulus) !== 'hard')
    const hard = sized.filter((option) => intensityClass(option.template.stimulus) === 'hard')
    expect(easy.some((option) => option.suggestedTier === 'max')).toBe(true)
    const usual = (option: (typeof hard)[number]) =>
      option.variants.find((variant) => variant.tier === 'normal')?.tier ?? option.variants.at(-1)?.tier
    expect(hard.every((option) => option.suggestedTier === usual(option))).toBe(true)
  })
})
