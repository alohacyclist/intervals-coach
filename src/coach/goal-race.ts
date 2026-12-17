import type { CoachConfig, DayType, Goal, PlannedSession, Sport, Step, WorkoutTemplate } from './types.ts'
import { addDays, formatClock } from './dates.ts'
import { pacedRaceDay, raceSharpener } from './race-pace.ts'
import { breakLimit } from './breaks.ts'
import { projectedRaceTime } from './forecast.ts'
import { formatDistance } from './format.ts'
import { primaryGoal, tapers } from './phase.ts'
import { buildSession } from './session.ts'
import { t } from './lang.ts'

/**
 * The race days the athlete set as goals: a race time with a date. Every one of
 * them is raced, main goal or side goal, and every one of them shapes the days
 * around it in every sport — the fatigue of a hard ride on Friday is still in the
 * legs at Sunday's 10k.
 */

type Decision = {
  readonly dayType: DayType
  readonly reason: string
  readonly optional: boolean
  readonly easyOnly?: boolean
}

export type GoalRacesAround = {
  /** The race of the day itself. */
  readonly race: Goal | null
  /** Tomorrow's race, when the days before it are kept fresh. */
  readonly raceTomorrow: Goal | null
  /** A race the day after tomorrow, when the days before it are kept fresh. */
  readonly raceInTwoDays: Goal | null
  /** A race three to five days out whose quality day becomes race pace. */
  readonly raceSoon: { readonly goal: Goal; readonly daysOut: number } | null
  /** A race run within its recovery span before this day: the day after it is day one. */
  readonly raceBehind: { readonly goal: Goal; readonly day: number; readonly of: number } | null
}

const NONE: GoalRacesAround = { race: null, raceTomorrow: null, raceInTwoDays: null, raceSoon: null, raceBehind: null }

/** From here on a quality day is race pace only: VO2max would still be in the legs on race day. */
const SHARPEN_DAYS = [3, 4, 5]

const raceOn = (config: CoachConfig, sports: readonly Sport[], date: string): Goal | null => {
  // A race on a declared break is not going to be run, so it shapes nothing.
  if (breakLimit(config.breaks, date) !== null) return null
  const races = config.goals.filter(
    (goal) => goal.kind === 'raceTime' && goal.targetDate === date && sports.includes(goal.sport),
  )
  return races.find((goal) => goal.priority === 'A') ?? races[0] ?? null
}

/**
 * Days after a race on which nothing is hard, in any sport. A race is not one
 * more hard session: it is run to the limit, past where any training session
 * stops, and the muscle damage of a run race outlasts the 72 hours the plan
 * otherwise leaves between hard runs. The usual rule is an easy day for every
 * mile or two raced — six days after a 10k, two weeks after a half — capped
 * there, since past two weeks easy days start to cost fitness. A race on the
 * bike or in the pool costs the legs little beyond its load: two days.
 */
const RUN_RECOVERY_DAYS_PER_KM = 0.6
const MIN_RUN_RECOVERY_DAYS = 3
const MAX_RECOVERY_DAYS = 14
const OTHER_RECOVERY_DAYS = 2
/** Without a distance, a run race is read by its target time at this pace. */
const FALLBACK_SEC_PER_KM = 300

export const recoveryDays = (goal: Goal): number => {
  if (goal.sport !== 'Run') return OTHER_RECOVERY_DAYS
  const km = goal.distanceKm ?? goal.targetValue / FALLBACK_SEC_PER_KM
  return Math.min(MAX_RECOVERY_DAYS, Math.max(MIN_RUN_RECOVERY_DAYS, Math.round(km * RUN_RECOVERY_DAYS_PER_KM)))
}

/** The nearest race behind `date` whose recovery still runs, the longest recovery where two overlap. */
const raceBehindOn = (config: CoachConfig, sports: readonly Sport[], date: string): GoalRacesAround['raceBehind'] =>
  Array.from({ length: MAX_RECOVERY_DAYS }, (_unused, index) => index + 1).reduce<GoalRacesAround['raceBehind']>(
    (found, day) => {
      const goal = raceOn(config, sports, addDays(date, -day))
      if (goal === null) return found
      const of = recoveryDays(goal)
      if (day > of) return found
      return found === null || of - day > found.of - found.day ? { goal, day, of } : found
    },
    null,
  )

export const goalRacesAround = (config: CoachConfig, sports: readonly Sport[], date: string): GoalRacesAround => {
  if (breakLimit(config.breaks, date) !== null) return NONE
  // A race ahead that already has its result is finished: nothing is kept fresh for it.
  const tapered = (goal: Goal | null): Goal | null =>
    goal !== null && tapers(goal) && goal.outcome === undefined ? goal : null
  // A B race on the way to an A goal is run out of training: two easy days, no sharpening.
  const onTheWay = (goal: Goal): boolean => goal.priority === 'B' && primaryGoal(config.goals, date)?.priority === 'A'
  const sharpened = (goal: Goal | null): Goal | null => (goal !== null && !onTheWay(goal) ? goal : null)
  const raceSoon =
    SHARPEN_DAYS.map((daysOut) => ({
      goal: sharpened(tapered(raceOn(config, sports, addDays(date, daysOut)))),
      daysOut,
    })).find(
      (soon): soon is { goal: Goal; daysOut: number } => soon.goal !== null && raceSharpener(soon.goal, config) !== null,
    ) ?? null
  return {
    race: raceOn(config, sports, date),
    raceTomorrow: tapered(raceOn(config, sports, addDays(date, 1))),
    raceInTwoDays: tapered(raceOn(config, sports, addDays(date, 2))),
    raceSoon,
    raceBehind: raceBehindOn(config, sports, date),
  }
}

/**
 * Race day is a quality day whatever the plan had in mind: the race is the
 * session. The day before is easy in every sport, with short openers in the
 * race's own; two days before, no sport gets hard work. Without taper only the
 * race day itself is fixed — the athlete races out of full training. Three to
 * five days before a tapered race, a quality day stays one but is race pace.
 * After a race, taper or not, the days of its recovery are easy in every sport.
 */
export const aroundGoalRace = <D extends Decision>(decision: D, around: GoalRacesAround): D | Decision => {
  const { race, raceTomorrow, raceInTwoDays, raceSoon, raceBehind } = around
  if (race) {
    return {
      dayType: 'KEY',
      optional: false,
      reason: t`${race.label} — Wettkampftag. Heute zählt nur das Rennen.`,
    }
  }
  if (raceTomorrow) {
    return {
      dayType: 'EASY',
      optional: false,
      easyOnly: true,
      reason: t`Morgen ${raceTomorrow.label} — heute locker mit kurzen Steigerungen, in keiner Sportart etwas Hartes`,
    }
  }
  if (raceInTwoDays && decision.dayType === 'KEY') {
    return {
      dayType: 'EASY',
      optional: false,
      easyOnly: true,
      reason: t`In zwei Tagen ${raceInTwoDays.label} — ab jetzt keine harte Einheit mehr, auch nicht in der anderen Sportart`,
    }
  }
  if (raceBehind) {
    const { goal, day, of } = raceBehind
    if (decision.dayType === 'REST' || decision.dayType === 'RECOVERY') {
      return { ...decision, reason: t`${decision.reason} · Erholung nach ${goal.label}, Tag ${day} von ${of}` }
    }
    return {
      dayType: 'EASY',
      optional: decision.optional,
      easyOnly: true,
      reason: t`Erholung nach ${goal.label}, Tag ${day} von ${of} — nur locker, in jeder Sportart. Das Rennen steckt länger in den Muskeln, als Puls und HRV zeigen.`,
    }
  }
  if (raceSoon && decision.dayType === 'KEY') {
    return {
      ...decision,
      reason: t`${raceSoon.goal.label} in ${raceSoon.daysOut} Tagen — statt VO2max kurz Renntempo: das Tempo einprägen, ohne müde zu werden`,
    }
  }
  return decision
}

const WARMUP_MINUTES = 15
/** Riegel's 1.06: the share of threshold a race of a given length is held at. */
const RIEGEL_EXPONENT = 0.06 / 1.06

const warmup = (sport: Sport): Step =>
  sport === 'Ride'
    ? { kind: 'step', duration: `${WARMUP_MINUTES}m`, target: 'ramp 50%-75%', label: t('Aufwärmen') }
    : { kind: 'step', duration: `${WARMUP_MINUTES}m`, target: '65-78% Pace', label: t('Aufwärmen') }

const stimulusFor = (raceMinutes: number): WorkoutTemplate['stimulus'] => {
  if (raceMinutes <= 20) return 'VO2'
  if (raceMinutes <= 75) return 'THRESHOLD'
  return 'LONG'
}

export const GOAL_RACE_TEMPLATE_ID = 'goal-race'

/** The race as a session: the time it should take, and the load it will cost. */
export const goalRaceTemplate = (goal: Goal, config: CoachConfig): WorkoutTemplate => {
  const projected = projectedRaceTime(config.profile, goal.sport, goal.distanceKm)
  const raceSeconds = projected ?? goal.currentValue
  const raceMinutes = Math.max(1, Math.round(raceSeconds / 60))
  const intensity = (60 / raceMinutes) ** RIEGEL_EXPONENT
  const load = Math.round((raceMinutes / 60) * 100 * intensity ** 2 + (WARMUP_MINUTES / 60) * 100 * 0.6 ** 2)
  const distance = goal.distanceKm === undefined ? '' : `${formatDistance(goal.sport, goal.distanceKm)} · `
  return {
    id: GOAL_RACE_TEMPLATE_ID,
    sport: goal.sport,
    stimulus: stimulusFor(raceMinutes),
    name: goal.label,
    minutes: WARMUP_MINUTES + raceMinutes,
    load,
    phases: ['BASE', 'BUILD', 'SPECIFIC', 'TAPER', 'RECOVERY'],
    occasion: 'race',
    coachNote: t`${distance}Zielzeit ${formatClock(goal.targetValue)}, aus deiner Form geschätzt ${formatClock(raceSeconds)}. Den Anfang bewusst nicht schneller als die Zielpace angehen.`,
    blocks: [warmup(goal.sport), { kind: 'step', duration: `${raceMinutes}m`, target: t('Rennen') }],
  }
}

export const goalRaceSession = (goal: Goal, config: CoachConfig, date: string): PlannedSession =>
  buildSession(goalRaceTemplate(goal, config), config, t`${goal.label} — Wettkampftag.`, date)

/** A paced run is the warm-up and the race plan; any other race is the race alone. */
export const goalRaceDay = (goal: Goal, config: CoachConfig, date: string): readonly PlannedSession[] =>
  pacedRaceDay(goal, config, date, t`${goal.label} — Wettkampftag.`) ?? [goalRaceSession(goal, config, date)]
