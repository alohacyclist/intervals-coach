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
import { addDays, weekdayDe } from './dates.ts'
import { goalForSport, weeklyHardBudget } from './phase.ts'
import { seasonAt } from './season.ts'
import { selectedSports } from './thresholds.ts'
import { breakLimit, returnWindow } from './breaks.ts'
import { ftpGoalWeekFrom } from './threshold-test.ts'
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
import {
  aroundGoalRace,
  goalRaceAround,
  goalRaceSession,
  goalRaceSport,
  keepsStrengthOut,
  raceDaySessions,
} from './goal-race.ts'
import type { Simulation } from './simulation.ts'
import { initSimulation, minDaysSinceHard, plannedEffort, advance } from './simulation.ts'
import { HARD_SPACING_DAYS, applyWeeklyCapacity, applyIntent, decideDay } from './day-decision.ts'
import {
  scoreTemplate,
  candidatesFor,
  reasonFor,
  chooseRecommended,
  notesFor,
} from './session-choice.ts'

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
      const ceilings = levelCeilings(known)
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
      const goalRace = goalRaceAround(config, sports, date)
      const exhausted =
        (state.readiness.score === 'red' && isToday) || simulation.fitness.tsb < -30
      const decision = applyIntent(
        aroundGoalRace(aroundRace(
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
        ), goalRace),
        // A wish applies to today only; the days after follow from what it costs.
        dayIndex === 0 ? intent : undefined,
        simulation,
        sports,
        breakLimit(config.breaks, date) !== null,
      )
      const { dayType } = decision

      const returning = returnWindow(config.breaks, date) !== null
      const openers =
        around.raceTomorrow && dayType === 'EASY' ? findTemplate('bike-zrl-openers') : undefined
      // On race day the race is the plan; the day before, the openers are.
      const recommended =
        (around.race && dayType === 'KEY') || openers
          ? 'Ride'
          : goalRaceSport(goalRace, dayType) ??
            chooseRecommended(dayType, simulation, config, date, sports, {
              hardBudget: budget,
              runMinutes: target.runCap === null ? null : target.runCap - progress.runMinutes,
            })

      // A quality day is the only slot a maximal test can have, and the plan
      // takes it rather than waiting for the athlete to volunteer. Every sport
      // that is due gets its own, because which one to test is the athlete's
      // choice exactly as which one to train is.
      const testable =
        dayType === 'KEY' && !simulation.testedThisWeek && !around.race && !around.raceTomorrow && !goalRace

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
        planStart: config.planStart,
      }

      const regular = sports.map((sport) => {
        const measurement = testable
          ? measurementDue(sport, measuring, openGoalWeek(config, sport, date, plan))
          : null
        if (measurement) {
          const template = findTemplate(measurement.templateId)
          if (template) return buildSession(template, config, measurement.reason, date)
        }
        if (openers && sport === 'Ride') return buildSession(openers, config, decision.reason, date)
        const raceWork = goalRaceSession(goalRace, sport, dayType, config, date, decision.reason)
        if (raceWork) return raceWork
        const goalKind = goalForSport(config.goals, sport, date)?.kind
        const candidates = candidatesFor(
          sport,
          dayType,
          phase,
          budgetMinutes,
          ceilings,
          view.recentWorkouts,
          goalKind,
          minDaysSinceHard(simulation, sports) < HARD_SPACING_DAYS || decision.easyOnly === true,
        )
        const best = [...candidates].sort(
          (left, right) =>
            scoreTemplate(right, simulation, view, phase, budgetMinutes, returning, goalKind, season.focus) -
            scoreTemplate(left, simulation, view, phase, budgetMinutes, returning, goalKind, season.focus),
        )[0]
        if (!best) return null
        const session = buildSession(best, config, reasonFor(best, dayType, phase, simulation, ceilings, budgetMinutes), date)
        return sizedFor(session, target, progress, config.profile.sessionMinutes)
      }).filter((session): session is PlannedSession => session !== null)
      const raceDay = raceDaySessions(goalRace, dayType, config, date, decision.reason)
      const options =
        raceDay ?? withRace(regular, around.race ? raceSession(around.race, state, config, dayType) : null, dayType)
      // The race is the one session of its day.
      const strength =
        around.race || keepsStrengthOut(goalRace) ? null : strengthFor(dayType, simulation, isToday ? morningConfig : config)
      // On race day the race, not its warm-up, is what the days after recover from.
      const chosen = raceDay?.at(-1) ?? options.find((session) => session.sport === recommended) ?? null

      const day: PlannedDay = {
        date,
        weekday: weekdayDe(date),
        dayType,
        phase,
        recommended,
        options,
        notes: notesFor(decision, state, simulation, config, dayIndex, date),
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
      const tested =
        (actual.length === 0 || stillOpen) && options.some((option) => option.template.measures === 'threshold')

      return {
        simulation: advance(
          simulation,
          efforts,
          options,
          strength !== null,
          addDays(state.today, dayIndex + 1),
          tested,
        ),
        plan: [...plan, day],
      }
    },
    { simulation: initSimulation(state, morningConfig), plan: [] },
  )

  return plan
}

/** Total step count, used by the UI to show a compact workout summary. */
export const stepCount = (template: WorkoutTemplate): number => flattenBlocks(template.blocks).length
