import type {
  CoachConfig,
  DayType,
  Fitness,
  PlannedSession,
  Sport,
  Stimulus,
  TrainingState,
} from './types.ts'
import { ALL_SPORTS } from './types.ts'
import { startOfWeek } from './dates.ts'
import { HARD_ON_LOAD_ALONE, projectFitness } from './fitness.ts'
import type { Effort } from './done.ts'
import type { Completion } from './progression.ts'
import { intensityClass } from './library.ts'
import { daysSinceAnyTest } from './threshold-test.ts'
import { daysSinceGoalRace } from './race-result.ts'
import { t } from './lang.ts'

/**
 * Minimum days between two hard runs. Heart and metabolism are ready again after
 * 48 hours, which is what the general spacing guards; tendons and bones take the
 * impact of every stride and need longer. A ride costs them next to nothing, so
 * in between the quality goes to the bike and the run stays light.
 */
export const RUN_HARD_SPACING_DAYS = 3

export const STALE_STIMULUS_DAYS = 28

export type Simulation = {
  readonly fitness: Fitness
  readonly daysSinceHard: Readonly<Record<Sport, number>>
  readonly lastHardLoad: Readonly<Record<Sport, number>>
  readonly hardThisWeek: number
  readonly sessionsThisWeek: number
  readonly minutesThisWeek: number
  readonly runMinutesThisWeek: number
  readonly hardThisWeekBySport: Readonly<Record<Sport, number>>
  readonly stimulusAge: Readonly<Record<string, number>>
  readonly usedTemplateIds: readonly string[]
  readonly strengthThisWeek: number
  /**
   * Days since the last maximal test in any sport, done or planned in this
   * projection; see TEST_SPACING_DAYS.
   */
  readonly daysSinceTest: number
  /**
   * Sports whose test the projection already holds. Not done yet, it would
   * otherwise still be due on every later day — the same test twice.
   */
  readonly testsPlanned: readonly Sport[]
  readonly consecutiveRest: number
  readonly weekStart: string
}

/** Strength is counted from both sources, whichever knows more about the week. */
const strengthThisWeekFrom = (state: TrainingState, config: CoachConfig): number => {
  const weekStart = startOfWeek(state.today)
  const logged = config.strengthLog.filter((date) => date >= weekStart && date <= state.today).length
  return Math.max(state.strengthSessionsThisWeek, logged)
}

export const initSimulation = (
  state: TrainingState,
  config: CoachConfig,
  completions: readonly Completion[],
): Simulation => ({
  fitness: state.overall,
  daysSinceHard: state.daysSinceHard,
  lastHardLoad: state.lastHardLoad,
  hardThisWeek: state.hardSessionsThisWeek,
  sessionsThisWeek: state.sessionsThisWeek,
  minutesThisWeek: state.minutesThisWeek,
  runMinutesThisWeek: state.runMinutesThisWeek,
  hardThisWeekBySport: state.hardThisWeekBySport,
  stimulusAge: Object.fromEntries(
    state.recency.map((entry) => [`${entry.sport}:${entry.stimulus}`, entry.daysAgo]),
  ),
  usedTemplateIds: [],
  strengthThisWeek: strengthThisWeekFrom(state, config),
  // A goal race was as maximal as any test, so the next test keeps its distance from it too.
  daysSinceTest: Math.min(daysSinceAnyTest(completions, state.today), daysSinceGoalRace(config, state.today)),
  testsPlanned: [],
  consecutiveRest: state.consecutiveRestDays,
  weekStart: startOfWeek(state.today),
})

export const stimulusAge = (simulation: Simulation, sport: Sport, stimulus: Stimulus): number =>
  simulation.stimulusAge[`${sport}:${stimulus}`] ?? STALE_STIMULUS_DAYS

export const minDaysSinceHard = (simulation: Simulation, sports: readonly Sport[]): number =>
  Math.min(...sports.map((sport) => simulation.daysSinceHard[sport]))

/** Whether the legs are still carrying the last hard run, whatever else has recovered. */
export const legsRecovering = (simulation: Simulation, sport: Sport): boolean =>
  sport === 'Run' && simulation.daysSinceHard.Run < RUN_HARD_SPACING_DAYS

export const legsNote = (simulation: Simulation): string =>
  t`Harter Lauf vor ${simulation.daysSinceHard.Run} Tagen — Sehnen und Knochen brauchen 72h, Kreislauf ist bereit`

/** The load of the session that is holding the next hard day back. */
export const blockingHardLoad = (simulation: Simulation, sports: readonly Sport[]): number => {
  const spacing = minDaysSinceHard(simulation, sports)
  const loads = sports
    .filter((sport) => simulation.daysSinceHard[sport] === spacing)
    .map((sport) => simulation.lastHardLoad[sport] ?? 0)
  return loads.length === 0 ? 0 : Math.max(...loads)
}

/**
 * The session of a quality day is that day's quality, whatever its stimulus. A
 * recovery week has no hard templates, so its quality day offers tempo: counted
 * as moderate, it spent neither the week's budget nor the spacing, and the same
 * day came back the next day and the one after.
 */
export const plannedEffort = (session: PlannedSession, dayType: DayType): Effort => {
  // With more time today, the longer version is the one the athlete set out to ride.
  const extra = session.variants.find((variant) => variant.tier === 'extra')
  const load = extra?.load ?? session.template.load
  return {
    sport: session.sport,
    load,
    minutes:
      extra?.minutes ??
      session.variants.find((variant) => variant.tier === session.suggestedTier)?.minutes ??
      session.template.minutes,
    hard: dayType === 'KEY' || intensityClass(session.template.stimulus) === 'hard' || load >= HARD_ON_LOAD_ALONE,
    stimuli: [session.template.stimulus],
  }
}

export const advance = (
  simulation: Simulation,
  efforts: readonly Effort[],
  offered: readonly PlannedSession[],
  strengthAdded: boolean,
  nextDate: string,
  /** The sports measured on this day, done or still planned. */
  tested: readonly Sport[],
  /** Whether this day is a goal race: maximal, so the next test keeps its distance as from a test. */
  raced: boolean,
): Simulation => {
  const sameWeek = startOfWeek(nextDate) === simulation.weekStart
  const sessions = efforts.filter((effort) => effort.sport !== 'Other')
  const minutesIn = (list: readonly Effort[]): number => list.reduce((sum, effort) => sum + effort.minutes, 0)
  const hardIn = (sport: Sport) =>
    efforts.filter((effort) => effort.hard && effort.sport === sport).length
  const hardLoadIn = (sport: Sport): number => {
    const loads = efforts.filter((effort) => effort.hard && effort.sport === sport).map((effort) => effort.load)
    return loads.length === 0 ? 0 : Math.max(...loads)
  }
  const bumpedAges = Object.fromEntries(
    Object.entries(simulation.stimulusAge).map(([key, age]) => [key, age + 1]),
  )
  const freshAges = Object.fromEntries(
    sessions.flatMap((effort) => effort.stimuli.map((stimulus) => [`${effort.sport}:${stimulus}`, 1])),
  )

  return {
    fitness: projectFitness(simulation.fitness, efforts.reduce((sum, effort) => sum + effort.load, 0)),
    daysSinceHard: Object.fromEntries(
      ALL_SPORTS.map((sport) => [sport, hardIn(sport) > 0 ? 1 : simulation.daysSinceHard[sport] + 1]),
    ) as Record<Sport, number>,
    lastHardLoad: Object.fromEntries(
      ALL_SPORTS.map((sport) => [
        sport,
        hardIn(sport) > 0 ? hardLoadIn(sport) : simulation.lastHardLoad[sport],
      ]),
    ) as Record<Sport, number>,
    hardThisWeek: sameWeek
      ? simulation.hardThisWeek + efforts.filter((effort) => effort.hard).length
      : 0,
    sessionsThisWeek: sameWeek ? simulation.sessionsThisWeek + sessions.length : 0,
    minutesThisWeek: sameWeek ? simulation.minutesThisWeek + minutesIn(sessions) : 0,
    runMinutesThisWeek: sameWeek
      ? simulation.runMinutesThisWeek + minutesIn(sessions.filter((effort) => effort.sport === 'Run'))
      : 0,
    hardThisWeekBySport: Object.fromEntries(
      ALL_SPORTS.map((sport) => [
        sport,
        sameWeek ? simulation.hardThisWeekBySport[sport] + hardIn(sport) : 0,
      ]),
    ) as Record<Sport, number>,
    stimulusAge: { ...bumpedAges, ...freshAges },
    // Every option shown counts as used, so the next day offers different work.
    usedTemplateIds: [
      ...simulation.usedTemplateIds,
      ...offered.map((option) => option.template.id),
    ],
    strengthThisWeek: sameWeek ? simulation.strengthThisWeek + (strengthAdded ? 1 : 0) : 0,
    daysSinceTest: tested.length > 0 || raced ? 1 : simulation.daysSinceTest + 1,
    testsPlanned: [...new Set([...simulation.testsPlanned, ...tested])],
    consecutiveRest: efforts.length > 0 ? 0 : simulation.consecutiveRest + 1,
    weekStart: sameWeek ? simulation.weekStart : startOfWeek(nextDate),
  }
}
