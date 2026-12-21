import type { Equipment, StoredRideEstimate } from './types-state.ts'
import type { WorkoutDestination } from './types-plan.ts'

import { perLang, t } from './lang.ts'
export type Sport = 'Ride' | 'Run' | 'Swim'

export const ALL_SPORTS: readonly Sport[] = ['Ride', 'Run', 'Swim'] as const

export const SPORT_LABELS: Readonly<Record<Sport, string>> = perLang(() => ({
  Ride: t('Rad'),
  Run: t('Laufen'),
  Swim: t('Schwimmen'),
}))

/**
 * How a session is said to have been done. A run is not "gefahren", and a text
 * that serves every sport has to ask for the word instead of assuming the bike.
 */
export const SPORT_DONE: Readonly<Record<Sport, string>> = perLang(() => ({
  Ride: t('gefahren'),
  Run: t('gelaufen'),
  Swim: t('geschwommen'),
}))

/**
 * Every sport is steered by a different quantity. Keeping them in one union lets
 * the engine stay sport-agnostic while each sport keeps its own natural metric.
 */
export type SportThreshold =
  | { readonly metric: 'power'; readonly ftp: number }
  | { readonly metric: 'pace'; readonly thresholdSecPerKm: number }
  | { readonly metric: 'swimPace'; readonly cssSecPer100m: number }

export type SportSetting = {
  readonly sport: Sport
  readonly threshold: SportThreshold
}

/** Training phase derived from the distance to a goal date. */
export type Phase = 'BASE' | 'BUILD' | 'SPECIFIC' | 'TAPER' | 'RECOVERY'

/** What a session is meant to develop. */
export type Stimulus =
  | 'VO2'
  | 'THRESHOLD'
  | 'SWEETSPOT'
  | 'TEMPO'
  | 'NEURO'
  | 'ENDURANCE'
  | 'LONG'
  | 'RECOVERY'

/** How a stimulus is named to the athlete; the enum names are for the code only. */
export const STIMULUS_LABELS: Readonly<Record<Stimulus, string>> = perLang(() => ({
  VO2: 'VO2max',
  THRESHOLD: t('Schwelle'),
  SWEETSPOT: 'Sweetspot',
  TEMPO: 'Tempo',
  NEURO: t('Antritte'),
  ENDURANCE: t('Grundlage'),
  LONG: t('Lange Einheit'),
  RECOVERY: t('Regeneration'),
}))

export type IntensityClass = 'hard' | 'moderate' | 'easy'

/**
 * Three honest answers to "how long have you got", because one number is never
 * true: the time that always works, the time that usually works, and the time
 * on a good day. Every session is offered at each of them.
 */
export type SessionMinutes = {
  /** Always doable — the version that keeps a bad week from becoming a lost one. */
  readonly min: number
  /** The usual day, and what the plan shows first. */
  readonly normal: number
  /** When there is room, and the ceiling for what gets picked from the library. */
  readonly max: number
}

/** The configured budgets, and on a day with more time a version past all of them. */
export type SessionTier = keyof SessionMinutes | 'extra'

export const TIER_LABELS: Readonly<Record<SessionTier, string>> = perLang(() => ({
  min: 'knapp',
  normal: 'normal',
  max: t('lang'),
  extra: t('mehr Zeit'),
}))

export type WeeklySessions = {
  readonly min: number
  readonly max: number
}

export type AthleteProfile = {
  /** The sports this athlete trains, in the order they are shown. */
  readonly sports: readonly SportSetting[]
  readonly equipment: Equipment
  readonly weightKg: number
  readonly maxHr: number | null
  readonly lthr: number | null
  /** Sessions per week: `min` is the commitment, `max` the ceiling time allows. */
  readonly weeklySessions: WeeklySessions
  /** Time budget for a single session in minutes. */
  readonly sessionMinutes: SessionMinutes
  /** Hours a week there are for training. Without it the sessions stand in. */
  readonly weeklyHours?: number
}

export type GoalKind = 'ftp' | 'raceTime'

export type Goal = {
  readonly id: string
  readonly sport: Sport
  readonly kind: GoalKind
  readonly label: string
  /** Watts for `ftp`, seconds for `raceTime`. */
  readonly targetValue: number
  /**
   * Watts for `ftp`, seconds for `raceTime`. An FTP goal always carries the
   * profile's FTP; a race time is the athlete's own latest result.
   */
  readonly currentValue: number
  readonly distanceKm?: number
  /** ISO date (YYYY-MM-DD). Absent for open-ended goals. */
  readonly targetDate?: string
  readonly priority: 'A' | 'B'
  /**
   * The best the athlete ever had, in the unit of `currentValue`. What was
   * reached once comes back faster, so the forecast opens up to it.
   */
  readonly formerBest?: { readonly value: number; readonly year: number }
  /**
   * How the goal ended, in the unit of `targetValue`. A goal with an outcome is
   * finished: it no longer steers the plan and stays as a result.
   */
  readonly outcome?: { readonly date: string; readonly value: number }
  /**
   * Whether the days before it are kept fresh. Absent means yes. For a main goal
   * that is the taper week in every sport; for a side goal, which gets no block
   * of its own, the two days before the race stay easy in every sport.
   */
  readonly taper?: boolean
  /** A race goal's target for race day, set right before the start; absent means the goal time. */
  readonly raceDayTargetSec?: number
}

/** Why training is on hold. Each kind recovers differently — see coach/breaks.ts. */
export type BreakKind = 'illness' | 'vaccination' | 'injury' | 'pause'

export const ALL_BREAK_KINDS: readonly BreakKind[] = ['illness', 'vaccination', 'injury', 'pause']

export type ZrlFormat = 'scratch' | 'points' | 'ttt' | 'truth'

export const ZRL_FORMATS: readonly ZrlFormat[] = ['scratch', 'points', 'ttt', 'truth']

export const ZRL_FORMAT_LABELS: Readonly<Record<ZrlFormat, string>> = perLang(() => ({
  scratch: 'Scratch',
  points: t('Punkterennen'),
  ttt: t('Mannschaftszeitfahren'),
  truth: 'Race of Truth',
}))

/** A Zwift route as the race uses it, copied in when the round is entered. */
export type ZwiftRoute = {
  readonly id: number
  readonly name: string
  readonly world: string
  readonly distanceKm: number
  readonly elevationM: number
  readonly leadInKm: number
  readonly leadInElevationM: number
}

/**
 * Whether the league shapes the plan at all, and whether the day before a race
 * is kept easy. While enabled, every Tuesday counts as a race day; an entered
 * race only adds format and route to it.
 */
export type ZrlSettings = {
  readonly enabled: boolean
  readonly taper: boolean
}

export type ZrlRace = {
  readonly date: string
  /** Null for a league Tuesday assumed from the settings but not entered yet. */
  readonly format: ZrlFormat | null
  /** Null until WTRL publishes it; the estimate then leans on past races only. */
  readonly route: ZwiftRoute | null
  readonly laps: number
}

/** What the athlete entered: always with a format, the route may still be open. */
export type EnteredZrlRace = ZrlRace & { readonly format: ZrlFormat }

/** A league race the athlete already rode, as read from the activity. */
export type RaceSample = {
  readonly date: string
  /** Team time trial by name; the entered format wins where one exists. */
  readonly teamTimeTrial: boolean
  readonly minutes: number
  readonly distanceKm: number
  readonly elevationM: number
  /** Intensity factor in percent, as intervals.icu reports it. */
  readonly intensity: number
  readonly load: number
}

/** Every session offered on one day, however often the plan was opened. */
export type DayProposal = {
  readonly date: string
  /** The template the day recommended, or null for a rest day. */
  readonly recommended: string | null
  readonly templateIds: readonly string[]
}

/** One version of a proposal already on the intervals.icu calendar. */
export type ScheduledWorkout = {
  readonly date: string
  readonly templateId: string
  readonly minutes: number
}

export type TrainingBreak = {
  readonly id: string
  readonly kind: BreakKind
  readonly from: string
  /** Inclusive: the last day the break still restricts. */
  readonly until: string
}

export type CoachConfig = {
  readonly profile: AthleteProfile
  readonly goals: readonly Goal[]
  /**
   * Dates of completed strength sessions. intervals.icu does not carry them for
   * most athletes, so the app keeps its own record and progresses from it.
   */
  readonly strengthLog: readonly string[]
  /** Declared interruptions — illness, a vaccination, an injury, plain absence. */
  readonly breaks: readonly TrainingBreak[]
  /** What the app offered each day, so training is recognised without the calendar. */
  readonly proposals: readonly DayProposal[]
  /** Zwift Racing League dates of the current round, entered once per round. */
  readonly zrlRaces: readonly EnteredZrlRace[]
  readonly zrl: ZrlSettings
  /**
   * Where each sport's workouts go. A sport without an entry is left alone, so
   * whatever is switched on in intervals.icu keeps applying to it.
   */
  readonly destinations: Partial<Record<Sport, readonly WorkoutDestination[]>>
  /** ISO date the plan started, anchors the 3:1 build/recovery cycle. */
  readonly planStart: string
  /** Rides without power, read from speed and the climb once and kept. */
  readonly rideEstimates?: readonly StoredRideEstimate[]
  /**
   * Levels the athlete chose per progression family, overriding the earned one
   * in either direction. A family without an entry follows its intervals.
   */
  readonly levelChoices?: Readonly<Record<string, number>>
}
