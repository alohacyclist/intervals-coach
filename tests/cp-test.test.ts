import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApiRoutes } from '../server/routes.ts'
import { demoData, fixtureSource } from '../server/demo/source.ts'
import { allOutSeconds, cpTestDue, cpTestFor, cpTestOutcome, withCpTests } from '../src/coach/cp-test.ts'
import { addDays } from '../src/coach/dates.ts'
import { planDays } from '../src/coach/engine.ts'
import { LIBRARY, findTemplate } from '../src/coach/library.ts'
import type { Completion } from '../src/coach/progression.ts'
import { PROFILE_SECONDS, powerProfile } from '../src/coach/power-profile.ts'
import { buildState } from '../src/coach/state.ts'
import { daysSinceAnyTest } from '../src/coach/threshold-test.ts'
import { totalSeconds } from '../src/coach/variant.ts'
import type { CoachConfig, Phase, PlannedDay, PowerBest, PowerNeed } from '../src/coach/types.ts'
import { BIKE_THRESHOLD, TODAY, activity, baselineWellness, config, wellness } from './fixtures.ts'

const FTP = 280
const fit = { ctl: 40, atl: 42, tsb: -2 }
const need = (over: Partial<PowerNeed> = {}): PowerNeed => ({ reason: 'confirm', seconds: 480, watts: 310, ...over })
const completed = (templateId: string, daysAgo: number): Completion => ({
  templateId,
  date: addDays(TODAY, -daysAgo),
  compliance: 95,
  activityId: `${templateId}-${daysAgo}`,
  variant: 'full',
  evidence: 'calendar',
})

const due = (
  asked: PowerNeed | null,
  { completions = [], tsb = -2, phase = 'BUILD', returning = false, budget = 90, away = 2, sinceTest = 30 }: {
    completions?: readonly Completion[]
    tsb?: number
    phase?: Phase
    returning?: boolean
    budget?: number
    away?: number
    sinceTest?: number
  } = {},
) => cpTestDue(asked, completions, TODAY, { ...fit, tsb }, phase, returning, budget, away, sinceTest)

describe('which CP test is due', () => {
  it('has a test for every effort the profile can ask for', () => {
    for (const seconds of [180, 300, 480, 720]) expect(allOutSeconds(cpTestFor(seconds)!)).toBe(seconds)
    // Twenty minutes are the FTP test, so one ride answers both questions.
    expect(cpTestFor(1200)?.id).toBe('test-bike-ftp20')
  })

  it('is as long as it says, with the all-out part it is named after', () => {
    for (const template of LIBRARY.filter((entry) => entry.measures === 'criticalPower')) {
      expect(totalSeconds(template.blocks, BIKE_THRESHOLD) / 60, template.id).toBe(template.minutes)
      expect(template.name).toContain(`${allOutSeconds(template)! / 60}min`)
      expect(template.coachNote).toContain('ERG')
    }
  })

  it('names the duration the profile lacks, and the watts to aim at', () => {
    expect(due(need())).toMatchObject({ sport: 'Ride', templateId: 'test-bike-cp8' })
    expect(due(need())?.reason).toContain('310 W')
    expect(due(need({ reason: 'short', seconds: 180, watts: null }))?.reason).not.toContain('Richtwert')
  })

  it('leaves the watts to the FTP test, which has a number of its own', () => {
    const test = due(need({ reason: 'refresh', seconds: 1200, watts: 290 }))
    expect(test?.templateId).toBe('test-bike-ftp20')
    expect(test?.reason).not.toContain('290')
  })

  it('is not due while the profile lacks nothing', () => {
    expect(due(null)).toBeNull()
  })

  it('stays away whenever the day would spoil it', () => {
    expect(due(need(), { tsb: -22 })).toBeNull()
    expect(due(need(), { phase: 'TAPER' })).toBeNull()
    expect(due(need(), { phase: 'RECOVERY' })).toBeNull()
    expect(due(need(), { returning: true })).toBeNull()
    expect(due(need(), { away: 14 })).toBeNull()
    expect(due(need(), { budget: 30 })).toBeNull()
  })

  it('keeps two weeks from the last maximal test, and six from the same one', () => {
    expect(due(need(), { sinceTest: 13 })).toBeNull()
    expect(due(need(), { sinceTest: 14 })).not.toBeNull()
    // Ridden and still asked for: the day was not good enough, and asking again at once would not help.
    expect(due(need(), { completions: [completed('test-bike-cp8', 20)] })).toBeNull()
    expect(due(need(), { completions: [completed('test-bike-cp8', 43)] })).not.toBeNull()
  })

  it('counts as a maximal test for the ones after it', () => {
    expect(daysSinceAnyTest([completed('test-bike-cp3', 4)], TODAY)).toBe(4)
  })
})

describe('the CP test in the plan', () => {
  const state = () =>
    buildState(
      [activity(9, 'Ride', { load: 60, intensity: 70 }), activity(11, 'Run', { load: 50, intensity: 70 })],
      [wellness(0), ...baselineWellness()],
      TODAY,
    )
  const measured = [completed('test-bike-ftp20', 20), completed('test-run-thr20', 20)]
  const plan = (completions: readonly Completion[], asked: PowerNeed | null = need(), days = 7, settings: CoachConfig = config) =>
    planDays(state(), settings, days, completions, undefined, [], undefined, undefined, () => asked)
  const daysWith = (days: readonly PlannedDay[], id: string) =>
    days.filter((day) => day.options.some((option) => option.template.id === id))

  it('takes one quality day, once, and never another kind of day', () => {
    const testing = daysWith(plan(measured), 'test-bike-cp8')
    expect(testing).toHaveLength(1)
    expect(testing[0]?.dayType).toBe('KEY')
  })

  it('waits behind an FTP test that is due', () => {
    const days = plan([completed('test-run-thr20', 20)])
    expect(daysWith(days, 'test-bike-ftp20')).toHaveLength(1)
    expect(daysWith(days, 'test-bike-cp8')).toHaveLength(0)
  })

  it('changes nothing where the profile asks for nothing', () => {
    expect(plan(measured, null)).toEqual(planDays(state(), config, 7, measured))
  })
})

describe('recognising a CP test', () => {
  const ridden = (watts: number, over: Partial<PowerBest> = {}): PowerBest => ({
    seconds: 180,
    watts,
    date: TODAY,
    activityId: 'ride',
    ...over,
  })
  const offered = [{ date: TODAY, recommended: 'test-bike-cp3', templateIds: ['test-bike-cp3', 'run-easy-strides'] }]

  it('knows it by its power on the day it was offered', () => {
    expect(withCpTests([], offered, [ridden(350)], FTP)).toMatchObject([
      { templateId: 'test-bike-cp3', activityId: 'ride', evidence: 'exact', held: true },
    ])
  })

  it('does not take an ordinary ride for it, nor a hard one on another day', () => {
    expect(withCpTests([], offered, [ridden(300)], FTP)).toEqual([])
    expect(withCpTests([], offered, [ridden(350, { date: addDays(TODAY, -1) })], FTP)).toEqual([])
    expect(withCpTests([], offered, [ridden(350, { seconds: 300 })], FTP)).toEqual([])
  })

  it('counts the one sent to the calendar once, as held', () => {
    const paired = { ...completed('test-bike-cp3', 0), activityId: 'ride' }
    expect(withCpTests([paired], offered, [ridden(350)], FTP)).toEqual([{ ...paired, held: true }])
    expect(withCpTests([paired], offered, [ridden(300)], FTP)).toEqual([paired])
  })
})

describe('what came of a CP test', () => {
  const template = findTemplate('test-bike-cp3')!
  const threshold = { metric: 'power', ftp: FTP } as const
  const recording = (watts: number) => ({
    time: Array.from({ length: 900 }, (_unused, index) => index),
    watts: Array.from({ length: 900 }, (_unused, index) => (index >= 300 && index < 480 ? watts : 140)),
    speed: null,
    heartRate: null,
  })

  it('says the average and leaves the FTP alone', () => {
    const outcome = cpTestOutcome(template, threshold, recording(360))
    expect(outcome).toMatchObject({ measured: null, adoptable: false })
    expect(outcome?.message).toContain('3 min im Schnitt 360 W')
    expect(outcome?.message).toContain('Deine FTP bleibt')
  })

  it('says so when it was not ridden all out', () => {
    expect(cpTestOutcome(template, threshold, recording(290))?.message).toContain('Voll gefahren wäre mehr zu erwarten')
  })

  it('says nothing without power, and nothing about another session', () => {
    expect(cpTestOutcome(template, threshold, { time: [0, 1], watts: null, speed: null, heartRate: null })).toBeNull()
    expect(cpTestOutcome(findTemplate('bike-thr-3x12')!, threshold, recording(360))).toBeNull()
  })
})

describe('through the routes', () => {
  const DAY = '2026-12-02'
  const CP = 252
  const effort = (seconds: number, daysAgo: number, activityId: string): PowerBest => ({
    seconds,
    watts: CP + 14_500 / seconds,
    date: addDays(DAY, -daysAgo),
    activityId,
  })

  const get = async (bests: readonly PowerBest[], path: string) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(`${DAY}T08:00:00Z`))
    const data = demoData(DAY)
    const app = createApiRoutes(async () => ({
      source: { ...fixtureSource(data), powerBests: async () => bests },
      store: { load: async () => data.config, save: async (next) => next },
    }))
    return (await app.request(path)).json() as Promise<Record<string, any>>
  }
  const testsOf = (plan: Record<string, any>): readonly string[] =>
    plan['days'].flatMap((day: PlannedDay) =>
      day.options.filter((option) => option.template.measures !== undefined).map((option) => `${day.date} ${option.template.id}`),
    )
  const twoEfforts = [effort(180, 10, 'a'), effort(1200, 20, 'b')]

  afterEach(() => {
    vi.useRealTimers()
  })

  it('plans the very effort the progress page names', async () => {
    const { powerProfile: profile } = await get(twoEfforts, '/api/progress')
    expect(profile.need).toMatchObject({ reason: 'confirm', seconds: 480 })
    const planned = testsOf(await get(twoEfforts, '/api/plan?days=7'))
    expect(planned).toHaveLength(1)
    expect(planned[0]).toContain('test-bike-cp8')
  })

  it('keeps today what it was once the test is ridden, and does not ask for it again', async () => {
    const before = testsOf(await get(twoEfforts, '/api/plan?days=7'))
    const after = testsOf(await get([...twoEfforts, effort(480, 0, 'c')], '/api/plan?days=7'))
    const today = (tests: readonly string[]) => tests.filter((test) => test.startsWith(DAY))
    expect(today(after)).toEqual(today(before))
    expect(after.filter((test) => !test.startsWith(DAY))).toEqual([])
  })

  it('leaves the demo to its ordinary training: its profile lacks nothing', async () => {
    const bests = await fixtureSource(demoData(DAY)).powerBests(addDays(DAY, -90), DAY, PROFILE_SECONDS)
    expect(powerProfile(bests, 64, DAY)?.need).toBeNull()
    expect(testsOf(await get(bests, '/api/plan?days=7'))).toEqual([])
  })
})
