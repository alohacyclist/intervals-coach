import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApiRoutes } from '../server/routes.ts'
import { httpSource } from '../server/source.ts'
import { readHeld } from '../server/work-readings.ts'
import type { ConfigStore } from '../src/coach/config-schema.ts'
import type { ActualInterval } from '../src/coach/execution.ts'
import { paceFloor } from '../src/coach/execution.ts'
import { findTemplate } from '../src/coach/library.ts'
import { isUnsplit, splitByPace } from '../src/coach/pace-split.ts'
import { withTrustedSpeed } from '../src/coach/run-speed.ts'
import type { ActivityStreams } from '../src/coach/trace.ts'
import type { Execution, SportThreshold, WorkoutTemplate } from '../src/coach/types.ts'
import { config } from './fixtures.ts'

const PACE: SportThreshold = { metric: 'pace', thresholdSecPerKm: 240 }
const run5x1k = findTemplate('run-thr-5x1k') as WorkoutTemplate

/** Seconds at a share of threshold, strung together second by second. */
type Leg = readonly [seconds: number, percent: number]
const speedAt = (percent: number): number => (1000 / 240) * (percent / 100)

const runOf = (legs: readonly Leg[], speedReads = 1): ActivityStreams => {
  const speed = legs.flatMap(([seconds, percent]) => Array<number>(seconds).fill(speedAt(percent)))
  let covered = 0
  const distance = speed.map((metres, index) => {
    covered += index === 0 ? 0 : metres
    return covered
  })
  return {
    time: speed.map((_, index) => index),
    watts: null,
    speed: speed.map((metres) => metres * speedReads),
    heartRate: null,
    distance,
  }
}

const times = (count: number, legs: readonly Leg[]): readonly Leg[] => Array.from({ length: count }, () => legs).flat()
const session = (count: number): readonly Leg[] => [[720, 75], ...times(count, [[235, 102], [120, 62]]), [480, 80]]

const interval = (kind: 'work' | 'recovery', seconds: number): ActualInterval => ({
  kind,
  seconds,
  averageWatts: null,
  averageSpeedMps: 3.5,
  averageHeartrate: null,
  startSeconds: null,
  endSeconds: null,
})

const workOf = (legs: readonly Leg[]) =>
  (splitByPace(runOf(legs), PACE, 89) ?? []).filter((found) => found.kind === 'work')

describe('a run reported in one piece', () => {
  it('is told from one that was split', () => {
    expect(isUnsplit([])).toBe(true)
    expect(isUnsplit([interval('work', 3170)])).toBe(true)
    expect(isUnsplit([interval('work', 3170), interval('recovery', 2)])).toBe(true)
    expect(isUnsplit([interval('recovery', 720), interval('work', 1500), interval('recovery', 480)])).toBe(false)
  })

  it('is split where the pace changes, to within a few seconds', () => {
    const work = workOf(session(5))
    expect(work).toHaveLength(5)
    work.forEach((found, index) => {
      expect(Math.abs(found.startSeconds! - (720 + index * 355))).toBeLessThanOrEqual(4)
      expect(Math.abs(found.seconds - 235)).toBeLessThanOrEqual(6)
      expect(found.averageSpeedMps!).toBeGreaterThan(speedAt(100))
    })
  })

  it('keeps an interval whole across a crossing, and leaves a surge out', () => {
    expect(workOf([[600, 75], [60, 102], [15, 40], [160, 102], [300, 62]])).toHaveLength(1)
    expect(workOf([[600, 75], [12, 120], [600, 75]])).toHaveLength(0)
  })

  it('finds nothing in an easy run', () => {
    expect(splitByPace(runOf([[2400, 75]]), PACE, 89)).toBeNull()
  })
})

describe('the pace that tells work from the rest', () => {
  it('lies between the easy and the hard targets', () => {
    expect(paceFloor(run5x1k, run5x1k.blocks, PACE)).toBe(89)
  })

  it('is not given where work runs into work, or where there is none', () => {
    const progression = findTemplate('run-progression-50') as WorkoutTemplate
    const long = findTemplate('run-long-80') as WorkoutTemplate
    expect(paceFloor(progression, progression.blocks, PACE)).toBeNull()
    expect(paceFloor(long, long.blocks, PACE)).toBeNull()
  })
})

describe('the speed of a run', () => {
  const mean = (values: readonly (number | null)[]) => values.reduce<number>((sum, value) => sum + value!, 0) / values.length

  it('follows the distance where the recorded speed reads low', () => {
    const low = runOf([[1200, 100]], 0.93)
    expect(mean(withTrustedSpeed(low).speed!)).toBeCloseTo(speedAt(100), 2)
  })

  it('is left alone where the two agree, where the distance is broken, and without one', () => {
    for (const streams of [runOf([[600, 100]], 0.99), runOf([[600, 100]], 0.5), { ...runOf([[600, 100]], 0.9), distance: null }]) {
      expect(withTrustedSpeed(streams)).toBe(streams)
    }
  })

  it('works nothing out across a pause', () => {
    const before = runOf([[600, 100]], 0.93)
    const paused: ActivityStreams = {
      ...before,
      time: before.time.map((at) => (at! < 300 ? at : at! + 600)),
    }
    expect(Math.min(...(withTrustedSpeed(paused).speed as number[]))).toBeGreaterThan(speedAt(99))
  })
})

describe('a run without laps, from intervals.icu to the verdict', () => {
  const runner = {
    ...config,
    profile: {
      ...config.profile,
      sports: [...config.profile.sports.filter((setting) => setting.sport !== 'Run'), { sport: 'Run' as const, threshold: PACE }],
    },
  } as typeof config
  const store: ConfigStore = { load: async () => runner, save: async (next) => next }
  const source = httpSource({ kind: 'apiKey', apiKey: 'unused', athleteId: 'i0' })
  const app = createApiRoutes(async () => ({ source, store }))

  /** The phone's recording: one lap, and a speed that reads seven percent low. */
  const recorded = (legs: readonly Leg[] | null, intervals: readonly unknown[]) => {
    const calls: string[] = []
    const streams = legs === null ? null : runOf(legs, 0.93)
    const answers: Record<string, unknown> = {
      '/activity/i7/intervals': { icu_intervals: intervals },
      '/activity/i7/streams.json': streams
        ? [
            { type: 'time', data: streams.time },
            { type: 'velocity_smooth', data: streams.speed },
            { type: 'distance', data: streams.distance },
          ]
        : undefined,
      '/activity/i7': { id: 'i7', type: 'Run', icu_training_load: 52, moving_time: 2975 },
      '/athlete/i0/events': [],
    }
    vi.stubGlobal('fetch', async (url: string) => {
      const path = new URL(url).pathname.replace('/api/v1', '')
      calls.push(path)
      const body = Object.entries(answers).find(([prefix]) => path.startsWith(prefix))?.[1]
      return new Response(JSON.stringify(body ?? []), { status: body === undefined ? 404 : 200 })
    })
    return calls
  }
  const oneLap = [{ type: 'WORK', moving_time: 2975, average_speed: 3.6, start_time: 0, end_time: 2975 }]
  const card = async () => (await (await app.request('/api/execution/i7?template=run-thr-5x1k')).json()) as Execution
  const held = () =>
    readHeld(source, runner.profile, [{ activityId: 'i7', templateId: 'run-thr-5x1k', date: '2026-12-16' } as never], [])

  afterEach(() => vi.unstubAllGlobals())

  it('finds the five kilometres, even where a sixth was run', async () => {
    for (const count of [5, 6]) {
      recorded(session(count), oneLap)
      const execution = await card()
      expect(execution.steps.map((step) => step.verdict)).toEqual(['on', 'on', 'on', 'on', 'on'])
      expect(execution.inTargetSeconds).toBeGreaterThan(5 * 228)
    }
  })

  it('draws the line where the distance says it was', async () => {
    recorded(session(5), oneLap)
    const middle = (await card()).trace?.points.find((point) => point.seconds === 840)
    expect(middle?.percent).toBe(102)
  })

  it('still names an interval that was not run', async () => {
    recorded(session(3), oneLap)
    expect((await card()).steps.map((step) => step.actualSeconds !== null)).toEqual([true, true, true, false, false])
  })

  it('says it could not compare, rather than that nothing was run, without a pace', async () => {
    recorded(null, oneLap)
    const execution = await card()
    expect(execution.unavailable).not.toBeNull()
    expect(execution.feedback ?? []).toEqual([])
  })

  it('counts for the level, and asks for the streams only when the run came in one piece', async () => {
    const unsplit = recorded(session(5), oneLap)
    expect((await held()).get('i7')?.held).toBe(true)
    expect(unsplit.filter((path) => path.endsWith('streams.json'))).toHaveLength(1)

    const laps = times(5, [[235, 102], [120, 62]]).map(([seconds, percent]) => ({
      type: percent > 90 ? 'WORK' : 'RECOVERY',
      moving_time: seconds,
      average_speed: speedAt(percent),
    }))
    const split = recorded(session(5), laps)
    expect((await held()).get('i7')?.held).toBe(true)
    expect(split.some((path) => path.endsWith('streams.json'))).toBe(false)
  })
})
