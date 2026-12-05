import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  aroundGoalRace,
  goalRaceAround,
  goalRaceSession,
  raceDaySessions,
  type GoalRace,
} from '../src/coach/goal-race.ts'
import { planDays } from '../src/coach/engine.ts'
import { buildState } from '../src/coach/state.ts'
import { addDays } from '../src/coach/dates.ts'
import { primaryGoal } from '../src/coach/phase.ts'
import { projectedRaceTime } from '../src/coach/feasibility.ts'
import { validateConfig } from '../src/coach/config-schema.ts'
import { createApiRoutes } from '../server/routes.ts'
import { demoData, fixtureSource } from '../server/demo/source.ts'
import type { Block, CoachConfig, Goal } from '../src/coach/types.ts'
import { activity, baselineWellness, config, TODAY, wellness } from './fixtures.ts'

/** The 10 km goal of the fixtures, moved to a race `daysOut` days from TODAY. */
const raceIn = (daysOut: number, overrides: Partial<Goal> = {}): CoachConfig => ({
  ...config,
  goals: config.goals.map((goal) =>
    goal.id === '10k-sub36' ? { ...goal, targetDate: addDays(TODAY, daysOut), ...overrides } : goal,
  ),
})

const race = (daysOut: number, cfg = raceIn(daysOut)): GoalRace => goalRaceAround(cfg, ['Ride', 'Run'], TODAY)!

const KEY = { dayType: 'KEY' as const, reason: 'VO2 fällig', optional: false }
const EASY = { dayType: 'EASY' as const, reason: 'locker', optional: false }

describe('finding the race', () => {
  it('takes a running race goal up to five days out', () => {
    expect(race(4)).toMatchObject({ daysOut: 4, distanceKm: 10, targetSec: 2160, thresholdSecPerKm: 236 })
    expect(goalRaceAround(raceIn(6), ['Ride', 'Run'], TODAY)).toBeNull()
    expect(goalRaceAround(raceIn(-1), ['Ride', 'Run'], TODAY)).toBeNull()
  })

  it('ignores a race that is not run or not trained for', () => {
    const ill: CoachConfig = {
      ...raceIn(3),
      breaks: [{ id: 'b', kind: 'illness', from: addDays(TODAY, 3), until: addDays(TODAY, 3) }],
    }
    expect(goalRaceAround(ill, ['Ride', 'Run'], TODAY)).toBeNull()
    expect(goalRaceAround(raceIn(3), ['Ride'], TODAY)).toBeNull()
  })

  it('plans for the race-day target the athlete chose over the goal', () => {
    expect(race(0, raceIn(0, { raceDayTargetSec: 2250 })).targetSec).toBe(2250)
  })
})

describe('the days before the race', () => {
  it('turns a quality day three to five days out into race pace instead of VO2max', () => {
    const decision = aroundGoalRace(KEY, race(3))
    expect(decision.dayType).toBe('KEY')
    expect(decision.reason).toContain('statt VO2max kurz Renntempo')

    const session = goalRaceSession(race(3), 'Run', 'KEY', raceIn(3), TODAY, decision.reason)!
    expect(session.template.id).toBe('run-race-sharpener')
    expect(session.template.name).toBe('Renntempo 3x1km (3:36/km)')
    const reps = session.template.blocks.find((block) => block.kind === 'repeat' && block.times === 3)
    expect(reps).toMatchObject({ steps: [{ duration: '1km', target: '108.8-109.8% Pace' }, { duration: '3m' }] })
  })

  it('keeps two days out easy and the day before for openers', () => {
    expect(aroundGoalRace(KEY, race(2))).toMatchObject({ dayType: 'EASY', easyOnly: true })
    expect(aroundGoalRace(KEY, race(1))).toMatchObject({ dayType: 'EASY', easyOnly: true })
    expect(goalRaceSession(race(1), 'Run', 'EASY', raceIn(1), TODAY, '')?.template.id).toBe('run-race-openers')
    expect(goalRaceSession(race(2), 'Run', 'EASY', raceIn(2), TODAY, '')).toBeNull()
  })

  it('plans the week to the race without anything hard in its last two days', () => {
    const state = buildState([activity(3, 'Ride'), activity(5, 'Run')], [wellness(0), ...baselineWellness()], TODAY)
    const days = planDays(state, raceIn(4), 5)
    for (const day of days.slice(2, 4)) expect(day.dayType).not.toBe('KEY')
    for (const day of days.slice(0, 4)) {
      const ids = day.options.map((option) => option.template.id)
      expect(ids.some((id) => id.startsWith('run-vo2'))).toBe(false)
    }
    for (const day of days.slice(2)) expect(day.strength).toBeNull()
    expect(days[4]!.options.map((option) => option.template.id)).toEqual(['run-race-warmup', 'run-race-plan-2160'])
  })
})

/** Seconds a block takes at the middle of its pace band. */
const secondsOf = (block: Block, thresholdSecPerKm: number): number => {
  if (block.kind !== 'step') return 0
  const km = block.duration.endsWith('mtr') ? Number.parseInt(block.duration) / 1000 : Number.parseFloat(block.duration)
  const [low, high] = block.target.replace('% Pace', '').split('-').map(Number)
  return (km * thresholdSecPerKm * 100) / ((low! + high!) / 2)
}

describe('race day', () => {
  it('is the warm-up and then the race plan, nothing else', () => {
    expect(aroundGoalRace(EASY, race(0))).toMatchObject({ dayType: 'KEY', optional: false })
    const sessions = raceDaySessions(race(0), 'KEY', raceIn(0), TODAY, '')!
    expect(sessions.map((session) => session.template.id)).toEqual(['run-race-warmup', 'run-race-plan-2160'])
    expect(sessions[0]!.template.minutes).toBe(26)
  })

  it('splits the race into a held start, even middle and faster finish adding up to the target', () => {
    const plan = raceDaySessions(race(0), 'KEY', raceIn(0), TODAY, '')![1]!
    const { blocks } = plan.template
    expect(blocks.map((block) => block.kind === 'step' && block.duration)).toEqual(['1km', '7km', '2km'])
    const total = blocks.reduce((sum, block) => sum + secondsOf(block, 236), 0)
    expect(Math.abs(total - 2160)).toBeLessThan(5)
  })

  it('weighs the target against what the threshold says', () => {
    const projected = projectedRaceTime(config.profile, 'Run', 10)!
    const verdict = (targetSec: number) =>
      raceDaySessions(race(0, raceIn(0, { raceDayTargetSec: targetSec })), 'KEY', raceIn(0), TODAY, '')![1]!.racePlan
    expect(verdict(Math.round(projected * 0.95))).toMatchObject({ verdict: 'ambitious', projectedSec: projected })
    expect(verdict(projected)).toMatchObject({ verdict: 'fitting', goalSec: 2160, lastSec: 2280 })
    expect(verdict(Math.round(projected * 1.05))?.verdict).toBe('conservative')
    expect(verdict(Math.round(projected * 0.95))!.goalId).toBe('10k-sub36')
  })
})

describe('after the race', () => {
  it('drops a goal from the day after its date, not a week later', () => {
    // ftp-300 was three days ago: as -0 weeks it used to still steer the plan.
    expect(primaryGoal(config.goals, '2026-12-03')?.id).toBe('10k-sub36')
    expect(primaryGoal(config.goals, '2026-11-30')?.id).toBe('ftp-300')
  })
})

describe('storing the race-day target', () => {
  const goalsOf = (raw: Partial<Goal>, index = 1) =>
    validateConfig({ ...config, goals: [{ ...config.goals[index], ...raw }] }).goals[0]

  it('keeps a positive target on a race goal only', () => {
    expect(goalsOf({ raceDayTargetSec: 2199.6 })?.raceDayTargetSec).toBe(2200)
    expect(goalsOf({ raceDayTargetSec: 0 })?.raceDayTargetSec).toBeUndefined()
    expect(goalsOf({ raceDayTargetSec: 2200 }, 0)?.raceDayTargetSec).toBeUndefined()
  })
})

const memoryStore = (initial: CoachConfig) => {
  let stored = initial
  return { load: async () => stored, save: async (next: CoachConfig) => (stored = next), current: () => stored }
}

const json = (body: unknown) => ({
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

describe('PUT /api/race-target', () => {
  const routesWith = (store: ReturnType<typeof memoryStore>) =>
    createApiRoutes(async () => ({ source: fixtureSource(demoData(TODAY)), store }))

  it('sets the target and goes back to the goal with null', async () => {
    const store = memoryStore(raceIn(0))
    const app = routesWith(store)
    expect((await app.request('/api/race-target', json({ goalId: '10k-sub36', targetSec: 2230 }))).status).toBe(200)
    expect(store.current().goals[1]?.raceDayTargetSec).toBe(2230)
    expect((await app.request('/api/race-target', json({ goalId: '10k-sub36', targetSec: null }))).status).toBe(200)
    expect(store.current().goals[1]).not.toHaveProperty('raceDayTargetSec')
  })

  it('refuses a goal that is no race and a time that is none', async () => {
    const app = routesWith(memoryStore(config))
    expect((await app.request('/api/race-target', json({ goalId: 'ftp-300', targetSec: 2230 }))).status).toBe(404)
    expect((await app.request('/api/race-target', json({ goalId: '10k-sub36', targetSec: -5 }))).status).toBe(400)
    expect((await app.request('/api/race-target', json({ goalId: '10k-sub36', targetSec: '37:00' }))).status).toBe(400)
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

    const response = await app.request('/api/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: today, templateId: 'run-race-warmup' }),
    })
    expect(response.status).toBe(200)
    expect(createWorkout).toHaveBeenCalledWith(
      expect.objectContaining({ date: today, templateId: 'run-race-warmup', sport: 'Run' }),
    )
  })
})
