import type { PowerBest, PowerNeed, PowerProfile, PowerProfilePoint } from './types.ts'
import { addDays, diffDays } from './dates.ts'

/**
 * What the best efforts of the last weeks say about the rider: critical power
 * (CP) and the work that can be done above it (W′).
 *
 * The two come from a straight line, watts = CP + W′ ÷ seconds, and any two
 * bests give one. That is the trap: a best is only what was ridden, not what
 * could have been, and a line through an effort that was not all out is precise
 * and wrong. So the efforts are checked before a number is read off them — the
 * line has to lie on top of every other best, and leave a W′ a human can have.
 * Where they fail, the card names the effort that is missing instead.
 */

/** Long enough to hold a hard short and a hard long effort, short enough to describe one shape. */
export const PROFILE_DAYS = 90
/** An older effort may no longer be what the rider can do today. */
export const FRESH_DAYS = 42

/** Shown for the picture, but outside what the line describes: a sprint is not limited by W′. */
const SPRINTS = [5, 60] as const
/** Where the line holds: from about three to about twenty minutes. */
const ANCHORS = [180, 300, 480, 720, 1200] as const
const SHORT = [180, 300] as const
const LONG = [720, 1200] as const
export const PROFILE_SECONDS: readonly number[] = [...SPRINTS, ...ANCHORS]

/** A best this far above the line proves the line too low: one of its two efforts was not all out. */
const ABOVE_TOLERANCE = 0.02
/** A best this close below the line was all out too, and supports it. */
const BELOW_TOLERANCE = 0.03
/** W′ per kilogram outside this is not physiology but an effort that was not maximal. */
const MIN_W_PRIME_PER_KG = 100
const MAX_W_PRIME_PER_KG = 500
/** How far one effort may be off, from the meter and from the day. The bands follow from it. */
const EFFORT_ERROR = 0.02
/** Two efforts always lie on their line. Only a third, from another ride, can contradict it. */
const SOLID_RIDES = 3
/** No rider holds more for five seconds; beyond it the meter spoke. */
const MAX_WATTS = 2500

type Line = { readonly cp: number; readonly wPrime: number }

const wattsAt = (line: Line, seconds: number): number => line.cp + line.wPrime / seconds

const lineThrough = (short: PowerBest, long: PowerBest): Line => {
  const cp = (long.watts * long.seconds - short.watts * short.seconds) / (long.seconds - short.seconds)
  return { cp, wPrime: (short.watts - cp) * short.seconds }
}

type Fit = Line & {
  readonly cpError: number
  readonly wPrimeError: number
}

/** Least squares of watts over 1 ÷ seconds; the errors follow from how far each effort may be off. */
const fitThrough = (efforts: readonly PowerBest[]): Fit => {
  const count = efforts.length
  const meanX = efforts.reduce((sum, effort) => sum + 1 / effort.seconds, 0) / count
  const meanWatts = efforts.reduce((sum, effort) => sum + effort.watts, 0) / count
  const spread = efforts.reduce((sum, effort) => sum + (1 / effort.seconds - meanX) ** 2, 0)
  const wPrime =
    efforts.reduce((sum, effort) => sum + (1 / effort.seconds - meanX) * (effort.watts - meanWatts), 0) / spread
  const error = meanWatts * EFFORT_ERROR
  return {
    cp: meanWatts - wPrime * meanX,
    wPrime,
    cpError: error * Math.sqrt(1 / count + meanX ** 2 / spread),
    wPrimeError: error / Math.sqrt(spread),
  }
}

type Candidate = { readonly short: PowerBest; readonly long: PowerBest; readonly line: Line; readonly efforts: readonly PowerBest[] }

/** Keeps the first of every group, in the order given. */
const firstOf = <T,>(items: readonly T[], keyOf: (item: T) => unknown): readonly T[] =>
  items.filter((item, index) => items.findIndex((other) => keyOf(other) === keyOf(item)) === index)

/**
 * The two efforts and whatever else confirms them: one best per further ride and
 * duration. Another go at the same duration cannot show the line to be wrong.
 * Several durations of one ride are the same effort seen through different
 * windows — the best twelve minutes of a twenty minute test confirm nothing.
 */
const supported = (short: PowerBest, long: PowerBest, bests: readonly PowerBest[]): Candidate => {
  const line = lineThrough(short, long)
  const shareOf = (best: PowerBest): number => best.watts / wattsAt(line, best.seconds)
  const others = bests
    .filter((best) => best.activityId !== short.activityId && best.activityId !== long.activityId)
    .filter((best) => best.seconds !== short.seconds && best.seconds !== long.seconds)
    .filter((best) => shareOf(best) >= 1 - BELOW_TOLERANCE)
    .sort((left, right) => shareOf(right) - shareOf(left))
  const perRide = firstOf(others, (best) => best.activityId)
  return { short, long, line, efforts: [short, long, ...firstOf(perRide, (best) => best.seconds)] }
}

const onTop = ({ line }: Candidate, bests: readonly PowerBest[]): boolean =>
  bests.every((best) => best.watts <= wattsAt(line, best.seconds) * (1 + ABOVE_TOLERANCE))

const older = (left: PowerBest, right: PowerBest): PowerBest => (left.date <= right.date ? left : right)

const ridesOf = (efforts: readonly PowerBest[]): number => new Set(efforts.map((effort) => effort.activityId)).size

/** Where another all-out effort says the most: first the middle, the only place a wrong line shows. */
const CONFIRM_ORDER = [480, 300, 720, 180, 1200] as const

const confirming = (candidate: Candidate, line: Line): PowerNeed => {
  const known = new Set(candidate.efforts.map((effort) => effort.seconds))
  const seconds = CONFIRM_ORDER.find((duration) => !known.has(duration)) ?? CONFIRM_ORDER[0]
  return { reason: 'confirm', seconds, watts: Math.round(wattsAt(line, seconds)) }
}

/** The strongest of these, the later one where two are equal; null for none. */
const strongest = (bests: readonly PowerBest[]): PowerBest | null =>
  [...bests].sort((left, right) => right.watts - left.watts || right.date.localeCompare(left.date))[0] ?? null

/** Every ride's bests, in any order; whatever is not one of the profile's durations is left out. */
export const powerProfile = (bests: readonly PowerBest[], weightKg: number, today: string): PowerProfile | null => {
  const from = addDays(today, -PROFILE_DAYS)
  const known = bests
    .filter((best) => best.watts > 0 && best.watts <= MAX_WATTS)
    .filter((best) => best.date >= from && best.date <= today)
  const at = (seconds: number): readonly PowerBest[] => known.filter((best) => best.seconds === seconds)
  const usable = PROFILE_SECONDS.flatMap((seconds) => strongest(at(seconds)) ?? [])
  if (usable.length === 0) return null

  const isAnchor = (best: PowerBest): boolean => (ANCHORS as readonly number[]).includes(best.seconds)
  const isFresh = (best: PowerBest): boolean => diffDays(best.date, today) <= FRESH_DAYS
  const anchors = usable.filter(isAnchor)
  // A recent effort as good as the old record, within what one effort may be off, says the same about today.
  const current = (record: PowerBest): PowerBest => {
    const recent = isFresh(record) ? record : strongest(at(record.seconds).filter(isFresh))
    return recent !== null && recent.watts >= record.watts * (1 - EFFORT_ERROR) ? recent : record
  }
  const points = (line: Line | null): readonly PowerProfilePoint[] =>
    usable.map((best) => {
      const expected = line !== null && isAnchor(best) ? Math.round(wattsAt(line, best.seconds)) : null
      return {
        ...best,
        watts: Math.round(best.watts),
        expected,
        fresh: isFresh(best),
        below: expected !== null && best.watts < expected * (1 - BELOW_TOLERANCE),
      }
    })
  const without = (reason: 'short' | 'long'): PowerProfile => ({
    points: points(null),
    model: null,
    need: { reason, seconds: reason === 'short' ? 180 : 720, watts: null },
  })

  const shorts = anchors.filter((best) => (SHORT as readonly number[]).includes(best.seconds))
  const longs = anchors.filter((best) => (LONG as readonly number[]).includes(best.seconds))
  if (longs.length === 0) return without('long')
  if (shorts.length === 0) return without('short')

  const candidates = shorts
    .flatMap((short) => longs.map((long) => supported(current(short), current(long), known.filter(isAnchor))))
    .filter((candidate) => onTop(candidate, anchors))
  const perKg = ({ line }: Candidate): number => line.wPrime / weightKg
  const [chosen] = candidates
    .filter((candidate) => perKg(candidate) >= MIN_W_PRIME_PER_KG && perKg(candidate) <= MAX_W_PRIME_PER_KG)
    .sort(
      (left, right) =>
        // Two recent efforts say more about today than an old one lying further apart.
        Number([right.short, right.long].every(isFresh)) - Number([left.short, left.long].every(isFresh)) ||
        ridesOf(right.efforts) - ridesOf(left.efforts) ||
        right.long.seconds / right.short.seconds - left.long.seconds / left.short.seconds,
    )
  if (!chosen) {
    // Hardly more for three minutes than for twenty: the short one was held back. The other way round, the long one.
    const tooSteep = candidates.length > 0 && candidates.every((candidate) => perKg(candidate) > MAX_W_PRIME_PER_KG)
    return without(tooSteep ? 'long' : 'short')
  }

  const fit = fitThrough(chosen.efforts)
  const stale = [chosen.short, chosen.long].filter((best) => !isFresh(best))
  const solid = stale.length === 0 && ridesOf(chosen.efforts) >= SOLID_RIDES
  const oldest = stale.length > 0 ? stale.reduce(older) : null
  return {
    points: points(fit),
    model: {
      cp: Math.round(fit.cp),
      cpError: Math.round(fit.cpError),
      wPrimeKj: Math.round(fit.wPrime / 100) / 10,
      wPrimeErrorKj: Math.round(fit.wPrimeError / 100) / 10,
      rides: ridesOf(chosen.efforts),
      solid,
    },
    need: solid
      ? null
      : oldest !== null
        ? { reason: 'refresh', seconds: oldest.seconds, watts: Math.round(wattsAt(fit, oldest.seconds)) }
        : confirming(chosen, fit),
  }
}
