import type { Block, IntensityClass, Sport, Step, Stimulus, WorkoutTemplate } from './types.ts'
import { BIKE } from './library-bike.ts'
import { RUN } from './library-run.ts'
import { SWIM } from './library-swim.ts'
import { TESTS } from './library-benchmarks.ts'
import { LANGS, inLang, perLang } from './lang.ts'

export const LIBRARY: readonly WorkoutTemplate[] = perLang(() => [...BIKE, ...RUN, ...SWIM, ...TESTS])

export const templatesFor = (sport: Sport): readonly WorkoutTemplate[] =>
  LIBRARY.filter((template) => template.sport === sport)

export const findTemplate = (id: string): WorkoutTemplate | undefined =>
  LIBRARY.find((template) => template.id === id)

/**
 * The names a session goes by, one per language. What is on the calendar, the watch
 * and in old activities carries the name of the language it was sent in, so whoever
 * recognises a session by its name has to know all of them.
 */
export const namesOf = (id: string): readonly string[] => [
  ...new Set(LANGS.flatMap((language) => inLang(language, () => findTemplate(id)?.name ?? []))),
]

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
