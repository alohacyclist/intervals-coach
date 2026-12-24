import { describe, expect, it } from 'vitest'
import { buildRoute } from '../src/coach/route.ts'
import { routeRuns } from '../src/ui/components/RouteShape.tsx'
import type { ExecutionTrace } from '../src/coach/types.ts'

/** A square of about a kilometre, one sample every second, walked corner to corner. */
const square = (): { readonly time: number[]; readonly position: [number, number][] } => {
  const corners: [number, number][] = [
    [50, 8],
    [50.009, 8],
    [50.009, 8.014],
    [50, 8.014],
    [50, 8],
  ]
  const time: number[] = []
  const position: [number, number][] = []
  corners.slice(1).forEach((to, leg) => {
    const from = corners[leg]!
    for (let step = 0; step < 100; step += 1) {
      time.push(leg * 100 + step)
      position.push([from[0] + ((to[0] - from[0]) * step) / 100, from[1] + ((to[1] - from[1]) * step) / 100])
    }
  })
  return { time, position }
}

const streams = (position: readonly (readonly [number, number] | null)[] | null, time: readonly number[]) => ({
  time,
  watts: null,
  speed: null,
  heartRate: null,
  position,
})

describe('the route as a shape', () => {
  it('gives one point per slot of the trace, in a box whose longer side is 1000', () => {
    const { time, position } = square()
    const route = buildRoute(streams(position, time), 5, 80)!
    expect(route.points).toHaveLength(80)
    expect(Math.max(route.width, route.height)).toBe(1000)
    // A kilometre each way on the ground: the box is square although the degrees are not.
    expect(Math.abs(route.width - route.height)).toBeLessThan(15)
  })

  it('carries no coordinate: every point lies inside the box', () => {
    const { time, position } = square()
    const route = buildRoute(streams(position, time), 5, 80)!
    for (const point of route.points) {
      expect(point![0]).toBeGreaterThanOrEqual(0)
      expect(point![0]).toBeLessThanOrEqual(route.width)
      expect(point![1]).toBeGreaterThanOrEqual(0)
      expect(point![1]).toBeLessThanOrEqual(route.height)
    }
    // North is up: the start in the south-west corner is drawn bottom left.
    expect(route.points[0]![0]).toBeLessThan(20)
    expect(route.points[0]![1]).toBeGreaterThan(route.height - 40)
  })

  it('leaves a slot without a position empty rather than guessing', () => {
    const { time, position } = square()
    const holed = position.map((point, index) => (index >= 100 && index < 150 ? null : point))
    const route = buildRoute(streams(holed, time), 5, 80)!
    expect(route.points[25]).toBeNull()
    expect(route.points[35]).not.toBeNull()
  })

  it('is nothing without GPS, and nothing for a session that stayed in one place', () => {
    const { time } = square()
    expect(buildRoute(streams(null, time), 5, 80)).toBeNull()
    expect(buildRoute({ time, watts: null, speed: null, heartRate: null }, 5, 80)).toBeNull()
    const still = time.map((_, index) => [50 + (index % 3) * 0.00001, 8] as const)
    expect(buildRoute(streams(still, time), 5, 80)).toBeNull()
  })
})

describe('the route drawn', () => {
  const trace = (percents: readonly (number | null)[]): ExecutionTrace => ({
    seconds: percents.length * 5,
    step: 5,
    smoothing: 10,
    points: percents.map((percent, index) => ({ seconds: index * 5, value: percent, percent, heartRate: null })),
  })
  const points = (count: number) => Array.from({ length: count }, (_, index) => [index * 10, 0] as const)

  it('splits the line where easy turns hard, the two meeting in one point', () => {
    const runs = routeRuns({ width: 1000, height: 1, points: points(6) }, trace([60, 60, 60, 105, 105, 60]))
    expect(runs.map((run) => run.hard)).toEqual([false, true, false])
    expect(runs[1]!.points[0]).toEqual(runs[0]!.points[runs[0]!.points.length - 1])
  })

  it('breaks the line at a gap in the recording', () => {
    const gapped = points(6).map((point, index) => (index === 2 ? null : point))
    const runs = routeRuns({ width: 1000, height: 1, points: gapped }, trace([60, 60, 60, 60, 60, 60]))
    expect(runs).toHaveLength(2)
  })
})
