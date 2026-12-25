import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApiRoutes } from '../server/routes.ts'
import { demoData, fixtureSource } from '../server/demo/source.ts'
import type { CoachConfig } from '../src/coach/types.ts'

/**
 * The expected FTP through the routes the browser calls, on the demo athlete:
 * the progress page and the test in the plan have to name the same number.
 */
const TODAY = '2026-12-02'
const TEST = 'test-bike-ftp20'

const isTest = (externalId: string | null): boolean => externalId?.includes(TEST) === true

/** `untested`: the bike test of eight weeks ago never happened as one, so the plan asks for it today. */
const routes = (untested = false) => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${TODAY}T08:00:00Z`))
  const data = demoData(TODAY)
  const ridden = data.events.find((event) => isTest(event.externalId))?.pairedActivityId
  let stored: CoachConfig = untested
    ? {
        ...data.config,
        proposals: data.config.proposals.map((day) => ({
          ...day,
          recommended: day.recommended === TEST ? 'bike-thr-3x12' : day.recommended,
          templateIds: day.templateIds.map((id) => (id === TEST ? 'bike-thr-3x12' : id)),
        })),
      }
    : data.config
  const source = fixtureSource(
    untested
      ? {
          ...data,
          events: data.events.filter((event) => !isTest(event.externalId)),
          activities: data.activities.map((activity) =>
            activity.id === ridden ? { ...activity, name: 'Schwelle 3x12', pairedEventId: null } : activity,
          ),
        }
      : data,
  )
  const app = createApiRoutes(async () => ({
    source,
    store: { load: async () => stored, save: async (config) => (stored = config) },
  }))
  return async (path: string) => (await app.request(path)).json() as Promise<Record<string, any>>
}

const rideOf = (progress: Record<string, any>) =>
  progress['standing'].find((entry: { sport: string }) => entry.sport === 'Ride')

afterEach(() => {
  vi.useRealTimers()
})

describe('expected FTP through the routes', () => {
  it('stands beside the estimate on the progress page', async () => {
    const get = routes()
    const ride = rideOf(await get('/api/progress'))
    expect(ride.expected.proof.date <= TODAY).toBe(true)
    expect(ride.expected.value).toBeGreaterThanOrEqual(ride.expected.proof.value)
    expect(ride.expected.testWatts).toBe(Math.round(ride.expected.value / 0.95))
  })

  it('does not change with the span the page shows', async () => {
    const get = routes()
    const short = rideOf(await get('/api/progress?days=30'))
    const long = rideOf(await get('/api/progress?days=365'))
    expect(short.expected).toEqual(long.expected)
  })

  it('gives the test in the plan the same number to aim at', async () => {
    const get = routes(true)
    const plan = await get('/api/plan')
    const tests = plan['days'].flatMap((day: { options: readonly Record<string, any>[] }) =>
      day.options.filter((option) => option['template'].id === TEST),
    )
    expect(tests.length).toBeGreaterThan(0)
    const expected = rideOf(await get('/api/progress')).expected
    for (const session of tests) expect(session['testTarget']).toEqual(expected)
    // Nothing else is a test, so nothing else gets a target.
    const others = plan['days'].flatMap((day: { options: readonly Record<string, any>[] }) =>
      day.options.filter((option) => option['template'].id !== TEST),
    )
    expect(others.every((session: Record<string, any>) => session['testTarget'] === undefined)).toBe(true)
  })
})
