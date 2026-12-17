import type { ActivityStreams } from './trace.ts'

/**
 * Two streams say how fast a run was: the recorded speed, and the distance over
 * time. On a watch they agree within a percent or two. The Strava app on a phone
 * writes a speed that reads seven percent low, while its distance matches the
 * GPS track — and a kilometre run at threshold is then drawn as a tempo one.
 * Where the two part, the distance is right: it is what the pace of the whole
 * run is worked out from.
 */

/** Further apart than this, the recorded speed is not the pace that was run. */
const MAX_DISAGREEMENT = 0.03
/** Further apart than this, the distance itself is broken: a lost signal, a ride home left running. */
const IMPLAUSIBLE = 0.25
/** A hole longer than this is a stop; nothing is worked out across it. */
const MAX_SAMPLE_GAP = 5
/** Samples either side: one second of GPS distance is mostly noise. */
const HALF_WINDOW = 2

const isNumber = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value)

/** The streams with a speed that agrees with the distance covered; unchanged where it already does. */
export const withTrustedSpeed = (streams: ActivityStreams): ActivityStreams => {
  const { time, speed, distance } = streams
  if (!speed || !distance) return streams

  /** Whether the recording ran on from the sample before this one. */
  const runsOn = time.map((at, index) => {
    const before = time[index - 1]
    return (
      isNumber(at) && isNumber(before) && at > before && at - before <= MAX_SAMPLE_GAP &&
      isNumber(distance[index]) && isNumber(distance[index - 1])
    )
  })
  let covered = 0
  let recorded = 0
  runsOn.forEach((on, index) => {
    const pace = speed[index]
    if (!on || !isNumber(pace)) return
    covered += distance[index]! - distance[index - 1]!
    recorded += pace * (time[index]! - time[index - 1]!)
  })
  if (covered <= 0 || recorded <= 0) return streams
  const apart = Math.abs(covered / recorded - 1)
  if (apart <= MAX_DISAGREEMENT || apart > IMPLAUSIBLE) return streams

  return {
    ...streams,
    speed: speed.map((value, index) => {
      if (!isNumber(value)) return value
      let from = index
      let to = index
      while (from > index - HALF_WINDOW && runsOn[from]) from -= 1
      while (to < index + HALF_WINDOW && runsOn[to + 1]) to += 1
      return to === from ? value : Math.max(0, (distance[to]! - distance[from]!) / (time[to]! - time[from]!))
    }),
  }
}
