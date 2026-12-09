import type { CoachConfig, Intent, DayType, Sport, TrainingState } from './types.ts'
import { diffDays, startOfWeek } from './dates.ts'
import { breakLimit } from './breaks.ts'
import type { Simulation } from './simulation.ts'
import { minDaysSinceHard, blockingHardLoad, legsNote, legsRecovering } from './simulation.ts'
import { t } from './lang.ts'

/** Minimum days between two hard sessions, regardless of sport. */
export const HARD_SPACING_DAYS = 2
/**
 * The smallest load this app itself ever proposes as a hard session. A hard effort
 * below it — fifteen minutes of racing at 30, say — still blocks the next hard day,
 * but it has not earned a whole rest day: the stimulus was real and small. Anything
 * the plan prescribed itself sits at or above this, so its own days are unaffected.
 */
const FULL_HARD_LOAD = 48

/** Beyond this, rest stops being recovery and starts being detraining. */
const MAX_CONSECUTIVE_REST = 2
/** CTL gained per week past which the plan warns, and stops adding length on top. */
export const FAST_RAMP = 6
export type DayDecision = {
  readonly dayType: DayType
  readonly reason: string
  readonly optional: boolean
  /** An easy day the body asked for: tempo there would contradict the reason given for it. */
  readonly easyOnly?: boolean
}

const plan = (dayType: DayType, reason: string): DayDecision => ({ dayType, reason, optional: false })

const backOff = (reason: string): DayDecision => ({ ...plan('EASY', reason), easyOnly: true })

/** How far the plan is willing to follow the athlete down from what they promised. */
const MAX_FREQUENCY_CONCESSION = 2
/**
 * Below this there is no pattern to learn, only an empty window: a new account, a
 * long layoff, a holiday. Conceding there would meet a returning athlete with a
 * lowered plan, which is the opposite of what a return needs — and the layoff and
 * break rules already own that case.
 */
const MIN_SESSIONS_FOR_A_PATTERN = 4

/**
 * The weekly minimum the plan actually works with. Someone who signed up for five
 * sessions and has managed two and a half for a month is not going to be argued
 * into five by a rest day that keeps getting postponed — planning against a number
 * that never happens only produces a fictitious shortfall every week.
 *
 * The concession is capped, and the ceiling the athlete stated is untouched: on a
 * week that does work out, nothing stands in the way of five.
 */
export const effectiveWeeklyMin = (config: CoachConfig, state: TrainingState): number => {
  const { min } = config.profile.weeklySessions
  const managed = Math.round(state.sessionsPerWeekRecent)
  if (state.sessionsPerWeekRecent * 4 < MIN_SESSIONS_FOR_A_PATTERN) return min
  return Math.max(1, Math.min(min, Math.max(managed, min - MAX_FREQUENCY_CONCESSION)))
}

/** Past what the athlete signed up for, but supported by how they have recovered. */
const beyondPlan = (dayType: DayType, reason: string): DayDecision => ({
  dayType,
  reason: t`${reason} Freiwillig, nicht eingeplant.`,
  optional: true,
})

/**
 * Rest days come out of the weekly session budget, not only out of fatigue.
 * An athlete training three times a week rests four days, and the plan has to
 * say so instead of proposing something every single day.
 */
/**
 * The weekly ceiling says how much fits into a week, not that everything past it
 * is forbidden. Applied last, so what the athlete is actually ready for is
 * decided first: once two rest days have passed, the session that breaks the run
 * is whatever the recovery state calls for — often a hard one — offered as a
 * suggestion rather than as plan.
 */
export const applyWeeklyCapacity = (
  decision: DayDecision,
  simulation: Simulation,
  state: TrainingState,
  config: CoachConfig,
): DayDecision => {
  const { max } = config.profile.weeklySessions
  if (simulation.sessionsThisWeek < max) return decision
  if (decision.dayType === 'REST') return decision

  if (decision.optional) return decision
  const restedEnough = simulation.consecutiveRest >= MAX_CONSECUTIVE_REST
  if (!restedEnough || state.readiness.score === 'red') {
    return plan(
      'REST',
      t`Wochenpensum erfüllt (${Math.min(simulation.sessionsThisWeek, max)} von ${max}) — heute ist Pause eingeplant`,
    )
  }

  return {
    ...decision,
    optional: true,
    reason: t`${simulation.consecutiveRest} Ruhetage in Folge, Wochenpensum bereits erfüllt — freiwillig, nicht eingeplant. ${decision.reason}`,
  }
}

const INTENT_TYPE: Readonly<Record<Intent, DayType>> = {
  hard: 'KEY',
  easy: 'EASY',
  rest: 'REST',
}

/**
 * The athlete knows things the model cannot see — how the legs feel, what the
 * week ahead looks like. An explicit wish wins, but the plan says plainly what
 * it would have done and what the wish costs.
 */
export const applyIntent = (
  decision: DayDecision,
  intent: Intent | undefined,
  simulation: Simulation,
  sports: readonly Sport[],
  onBreak: boolean,
): DayDecision => {
  if (intent === undefined) return decision
  const wanted = INTENT_TYPE[intent]
  if (wanted === decision.dayType) return decision

  // Overriding a declared break from the day view would defeat its purpose. The
  // athlete entered it and can end it; that is the deliberate way back.
  if (onBreak && intent === 'hard') {
    return {
      ...decision,
      reason: t`${decision.reason} Solange die Pause eingetragen ist, gibt es keine harte Einheit — beende sie oben, wenn du wieder fit bist.`,
    }
  }

  const spacing = minDaysSinceHard(simulation, sports)
  const warning =
    intent !== 'hard'
      ? ''
      : spacing < HARD_SPACING_DAYS
        ? t` Achtung: erst ${spacing === 0 ? t('heute') : (spacing === 1 ? t('vor 1 Tag') : t`vor ${spacing} Tagen`)} eine harte Einheit — zwei harte Tage hintereinander kosten mehr, als sie bringen.`
        : sports.every((sport) => legsRecovering(simulation, sport))
          ? t` Achtung: ${legsNote(simulation)}.`
          : ''

  return {
    dayType: wanted,
    optional: true,
    reason: t`Von dir gewählt: ${intent === 'hard' ? t('harte Einheit') : intent === 'easy' ? t('lockere Einheit') : t('Pause')}. Der Plan hätte vorgesehen: ${decision.reason}${warning}`,
  }
}

/** Days left in the Monday-based week, including the given day. */
const daysLeftInWeek = (date: string): number => 7 - diffDays(startOfWeek(date), date)

export const decideDay = (
  simulation: Simulation,
  state: TrainingState,
  config: CoachConfig,
  budget: number,
  dayIndex: number,
  date: string,
  sports: readonly Sport[],
): DayDecision => {
  const min = effectiveWeeklyMin(config, state)
  const readinessRed = state.readiness.score === 'red'
  const planned = simulation.sessionsThisWeek

  // A break the athlete declared beats every measurement, because it knows
  // something no measurement does yet.
  const limit = breakLimit(config.breaks, date)
  if (limit) {
    return { dayType: limit.dayType, reason: limit.reason, optional: limit.dayType !== 'REST', easyOnly: true }
  }

  if (readinessRed && dayIndex === 0) {
    return simulation.fitness.tsb < -25
      ? plan('REST', t('Erholungssignale und tiefe Form — heute gar nichts'))
      : plan('RECOVERY', t('Erholungssignale sprechen gegen Belastung'))
  }
  if (simulation.fitness.tsb < -30) {
    return plan('RECOVERY', t('Form deutlich im Minus — nur Regeneration'))
  }
  if (minDaysSinceHard(simulation, sports) < HARD_SPACING_DAYS) {
    const blocking = blockingHardLoad(simulation, sports)
    // A small hard effort still rules out a second hard day, but a rest day would
    // cost more than the effort did.
    if (blocking > 0 && blocking < FULL_HARD_LOAD) {
      return plan(
        'EASY',
        t`Die letzte harte Einheit war kurz (Load ${blocking}) — locker statt Pause`,
      )
    }
    // A hard day is followed by rest. The weekly minimum is reached by spreading
    // the remaining sessions over the remaining days, never by stacking one onto
    // a recovery day — unless the week has run out of room to space them out.
    const needed = min - planned
    const room = daysLeftInWeek(date)
    if (needed < room) {
      return plan(
        'REST',
        planned >= min
          ? t('Mindestpensum erfüllt und keine 48h seit der letzten harten Einheit')
          : needed === 1
            ? t`Pause nach harter Einheit — für die fehlende 1 Einheit bleiben noch ${room - 1} Tage`
            : t`Pause nach harter Einheit — für die fehlenden ${needed} Einheiten bleiben noch ${room - 1} Tage`,
      )
    }
    return plan('EASY', t('Keine 48h seit der letzten harten Einheit, aber die Woche läuft aus — locker statt Pause'))
  }
  // Only a runner gets here: anyone with a second sport takes the quality day there.
  if (sports.every((sport) => legsRecovering(simulation, sport))) {
    return plan('EASY', t`${legsNote(simulation)} — heute locker`)
  }
  if (simulation.hardThisWeek >= budget) {
    const spent = t`Wochenbudget harter Einheiten erreicht (${simulation.hardThisWeek}/${budget})`
    // The budget is a weekly count and knows nothing about recovery. Once the
    // athlete has plainly recovered, another quality session is defensible and
    // should be offered rather than waited out until the calendar rolls over.
    const restedOut =
      simulation.consecutiveRest >= MAX_CONSECUTIVE_REST ||
      minDaysSinceHard(simulation, sports) >= 4
    const fresh = simulation.fitness.tsb > -12 && !readinessRed
    return restedOut && fresh
      ? beyondPlan(
          'KEY',
          t`${spent}, aber nach ${simulation.consecutiveRest} Ruhetagen und mit Form ${simulation.fitness.tsb} ist eine weitere Qualitätseinheit vertretbar.`,
        )
      : plan('EASY', spent)
  }
  if (simulation.fitness.tsb < -18) return backOff(t('Hohe Ermüdung — locker halten'))
  if (readinessRed || (state.readiness.score === 'amber' && dayIndex === 0)) {
    return backOff(t('Erholungswerte unter deiner Baseline'))
  }
  return plan('KEY', t('Erholt und im Wochenbudget — heute darf es wehtun'))
}
