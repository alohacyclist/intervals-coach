import { describe, expect, it } from 'vitest'
import { readMeasurements } from '../server/threshold-tests.ts'
import type { IntervalsSource } from '../server/source.ts'
import { completionsFrom } from '../src/coach/progression.ts'
import { activity, plannedEvent } from './fixtures.ts'

const tested = (daysAgo: number, compliance = 95) => {
  const event = plannedEvent(daysAgo, 'test-bike-ftp20', { externalId: `coach:test-${daysAgo}:test-bike-ftp20` })
  const ride = activity(daysAgo, 'Ride', { id: `ride-${daysAgo}`, pairedEventId: event.id, compliance })
  return completionsFrom([event], [ride])
}

/** Twenty minutes at the watts named per activity; the calls are counted. */
const sourceWith = (watts: Readonly<Record<string, number>>) => {
  const asked: string[] = []
  const source = {
    workIntervals: async (activityId: string) => {
      asked.push(activityId)
      return [{ seconds: 1200, averageWatts: watts[activityId] ?? null, averageSpeedMps: null }]
    },
  } as unknown as IntervalsSource
  return { source, asked }
}

describe('what the tests of the history measured', () => {
  it('reads the first and the last test of a sport, oldest first', async () => {
    const { source, asked } = sourceWith({ 'ride-90': 280, 'ride-60': 290, 'ride-20': 300 })
    const measurements = await readMeasurements(source, [...tested(20), ...tested(90), ...tested(60)])
    expect(measurements.map((entry) => [entry.sport, entry.value])).toEqual([
      ['Ride', 266],
      ['Ride', 285],
    ])
    expect(measurements[0]!.date < measurements[1]!.date).toBe(true)
    expect(asked).toEqual(['ride-90', 'ride-20'])
  })

  it('asks nothing for a single test: one point is no trend', async () => {
    const { source, asked } = sourceWith({ 'ride-20': 300 })
    expect(await readMeasurements(source, tested(20))).toEqual([])
    expect(asked).toEqual([])
  })

  it('leaves out a test that was not held', async () => {
    const { source } = sourceWith({ 'ride-90': 280, 'ride-20': 300 })
    expect(await readMeasurements(source, [...tested(90, 50), ...tested(20)])).toEqual([])
  })
})
