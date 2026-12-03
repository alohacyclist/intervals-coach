import { afterEach, describe, expect, it, vi } from 'vitest'
import { aroundGoalRace, goalRaceDay, goalRacesAround } from '../src/coach/goal-race.ts'
import { raceSharpener } from '../src/coach/race-pace.ts'
import { planDays } from '../src/coach/engine.ts'
import { buildState } from '../src/coach/state.ts'
import { addDays } from '../src/coach/dates.ts'
import { projectedRaceTime } from '../src/coach/feasibility.ts'
import { validateConfig } from '../src/coach/config-schema.ts'
import { createApiRoutes } from '../server/routes.ts'
import { demoData, fixtureSource } from '../server/demo/source.ts'
import type { Block, CoachConfig, Goal, PlannedEvent } from '../src/coach/types.ts'
import { activity, baselineWellness, config, TODAY, wellness } from './fixtures.ts'

/** The 10 km goal of the fixtures, moved to a race `daysOut` days from TODAY. */
const raceIn = (daysOut: number, overrides: Partial<Goal> = {}): CoachConfig => ({
  ...config,
  goals: config.goals.map((goal) =>
    goal.id === '10k-sub36' ? { ...goal, targetDate: addDays(TODAY, daysOut), ...overrides } : goal,
  ),
})

const runGoal = (cfg: CoachConfig): Goal => cfg.goals.find((goal) => goal.id === '10k-sub36')!
const soon = (cfg: CoachConfig) => goalRacesAround(cfg, ['Ride', 'Run'], TODAY).raceSoon

const KEY = { dayType: 'KEY' as const, reason: 'VO2 fällig', optional: false }
const EASY = { dayType: 'EASY' as const, reason: 'locker', optional: false }

describe('three to five days before a race', () => {
  it('finds a tapered running race in that window only', () => {
    expect(soon(raceIn(4))).toMatchObject({ daysOut: 4, goal: { id: '10k-sub36' } })
    expect(soon(raceIn(3))?.daysOut).toBe(3)
    expect(soon(raceIn(6))).toBeNull()
    expect(soon(raceIn(2))).toBeNull()
    expect(soon(raceIn(4, { taper: false }))).toBeNull()
    expect(goalRacesAround(raceIn(4), ['Ride'], TODAY).raceSoon).toBeNull()
  })

  it('ignores a race on a break', () => {
    const ill: CoachConfig = {
      ...raceIn(4),
      breaks: [{ id: 'b', kind: 'illness', from: addDays(TODAY, 4), until: addDays(TODAY, 4) }],
    }
    expect(soon(ill)).toBeNull()
  })

  it('keeps a quality day, now as race pace, and leaves an easy day alone', () => {
    const around = goalRacesAround(raceIn(3), ['Ride', 'Run'], TODAY)
    const decision = aroundGoalRace(KEY, around)
    expect(decision.dayType).toBe('KEY')
    expect(decision.reason).toContain('statt VO2max kurz Renntempo')
    expect(aroundGoalRace(EASY, around)).toBe(EASY)
  })

  it('runs three kilometres at the race pace of the target', () => {
    const sharpener = raceSharpener(runGoal(config), config)!
    expect(sharpener.id).toBe('run-race-sharpener')
    expect(sharpener.name).toBe('Renntempo 3x1km (3:36/km)')
    const reps = sharpener.blocks.find((block) => block.kind === 'repeat' && block.times === 3)
    expect(reps).toMatchObject({ steps: [{ duration: '1km', target: '108.8-109.8% Pace' }, { duration: '3m' }] })
  })

  it('plans the week to the race without VO2max and with the race day as two sessions', () => {
    const state = buildState([activity(3, 'Ride'), activity(5, 'Run')], [wellness(0), ...baselineWellness()], TODAY)
    const days = planDays(state, raceIn(4), 5)
    for (const day of days.slice(0, 4)) {
      const ids = day.options.map((option) => option.template.id)
      expect(ids.some((id) => id.startsWith('run-vo2'))).toBe(false)
      if (day.dayType === 'KEY') expect(ids).toContain('run-race-sharpener')
    }
    expect(days.slice(0, 2).some((day) => day.dayType === 'KEY')).toBe(true)
    expect(days[4]!.options.map((option) => option.template.id)).toEqual(['run-race-warmup', 'run-race-plan-2160'])
  })
})

/** Seconds a block takes at the middle of its pace band. */
const secondsOf = (block: Block, thresholdSecPerKm: number): number => {
  if (block.kind !== 'step') return 0
  const km = block.duration.endsWith('mtr') ? Number.parseInt(block.duration, 10) / 1000 : Number.parseFloat(block.duration)
  const [low, high] = block.target.replace('% Pace', '').split('-').map(Number)
  return (km * thresholdSecPerKm * 100) / ((low! + high!) / 2)
}

const racePlanOf = (cfg: CoachConfig) => goalRaceDay(runGoal(cfg), cfg, TODAY)[1]!

describe('race day of a running race', () => {
  it('is the warm-up and then the race plan', () => {
    const sessions = goalRaceDay(runGoal(config), config, TODAY)
    expect(sessions.map((session) => session.template.id)).toEqual(['run-race-warmup', 'run-race-plan-2160'])
    expect(sessions[0]!.template.minutes).toBe(26)
  })

  it('stays the race alone for a race without a pace to hold', () => {
    const ride: Goal = { ...runGoal(config), sport: 'Ride' }
    expect(goalRaceDay(ride, config, TODAY).map((session) => session.template.id)).toEqual(['goal-race'])
  })

  it('splits the race into a held start, even middle and faster finish adding up to the target', () => {
    const { blocks } = racePlanOf(config).template
    expect(blocks.map((block) => block.kind === 'step' && block.duration)).toEqual(['1km', '7km', '2km'])
    const total = blocks.reduce((sum, block) => sum + secondsOf(block, 236), 0)
    expect(Math.abs(total - 2160)).toBeLessThan(5)
  })

  it('plans for the race-day target the athlete chose over the goal', () => {
    expect(racePlanOf(raceIn(0, { raceDayTargetSec: 2250 })).template.id).toBe('run-race-plan-2250')
  })

  it('weighs the target against what the threshold says', () => {
    const projected = projectedRaceTime(config.profile, 'Run', 10)!
    const verdict = (targetSec: number) => racePlanOf(raceIn(0, { raceDayTargetSec: targetSec })).racePlan
    expect(verdict(Math.round(projected * 0.95))).toMatchObject({ verdict: 'ambitious', projectedSec: projected, goalId: '10k-sub36' })
    expect(verdict(projected)).toMatchObject({ verdict: 'fitting', goalSec: 2160, lastSec: 2280 })
    expect(verdict(Math.round(projected * 1.05))?.verdict).toBe('conservative')
  })
})

describe('storing the race-day target', () => {
  const stored = (raw: Partial<Goal>, index = 1) =>
    validateConfig({ ...config, goals: [{ ...config.goals[index], ...raw }] }).goals[0]

  it('keeps a positive target on a race goal only', () => {
    expect(stored({ raceDayTargetSec: 2199.6 })?.raceDayTargetSec).toBe(2200)
    expect(stored({ raceDayTargetSec: 0 })).not.toHaveProperty('raceDayTargetSec')
    expect(stored({ raceDayTargetSec: 2200 }, 0)).not.toHaveProperty('raceDayTargetSec')
  })
})

const memoryStore = (initial: CoachConfig) => {
  let stored = initial
  return { load: async () => stored, save: async (next: CoachConfig) => (stored = next), current: () => stored }
}

const request = (method: string, body: unknown) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

describe('PUT /api/race-target', () => {
  const routesWith = (store: ReturnType<typeof memoryStore>) =>
    createApiRoutes(async () => ({ source: fixtureSource(demoData(TODAY)), store }))

  it('sets the target and goes back to the goal with null', async () => {
    const store = memoryStore(raceIn(0))
    const app = routesWith(store)
    expect((await app.request('/api/race-target', request('PUT', { goalId: '10k-sub36', targetSec: 2230 }))).status).toBe(200)
    expect(store.current().goals[1]?.raceDayTargetSec).toBe(2230)
    expect((await app.request('/api/race-target', request('PUT', { goalId: '10k-sub36', targetSec: null }))).status).toBe(200)
    expect(store.current().goals[1]).not.toHaveProperty('raceDayTargetSec')
  })

  it('refuses a goal that is no race and a time that is none', async () => {
    const app = routesWith(memoryStore(config))
    expect((await app.request('/api/race-target', request('PUT', { goalId: 'ftp-300', targetSec: 2230 }))).status).toBe(404)
    expect((await app.request('/api/race-target', request('PUT', { goalId: '10k-sub36', targetSec: -5 }))).status).toBe(400)
    expect((await app.request('/api/race-target', request('PUT', { goalId: '10k-sub36', targetSec: '37:00' }))).status).toBe(400)
  })
})

describe('POST /api/push of a race session', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('sends a session that exists only in the plan, not in the library', async () => {
    const today = '2026-10-22'
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(`${today}T08:00:00Z`))
    const data = demoData(today)
    const stored: CoachConfig = {
      ...data.config,
      breaks: [],
      goals: data.config.goals.map((goal) => (goal.sport === 'Run' ? { ...goal, targetDate: today } : goal)),
    }
    const createWorkout = vi.fn(async () => ({}))
    const base = fixtureSource({ ...data, config: stored })
    const source = { ...base, createWorkout, applyDestinations: async () => [], fresh: () => source }
    const app = createApiRoutes(async () => ({ source, store: memoryStore(stored) }))

    const response = await app.request('/api/push', request('POST', { date: today, templateId: 'run-race-warmup' }))
    expect(response.status).toBe(200)
    expect(createWorkout).toHaveBeenCalledWith(
      expect.objectContaining({ date: today, templateId: 'run-race-warmup', sport: 'Run' }),
    )
  })

  it('replaces the race plan sent for an earlier target on the same day', async () => {
    const today = '2026-10-22'
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(`${today}T08:00:00Z`))
    const data = demoData(today)
    const stored: CoachConfig = {
      ...data.config,
      breaks: [],
      goals: data.config.goals.map((goal) => (goal.sport === 'Run' ? { ...goal, targetDate: today } : goal)),
    }
    const planId = goalRaceDay(stored.goals.find((goal) => goal.sport === 'Run')!, stored, today)[1]!.template.id
    const sent = (id: string, date: string, templateId: string, pairedActivityId: string | null = null): PlannedEvent => ({
      id,
      date,
      name: templateId,
      sport: 'Run',
      externalId: `coach:${date}:${templateId}:40`,
      pairedActivityId,
    })
    const calendar = [
      sent('old-plan', today, 'run-race-plan-1'),
      sent('warm-up', today, 'run-race-warmup'),
      sent('ran-it', today, 'run-race-plan-2', 'a1'),
      sent('other-day', addDays(today, 1), 'run-race-plan-3'),
    ]
    const createWorkout = vi.fn(async () => ({}))
    const deleteWorkout = vi.fn(async () => {})
    const base = fixtureSource({ ...data, config: stored })
    const source = {
      ...base,
      events: async (oldest: string, newest: string) => [
        ...(await base.events(oldest, newest)),
        ...calendar.filter((event) => event.date >= oldest && event.date <= newest),
      ],
      createWorkout,
      deleteWorkout,
      applyDestinations: async () => [],
      fresh: () => source,
    }
    const app = createApiRoutes(async () => ({ source, store: memoryStore(stored) }))

    const response = await app.request('/api/push', request('POST', { date: today, templateId: planId }))
    expect(response.status).toBe(200)
    expect(createWorkout).toHaveBeenCalledWith(expect.objectContaining({ date: today, templateId: planId }))
    expect(deleteWorkout.mock.calls).toEqual([['old-plan']])
  })
})
