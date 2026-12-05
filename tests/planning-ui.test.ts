import { describe, expect, it } from 'vitest'
import type { AthleteProfile, CoachConfig, Goal } from '../src/coach/types.ts'
import { validateConfig } from '../src/coach/config-schema.ts'
import { addDays, startOfWeek } from '../src/coach/dates.ts'
import type { PlanningPrefill } from '../src/coach/planning.ts'
import {
  assess,
  freeId,
  goalChoices,
  openGoals,
  plannedConfig,
  plannedGoals,
  planningDraftFor,
  prefilledTime,
  replanBase,
  slotDraft,
  slotDrafts,
  slotIds,
  timeAnswersOf,
  timeErrors,
  withOption,
  withSecondGoal,
  withoutSecondGoal,
} from '../src/ui/planning.ts'
import { config, TODAY } from './fixtures.ts'

const TIME = { hours: '5', longest: '120', sessions: '4' }
const ftpGoal = config.goals[0]!
const raceGoal = config.goals[1]!
const ids = config.goals.map((goal) => goal.id)
const runOnly: AthleteProfile = { ...config.profile, sports: [config.profile.sports[1]!] }

const prefill = (minutes: readonly number[]): PlanningPrefill => ({
  history: {
    today: TODAY,
    weeklyMinutes: minutes.map((value, index) => ({
      start: addDays(startOfWeek(TODAY), -7 * (minutes.length - index)),
      minutes: value,
      runMinutes: 0,
    })),
  },
  sessionsPerWeek: 3,
  longestMinutes: 105,
  completions: [],
  measurements: [],
})

describe('the goals of a planning draft', () => {
  it('starts without a goal and plans none', () => {
    const draft = planningDraftFor([], TIME, [])
    expect([draft.first.choice, draft.second, draft.primary]).toEqual(['none', null, 'first'])
    expect(plannedGoals(draft, config.profile, TODAY)).toEqual([])
  })

  it('gives stored goals back with the first one steering', () => {
    const goals = plannedGoals(planningDraftFor(config.goals, TIME, ids), config.profile, TODAY)
    expect(goals).toEqual([
      { ...ftpGoal, currentValue: 280, priority: 'A' },
      { ...raceGoal, priority: 'B' },
    ])
  })

  it('keeps the second goal steering when it was the A goal', () => {
    const stored: readonly Goal[] = [{ ...ftpGoal, priority: 'B' }, raceGoal]
    const draft = planningDraftFor(stored, TIME, ids)
    expect(draft.primary).toBe('second')
    expect(plannedGoals(draft, config.profile, TODAY)?.map((goal) => goal.priority)).toEqual(['B', 'A'])
  })

  it('ranks a single goal A, whichever slot holds it', () => {
    const draft = planningDraftFor([{ ...raceGoal, priority: 'B' }], TIME, ids)
    expect(slotDrafts(draft, config.profile).first?.priority).toBe('A')
  })

  it('is not planned while a field is wrong', () => {
    const draft = planningDraftFor([], TIME, [])
    const asked = { ...draft, first: { ...draft.first, choice: 'ftp' as const } }
    expect(plannedGoals(asked, config.profile, TODAY)).toBeNull()
  })

  it('never reuses the id of a goal that is kept', () => {
    expect(freeId('raceTime', [])).toBe('race')
    expect(freeId('raceTime', ['race', 'race-2'])).toBe('race-3')
    const draft = withSecondGoal(planningDraftFor([], TIME, ['race', 'ftp']), ['race', 'ftp'])
    const all = [...slotIds(draft.first), ...slotIds(draft.second), 'race', 'ftp']
    expect(new Set(all).size).toBe(all.length)
    expect(draft.second?.choice).toBe('raceTime')
    expect(withoutSecondGoal({ ...draft, primary: 'second' })).toMatchObject({ second: null, primary: 'first' })
  })

  it('drops an FTP goal with the bike and moves a race to a trained sport', () => {
    const draft = planningDraftFor([ftpGoal], TIME, ids)
    expect(slotDraft(draft.first, runOnly)).toBeNull()
    expect(goalChoices(runOnly, 'first').map((choice) => choice.value)).toEqual(['none', 'raceTime'])
    expect(goalChoices(config.profile, 'second').map((choice) => choice.value)).toEqual(['raceTime', 'ftp'])
    const ride: AthleteProfile = { ...config.profile, sports: [config.profile.sports[0]!] }
    expect(slotDraft(planningDraftFor([raceGoal], TIME, ids).first, ride)?.sport).toBe('Ride')
  })
})

describe('the time answers', () => {
  it('reads hours with a comma', () => {
    expect(timeAnswersOf({ hours: '4,5', longest: '90', sessions: '4' })).toEqual({
      hoursPerWeek: 4.5,
      longestMinutes: 90,
      maxSessions: 4,
    })
  })

  it('names what is wrong, field by field', () => {
    expect(Object.keys(timeErrors({ hours: '0', longest: '15', sessions: '2,5' }))).toEqual([
      'hours',
      'longest',
      'sessions',
    ])
    expect(timeErrors({ hours: '', longest: '', sessions: '' })).toHaveProperty('hours')
    expect(timeAnswersOf({ hours: '41', longest: '90', sessions: '4' })).toBeNull()
  })

  it('starts from the usual defaults without history', () => {
    expect(prefilledTime(null)).toEqual({ hours: '4', longest: '90', sessions: '4' })
  })

  it('starts from what was trained lately, in half hours', () => {
    // 170, 180 and 175 minutes: 2.9 hours a week.
    expect(prefilledTime(prefill([170, 180, 175]))).toEqual({ hours: '3', longest: '105', sessions: '3' })
    expect(prefilledTime(prefill([400, 380, 390])).hours).toBe('6,5')
  })
})

describe('the config a planning saves', () => {
  const answers = { hoursPerWeek: 5, longestMinutes: 120, maxSessions: 4 }

  it('puts the planned goals first, sets the time and starts the blocks today', () => {
    const base: CoachConfig = { ...config, goals: [raceGoal] }
    const planned = plannedConfig(base, [ftpGoal], answers, '2026-10-05')
    expect(planned.goals.map((goal) => goal.id)).toEqual(['ftp-300', '10k-sub36'])
    expect(planned.planStart).toBe('2026-10-05')
    expect(planned.profile).toMatchObject({
      weeklyHours: 5,
      weeklySessions: { min: 3, max: 4 },
      sessionMinutes: { min: 55, normal: 75, max: 120 },
    })
    expect(planned.profile.sports).toBe(config.profile.sports)
  })

  it('keeps the finished goal as a result and passes validation', () => {
    const result = { date: '2026-11-30', value: 296 }
    const asked = openGoals(config, 'ftp-300', '2026-12-01')
    expect(asked.map((goal) => goal.id)).toEqual(['10k-sub36'])
    const base = replanBase(config, 'ftp-300', result, ['10k-sub36'])
    expect(base.goals).toEqual([{ ...ftpGoal, outcome: result }])
    const draft = planningDraftFor(asked, TIME, ids)
    const goals = plannedGoals(draft, config.profile, '2026-12-01')!
    const saved = validateConfig(plannedConfig(base, goals, answers, '2026-12-01'))
    expect(saved.goals.map((goal) => [goal.id, goal.outcome ?? null])).toEqual([
      ['10k-sub36', null],
      ['ftp-300', result],
    ])
  })

  it('lets a goal without a result go', () => {
    expect(replanBase(config, 'ftp-300', null, []).goals.map((goal) => goal.id)).toEqual(['10k-sub36'])
  })

  it('asks only about goals still ahead, the steering one first', () => {
    const goals: readonly Goal[] = [
      { ...raceGoal, id: 'b-race', priority: 'B' },
      { ...ftpGoal, id: 'old', targetDate: '2026-08-01' },
      { ...ftpGoal, id: 'done', outcome: { date: '2026-08-01', value: 290 } },
      { ...ftpGoal, id: 'over' },
      { ...raceGoal, id: 'a-race' },
    ]
    expect(openGoals({ ...config, goals }, 'over', TODAY).map((goal) => goal.id)).toEqual(['a-race', 'b-race'])
  })
})

describe('a way out taken in the assessment', () => {
  const draft = planningDraftFor(config.goals, TIME, ids)

  it('raises the hours', () => {
    const next = withOption(draft, 'ftp-300', { kind: 'more-time', text: '', value: 6.5 }, TODAY)
    expect(next.time.hours).toBe('6,5')
    expect(next.first).toBe(draft.first)
  })

  it('moves the target and lets the label follow', () => {
    const next = withOption(draft, 'ftp-300', { kind: 'adjust', text: '', value: 290 }, TODAY)
    expect(plannedGoals(next, config.profile, TODAY)?.[0]).toMatchObject({ targetValue: 290, label: 'FTP 290 W' })
    const race = withOption(draft, '10k-sub36', { kind: 'adjust', text: '', value: 2235 }, TODAY)
    expect(race.second?.drafts.raceTime.target).toBe('37:15')
    expect(race.first).toBe(draft.first)
  })

  it('moves the date by whole weeks', () => {
    const next = withOption(draft, 'ftp-300', { kind: 'later', text: '', value: 16 }, TODAY)
    expect(next.first.drafts.ftp.targetDate).toBe(addDays(TODAY, 112))
  })

  it('changes nothing without a value', () => {
    expect(withOption(draft, 'ftp-300', { kind: 'later', text: '' }, TODAY)).toBe(draft)
  })
})

describe('the assessment before saving', () => {
  it('rates every planned goal and shows the weeks to the steering one', () => {
    const assessment = assess(config, prefill([240, 250, 245]), TODAY)
    expect(assessment.forecast.map((entry) => entry.goalId)).toEqual(ids)
    expect(assessment.season.at(-1)?.goalWeek).toBe(true)
    expect(assessment.firstTest).toBe(true)
  })

  it('works without the history', () => {
    const assessment = assess({ ...config, goals: [] }, null, TODAY)
    expect(assessment.forecast).toEqual([])
    expect(assessment.season.length).toBeGreaterThan(0)
    expect(assessment.firstTest).toBe(false)
  })
})
