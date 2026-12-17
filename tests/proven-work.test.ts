import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApiRoutes } from '../server/routes.ts'
import { httpSource } from '../server/source.ts'
import type { ConfigStore } from '../src/coach/config-schema.ts'
import { deliveredStimuli, isHardActivity } from '../src/coach/fitness.ts'
import type { Completion } from '../src/coach/progression.ts'
import { withProvenWork } from '../src/coach/progression.ts'
import type { Plan } from '../src/coach/types.ts'
import { TODAY, activity, config } from './fixtures.ts'
import { addDays } from '../src/coach/dates.ts'

/** Five kilometres at threshold, seven minutes of them in one zone and under six in the next. */
const split = activity(1, 'Run', { load: 52, movingTimeSec: 3154, zoneSeconds: { Z2: 2068, Z3: 343, Z4: 424, Z5: 338 } })

const completion = (overrides: Partial<Completion> = {}): Completion => ({
  templateId: 'run-thr-5x1k',
  date: split.date,
  compliance: 95,
  activityId: split.id,
  variant: 'full',
  evidence: 'calendar',
  held: true,
  ...overrides,
})

describe('a hard session its zones miss', () => {
  it('counts as the session it was once every interval held', () => {
    expect(isHardActivity(split)).toBe(false)
    const [proven] = withProvenWork([split], [completion()])
    expect(isHardActivity(proven!)).toBe(true)
    expect(deliveredStimuli(proven!)).toContain('THRESHOLD')
  })

  it('is not proven by intervals that broke, were not read, or belong to an easy session', () => {
    for (const other of [{ held: false }, { held: null }, { templateId: 'run-tempo-25' }, { activityId: 'another' }]) {
      expect(withProvenWork([split], [completion(other)])).toEqual([split])
    }
  })

  it('leaves a session alone that already counted', () => {
    const vo2 = { ...split, zoneSeconds: { Z2: 2000, Z5: 600 } }
    expect(withProvenWork([vo2], [completion()])[0]).toBe(vo2)
  })
})

describe('the plan on the day after', () => {
  const store: ConfigStore = { load: async () => config, save: async (next) => next }
  const app = createApiRoutes(async () => ({
    source: httpSource({ kind: 'apiKey' as const, apiKey: 'unused', athleteId: 'i0' }),
    store,
  }))
  const yesterday = addDays(TODAY, -1)

  const plan = async (percent: number): Promise<Plan> => {
    const speed = ((1000 / 236) * percent) / 100
    const legs = Array.from({ length: 5 }, () => [
      { type: 'WORK', moving_time: 230, average_speed: speed },
      { type: 'RECOVERY', moving_time: 120, average_speed: 2.6 },
    ]).flat()
    const answers: Record<string, unknown> = {
      '/activity/i9/intervals': { icu_intervals: [{ type: 'RECOVERY', moving_time: 720, average_speed: 3 }, ...legs] },
      '/athlete/i0/activities': [
        {
          id: 'i9',
          type: 'Run',
          start_date_local: `${yesterday}T15:04:00`,
          name: 'Schwelle 5x1km',
          icu_training_load: 52,
          moving_time: 3154,
          paired_event_id: 7,
          pace_zone_times: [1500, 568, 343, 274, 150, 198, 140],
        },
      ],
      '/athlete/i0/events': [
        { id: 7, category: 'WORKOUT', type: 'Run', start_date_local: `${yesterday}T00:00:00`, external_id: `coach:${yesterday}:run-thr-5x1k:50` },
      ],
    }
    vi.stubGlobal('fetch', async (url: string) => {
      const path = new URL(url).pathname.replace('/api/v1', '')
      const body = Object.entries(answers).find(([prefix]) => path.startsWith(prefix))?.[1]
      return new Response(JSON.stringify(body ?? []))
    })
    return (await (await app.request('/api/plan')).json()) as Plan
  }

  beforeEach(() => vi.useFakeTimers({ now: new Date(`${TODAY}T08:00:00Z`), toFake: ['Date'] }))
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('counts the session in the week and keeps today from being hard', async () => {
    const held = await plan(102)
    expect(held.week.quality.done).toBe(1)
    expect(held.days[0]?.dayType).not.toBe('KEY')
  })

  it('does not where the intervals fell short of the target', async () => {
    expect((await plan(92)).week.quality.done).toBe(0)
  })
})
