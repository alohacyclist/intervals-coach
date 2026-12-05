import { describe, expect, it } from 'vitest'
import { chooseRecommended } from '../src/coach/session-choice.ts'
import type { WeekRoom } from '../src/coach/session-choice.ts'
import { initSimulation } from '../src/coach/simulation.ts'
import type { Simulation } from '../src/coach/simulation.ts'
import { planDays } from '../src/coach/engine.ts'
import { completionsFrom } from '../src/coach/progression.ts'
import { buildState } from '../src/coach/state.ts'
import type { CoachConfig, Goal, Sport } from '../src/coach/types.ts'
import { activity, baselineWellness, config, plannedEvent, TODAY, wellness } from './fixtures.ts'

const [ftpGoal, tenK] = config.goals as [Goal, Goal]

// The fixtures hold a goal for each sport; the bike goal comes first and steers.
const runSteers: CoachConfig = { ...config, goals: [tenK] }
const rideSteers: CoachConfig = { ...config, goals: [ftpGoal] }
const noGoal: CoachConfig = { ...config, goals: [] }

const SPORTS: readonly Sport[] = ['Ride', 'Run']

const stateFrom = (activities: Parameters<typeof buildState>[0]) =>
  buildState(activities, [wellness(0), ...baselineWellness()], TODAY)

/** A week in which each sport has had this many hard sessions; the bike went hard last. */
const weekWith = (ride: number, run: number): Simulation => {
  const simulation = initSimulation(stateFrom([]), config)
  return {
    ...simulation,
    hardThisWeekBySport: { ...simulation.hardThisWeekBySport, Ride: ride, Run: run },
    daysSinceHard: { ...simulation.daysSinceHard, Ride: 2, Run: 5 },
  }
}

const room = (overrides: Partial<WeekRoom> = {}): WeekRoom => ({ hardBudget: 2, runMinutes: 120, ...overrides })

const hardDay = (setup: CoachConfig, simulation: Simulation, week = room()) =>
  chooseRecommended('KEY', simulation, setup, TODAY, SPORTS, week)

const easyDay = (setup: CoachConfig, simulation: Simulation, week = room()) =>
  chooseRecommended('EASY', simulation, setup, TODAY, SPORTS, week)

describe('the sport a hard day goes to', () => {
  it('gives every hard session to the sport of the steering goal', () => {
    expect(hardDay(runSteers, weekWith(0, 0))).toBe('Run')
    expect(hardDay(runSteers, weekWith(0, 1))).toBe('Run')
    expect(hardDay(rideSteers, weekWith(1, 0))).toBe('Ride')
  })

  it('gives a second sport with a goal of its own one hard session a week', () => {
    expect(hardDay(config, weekWith(0, 0))).toBe('Ride')
    expect(hardDay(config, weekWith(1, 0))).toBe('Run')
    expect(hardDay(config, weekWith(1, 1))).toBe('Ride')
  })

  it('keeps the only hard session of a week with the steering goal', () => {
    expect(hardDay(config, weekWith(1, 0), room({ hardBudget: 1 }))).toBe('Ride')
  })

  it('moves the hard day to the bike once the running of the week is used up', () => {
    expect(hardDay(runSteers, weekWith(0, 1), room({ runMinutes: 10 }))).toBe('Ride')
    expect(hardDay(config, weekWith(1, 0), room({ runMinutes: 10 }))).toBe('Ride')
  })

  it('takes turns when no goal steers', () => {
    expect(hardDay(noGoal, weekWith(1, 0))).toBe('Run')
    expect(hardDay(noGoal, weekWith(0, 0))).toBe('Ride')
  })
})

describe('the sport an easy day goes to', () => {
  it('lets a running goal run while the cap has room', () => {
    expect(easyDay(runSteers, weekWith(0, 1), room({ runMinutes: 60 }))).toBe('Run')
  })

  it('sends the rest of the week to the bike', () => {
    expect(easyDay(runSteers, weekWith(0, 1), room({ runMinutes: 10 }))).toBe('Ride')
    expect(easyDay(runSteers, weekWith(0, 1), room({ runMinutes: -5 }))).toBe('Ride')
  })

  it('still fits a short run a few minutes over the cap', () => {
    // 45 min is the short session: 40 min of room is the same week.
    expect(easyDay(runSteers, weekWith(0, 1), room({ runMinutes: 40 }))).toBe('Run')
  })

  it('lets the second sport carry easy volume for a bike goal', () => {
    expect(easyDay(rideSteers, weekWith(1, 0))).toBe('Run')
    expect(easyDay(rideSteers, weekWith(1, 0), room({ runMinutes: 0 }))).toBe('Ride')
  })

  it('never holds back an athlete who does not run', () => {
    const rider = chooseRecommended('EASY', weekWith(1, 0), rideSteers, TODAY, ['Ride'], room({ runMinutes: null }))
    expect(rider).toBe('Ride')
  })

  it('keeps running for an athlete who only runs, cap or not', () => {
    const runner = chooseRecommended('EASY', weekWith(0, 1), runSteers, TODAY, ['Run'], room({ runMinutes: 0 }))
    expect(runner).toBe('Run')
  })
})

describe('the sports across a planned week', () => {
  // Recent threshold tests, so the hard days hold ordinary work instead of measuring.
  const measured = ['test-bike-ftp20', 'test-run-thr20'].flatMap((templateId) => {
    const event = plannedEvent(20, templateId, { externalId: `coach:2026-08-01:${templateId}` })
    const act = activity(20, 'Ride', { load: 80, pairedEventId: event.id, compliance: 95 })
    return completionsFrom([event], [act])
  })
  // Three complete weeks with one run and two rides each: an hour of running, so the cap is 90 min.
  const mixed = [4, 11, 18, 25].flatMap((daysAgo) => [
    activity(daysAgo, 'Run', { load: 50, intensity: 70 }),
    activity(daysAgo + 1, 'Ride', { load: 60, intensity: 70 }),
    activity(daysAgo + 2, 'Ride', { load: 60, intensity: 70 }),
  ])

  it('plans the hard runs for a running goal and fills the week on the bike', () => {
    const days = planDays(stateFrom(mixed), runSteers, 7, measured)
    const hard = days.filter((day) => day.dayType === 'KEY')
    expect(hard.length).toBeGreaterThan(0)
    expect(hard[0]?.recommended).toBe('Run')
    // Two hard runs use up the 90 min; the easy day of the week is ridden.
    const easy = days.filter((day) => day.dayType === 'EASY' || day.dayType === 'RECOVERY')
    expect(easy.some((day) => day.recommended === 'Ride')).toBe(true)
  })

  it('plans no hard run for a bike goal when running has no goal', () => {
    const days = planDays(stateFrom(mixed), rideSteers, 7, measured)
    const hard = days.filter((day) => day.dayType === 'KEY')
    expect(hard.length).toBeGreaterThan(0)
    expect(hard.every((day) => day.recommended === 'Ride')).toBe(true)
    expect(days.some((day) => day.recommended === 'Run')).toBe(true)
  })
})
