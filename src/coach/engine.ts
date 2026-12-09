import type {
  Activity,
  CoachConfig,
  Intent,
  StrengthSuggestion,
  DayType,
  PlannedDay,
  PlannedSession,
  Sport,
  TrainingState,
  WorkoutTemplate,
} from './types.ts'
import { addDays, weekdayLabel } from './dates.ts'
import { goalForSport, weeklyHardBudget } from './phase.ts'
import { seasonAt } from './season.ts'
import { selectedSports } from './thresholds.ts'
import { breakLimit, returnWindow } from './breaks.ts'
import { TEST_SPACING_DAYS, ftpGoalWeekFrom, isThresholdTest } from './threshold-test.ts'
import { measurementDue } from './measurement.ts'
import type { MeasurementContext } from './measurement.ts'
import { levelCeilings } from './progression.ts'
import { completedFrom, effortsFrom } from './done.ts'
import type { Completion } from './progression.ts'
import { findTemplate, flattenBlocks } from './library.ts'
import { strengthSession } from './strength.ts'
import { buildSession } from './session.ts'
import { sizedFor, usualSessions, weekTarget } from './week-target.ts'
import { aroundRace, raceSession, racesAround, withRace } from './race-day.ts'
import { aroundGoalRace, goalRaceDay, goalRacesAround } from './goal-race.ts'
import { raceSharpener } from './race-pace.ts'
import { daysSinceMeasuringRace } from './race-result.ts'
import { NO_EXTRA, NO_PLATEAU, extraTimeFor, extraTimeNotes, plateauFor, plateauStretch } from './extra-time.ts'
import { t } from './lang.ts'
import type { Simulation } from './simulation.ts'
import { initSimulation, legsNote, legsRecovering, minDaysSinceHard, plannedEffort, advance } from './simulation.ts'
import { HARD_SPACING_DAYS, applyWeeklyCapacity, applyIntent, decideDay } from './day-decision.ts'
import {
  scoreTemplate,
  candidatesFor,
  reasonFor,
  chooseRecommended,
  notesFor,
} from './session-choice.ts'

/** The openers the day before a race, in the race's own sport. */
const OPENERS: Readonly<Partial<Record<Sport, string>>> = { Ride: 'bike-zrl-openers', Run: 'run-race-openers' }

/** Strength rides along with a hard day, which keeps it off the day before one. */
const strengthFor = (
  dayType: DayType,
  simulation: Simulation,
  config: CoachConfig,
): StrengthSuggestion | null => {
  if (dayType !== 'KEY') return null
  const session = strengthSession(config.strengthLog.length, config.profile.equipment)
  return simulation.strengthThisWeek < session.perWeek ? session : null
}

/** The goal week of an FTP goal while its test is still open; one offer per plan is enough. */
const openGoalWeek = (
  config: CoachConfig,
  sport: Sport,
  date: string,
  plan: readonly PlannedDay[],
): string | null => {
  const from = ftpGoalWeekFrom(config.goals, sport, date)
  if (from === null) return null
  const offered = plan.some(
    (day) =>
      day.date >= from &&
      day.options.some((option) => option.sport === sport && option.template.measures === 'threshold'),
  )
  return offered ? null : from
}

export const planDays = (
  state: TrainingState,
  config: CoachConfig,
  days = 3,
  completions: readonly Completion[] = [],
  intent?: Intent,
  /** Trained on the first day: it shapes the days after, never the first day itself. */
  doneToday: readonly Activity[] = [],
  /** Minutes the athlete has today, when that is more than usual. */
  minutesToday?: number,
  /** The minute the work of today's lengthened session should begin; right after the warm-up without it. */
  coreAt?: number,
): readonly PlannedDay[] => {
  const budgetMinutes = config.profile.sessionMinutes.max
  const weekSessions = usualSessions(config, state)
  const sports = selectedSports(config.profile)
  const trainedToday = effortsFrom(doneToday)
  const morningCompletions = completions.filter((completion) => completion.date < state.today)
  const morningConfig: CoachConfig = {
    ...config,
    strengthLog: config.strengthLog.filter((date) => date < state.today),
  }
  const laterState: TrainingState = {
    ...state,
    recentWorkouts: [
      ...state.recentWorkouts,
      ...doneToday.flatMap((activity) =>
        activity.sport === 'Other' || activity.load <= 0 ? [] : [{ sport: activity.sport, name: activity.name }],
      ),
    ],
  }

  const { plan } = Array.from({ length: days }).reduce<{
    simulation: Simulation
    plan: readonly PlannedDay[]
  }>(
    ({ simulation, plan }, _unused, dayIndex) => {
      const date = addDays(state.today, dayIndex)
      const isToday = dayIndex === 0
      const known = isToday ? morningCompletions : completions
      const view = isToday ? state : laterState
      const ceilings = levelCeilings(known, config.levelChoices)
      // One block plan for every sport: the phase belongs to the week, not to the sport.
      const season = seasonAt(config, date, state)
      const { phase } = season
      const budget = weeklyHardBudget(phase, config.profile)
      const target = weekTarget(config, date, state)
      const progress = {
        minutes: simulation.minutesThisWeek,
        runMinutes: simulation.runMinutesThisWeek,
        sessionsLeft: weekSessions - simulation.sessionsThisWeek,
      }
      const around = racesAround(config, sports, date)
      const goalAround = goalRacesAround(config, sports, date)
      // Any race today or tomorrow, the league's or the athlete's own goal.
      const raceDay = around.race !== null || goalAround.race !== null
      const raceEve = around.raceTomorrow !== null || goalAround.raceTomorrow !== null
      const exhausted =
        (state.readiness.score === 'red' && isToday) || simulation.fitness.tsb < -30
      const decision = applyIntent(
        aroundGoalRace(
          aroundRace(
            applyWeeklyCapacity(
              decideDay(simulation, state, config, budget, dayIndex, date, sports),
              simulation,
              state,
              config,
            ),
            around,
            phase === 'RECOVERY',
            exhausted,
            minDaysSinceHard(simulation, sports) < HARD_SPACING_DAYS,
          ),
          goalAround,
        ),
        // A wish applies to today only; the days after follow from what it costs.
        dayIndex === 0 ? intent : undefined,
        simulation,
        sports,
        breakLimit(config.breaks, date) !== null,
      )
      const { dayType } = decision
      const extra = isToday
        ? extraTimeFor(minutesToday, decision, state, config, sports, raceDay || raceEve, coreAt)
        : NO_EXTRA

      const returning = returnWindow(config.breaks, date) !== null
      // Read from the morning's curve: the days ahead have not happened yet.
      const plateau = raceDay || raceEve ? NO_PLATEAU : plateauFor(state, config, phase, date)
      // The athlete's own race outranks a league race on the same days.
      const eveSport: Sport | null = goalAround.raceTomorrow?.sport ?? (around.raceTomorrow ? 'Ride' : null)
      const openers =
        eveSport !== null && dayType === 'EASY' ? findTemplate(OPENERS[eveSport] ?? '') : undefined
      // A few days out a quality day is race pace in the race's sport, whatever the rotation had due.
      const sharpener = dayType === 'KEY' && goalAround.raceSoon ? raceSharpener(goalAround.raceSoon.goal, config) : null
      // On race day the race is the plan; the day before, the openers are.
      const recommended: Sport | 'REST' = goalAround.race
        ? goalAround.race.sport
        : (around.race && dayType === 'KEY') || openers
          ? (openers?.sport ?? 'Ride')
          : sharpener
            ? sharpener.sport
            : chooseRecommended(dayType, simulation, config, date, sports, {
                hardBudget: budget,
                runMinutes: target.runCap === null ? null : target.runCap - progress.runMinutes,
              })

      // A quality day is the only slot a maximal test can have, and the plan
      // takes it rather than waiting for the athlete to volunteer. Every sport
      // that is due gets its own, because which one to test is the athlete's
      // choice exactly as which one to train is.
      const testable =
        dayType === 'KEY' && simulation.daysSinceTest >= TEST_SPACING_DAYS && !raceDay && !raceEve && !sharpener

      // While the legs recover, a quality day's run is a light one — unless running
      // is all there is, which on a quality day means the athlete asked for it.
      const held = (sport: Sport): boolean =>
        dayType === 'KEY' &&
        legsRecovering(simulation, sport) &&
        sports.some((other) => !legsRecovering(simulation, other))

      const measuring: MeasurementContext = {
        completions: known,
        date,
        fitness: simulation.fitness,
        season,
        returning,
        budgetMinutes,
        daysSinceAnySession: state.daysSinceAnySession,
        runsLast6Weeks: state.sessionsLast6Weeks.Run,
        goals: config.goals,
      }

      const regular = sports.map((sport) => {
        const sportDayType = held(sport) ? 'EASY' : dayType
        const measurement =
          testable && !held(sport) && !simulation.testsPlanned.includes(sport)
            ? measurementDue(
                sport,
                measuring,
                openGoalWeek(config, sport, date, plan),
                daysSinceMeasuringRace(config, sport, date),
              )
            : null
        if (measurement) {
          const template = findTemplate(measurement.templateId)
          if (template) return buildSession(template, config, measurement.reason, date)
        }
        if (openers && sport === openers.sport) return buildSession(openers, config, decision.reason, date)
        // Three short kilometres at race pace: light enough even for legs still recovering.
        if (sharpener && sport === sharpener.sport) return buildSession(sharpener, config, decision.reason, date)
        const goalKind = goalForSport(config.goals, sport, date)?.kind
        // Legs held back from a hard run may still run longer: what is added is easy.
        const stretchTo = extra.ceilings[sport]
        // A quality day keeps the session it would have had; the time goes to base around it.
        // An easy day may reach for a long session in the library.
        const sportBudget =
          stretchTo !== undefined && sportDayType !== 'KEY' ? Math.max(stretchTo, budgetMinutes) : budgetMinutes
        const candidates = candidatesFor(
          sport,
          sportDayType,
          phase,
          sportBudget,
          ceilings,
          view.recentWorkouts,
          goalKind,
          minDaysSinceHard(simulation, sports) < HARD_SPACING_DAYS || decision.easyOnly === true,
        )
        const best = [...candidates].sort(
          (left, right) =>
            scoreTemplate(right, simulation, view, phase, sportBudget, returning, goalKind, season.focus) -
            scoreTemplate(left, simulation, view, phase, sportBudget, returning, goalKind, season.focus),
        )[0]
        if (!best) return null
        const reason = held(sport)
          ? t`${legsNote(simulation)} — die Qualität heute in der anderen Sportart, der Lauf bleibt leicht`
          : reasonFor(best, dayType, phase, simulation, ceilings, budgetMinutes, config.levelChoices)
        // On a plateau the session grows by easy base — not on a day meant to recover,
        // nor where the athlete already said how long today is.
        const grows =
          plateau.kind === 'adapted' &&
          stretchTo === undefined &&
          !held(sport) &&
          (sportDayType === 'KEY' ||
            (sportDayType === 'EASY' &&
              decision.easyOnly !== true &&
              minDaysSinceHard(simulation, sports) >= HARD_SPACING_DAYS))
        const length = grows ? plateauStretch(best, config, view) : stretchTo
        const session = buildSession(best, config, reason, date, length, isToday ? coreAt : undefined)
        // A session the athlete's time or a plateau made longer keeps that length.
        return length === undefined ? sizedFor(session, target, progress, config.profile.sessionMinutes) : session
      }).filter((session): session is PlannedSession => session !== null)
      // A race the athlete set as a goal is the one session of its day; a league
      // race keeps its alternative, since whether to ride it is decided on the day.
      const options = goalAround.race
        ? goalRaceDay(goalAround.race, config, date)
        : withRace(
            regular,
            around.race ? raceSession(around.race, state, config, dayType) : null,
            dayType,
          )
      // The race is the one session of its day.
      const strength = raceDay ? null : strengthFor(dayType, simulation, isToday ? morningConfig : config)
      const chosen = options.find((session) => session.sport === recommended) ?? null
      const timeNotes = extraTimeNotes(extra, options)

      const day: PlannedDay = {
        date,
        weekday: weekdayLabel(date),
        dayType,
        phase,
        recommended,
        options,
        notes: [
          ...notesFor(decision, state, simulation, config, dayIndex, date),
          ...(plateau.kind === 'none' || dayIndex > 0 ? [] : [plateau.note]),
          ...timeNotes.map((note) => note.long),
        ],
        moreTime: timeNotes.map((note) => note.short),
        optional: decision.optional,
        strength,
        completed: isToday ? completedFrom(doneToday, completions) : [],
      }

      // What was actually trained replaces the proposal; a test only offered measured nothing.
      // An easy session on a quality day leaves the quality session open until the day is
      // over, so tomorrow is planned as if it still happens — otherwise the same hard
      // session is offered today and tomorrow, and doing both is two hard days in a row.
      const actual = isToday ? trainedToday : []
      const planned = chosen ? [plannedEffort(chosen, dayType)] : []
      const stillOpen = dayType === 'KEY' && !actual.some((effort) => effort.hard)
      const efforts = actual.length === 0 ? planned : stillOpen ? [...actual, ...planned] : actual
      // A test still open counts as done for the days after, as a test done today does.
      const plannedTests: readonly Sport[] =
        actual.length === 0 || stillOpen
          ? options.filter((option) => option.template.measures === 'threshold').map((option) => option.sport)
          : []
      const doneTests: readonly Sport[] = isToday
        ? completions
            .filter((completion) => completion.date === date && isThresholdTest(completion.templateId))
            .flatMap((completion) => findTemplate(completion.templateId)?.sport ?? [])
        : []
      const tested = [...plannedTests, ...doneTests]

      return {
        simulation: advance(
          simulation,
          efforts,
          options,
          strength !== null,
          addDays(state.today, dayIndex + 1),
          tested,
          goalAround.race !== null,
        ),
        plan: [...plan, day],
      }
    },
    { simulation: initSimulation(state, morningConfig, morningCompletions), plan: [] },
  )

  return plan
}

/** Total step count, used by the UI to show a compact workout summary. */
export const stepCount = (template: WorkoutTemplate): number => flattenBlocks(template.blocks).length
