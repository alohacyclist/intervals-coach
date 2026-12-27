import type { Fitness, Phase, Sport, WorkoutTemplate } from './types.ts'
import type { Completion } from './progression.ts'
import { diffDays } from './dates.ts'
import { findTemplate, thresholdTestFor } from './library.ts'
import { t } from './lang.ts'

/**
 * When to measure a threshold instead of estimating it.
 *
 * Every estimate is bounded by what the athlete has attempted. Interval work
 * proves a floor and never a ceiling, so an athlete who trains well but never
 * tests watches their estimated threshold drift downwards — and the plan then
 * prescribes targets that are too easy, which makes the next estimate lower
 * still. The way out is a measurement, and it is scheduled by the plan rather
 * than left to the athlete, who has every reason to keep putting it off.
 */

export const TEST_INTERVAL_WEEKS = 10
const TEST_INTERVAL_DAYS = TEST_INTERVAL_WEEKS * 7

/**
 * One maximal test in seven days at most, whatever the sport and wherever the
 * calendar week ends: the second would measure the first.
 */
export const TEST_SPACING_DAYS = 7

/** A maximal effort on tired legs measures the fatigue, not the threshold. */
const MIN_TSB = -15
/** Matching the engine: after this long away, the first session back is not a test. */
const LAYOFF_DAYS = 10

export type ThresholdTest = {
  readonly sport: Sport
  readonly templateId: string
  readonly reason: string
}

const daysSinceLast = (
  completions: readonly Completion[],
  templateId: string,
  today: string,
): number | null => {
  const ages = completions
    .filter((completion) => completion.templateId === templateId)
    .map((completion) => diffDays(completion.date, today))
    .sort((left, right) => left - right)
  return ages[0] ?? null
}

/** Every maximal test, whatever it measures: the legs pay the same for all of them. */
export const isMaximalTest = (templateId: string): boolean => findTemplate(templateId)?.measures !== undefined

/** Days since the last maximal test in any sport before today; infinite when there was none. */
export const daysSinceAnyTest = (completions: readonly Completion[], today: string): number => {
  const ages = completions
    .filter((completion) => isMaximalTest(completion.templateId))
    .map((completion) => diffDays(completion.date, today))
    .filter((age) => age > 0)
  return ages.length === 0 ? Number.POSITIVE_INFINITY : Math.min(...ages)
}

/**
 * Everything that would spoil a measurement: a taper belongs to the race, a
 * recovery week to recovering, the days after a break to coming back, and deep
 * fatigue to anything but this.
 */
export const spoilsTest = (
  template: WorkoutTemplate,
  fitness: Fitness,
  phase: Phase,
  returning: boolean,
  budgetMinutes: number,
  daysSinceAnySession: number,
): boolean =>
  phase === 'TAPER' ||
  phase === 'RECOVERY' ||
  returning ||
  fitness.tsb < MIN_TSB ||
  // The plan promises never to exceed the stated time budget, and a test is no
  // reason to break that promise behind the athlete's back.
  template.minutes > budgetMinutes ||
  // Straight off a long layoff the number would say more about the layoff.
  daysSinceAnySession >= LAYOFF_DAYS

/** Whether today should measure this sport's threshold. */
export const thresholdTestDue = (
  sport: Sport,
  completions: readonly Completion[],
  today: string,
  fitness: Fitness,
  phase: Phase,
  returning: boolean,
  budgetMinutes: number,
  daysSinceAnySession: number,
  /** Days since the threshold was measured without a test, by a race; null when it never was. */
  measuredDaysAgo: number | null = null,
): ThresholdTest | null => {
  const template = thresholdTestFor(sport)
  if (!template || spoilsTest(template, fitness, phase, returning, budgetMinutes, daysSinceAnySession)) return null

  const tested = daysSinceLast(completions, template.id, today)
  const since = tested === null ? measuredDaysAgo : measuredDaysAgo === null ? tested : Math.min(tested, measuredDaysAgo)
  if (since === null) {
    return {
      sport,
      templateId: template.id,
      reason:
        t('Standortbestimmung: deine Schwelle ist bisher nie gemessen worden. Aus Intervallen lässt sie sich nur nach unten begrenzen, nie nach oben — alle Vorgaben hängen aber daran.'),
    }
  }
  if (since >= TEST_INTERVAL_DAYS) {
    return {
      sport,
      templateId: template.id,
      reason: t`Standortbestimmung: die letzte liegt ${Math.round(since / 7)} Wochen zurück. Zeit, den Wert wieder zu belegen statt ihn fortzuschreiben.`,
    }
  }
  return null
}
