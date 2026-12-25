import { describe, expect, it } from 'vitest'
import { EXPECTED_LOOKBACK_DAYS, expectedFtp } from '../src/coach/expected-ftp.ts'
import type { Completion } from '../src/coach/progression.ts'
import type { Activity, Wellness } from '../src/coach/types.ts'
import { addDays } from '../src/coach/dates.ts'
import { activity, TODAY, wellness } from './fixtures.ts'

/** Twenty minutes at threshold: a hard ride by its zones. */
const hardRide = (daysAgo: number): Activity =>
  activity(daysAgo, 'Ride', { id: `hard-${daysAgo}`, load: 80, zoneSeconds: { Z2: 2400, Z4: 1200 } })

const easyRide = (daysAgo: number): Activity =>
  activity(daysAgo, 'Ride', { id: `easy-${daysAgo}`, load: 45, intensity: 65, zoneSeconds: { Z2: 3600 } })

/**
 * The estimate as intervals.icu keeps it: 250 W, an all-out effort that proved
 * `proven` on its day, and from then a watt less every fortnight without another.
 */
const provenOn = (daysAgo: number, proven = 255, days = 100): readonly Wellness[] =>
  Array.from({ length: days + 1 }, (_unused, index) =>
    wellness(index, {
      eftpBySport: { Ride: index > daysAgo ? 250 : proven - Math.floor((daysAgo - index) / 14) },
    }),
  )

/** Two hard rides in each of the weeks since the proof, and a third where asked. */
const twoAWeek = (weeks: number, proofDaysAgo: number, third = false): readonly Activity[] =>
  Array.from({ length: weeks }).flatMap((_unused, week) => {
    const first = proofDaysAgo - 2 - week * 7
    return [hardRide(first), hardRide(first - 3), ...(third ? [hardRide(first - 4)] : [])]
  })

const test = (daysAgo: number, overrides: Partial<Completion> = {}): Completion => ({
  templateId: 'test-bike-ftp20',
  date: addDays(TODAY, -daysAgo),
  compliance: 95,
  activityId: `test-${daysAgo}`,
  variant: 'full',
  evidence: 'calendar',
  ...overrides,
})

const expected = (
  activities: readonly Activity[],
  entries: readonly Wellness[],
  completions: readonly Completion[] = [],
  ftp: number | null = 255,
) => expectedFtp(activities, entries, completions, ftp, TODAY)

describe('the FTP a test would likely show', () => {
  it('adds what two hard rides a week usually bring to the last proof', () => {
    const result = expected(twoAWeek(8, 56), provenOn(56))
    expect(result?.proof).toEqual({ value: 255, date: addDays(TODAY, -56), kind: 'effort' })
    expect(result?.qualitySessions).toBe(16)
    // 2.5 % a month, earned by two sessions a week: sixteen of them are 4.6 %.
    expect(result?.value).toBe(267)
  })

  it('says what to hold for the twenty minutes of the test', () => {
    expect(expected(twoAWeek(8, 56), provenOn(56))?.testWatts).toBe(281)
  })

  it('names a band rather than a single number', () => {
    expect(expected(twoAWeek(8, 56), provenOn(56))).toMatchObject({ low: 261, high: 273 })
    // Without any gain a test and an estimate are still two per cent apart.
    expect(expected([], provenOn(3))).toMatchObject({ value: 255, low: 250, high: 260 })
  })

  it('counts no more than two hard rides a week', () => {
    expect(expected(twoAWeek(8, 56, true), provenOn(56))?.qualitySessions).toBe(16)
  })

  it('credits nothing for easy riding, and takes nothing away for it', () => {
    const easy = Array.from({ length: 19 }, (_unused, index) => easyRide(index * 3 + 1))
    expect(expected(easy, provenOn(56))).toMatchObject({ value: 255, qualitySessions: 0, idleWeeks: 0 })
  })

  it('takes a per cent for every whole week without any training', () => {
    // Four weeks since the proof; the running one is not over and cannot be empty yet.
    expect(expected([], provenOn(28))).toMatchObject({ value: 247, idleWeeks: 3 })
  })

  it('does not call a week empty that was trained in another sport', () => {
    const runs = [activity(24, 'Run'), activity(17, 'Run'), activity(10, 'Run')]
    expect(expected(runs, provenOn(28))).toMatchObject({ value: 255, idleWeeks: 0 })
  })

  it('starts again from a new best', () => {
    const entries = provenOn(56).map((entry, index) =>
      index <= 14 ? { ...entry, eftpBySport: { Ride: 258 } } : entry,
    )
    const result = expected(twoAWeek(8, 56), entries)
    expect(result?.proof).toMatchObject({ value: 258, date: addDays(TODAY, -14) })
    expect(result?.qualitySessions).toBe(4)
  })

  it('keeps the older proof when a later effort showed less', () => {
    // Intervals ridden as prescribed lift the estimate a little, and prove nothing new.
    const entries = provenOn(56).map((entry, index) =>
      index <= 14 ? { ...entry, eftpBySport: { Ride: 253 } } : entry,
    )
    expect(expected(twoAWeek(8, 56), entries)?.proof).toMatchObject({ value: 255, date: addDays(TODAY, -56) })
  })

  it('dates the first reading where the search begins', () => {
    const flat = Array.from({ length: 200 }, (_unused, index) => wellness(index, { eftpBySport: { Ride: 250 } }))
    expect(expected([], flat)?.proof.date).toBe(addDays(TODAY, -EXPECTED_LOOKBACK_DAYS))
  })

  it('knows a proof that was a test', () => {
    expect(expected([], provenOn(56), [test(56)])?.proof.kind).toBe('test')
  })

  it('starts from the FTP set at the last test where the test showed more than the estimate', () => {
    const result = expected(twoAWeek(8, 56), provenOn(56), [test(56)], 260)
    expect(result?.proof).toEqual({ value: 260, date: addDays(TODAY, -56), kind: 'test' })
  })

  it('starts from the test alone without an estimate', () => {
    const result = expected(twoAWeek(4, 28), [], [test(28)], 280)
    expect(result).toMatchObject({ value: 286, proof: { value: 280, kind: 'test' } })
  })

  it('does not date a setting by a test that measured something else', () => {
    // 280 W set, 255 W ridden: the test was not adopted, so the setting is no proof of that day.
    const result = expected([], provenOn(56), [test(56)], 280)
    expect(result?.proof.value).toBe(255)
  })

  it('reads nothing into a session that only resembled a test', () => {
    expect(expected([], [], [test(28, { evidence: 'similar' })], 280)).toBeNull()
  })

  it('has nothing to say without a proof', () => {
    expect(expected(twoAWeek(8, 56), [])).toBeNull()
    expect(expected([], [], [test(28)], null)).toBeNull()
  })
})
