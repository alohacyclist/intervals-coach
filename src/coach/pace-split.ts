import type { ActualInterval } from './execution.ts'
import type { ActivityStreams } from './trace.ts'
import type { SportThreshold } from './types.ts'

/**
 * A run recorded without a lap button reaches us as one interval an hour long.
 * intervals.icu finds intervals in power, not in pace, so nothing in that answer
 * says that five kilometres were run hard — and compared as it is, every one of
 * them reads as missed. The pace still shows them.
 */

/** One reported interval this long a share of the whole is the recording, not an interval. */
const WHOLE_RUN_SHARE = 0.8
/** Long enough to calm GPS pace, short enough for the edges of a 400. */
const SMOOTHING_SECONDS = 15
/** A crossing inside an interval, not the recovery after it: the shortest one prescribed is a minute. */
const MAX_DIP_SECONDS = 30
/** Shorter than this is a surge or a GPS jump. */
const MIN_WORK_SECONDS = 30
/** A hole longer than this is a stop, and stays out of the time run. */
const MAX_SAMPLE_GAP = 5

const isNumber = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value)

/** Whether the run came back in one piece: nothing detected, or one interval spanning nearly all of it. */
export const isUnsplit = (intervals: readonly ActualInterval[]): boolean => {
  const total = intervals.reduce((sum, interval) => sum + interval.seconds, 0)
  return total === 0 || Math.max(...intervals.map((interval) => interval.seconds)) >= total * WHOLE_RUN_SHARE
}

type Sample = { readonly time: number; readonly seconds: number; readonly speed: number; readonly heart: number | null }

const samplesOf = (streams: ActivityStreams): readonly Sample[] => {
  const samples: Sample[] = []
  let previous: number | null = null
  streams.time.forEach((time, index) => {
    const speed = streams.speed?.[index]
    if (!isNumber(time) || !isNumber(speed) || (previous !== null && time <= previous)) return
    const gap = previous === null ? 1 : time - previous
    const heart = streams.heartRate?.[index]
    samples.push({
      time,
      seconds: gap > MAX_SAMPLE_GAP ? 1 : gap,
      speed,
      heart: isNumber(heart) && heart > 0 ? heart : null,
    })
    previous = time
  })
  return samples
}

/** Centred, so that an edge halfway between easy and hard lands where the pace changed. */
const smoothed = (samples: readonly Sample[]): readonly number[] => {
  const half = SMOOTHING_SECONDS / 2
  let low = 0
  let high = 0
  let sum = 0
  return samples.map((sample) => {
    while (high < samples.length && samples[high]!.time <= sample.time + half) {
      sum += samples[high]!.speed
      high += 1
    }
    while (samples[low]!.time < sample.time - half) {
      sum -= samples[low]!.speed
      low += 1
    }
    return sum / (high - low)
  })
}

type Stretch = { readonly work: boolean; readonly from: number; readonly to: number }

/** Neighbouring stretches of one kind become one. */
const joined = (stretches: readonly Stretch[]): readonly Stretch[] =>
  stretches.reduce<Stretch[]>((list, stretch) => {
    const last = list[list.length - 1]
    if (last?.work === stretch.work) list[list.length - 1] = { ...last, to: stretch.to }
    else list.push(stretch)
    return list
  }, [])

/**
 * The run cut where its pace crosses `floorPercent` of threshold. Null without a
 * pace to read or without a single stretch above it.
 */
export const splitByPace = (
  streams: ActivityStreams,
  threshold: SportThreshold,
  floorPercent: number,
): readonly ActualInterval[] | null => {
  if (threshold.metric !== 'pace') return null
  const samples = samplesOf(streams)
  if (samples.length === 0) return null
  const floor = (1000 / threshold.thresholdSecPerKm) * (floorPercent / 100)
  const lasting = ({ from, to }: Stretch): number => samples[to]!.time - samples[from]!.time + 1

  const raw = joined(smoothed(samples).map((speed, index) => ({ work: speed >= floor, from: index, to: index })))
  // Dips first: an interval broken by a crossing must not lose its shorter half as a surge.
  const bridged = joined(
    raw.map((stretch, index) =>
      !stretch.work && index > 0 && index < raw.length - 1 && lasting(stretch) <= MAX_DIP_SECONDS
        ? { ...stretch, work: true }
        : stretch,
    ),
  )
  const stretches = joined(
    bridged.map((stretch) => (stretch.work && lasting(stretch) < MIN_WORK_SECONDS ? { ...stretch, work: false } : stretch)),
  )
  if (!stretches.some((stretch) => stretch.work)) return null

  return stretches.map((stretch) => {
    const inside = samples.slice(stretch.from, stretch.to + 1)
    const seconds = inside.reduce((sum, sample) => sum + sample.seconds, 0)
    const beats = inside.flatMap((sample) => (sample.heart === null ? [] : [sample.heart]))
    return {
      kind: stretch.work ? ('work' as const) : ('recovery' as const),
      seconds,
      averageWatts: null,
      averageSpeedMps: inside.reduce((sum, sample) => sum + sample.speed * sample.seconds, 0) / seconds,
      averageHeartrate: beats.length === 0 ? null : beats.reduce((sum, beat) => sum + beat, 0) / beats.length,
      startSeconds: samples[stretch.from]!.time,
      endSeconds: samples[stretch.to]!.time + 1,
    }
  })
}
