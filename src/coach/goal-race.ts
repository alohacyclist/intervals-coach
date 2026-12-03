import type { CoachConfig, DayType, Goal, PlannedSession, Sport, Step, WorkoutTemplate } from './types.ts'
import { addDays, formatClock } from './dates.ts'
import { pacedRaceDay, raceSharpener } from './race-pace.ts'
import { breakLimit } from './breaks.ts'
import { projectedRaceTime } from './feasibility.ts'
import { formatDistance } from './format.ts'
import { tapers } from './phase.ts'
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
}

const NONE: GoalRacesAround = { race: null, raceTomorrow: null, raceInTwoDays: null, raceSoon: null }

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

export const goalRacesAround = (config: CoachConfig, sports: readonly Sport[], date: string): GoalRacesAround => {
  if (breakLimit(config.breaks, date) !== null) return NONE
  const tapered = (goal: Goal | null): Goal | null => (goal !== null && tapers(goal) ? goal : null)
  const raceSoon =
    SHARPEN_DAYS.map((daysOut) => ({ goal: tapered(raceOn(config, sports, addDays(date, daysOut))), daysOut })).find(
      (soon): soon is { goal: Goal; daysOut: number } => soon.goal !== null && raceSharpener(soon.goal, config) !== null,
    ) ?? null
  return {
    race: raceOn(config, sports, date),
    raceTomorrow: tapered(raceOn(config, sports, addDays(date, 1))),
    raceInTwoDays: tapered(raceOn(config, sports, addDays(date, 2))),
    raceSoon,
  }
}

/**
 * Race day is a quality day whatever the plan had in mind: the race is the
 * session. The day before is easy in every sport, with short openers in the
 * race's own; two days before, no sport gets hard work. Without taper only the
 * race day itself is fixed — the athlete races out of full training. Three to
 * five days before a tapered race, a quality day stays one but is race pace.
 */
export const aroundGoalRace = <D extends Decision>(decision: D, around: GoalRacesAround): D | Decision => {
  const { race, raceTomorrow, raceInTwoDays, raceSoon } = around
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
