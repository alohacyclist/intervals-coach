import type { DayProposal, Fitness, Phase, PowerBest, PowerNeed, SportThreshold, TestOutcome, WorkoutTemplate } from './types.ts'
import type { ActivityStreams } from './trace.ts'
import type { Completion } from './progression.ts'
import type { ThresholdTest } from './threshold-test.ts'
import { FRESH_DAYS } from './power-profile.ts'
import { diffDays } from './dates.ts'
import { percentages } from './format.ts'
import { LIBRARY, findTemplate, thresholdTestFor } from './library.ts'
import { spoilsTest } from './threshold-test.ts'
import { bestPower } from './test-result.ts'
import { t } from './lang.ts'

/**
 * The one all-out effort the power profile is missing, on a quality day.
 *
 * Critical power and W′ are only as good as the efforts they are read from, and
 * training as prescribed never produces a maximal three or twelve minutes. So
 * the plan asks for exactly the duration the profile names — never for a whole
 * series, and not at all while the profile is well supported.
 */

/** Two weeks between a maximal test and the next of these: a profile is not worth every quality day. */
const CP_TEST_SPACING_DAYS = 14

const FTP_TEST_SECONDS = 20 * 60

/** The all-out part of each test, in seconds. */
const ALL_OUT_SECONDS: Readonly<Record<string, number>> = {
  'test-bike-cp3': 180,
  'test-bike-cp5': 300,
  'test-bike-cp8': 480,
  'test-bike-cp12': 720,
}

export const allOutSeconds = (template: WorkoutTemplate): number | null =>
  template.measures === 'criticalPower' ? (ALL_OUT_SECONDS[template.id] ?? null) : null

/** Twenty minutes are the FTP test: ridden once, it answers both questions. */
export const cpTestFor = (seconds: number): WorkoutTemplate | undefined =>
  seconds === FTP_TEST_SECONDS
    ? thresholdTestFor('Ride')
    : LIBRARY.find((template) => allOutSeconds(template) === seconds)

const reasonFor = ({ reason, seconds, watts }: PowerNeed): string => {
  const minutes = seconds / 60
  // The FTP test carries its own number to aim at; a second one beside it would only confuse.
  const aim = watts === null || seconds === FTP_TEST_SECONDS ? '' : t` Richtwert: rund ${watts} W.`
  switch (reason) {
    case 'short':
    case 'long':
      return t`CP-Test: In deinem Leistungsprofil fehlen ${minutes} min, die wirklich voll gefahren sind. Damit lassen sich Critical Power und W′ berechnen.${aim}`
    case 'refresh':
      return t`CP-Test: Dein Bestwert über ${minutes} min ist älter als sechs Wochen, und dein Leistungsprofil hängt daran.${aim}`
    case 'confirm':
      return t`CP-Test: Eine dritte Belastung zeigt, ob dein Leistungsprofil stimmt.${aim}`
  }
}

/** Under the same conditions as a threshold test, and only where the profile asks for an effort. */
export const cpTestDue = (
  need: PowerNeed | null,
  completions: readonly Completion[],
  today: string,
  fitness: Fitness,
  phase: Phase,
  returning: boolean,
  budgetMinutes: number,
  daysSinceAnySession: number,
  daysSinceTest: number,
): ThresholdTest | null => {
  if (need === null || daysSinceTest < CP_TEST_SPACING_DAYS) return null
  const template = cpTestFor(need.seconds)
  if (!template || spoilsTest(template, fitness, phase, returning, budgetMinutes, daysSinceAnySession)) return null
  // Tested lately and still asked for: the day was not good enough. Asking again at once would not make it better.
  const tested = completions.some(
    (completion) => completion.templateId === template.id && diffDays(completion.date, today) <= FRESH_DAYS,
  )
  return tested ? null : { sport: 'Ride', templateId: template.id, reason: reasonFor(need) }
}

/** The watts from which the all-out part counts as ridden: the lower end of its range. */
const heldFrom = (template: WorkoutTemplate, ftp: number): number => {
  const lower = template.blocks.flatMap((block) => (block.kind === 'step' ? percentages(block.target).slice(0, 1) : []))
  // Around the effort everything is easy, so the hardest step is the effort itself.
  return (Math.max(...lower) / 100) * ftp
}

/**
 * The CP tests among the completions, known by the power itself. Three minutes
 * all out are too short to show as time in zone, so the usual recognition misses
 * them — and the hard day they were. Held, they count as one.
 */
export const withCpTests = (
  completions: readonly Completion[],
  proposals: readonly DayProposal[],
  bests: readonly PowerBest[],
  ftp: number | null,
): readonly Completion[] => {
  if (ftp === null || bests.length === 0) return completions
  const reached = (template: WorkoutTemplate, of: (best: PowerBest) => boolean): PowerBest | undefined =>
    bests.find((best) => of(best) && best.seconds === allOutSeconds(template) && best.watts >= heldFrom(template, ftp))
  const marked = completions.map((completion) => {
    const template = findTemplate(completion.templateId)
    return template?.measures === 'criticalPower' && reached(template, (best) => best.activityId === completion.activityId)
      ? { ...completion, held: true }
      : completion
  })
  const found = proposals.flatMap(({ date, templateIds }) =>
    templateIds.flatMap((id): readonly Completion[] => {
      const template = findTemplate(id)
      const best = template?.measures === 'criticalPower' ? reached(template, (entry) => entry.date === date) : undefined
      return best
        ? [{ templateId: id, date, compliance: null, activityId: best.activityId, variant: 'full', evidence: 'exact', held: true }]
        : []
    }),
  )
  return [...marked, ...found.filter((entry) => !marked.some((known) => known.activityId === entry.activityId))]
}

/** Said under the finished test. It moves no target, so there is nothing to adopt. */
export const cpTestOutcome = (
  template: WorkoutTemplate,
  threshold: SportThreshold,
  streams: ActivityStreams | null,
): TestOutcome | null => {
  const seconds = allOutSeconds(template)
  if (seconds === null || threshold.metric !== 'power' || streams === null) return null
  const watts = bestPower(streams, seconds)
  if (watts === null) return null
  const minutes = seconds / 60
  return {
    sport: template.sport,
    metric: 'power',
    configured: threshold.ftp,
    measured: null,
    adoptable: false,
    message:
      watts >= heldFrom(template, threshold.ftp)
        ? t`${minutes} min im Schnitt ${Math.round(watts)} W. Der Wert steht jetzt in deinem Leistungsprofil unter „Verlauf“. Deine FTP bleibt, wie sie ist.`
        : t`${minutes} min im Schnitt ${Math.round(watts)} W. Voll gefahren wäre mehr zu erwarten; dein Leistungsprofil rechnet nur mit Belastungen, die dazu passen.`,
  }
}
