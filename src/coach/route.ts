import type { ExecutionRoute } from './types.ts'
import type { ActivityStreams } from './trace.ts'

/**
 * The route of a session as a shape. The positions are averaged into the slots the
 * trace is drawn in and projected into a box of their own, so what leaves the server
 * is a drawing: no latitude, no longitude, nothing that says where it lies.
 */

const BOX = 1000
const METRES_PER_DEGREE = 111_320
/** Below this a "route" is a trainer with a GPS fix, or a watch left on the table. */
const MIN_SPAN_METRES = 150

const isNumber = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value)

export const buildRoute = (streams: ActivityStreams, step: number, slots: number): ExecutionRoute | null => {
  const positions = streams.position
  if (!positions || step <= 0 || slots <= 0) return null

  const north = new Array<number>(slots).fill(0)
  const east = new Array<number>(slots).fill(0)
  const counts = new Array<number>(slots).fill(0)
  streams.time.forEach((time, index) => {
    const position = positions[index]
    if (!isNumber(time) || !position) return
    const slot = Math.floor(time / step)
    if (slot < 0 || slot >= slots) return
    north[slot]! += position[0]
    east[slot]! += position[1]
    counts[slot]! += 1
  })

  const placed = counts.map((count, slot) => (count > 0 ? ([north[slot]! / count, east[slot]! / count] as const) : null))
  const known = placed.filter((point) => point !== null)
  if (known.length < 2) return null

  const south = Math.min(...known.map((point) => point[0]))
  const top = Math.max(...known.map((point) => point[0]))
  const west = Math.min(...known.map((point) => point[1]))
  const right = Math.max(...known.map((point) => point[1]))
  // A degree of longitude shrinks towards the poles; without this a route in the north is drawn too wide.
  const squeeze = Math.cos((((south + top) / 2) * Math.PI) / 180)
  const spanEast = (right - west) * squeeze
  const spanNorth = top - south
  const span = Math.max(spanEast, spanNorth)
  if (span * METRES_PER_DEGREE < MIN_SPAN_METRES) return null

  const scale = BOX / span
  return {
    width: Math.max(1, Math.round(spanEast * scale)),
    height: Math.max(1, Math.round(spanNorth * scale)),
    points: placed.map((point) =>
      point === null
        ? null
        : ([Math.round((point[1] - west) * squeeze * scale), Math.round((top - point[0]) * scale)] as const),
    ),
  }
}
