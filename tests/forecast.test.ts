import { describe, expect, it } from 'vitest'
import { forecastGoals } from '../src/coach/forecast.ts'
import type { ForecastContext } from '../src/coach/forecast.ts'
import { addDays, startOfWeek } from '../src/coach/dates.ts'
import { completionsFrom } from '../src/coach/progression.ts'
import type { CoachConfig, Goal } from '../src/coach/types.ts'
import { weeklyMinutes } from '../src/coach/volume.ts'
import { activity, config, plannedEvent, TODAY } from './fixtures.ts'

const ftpGoal = config.goals[0]!
const runGoal = config.goals[1]!

const withFtp = (ftp: number, profile: Partial<CoachConfig['profile']> = {}): CoachConfig => ({
  ...config,
  profile: {
    ...config.profile,
    ...profile,
    sports: [{ sport: 'Ride', threshold: { metric: 'power', ftp } }, ...config.profile.sports.slice(1)],
  },
})

const forecast = (goal: Goal, setup: CoachConfig = config, context: Partial<ForecastContext> = {}) =>
  forecastGoals({ ...setup, goals: [goal] }, { today: TODAY, ...context })[0]!

/** Eight complete weeks of the same length, ending with last week. */
const weeksOf = (minutes: number) => ({
  today: TODAY,
  weeklyMinutes: Array.from({ length: 8 }, (_unused, index) => ({
    start: addDays(startOfWeek(TODAY), -7 * (8 - index)),
    minutes,
    runMinutes: 0,
  })),
})

const kinds = (goal: Goal, setup?: CoachConfig, context?: Partial<ForecastContext>) =>
  forecast(goal, setup, context).options.map((option) => option.kind)

describe('where a goal stands today', () => {
  it('starts from the FTP measured now, not from the value entered at plan start', () => {
    expect(forecast(ftpGoal, withFtp(289)).currentValue).toBe(289)
  })

  it('counts the weeks left', () => {
    const { weeksLeft } = forecast(ftpGoal)
    expect(weeksLeft).toBeGreaterThan(12)
    expect(weeksLeft).toBeLessThan(13)
  })

  it('leaves a goal out once its day is gone, and keeps it on the day itself', () => {
    const on = (targetDate: string) =>
      forecastGoals({ ...config, goals: [{ ...ftpGoal, targetDate }] }, { today: TODAY })
    expect(on(addDays(TODAY, -1))).toEqual([])
    expect(on(TODAY)).toHaveLength(1)
  })

  it('says so when the goal is already reached', () => {
    const reached = forecast(ftpGoal, withFtp(305))
    expect(reached.message).toContain('erreicht')
    expect(reached).toMatchObject({ verdict: 'likely', range: null, options: [] })
  })

  it('projects the current race time from the threshold pace', () => {
    // 236 s/km threshold is an hour at 15.25 km, which Riegel scales to 38:21 over 10 km.
    const run = forecast(runGoal)
    expect(run.currentValue).toBe(2301)
    expect(run.message).toContain('Stand heute 38:21 auf 10 km')
    expect(run.message).toContain('Schwellenpace')
  })

  it('holds CSS for about half an hour, so a swim projection is not an hour pace', () => {
    // CSS 1:45/100 m: the 400 m a few seconds per 100 m quicker, 1500 m close to CSS.
    const swimmer: CoachConfig = {
      ...config,
      profile: {
        ...config.profile,
        sports: [{ sport: 'Swim', threshold: { metric: 'swimPace', cssSecPer100m: 105 } }],
      },
    }
    const swim = (distanceKm: number, target: number): Goal => ({
      id: `swim-${distanceKm}`,
      sport: 'Swim',
      kind: 'raceTime',
      label: 'Schwimmen',
      targetValue: target,
      currentValue: target + 60,
      distanceKm,
      priority: 'A',
    })
    expect(forecast(swim(0.4, 380), swimmer).currentValue).toBe(402)
    const olympic = forecast(swim(1.5, 1500), swimmer)
    expect(olympic.currentValue).toBe(1569)
    expect(olympic.message).toContain('1500 m')
    expect(olympic.message).toContain('1:45/100m')
    expect(olympic.message).toContain('CSS')
  })

  it('does not invent 10 km when a race goal has no distance', () => {
    const run = forecast({ ...runGoal, distanceKm: undefined })
    expect(run.currentValue).toBe(runGoal.currentValue)
    expect(run.message).not.toContain('10 km')
    expect(run.message).toContain('ohne Distanz')
  })

  it('writes a half marathon range with hours', () => {
    const half = forecast({ ...runGoal, distanceKm: 21.1, targetValue: 4800 })
    expect(half.message).toContain('auf 21,1 km')
    expect(half.message).toMatch(/Termin: 1:\d\d:\d\d–1:\d\d:\d\d\./)
  })
})

describe('the range until the goal date', () => {
  it('gives training as usual the lower half of what twelve weeks bring', () => {
    // Nearly thirteen weeks: 2 to 6 % of 280 W is 286 to 297 W, the lower half ends at 292 W.
    const usual = forecast(ftpGoal)
    expect(usual.range).toEqual({ low: 286, high: 292 })
    expect(usual.message).toBe('Schätzung bis zum Termin: 286–292 W.')
    expect(usual.basis).toBe('assumption')
  })

  it('stays in the lower half when the weeks ahead hold what was trained anyway', () => {
    expect(forecast(ftpGoal, config, { history: weeksOf(180) }).range).toEqual({ low: 286, high: 292 })
  })

  it('moves to the upper half with a quarter more time than usual', () => {
    const more = forecast(ftpGoal, withFtp(280, { weeklyHours: 4 }), { history: weeksOf(180) })
    expect(more.range).toEqual({ low: 292, high: 297 })
  })

  it('does not care whether the sessions carried load', () => {
    const weeks = [9, 16, 23, 30, 37].flatMap((daysAgo) => [activity(daysAgo, 'Ride'), activity(daysAgo + 2, 'Run')])
    const blind = weeks.map((entry) => ({ ...entry, load: 0, averageHr: null }))
    const seen = forecast(ftpGoal, config, { history: { today: TODAY, weeklyMinutes: weeklyMinutes(weeks, TODAY) } })
    const unseen = forecast(ftpGoal, config, { history: { today: TODAY, weeklyMinutes: weeklyMinutes(blind, TODAY) } })
    expect(unseen).toEqual(seen)
  })

  it('calls a goal in the lower part likely, in the upper part possible, beyond it unlikely', () => {
    expect(forecast(ftpGoal, withFtp(292)).verdict).toBe('likely')
    expect(forecast(ftpGoal, withFtp(289)).verdict).toBe('possible')
    expect(forecast(ftpGoal).verdict).toBe('unlikely')
    expect(forecast({ ...ftpGoal, targetValue: 560 }).verdict).toBe('unlikely')
  })

  it('gives every further twelve weeks less than the ones before', () => {
    const at = (weeks: number) => forecast({ ...ftpGoal, targetDate: addDays(TODAY, weeks * 7) }).range!.high - 280
    expect(at(12)).toBe(11)
    expect(at(24) - at(12)).toBeLessThan(at(12))
    expect(at(36) - at(24)).toBeLessThan(at(24) - at(12))
  })
})

describe('a former best', () => {
  const best = (value: number, year = 2025) => forecast({ ...ftpGoal, formerBest: { value, year } }).range!

  it('widens only the upper edge', () => {
    expect(best(300)).toEqual({ low: 286, high: 297 })
  })

  it('doubles the pace only up to the best', () => {
    expect(best(285).high).toBeGreaterThan(292)
    expect(best(285).high).toBeLessThan(best(300).high)
    expect(best(300).high).toBeLessThan(best(400).high)
  })

  it('counts for three years', () => {
    expect(best(300, 2023).high).toBe(297)
    expect(best(300, 2022).high).toBe(292)
  })

  it('means nothing once it is passed', () => {
    expect(best(275).high).toBe(292)
  })
})

describe('own measurements', () => {
  const tests = (daysApart: number) => [
    { sport: 'Ride' as const, date: addDays(TODAY, -7 - daysApart), value: 270 },
    { sport: 'Ride' as const, date: addDays(TODAY, -7), value: 280 },
  ]

  it('replace the assumed range once two tests lie eight weeks apart', () => {
    // 270 to 280 W in nine weeks is 4.9 % per twelve weeks: the range runs from half of it up to it.
    const own = forecast(ftpGoal, config, { measurements: tests(63) })
    expect(own.basis).toBe('measured')
    expect(own.range).toEqual({ low: 287, high: 294 })
    expect(own.message).toBe('Aus deinen Tests geschätzt bis zum Termin: 287–294 W.')
  })

  it('leave the halves and the former best out', () => {
    const goal = { ...ftpGoal, formerBest: { value: 300, year: 2025 } }
    const own = forecast(goal, withFtp(280, { weeklyHours: 4 }), { history: weeksOf(180), measurements: tests(63) })
    expect(own.range).toEqual({ low: 287, high: 294 })
  })

  it('do not count closer together, or for another sport', () => {
    expect(forecast(ftpGoal, config, { measurements: tests(49) }).basis).toBe('assumption')
    expect(forecast(runGoal, config, { measurements: tests(63) }).basis).toBe('assumption')
  })

  it('never promise more than the assumption allows at all', () => {
    const lucky = [{ ...tests(63)[0]!, value: 200 }, tests(63)[1]!]
    // Twice the upper rate: 12 % per twelve weeks.
    expect(forecast(ftpGoal, config, { measurements: lucky }).range!.high).toBe(315)
  })
})

describe('the ways out', () => {
  it('are left out for a likely goal', () => {
    expect(kinds(ftpGoal, withFtp(292))).toEqual([])
  })

  it('offer more time where the upper half would be enough', () => {
    const tight = forecast(ftpGoal, withFtp(289), { history: weeksOf(180) })
    expect(tight.options.map((option) => option.kind)).toEqual(['more-time', 'adjust', 'later'])
    expect(tight.options[0]).toMatchObject({
      value: 4,
      text: 'Mehr Zeit: ab 4 h pro Woche sind bis zu 307 W drin.',
    })
  })

  it('do not offer more time without knowing what a usual week is', () => {
    expect(kinds(ftpGoal, withFtp(289))).toEqual(['adjust', 'later'])
  })

  it('do not offer more time to someone who already plans more', () => {
    const more = withFtp(280, { weeklyHours: 4 })
    expect(kinds(ftpGoal, more, { history: weeksOf(180) })).toEqual(['adjust', 'later'])
  })

  it('name the goal the date can carry and when the goal itself comes into reach', () => {
    const [adjust, later] = forecast(ftpGoal).options
    expect(adjust).toMatchObject({ value: 289, text: 'Ziel anpassen: 289 W wäre wahrscheinlich, 292 W möglich.' })
    expect(later?.text).toBe('Später: frühestens in 7 Monaten.')
  })

  it('leave only a new goal when the old one is far beyond every range', () => {
    const thirty = { ...runGoal, targetValue: 1800 }
    expect(forecast(thirty).verdict).toBe('unlikely')
    expect(kinds(thirty)).toEqual(['adjust'])
    expect(kinds(thirty, config, { history: weeksOf(180) })).toEqual(['adjust'])
  })
})

describe('a goal without a date', () => {
  const open = { ...ftpGoal, targetDate: undefined }

  it('says when it comes into reach', () => {
    const near = forecast(open, withFtp(289))
    expect(near).toMatchObject({ weeksLeft: null, range: null, verdict: 'likely', options: [] })
    expect(near.message).toBe('Kein Termin. Erreichbar in rund 3–8 Monaten (Schätzung).')
  })

  it('offers a goal for the year when it never does', () => {
    const far = forecast({ ...open, targetValue: 400 })
    expect(far.verdict).toBe('unlikely')
    expect(far.message).toContain('außer Reichweite')
    expect(far.options.map((option) => option.kind)).toEqual(['adjust'])
    expect(far.options[0]?.text).toContain('in einem Jahr')
  })
})

describe('a threshold nobody tested', () => {
  const tested = (() => {
    const event = plannedEvent(30, 'test-bike-ftp20', { externalId: 'coach:2026-08-03:test-bike-ftp20' })
    return completionsFrom([event], [activity(30, 'Ride', { pairedEventId: event.id, compliance: 95 })])
  })()

  it('makes the forecast a first estimate', () => {
    const first = forecast(ftpGoal, config, { completions: [] })
    expect(first.firstEstimate).toBe(true)
    expect(first.message).toBe('Schätzung bis zum Termin: 286–292 W. Erste Schätzung, bis dein Test da ist.')
  })

  it('stops being one with the test, and is not claimed without knowing', () => {
    expect(forecast(ftpGoal, config, { completions: tested }).firstEstimate).toBe(false)
    expect(forecast(runGoal, config, { completions: tested }).firstEstimate).toBe(true)
    expect(forecast(ftpGoal).firstEstimate).toBe(false)
  })
})
