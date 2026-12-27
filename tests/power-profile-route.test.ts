import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createApiRoutes } from '../server/routes.ts'
import { fetchPowerBests, mapPowerBests } from '../server/intervals.ts'
import { demoData, fixtureSource } from '../server/demo/source.ts'
import type { IntervalsSource } from '../server/source.ts'
import { PowerProfileCard } from '../src/ui/components/PowerProfileCard.tsx'
import type { CoachConfig, PowerProfile } from '../src/coach/types.ts'

const TODAY = '2026-12-02'

const progress = async (path: string, over: Partial<IntervalsSource> = {}, change: (config: CoachConfig) => CoachConfig = (same) => same) => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${TODAY}T08:00:00Z`))
  const data = demoData(TODAY)
  const app = createApiRoutes(async () => ({
    source: { ...fixtureSource(data), ...over },
    store: { load: async () => change(data.config), save: async (config) => config },
  }))
  const response = await app.request(path)
  return { status: response.status, body: (await response.json()) as { powerProfile: PowerProfile | null } }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('power profile on the progress page', () => {
  it('is the same whatever span is shown', async () => {
    const short = await progress('/api/progress?days=30')
    const long = await progress('/api/progress?days=365')
    expect(short.body.powerProfile?.model).not.toBeNull()
    expect(short.body.powerProfile).toEqual(long.body.powerProfile)
  })

  it('does not take the page down when the curve cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { status, body } = await progress('/api/progress', { powerBests: async () => Promise.reject(new Error('403')) })
    expect(status).toBe(200)
    expect(body.powerProfile).toBeNull()
  })

  it('is not asked for where nobody rides', async () => {
    const powerBests = vi.fn(async () => [])
    await progress('/api/progress', { powerBests }, (config) => ({
      ...config,
      profile: { ...config.profile, sports: config.profile.sports.filter(({ sport }) => sport !== 'Ride') },
    }))
    expect(powerBests).not.toHaveBeenCalled()
  })

  it('shows no watts to be had where the efforts carry no number', () => {
    const html = renderToStaticMarkup(
      createElement(PowerProfileCard, {
        profile: {
          points: [{ seconds: 1200, watts: 270, date: TODAY, activityId: 'a', expected: null, fresh: true, below: false }],
          model: null,
          need: { reason: 'short', seconds: 180, watts: null },
        },
      }),
    )
    expect(html).toContain('Es fehlt eine kurze Belastung')
    expect(html).toContain('3 min')
    expect(html).not.toContain('kJ')
    expect(html).not.toContain('Möglich')
  })
})

describe('power curves from intervals.icu', () => {
  // The shape of ActivityPowerCurvePayload in the official API description.
  const answer = {
    after_kj: 0,
    secs: [60, 180, 1200],
    curves: [
      { id: 'i1', start_date_local: '2026-11-20T17:00:00', weight: 70, watts: [420, 330, 270] },
      { id: 'i2', start_date_local: '2026-11-25T17:00:00', weight: 70, watts: [300, 0] },
    ],
  }

  it('gives every ride its bests, and nothing past the end of a short one', () => {
    expect(mapPowerBests(answer)).toEqual([
      { seconds: 60, watts: 420, date: '2026-11-20', activityId: 'i1' },
      { seconds: 180, watts: 330, date: '2026-11-20', activityId: 'i1' },
      { seconds: 1200, watts: 270, date: '2026-11-20', activityId: 'i1' },
      { seconds: 60, watts: 300, date: '2026-11-25', activityId: 'i2' },
    ])
  })

  it('survives an empty or unexpected answer', () => {
    for (const empty of [null, {}, { secs: [5] }, { secs: [5], curves: [{}] }, { curves: [{ id: 'i1', start_date_local: TODAY }] }]) {
      expect(mapPowerBests(empty)).toEqual([])
    }
  })

  it('asks for the rides and durations given, and nothing more', async () => {
    const fetched = vi.fn(async (_url: string) => new Response(JSON.stringify(answer)))
    vi.stubGlobal('fetch', fetched)
    await fetchPowerBests({ kind: 'apiKey', apiKey: 'k', athleteId: 'i1' }, '2026-09-03', TODAY, [60, 180])
    expect(fetched.mock.calls[0]?.[0]).toBe(
      'https://intervals.icu/api/v1/athlete/i1/activity-power-curves?oldest=2026-09-03&newest=2026-12-02&type=Ride&secs=60,180',
    )
  })
})
