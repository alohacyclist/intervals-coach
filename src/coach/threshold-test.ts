import type { Fitness, Goal, Phase, Sport } from './types.ts'
import type { Completion } from './progression.ts'
import { addDays, diffDays } from './dates.ts'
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

/** Every second four-week block. */
export const TEST_INTERVAL_WEEKS = 8
const TEST_INTERVAL_DAYS = TEST_INTERVAL_WEEKS * 7

/**
 * One maximal test in seven days at most, whatever the sport and wherever the
 * calendar week ends: the second would measure the first.
 */
export const TEST_SPACING_DAYS = 7

/** A maximal effort on tired legs measures the fatigue, not the threshold. */
const MIN_TSB = -15
/** Matching the engine: after this long away, the first session back is not a test. */
export const LAYOFF_DAYS = 10

/** An FTP goal is decided by a test, so the week that ends on its date gets one. */
const GOAL_WEEK_DAYS = 7

/** First day of the goal week of an FTP goal in this sport, or null outside of one. */
export const ftpGoalWeekFrom = (goals: readonly Goal[], sport: Sport, today: string): string | null => {
  const dates = goals.flatMap((goal) => {
    if (goal.kind !== 'ftp' || goal.sport !== sport || !goal.targetDate) return []
    const daysOut = diffDays(today, goal.targetDate)
    return daysOut >= 0 && daysOut < GOAL_WEEK_DAYS ? [goal.targetDate] : []
  })
  const nearest = [...dates].sort()[0]
  return nearest === undefined ? null : addDays(nearest, 1 - GOAL_WEEK_DAYS)
}

export type ThresholdTest = {
  readonly sport: Sport
  readonly templateId: string
  readonly reason: string
}

export type TestTiming = {
  /** First day of an open FTP goal week: there the test is the race. */
  readonly goalWeekFrom?: string | null
  /** Shorter in the first week of a block, where waiting means waiting four more weeks. */
  readonly intervalDays?: number
  /** Days since the threshold was measured without a test, by a race; null when it never was. */
  readonly measuredDaysAgo?: number | null
}

export const daysSinceLast = (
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

export const isThresholdTest = (templateId: string): boolean => findTemplate(templateId)?.measures === 'threshold'

/** Days since the last maximal test in any sport before today; infinite when there was none. */
export const daysSinceAnyTest = (completions: readonly Completion[], today: string): number => {
  const ages = completions
    .filter((completion) => isThresholdTest(completion.templateId))
    .map((completion) => diffDays(completion.date, today))
    .filter((age) => age > 0)
  return ages.length === 0 ? Number.POSITIVE_INFINITY : Math.min(...ages)
}

/**
 * Whether today should measure this sport's threshold. Everything that would
 * spoil the measurement rules it out: a taper belongs to the race, a recovery
 * week to recovering, the days after a break to coming back, and deep fatigue
 * to anything but this. The goal week of an FTP goal is the exception to the
 * calendar rules: there the test is the race.
 */
export const thresholdTestDue = (
  sport: Sport,
  completions: readonly Completion[],
  today: string,
  fitness: Fitness,
  phase: Phase,
  returning: boolean,
  budgetMinutes: number,
  daysSinceAnySession: number,
  timing: TestTiming = {},
): ThresholdTest | null => {
  const { goalWeekFrom = null, intervalDays = TEST_INTERVAL_DAYS, measuredDaysAgo = null } = timing
  const template = thresholdTestFor(sport)
  if (!template) return null
  if (goalWeekFrom === null && (phase === 'TAPER' || phase === 'RECOVERY')) return null
  if (returning) return null
  if (fitness.tsb < MIN_TSB) return null
  // The plan promises never to exceed the stated time budget, and a test is no
  // reason to break that promise behind the athlete's back.
  if (template.minutes > budgetMinutes) return null
  // Straight off a long layoff the number would say more about the layoff.
  if (daysSinceAnySession >= LAYOFF_DAYS) return null

  const tested = daysSinceLast(completions, template.id, today)
  if (goalWeekFrom !== null) {
    if (tested !== null && tested <= diffDays(goalWeekFrom, today)) return null
    return {
      sport,
      templateId: template.id,
      reason: t('Zielwoche: Dieser Test zeigt, ob du dein Ziel erreicht hast.'),
    }
  }
  const since = tested === null ? measuredDaysAgo : measuredDaysAgo === null ? tested : Math.min(tested, measuredDaysAgo)
  if (since === null) {
    return {
      sport,
      templateId: template.id,
      reason:
        t('Standortbestimmung: deine Schwelle ist bisher nie gemessen worden. Aus Intervallen lässt sie sich nur nach unten begrenzen, nie nach oben — alle Vorgaben hängen aber daran.'),
    }
  }
  if (since >= intervalDays) {
    return {
      sport,
      templateId: template.id,
      reason: t`Standortbestimmung: die letzte liegt ${Math.round(since / 7)} Wochen zurück. Zeit, den Wert wieder zu belegen statt ihn fortzuschreiben.`,
    }
  }
  return null
}
