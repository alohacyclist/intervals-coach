import { describe, expect, it } from 'vitest'
import type { AthleteProfile } from '../src/coach/types.ts'
import { draftFromGoal, emptyGoalDraft, goalErrors, goalFromDraft } from '../src/ui/goal-draft.ts'
import { config, TODAY } from './fixtures.ts'

const tri: AthleteProfile = {
  ...config.profile,
  sports: [
    ...config.profile.sports,
    { sport: 'Swim', threshold: { metric: 'swimPace', cssSecPer100m: 105 } },
  ],
}
const runOnly: AthleteProfile = { ...config.profile, sports: [config.profile.sports[1]!] }

const race = (patch: Partial<ReturnType<typeof emptyGoalDraft>>) => ({
  ...emptyGoalDraft('race', 'raceTime', 'Run'),
  ...patch,
})

describe('a race goal typed into the form', () => {
  it('reads a half marathon with hours', () => {
    const goal = goalFromDraft(race({ distance: '21,1', current: '1:52:00', target: '1:45:00' }), tri, TODAY)
    expect(goal).toMatchObject({ distanceKm: 21.1, currentValue: 6720, targetValue: 6300, sport: 'Run' })
    expect(goal?.label).toBe('21,1 km Laufen in 1:45:00')
  })

  it('takes swim distances in metres', () => {
    const goal = goalFromDraft(race({ sport: 'Swim', distance: '1500', target: '25:00' }), tri, TODAY)
    expect(goal?.distanceKm).toBe(1.5)
    expect(goal?.label).toBe('1500 m Schwimmen in 25:00')
  })

  it('infers the current time from the threshold when left blank', () => {
    const goal = goalFromDraft(race({ distance: '10', target: '36:00' }), tri, TODAY)
    expect(goal?.currentValue).toBe(2301)
  })

  it('asks for the current time where no pace can predict it', () => {
    const ride = race({ sport: 'Ride', distance: '40', target: '1:05:00' })
    expect(goalErrors(ride, tri, TODAY).current).toBeDefined()
    expect(goalFromDraft({ ...ride, current: '1:10:00' }, tri, TODAY)?.currentValue).toBe(4200)
  })

  it('requires a distance instead of assuming 10 km', () => {
    const errors = goalErrors(race({ target: '36:00' }), tri, TODAY)
    expect(errors.distance).toContain('km')
    expect(goalErrors(race({ sport: 'Swim', target: '25:00' }), tri, TODAY).distance).toContain(' m ')
    expect(goalFromDraft(race({ target: '36:00' }), tri, TODAY)).toBeNull()
  })

  it('flags an unreadable time and an empty target', () => {
    const errors = goalErrors(race({ distance: '10', current: '38', target: '' }), tri, TODAY)
    expect(errors.current).toContain('h:mm:ss')
    expect(errors.target).toBeDefined()
  })

  it('rejects a target date that has already passed', () => {
    const errors = goalErrors(race({ distance: '10', target: '36:00', targetDate: '2020-01-01' }), tri, TODAY)
    expect(errors.targetDate).toContain('Vergangenheit')
  })

  it('lets a stored goal keep a date that has since passed', () => {
    const stored = race({ distance: '10', target: '36:00', targetDate: '2020-01-01' })
    expect(goalErrors(stored, tri, null)).toEqual({})
  })
})

describe('an FTP goal typed into the form', () => {
  it('starts from the FTP in the profile', () => {
    const goal = goalFromDraft({ ...emptyGoalDraft('ftp', 'ftp', 'Ride'), target: '300' }, tri, TODAY)
    expect(goal).toMatchObject({ sport: 'Ride', currentValue: 280, targetValue: 300, label: 'FTP 300 W' })
  })

  it('cannot be set without a bike to measure it on', () => {
    const draft = { ...emptyGoalDraft('ftp', 'ftp', 'Ride'), target: '300' }
    expect(goalErrors(draft, runOnly, TODAY).target).toContain('Rad')
  })
})

describe('an existing goal in the settings', () => {
  it('comes back unchanged when nothing is edited', () => {
    for (const goal of config.goals) {
      expect(goalFromDraft(draftFromGoal(goal), config.profile, TODAY)).toEqual({
        ...goal,
        currentValue: goal.kind === 'ftp' ? 280 : goal.currentValue,
      })
    }
  })

  it('keeps priority B', () => {
    const draft = { ...draftFromGoal(config.goals[1]!), priority: 'B' as const }
    expect(goalFromDraft(draft, config.profile, TODAY)?.priority).toBe('B')
  })
})

describe('a best from earlier years', () => {
  const ftp = { ...emptyGoalDraft('ftp', 'ftp', 'Ride'), target: '300' }

  it('is saved with its year and comes back into the form', () => {
    const goal = goalFromDraft({ ...ftp, formerBest: '310', formerYear: '2023' }, config.profile, TODAY)
    expect(goal?.formerBest).toEqual({ value: 310, year: 2023 })
    expect(draftFromGoal(goal!)).toMatchObject({ formerBest: '310', formerYear: '2023' })
  })

  it('is a time for a race', () => {
    const draft = race({ distance: '10', target: '36:00', formerBest: '35:40', formerYear: '2022' })
    const goal = goalFromDraft(draft, config.profile, TODAY)
    expect(goal?.formerBest).toEqual({ value: 2140, year: 2022 })
    expect(draftFromGoal(goal!).formerBest).toBe('35:40')
  })

  it('stays away when both fields are empty', () => {
    expect(goalFromDraft(ftp, config.profile, TODAY)).not.toHaveProperty('formerBest')
  })

  it('counts only whole: a value needs its year', () => {
    expect(goalErrors({ ...ftp, formerBest: '310' }, config.profile, TODAY)).toEqual({ formerYear: 'Jahr, z. B. 2023' })
    expect(goalErrors({ ...ftp, formerYear: '23' }, config.profile, TODAY)).toMatchObject({
      formerBest: 'Bester FTP in Watt, z. B. 310',
      formerYear: 'Jahr, z. B. 2023',
    })
    expect(goalFromDraft({ ...ftp, formerBest: '310' }, config.profile, TODAY)).toBeNull()
  })
})

describe('the taper switch', () => {
  it('is on for a new goal and stores nothing while it stays on', () => {
    const goal = goalFromDraft(race({ distance: '10', target: '36:00' }), tri, TODAY)
    expect(goal).not.toHaveProperty('taper')
  })

  it('keeps a goal switched off, and reads it back', () => {
    const goal = goalFromDraft(race({ distance: '10', target: '36:00', taper: false }), tri, TODAY)
    expect(goal?.taper).toBe(false)
    expect(draftFromGoal(goal!).taper).toBe(false)
  })
})
