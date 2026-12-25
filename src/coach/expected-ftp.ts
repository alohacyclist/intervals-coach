import type { Activity, ExpectedFtp, Wellness } from './types.ts'
import type { Completion } from './progression.ts'
import { addDays, diffDays } from './dates.ts'
import { FTP_PERCENT_PER_WEEK } from './feasibility.ts'
import { ctlBefore, isHardActivity } from './fitness.ts'
import { findTemplate } from './library.ts'
import { POWER_FACTOR } from './test-result.ts'

/**
 * What an FTP test would likely show today.
 *
 * intervals.icu's estimate only knows what the athlete has attempted: it rises
 * with an all-out effort and stands still, or sinks, through weeks of intervals
 * ridden exactly as prescribed. So the athlete who trains well and tests rarely
 * sees a number that says nothing happened. This reads the other half: the best
 * that was proven lately, and what the hard rides since usually add to it. It
 * gives the test a number to aim at, and the weeks before it a reason.
 *
 * It is a rule of thumb, at the rate the goal assessment already calls
 * realistic, and is shown as one: with a band, and never in place of a test.
 */

/** How far back a proof is looked for: one test interval and some room. Older than that, it is time to test. */
export const EXPECTED_LOOKBACK_DAYS = 112
/** The estimate has to rise by more than this to have been moved by an effort rather than by rounding. */
const RISE_WATTS = 0.5
/** A week earns the realistic gain with two hard rides; a third adds fatigue rather than fitness. */
const QUALITY_PER_WEEK = 2
const GAIN_PERCENT_PER_SESSION = FTP_PERCENT_PER_WEEK / QUALITY_PER_WEEK
/** A whole week without any training costs about this much. */
const IDLE_LOSS_PERCENT = 1
/** The setting may sit this far above the estimate of the test's own day and still be what the test showed. */
const TEST_AGREES_PERCENT = 3
const TEST_READ_DAYS = 3
/** A test and an estimate are no closer than this to the truth, whatever the training was. */
const MIN_SPREAD_PERCENT = 2
const WEEK = 7

type Proof = ExpectedFtp['proof']
type Reading = { readonly date: string; readonly value: number }

const rideReadings = (wellness: readonly Wellness[], from: string, today: string): readonly Reading[] =>
  wellness
    .flatMap((entry) => {
      const value = entry.eftpBySport.Ride
      return value !== undefined && value > 0 && entry.date >= from && entry.date <= today
        ? [{ date: entry.date, value }]
        : []
    })
    .sort((left, right) => left.date.localeCompare(right.date))

/** The days of completed FTP tests. A session that only resembled one proves nothing about the setting. */
const testDays = (completions: readonly Completion[], from: string, today: string): readonly string[] =>
  completions
    .filter((completion) => {
      const template = findTemplate(completion.templateId)
      return template?.sport === 'Ride' && template.measures === 'threshold' && completion.evidence !== 'similar'
    })
    .map((completion) => completion.date)
    .filter((date) => date >= from && date <= today)

/**
 * Everything that showed what the athlete can do. The estimate only rises when
 * an effort proves more, so each rise is a proof on its day; the first reading
 * is one of unknown age, dated where the search begins. A test is one too, at
 * the FTP set now — unless the estimate of its day says the setting is not
 * what it measured.
 */
const proofs = (
  readings: readonly Reading[],
  tests: readonly string[],
  ftp: number | null,
): readonly Proof[] => {
  const tested = (date: string): boolean => tests.some((day) => diffDays(day, date) >= 0 && diffDays(day, date) <= 1)
  const efforts = readings
    .filter((reading, index) => index === 0 || reading.value > readings[index - 1]!.value + RISE_WATTS)
    .map((reading): Proof => ({ ...reading, kind: tested(reading.date) ? 'test' : 'effort' }))
  const measured = tests.flatMap((date): readonly Proof[] => {
    if (ftp === null) return []
    const then = readings.find((reading) => reading.date >= date && diffDays(date, reading.date) <= TEST_READ_DAYS)
    const agrees = then === undefined || ftp <= then.value * (1 + TEST_AGREES_PERCENT / 100)
    return agrees ? [{ date, value: ftp, kind: 'test' }] : []
  })
  return [...efforts, ...measured].sort(
    (left, right) => left.date.localeCompare(right.date) || left.value - right.value,
  )
}

/** The best that was shown, on the last day it was shown: what was reached again counts from then. */
const latestBest = (all: readonly Proof[]): Proof | null => {
  const best = Math.max(...all.map((proof) => proof.value))
  return [...all].reverse().find((proof) => proof.value >= best - RISE_WATTS) ?? null
}

type Since = { readonly qualitySessions: number; readonly idleWeeks: number }

/** The training since the proof, week by week from the day after it. */
const trainingSince = (activities: readonly Activity[], proofDate: string, today: string): Since => {
  const ctlOn = ctlBefore(activities, today)
  const weeks = Math.ceil(diffDays(proofDate, today) / WEEK)
  return Array.from({ length: weeks }).reduce<Since>(
    (sum, _unused, index) => {
      const start = addDays(proofDate, 1 + index * WEEK)
      const end = addDays(start, WEEK - 1)
      const inWeek = activities.filter((activity) => activity.date >= start && activity.date <= end && activity.date <= today)
      const hardRides = inWeek.filter(
        (activity) => activity.sport === 'Ride' && isHardActivity(activity, ctlOn(activity.date)),
      ).length
      // Only a week that is over can have been empty.
      const idle = end < today && !inWeek.some((activity) => activity.load > 0)
      return {
        qualitySessions: sum.qualitySessions + Math.min(QUALITY_PER_WEEK, hardRides),
        idleWeeks: sum.idleWeeks + (idle ? 1 : 0),
      }
    },
    { qualitySessions: 0, idleWeeks: 0 },
  )
}

export const expectedFtp = (
  activities: readonly Activity[],
  wellness: readonly Wellness[],
  completions: readonly Completion[],
  /** The FTP the plan calculates with; null where the athlete does not ride by power. */
  ftp: number | null,
  today: string,
): ExpectedFtp | null => {
  const from = addDays(today, -EXPECTED_LOOKBACK_DAYS)
  const all = proofs(rideReadings(wellness, from, today), testDays(completions, from, today), ftp)
  const proof = all.length === 0 ? null : latestBest(all)
  if (proof === null) return null

  const since = trainingSince(activities, proof.date, today)
  const gainPercent = since.qualitySessions * GAIN_PERCENT_PER_SESSION - since.idleWeeks * IDLE_LOSS_PERCENT
  const value = Math.round(proof.value * (1 + gainPercent / 100))
  // Half of what the training is credited with may not have arrived, or as much again may have.
  const spread = Math.round(Math.max((value * MIN_SPREAD_PERCENT) / 100, Math.abs(value - proof.value) / 2))
  return {
    value,
    low: value - spread,
    high: value + spread,
    proof: { ...proof, value: Math.round(proof.value) },
    ...since,
    testWatts: Math.round(value / POWER_FACTOR),
  }
}
