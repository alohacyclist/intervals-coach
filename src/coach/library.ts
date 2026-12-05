import type { Block, IntensityClass, Sport, Step, Stimulus, WorkoutTemplate } from './types.ts'
import { BIKE } from './library-bike.ts'
import { RUN } from './library-run.ts'
import { SWIM } from './library-swim.ts'
import { BENCHMARKS } from './library-benchmarks.ts'

export const LIBRARY: readonly WorkoutTemplate[] = [...BIKE, ...RUN, ...SWIM, ...BENCHMARKS]

export const templatesFor = (sport: Sport): readonly WorkoutTemplate[] =>
  LIBRARY.filter((template) => template.sport === sport)

export const findTemplate = (id: string): WorkoutTemplate | undefined =>
  LIBRARY.find((template) => template.id === id)

/** The sustained maximal effort that settles a sport's threshold, where one exists. */
export const thresholdTestFor = (sport: Sport): WorkoutTemplate | undefined =>
  LIBRARY.find(
    (template) =>
      template.benchmark === true && template.sport === sport && template.measures === 'threshold',
  )

const CLASS_BY_STIMULUS: Readonly<Record<Stimulus, IntensityClass>> = {
  VO2: 'hard',
  THRESHOLD: 'hard',
  SWEETSPOT: 'hard',
  TEMPO: 'moderate',
  NEURO: 'moderate',
  LONG: 'moderate',
  ENDURANCE: 'easy',
  RECOVERY: 'easy',
}

export const intensityClass = (stimulus: Stimulus): IntensityClass => CLASS_BY_STIMULUS[stimulus]

/**
 * Which sport carries which stimulus by default. Running is the more specific
 * and more central VO2max stimulus; threshold work is safer and better
 * controlled on the trainer. This is a preference the scoring leans on, never a
 * rule — an athlete who did VO2max on the bike simply moves the rotation on.
 */
const PREFERRED_SPORTS: Partial<Record<Stimulus, readonly Sport[]>> = {
  VO2: ['Run'],
  THRESHOLD: ['Ride', 'Swim'],
  SWEETSPOT: ['Ride'],
  LONG: ['Run', 'Ride'],
  NEURO: ['Swim'],
}

export const isPreferredSport = (stimulus: Stimulus, sport: Sport): boolean =>
  PREFERRED_SPORTS[stimulus]?.includes(sport) ?? false

export const flattenBlocks = (blocks: readonly Block[]): readonly Step[] =>
  blocks.flatMap((block) =>
    block.kind === 'step'
      ? [block]
      : Array.from({ length: block.times }, () => block.steps).flat(),
  )
