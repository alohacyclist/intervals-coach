import type { AthleteProfile, CoachConfig, Forecast, ForecastOption, Goal, GoalKind, SeasonWeek } from '../coach/types.ts'
import { addDays, formatClock } from '../coach/dates.ts'
import { perLang, t } from '../coach/lang.ts'
import { forecastGoals, outcomeMeasurements } from '../coach/forecast.ts'
import type { PlanningPrefill, TimeAnswers } from '../coach/planning.ts'
import { recentHours, timeBudgetFrom } from '../coach/planning.ts'
import { seasonBand, seasonNote } from '../coach/season.ts'
import { ftpOf } from '../coach/thresholds.ts'
import type { GoalDraft } from './goal-draft.ts'
import { draftFromGoal, emptyGoalDraft, goalFromDraft } from './goal-draft.ts'

/**
 * The planning questions: what the athlete wants, how much time there is, and
 * what that honestly leads to. Onboarding asks them once; a goal that is over
 * asks them again. Everything here is pure, so the assessment on screen is the
 * one the saved plan will show.
 */

export type GoalChoice = 'none' | GoalKind

/** One goal being asked for. Both kinds keep their draft, so switching back loses nothing. */
export type GoalSlot = {
  readonly choice: GoalChoice
  readonly drafts: Readonly<Record<GoalKind, GoalDraft>>
}

export type SlotKey = 'first' | 'second'

export type TimeDraft = {
  readonly hours: string
  readonly longest: string
  readonly sessions: string
}

export type TimeErrors = Partial<Record<keyof TimeDraft, string>>

export type PlanningDraft = {
  readonly first: GoalSlot
  readonly second: GoalSlot | null
  /** The goal that steers the plan when there are two. */
  readonly primary: SlotKey
  readonly time: TimeDraft
}

export type Assessment = {
  readonly forecast: readonly Forecast[]
  readonly season: readonly SeasonWeek[]
  readonly note: string | null
  /** A threshold was never tested: the plan opens with the test. */
  readonly firstTest: boolean
}

const GOAL_CHOICES: readonly { readonly value: GoalChoice; readonly label: string }[] = perLang(() => [
  { value: 'none', label: t('Kein konkretes Ziel – fit bleiben') },
  { value: 'raceTime', label: t('Wettkampf – eine Zielzeit') },
  { value: 'ftp', label: t('FTP steigern') },
])

const MAX_HOURS = 40
const SHORTEST_MINUTES = 20
const MAX_SESSIONS = 14
const DEFAULT_ANSWERS: TimeAnswers = { hoursPerWeek: 4, longestMinutes: 90, maxSessions: 4 }

/** FTP needs a bike; a second goal is removed rather than set to none. */
export const goalChoices = (profile: AthleteProfile, slot: SlotKey): typeof GOAL_CHOICES =>
  GOAL_CHOICES.filter(
    (choice) =>
      (choice.value !== 'ftp' || ftpOf(profile) !== null) && (choice.value !== 'none' || slot === 'first'),
  )

export const freeId = (kind: GoalKind, taken: readonly string[]): string => {
  const base = kind === 'ftp' ? 'ftp' : 'race'
  if (!taken.includes(base)) return base
  const free = Array.from({ length: taken.length + 1 }, (_unused, index) => `${base}-${index + 2}`)
  return free.find((id) => !taken.includes(id)) ?? `${base}-${taken.length + 2}`
}

export const slotIds = (slot: GoalSlot | null): readonly string[] =>
  slot === null ? [] : [slot.drafts.ftp.id, slot.drafts.raceTime.id]

export const slotFor = (goal: Goal | undefined, taken: readonly string[], choice: GoalChoice = 'none'): GoalSlot => {
  const used = goal === undefined ? taken : [...taken, goal.id]
  const drafts = {
    ftp: emptyGoalDraft(freeId('ftp', used), 'ftp', 'Ride'),
    raceTime: emptyGoalDraft(freeId('raceTime', used), 'raceTime', 'Run'),
  }
  return goal === undefined
    ? { choice, drafts }
    : { choice: goal.kind, drafts: { ...drafts, [goal.kind]: draftFromGoal(goal) } }
}

/** `taken` are the ids of goals the draft does not hold: a new goal must not reuse one. */
export const planningDraftFor = (goals: readonly Goal[], time: TimeDraft, taken: readonly string[]): PlanningDraft => {
  const first = slotFor(goals[0], taken)
  const second = goals[1] === undefined ? null : slotFor(goals[1], [...taken, ...slotIds(first)])
  const primary = goals[0]?.priority === 'B' && goals[1]?.priority === 'A' ? 'second' : 'first'
  return { first, second, primary, time }
}

export const withSecondGoal = (draft: PlanningDraft, taken: readonly string[]): PlanningDraft => ({
  ...draft,
  second: slotFor(undefined, [...taken, ...slotIds(draft.first)], 'raceTime'),
})

export const withoutSecondGoal = (draft: PlanningDraft): PlanningDraft => ({ ...draft, second: null, primary: 'first' })

/** The goal a slot asks for, or null for none. What the profile no longer supports falls away. */
export const slotDraft = (slot: GoalSlot | null, profile: AthleteProfile): GoalDraft | null => {
  if (slot === null || slot.choice === 'none') return null
  if (slot.choice === 'ftp') return ftpOf(profile) === null ? null : slot.drafts.ftp
  const draft = slot.drafts.raceTime
  // A race in a sport no longer trained falls back to the first one that is.
  const trained = profile.sports.some((setting) => setting.sport === draft.sport)
  return trained ? draft : { ...draft, sport: profile.sports[0]?.sport ?? draft.sport }
}

/** Both goals with their rank: the primary one is A, a single goal always is. */
export const slotDrafts = (
  draft: PlanningDraft,
  profile: AthleteProfile,
): Readonly<Record<SlotKey, GoalDraft | null>> => {
  const first = slotDraft(draft.first, profile)
  const second = slotDraft(draft.second, profile)
  const ranked = (goal: GoalDraft | null, key: SlotKey, other: GoalDraft | null): GoalDraft | null =>
    goal === null ? null : { ...goal, priority: other === null || draft.primary === key ? 'A' : 'B' }
  return { first: ranked(first, 'first', second), second: ranked(second, 'second', first) }
}

/** The goals as they would be saved, or null while one of them is still wrong. */
export const plannedGoals = (draft: PlanningDraft, profile: AthleteProfile, today: string): readonly Goal[] | null => {
  const { first, second } = slotDrafts(draft, profile)
  const drafts = [first, second].filter((goal): goal is GoalDraft => goal !== null)
  const goals = drafts.map((goal) => goalFromDraft(goal, profile, today))
  return goals.every((goal): goal is Goal => goal !== null) ? goals : null
}

const numberOf = (text: string): number => (text.trim() === '' ? Number.NaN : Number(text.trim().replace(',', '.')))

const german = (value: number): string => String(value).replace('.', ',')

export const timeErrors = (time: TimeDraft): TimeErrors => {
  const hours = numberOf(time.hours)
  const longest = numberOf(time.longest)
  const sessions = numberOf(time.sessions)
  return {
    ...(hours > 0 && hours <= MAX_HOURS ? {} : { hours: t('Stunden pro Woche, z. B. 4,5') }),
    ...(longest >= SHORTEST_MINUTES ? {} : { longest: t`Mindestens ${SHORTEST_MINUTES} Minuten` }),
    ...(Number.isInteger(sessions) && sessions >= 1 && sessions <= MAX_SESSIONS
      ? {}
      : { sessions: t`Eine Zahl von 1 bis ${MAX_SESSIONS}` }),
  }
}

export const timeAnswersOf = (time: TimeDraft): TimeAnswers | null =>
  Object.keys(timeErrors(time)).length > 0
    ? null
    : {
        hoursPerWeek: numberOf(time.hours),
        longestMinutes: Math.round(numberOf(time.longest)),
        maxSessions: numberOf(time.sessions),
      }

export const timeDraftFrom = (answers: TimeAnswers): TimeDraft => ({
  hours: german(answers.hoursPerWeek),
  longest: String(answers.longestMinutes),
  sessions: String(answers.maxSessions),
})

/** A first answer from what was trained lately; the usual defaults without any history. */
export const prefilledTime = (prefill: PlanningPrefill | null): TimeDraft => {
  const recent = prefill === null ? null : recentHours(prefill.history)
  return timeDraftFrom({
    hoursPerWeek: recent === null ? DEFAULT_ANSWERS.hoursPerWeek : Math.max(1, Math.round(recent * 2) / 2),
    longestMinutes: Math.max(SHORTEST_MINUTES, prefill?.longestMinutes ?? DEFAULT_ANSWERS.longestMinutes),
    maxSessions: Math.min(MAX_SESSIONS, Math.max(1, prefill?.sessionsPerWeek ?? DEFAULT_ANSWERS.maxSessions)),
  })
}

/** The time budget a profile holds before the questions are answered. */
export const defaultTimeBudget = () => timeBudgetFrom(DEFAULT_ANSWERS)

/** `base.goals` are the goals kept as they are; the planned ones go in front and the blocks start over. */
export const plannedConfig = (
  base: CoachConfig,
  goals: readonly Goal[],
  answers: TimeAnswers,
  today: string,
): CoachConfig => ({
  ...base,
  profile: { ...base.profile, ...timeBudgetFrom(answers) },
  goals: [...goals, ...base.goals],
  planStart: today,
})

export const assess = (config: CoachConfig, prefill: PlanningPrefill | null, today: string): Assessment => {
  const history = prefill?.history
  const forecast = forecastGoals(config, {
    today,
    ...(prefill === null ? {} : { history: prefill.history, completions: prefill.completions }),
    measurements: [...(prefill?.measurements ?? []), ...outcomeMeasurements(config.goals)],
  })
  return {
    forecast,
    season: seasonBand(config, today, undefined, history),
    note: seasonNote(config, today, history),
    firstTest: forecast.some((entry) => entry.firstEstimate),
  }
}

const adjusted = (goal: GoalDraft, option: ForecastOption, today: string): GoalDraft => {
  if (option.value === undefined) return goal
  if (option.kind === 'later') return { ...goal, targetDate: addDays(today, Math.round(option.value * 7)) }
  // The label named the old target; an empty one is written anew from the goal.
  const target = goal.kind === 'ftp' ? String(option.value) : formatClock(option.value)
  return { ...goal, target, label: '' }
}

const slotWith = (slot: GoalSlot | null, goalId: string, option: ForecastOption, today: string): GoalSlot | null => {
  if (slot === null || slot.choice === 'none' || slot.drafts[slot.choice].id !== goalId) return slot
  return { ...slot, drafts: { ...slot.drafts, [slot.choice]: adjusted(slot.drafts[slot.choice], option, today) } }
}

/** A way out taken: the answer changes, and the assessment is made again. */
export const withOption = (
  draft: PlanningDraft,
  goalId: string,
  option: ForecastOption,
  today: string,
): PlanningDraft => {
  if (option.value === undefined) return draft
  if (option.kind === 'more-time') return { ...draft, time: { ...draft.time, hours: german(option.value) } }
  return {
    ...draft,
    first: slotWith(draft.first, goalId, option, today) ?? draft.first,
    second: slotWith(draft.second, goalId, option, today),
  }
}

/** Goals still ahead once `overId` is over, the steering one first. */
export const openGoals = (config: CoachConfig, overId: string, today: string): readonly Goal[] => {
  const open = config.goals.filter(
    (goal) =>
      goal.outcome === undefined && goal.id !== overId && (goal.targetDate === undefined || goal.targetDate >= today),
  )
  return [...open.filter((goal) => goal.priority === 'A'), ...open.filter((goal) => goal.priority !== 'A')]
}

/**
 * The config a new planning builds on: the goals asked about again leave it,
 * and the one that is over stays as a result where there is one to keep.
 */
export const replanBase = (
  config: CoachConfig,
  overId: string,
  result: NonNullable<Goal['outcome']> | null,
  asked: readonly string[],
): CoachConfig => {
  const kept = config.goals.filter((goal) => goal.id !== overId && !asked.includes(goal.id))
  const over = config.goals.find((goal) => goal.id === overId)
  const finished = over === undefined || result === null ? [] : [{ ...over, outcome: result }]
  return { ...config, goals: [...kept, ...finished] }
}
