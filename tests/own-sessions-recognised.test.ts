import { describe, expect, it } from 'vitest'
import { mapPaceZoneTimes } from '../server/intervals.ts'
import { deliveredStimuli, isHardActivity } from '../src/coach/fitness.ts'
import { percentages } from '../src/coach/format.ts'
import { LIBRARY, flattenBlocks, intensityClass, namesOf } from '../src/coach/library.ts'
import { allOutSeconds, withCpTests } from '../src/coach/cp-test.ts'
import { type Completion, withOfferedLong, withProvenWork } from '../src/coach/progression.ts'
import { buildSession } from '../src/coach/session.ts'
import type { Activity, SessionVariant, WorkoutTemplate } from '../src/coach/types.ts'
import { estimateSeconds } from '../src/coach/variant.ts'
import { BIKE_THRESHOLD, RUN_THRESHOLD, SWIM_THRESHOLD, TODAY, activity, triConfig } from './fixtures.ts'

/**
 * The plan calls a stimulus missing until it recognises it. So every session it
 * can propose, done exactly as prescribed, has to be recognised afterwards — in
 * every length on offer, and with or without zones.
 */
const THRESHOLDS = { Ride: BIKE_THRESHOLD, Run: RUN_THRESHOLD, Swim: SWIM_THRESHOLD }
const roomy = {
  ...triConfig,
  profile: { ...triConfig.profile, sessionMinutes: { min: 40, normal: 60, max: 150 } },
}
const PACE_TOPS = [77.5, 87.7, 94.3, 100, 103.4, 111.5, 999]
const POWER_ZONES = [
  ['Z1', 56],
  ['Z2', 76],
  ['Z3', 91],
  ['Z4', 106],
  ['Z5', 121],
  ['Z6', 151],
  ['Z7', Number.POSITIVE_INFINITY],
] as const

const done = (template: WorkoutTemplate, variant: SessionVariant): Activity => {
  const pieces = flattenBlocks(variant.blocks).map((step) => {
    const values = percentages(step.target)
    return {
      seconds: estimateSeconds(step.duration, THRESHOLDS[template.sport]),
      percent: values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length,
    }
  })
  const secondsWhere = (inside: (percent: number) => boolean) =>
    pieces.filter((piece) => inside(piece.percent)).reduce((sum, piece) => sum + piece.seconds, 0)
  const power = Object.fromEntries(
    POWER_ZONES.map(([zone, below], index) => {
      const from = POWER_ZONES[index - 1]?.[1] ?? 0
      return [zone, secondsWhere((percent) => percent >= from && percent < below)]
    }),
  )
  const pace = PACE_TOPS.map((top, index) =>
    secondsWhere((percent) => percent <= top && (index === 0 || percent > (PACE_TOPS[index - 1] ?? 0))),
  )
  const seconds = secondsWhere(() => true)
  const squared = pieces.reduce((sum, piece) => sum + piece.seconds * (piece.percent / 100) ** 2, 0)
  return activity(1, template.sport, {
    name: variant.name,
    load: variant.load,
    intensity: Math.round(Math.sqrt(squared / seconds) * 100),
    movingTimeSec: seconds,
    zoneSeconds:
      template.sport === 'Run'
        ? mapPaceZoneTimes(pace, PACE_TOPS)
        : { ...power, SS: secondsWhere((percent) => percent >= 84 && percent < 98) },
  })
}

const cases = LIBRARY.flatMap((template) =>
  buildSession(template, roomy, '', TODAY).variants.map((variant) => ({
    label: `${variant.name} (${variant.tier}, ${template.sport})`,
    template,
    session: done(template, variant),
  })),
)

/** A few minutes all out hardly show as time in zone; the app knows a CP test by its power, as the plan does. */
const asKnown = (template: WorkoutTemplate, session: Activity): Activity => {
  const seconds = allOutSeconds(template)
  if (seconds === null) return session
  const ftp = BIKE_THRESHOLD.metric === 'power' ? BIKE_THRESHOLD.ftp : 0
  const best = { seconds, watts: ftp * 1.2, date: session.date, activityId: session.id }
  const completions = withCpTests([], [{ date: session.date, recommended: null, templateIds: [template.id] }], [best], ftp)
  return withProvenWork([session], completions)[0]!
}

describe('every session this app proposes, done as prescribed', () => {
  it.each(cases)('$label is recognised', ({ template, session: ridden }) => {
    const session = asKnown(template, ridden)
    const unzoned = asKnown(template, { ...ridden, zoneSeconds: {} })
    expect(deliveredStimuli(session)).toContain(template.stimulus)
    expect(deliveredStimuli(unzoned)).toContain(template.stimulus)
    if (intensityClass(template.stimulus) === 'hard') {
      expect(isHardActivity(session)).toBe(true)
      expect(isHardActivity(unzoned)).toBe(true)
      expect(isHardActivity({ ...session, name: 'Köln Training' })).toBe(true)
    }
  })

  it('goes by its name in either language', () => {
    for (const template of LIBRARY.filter((entry) => intensityClass(entry.stimulus) !== 'hard')) {
      for (const name of namesOf(template.id)) {
        expect(deliveredStimuli(activity(1, template.sport, { name })), name).toContain(template.stimulus)
      }
    }
  })
})

describe('a name is not hard work', () => {
  it('keeps an easy ride easy that was paired with intervals', () => {
    const easy = activity(1, 'Ride', { name: 'VO2max 5x4min', load: 45, intensity: 62, zoneSeconds: { Z1: 900, Z2: 2700 } })
    expect(deliveredStimuli(easy)).not.toContain('VO2')
    expect(isHardActivity(easy)).toBe(false)
  })

  it('takes the word of the name only in its own sport', () => {
    expect(deliveredStimuli(activity(1, 'Ride', { name: 'Langer Lauf 60min' }))).not.toContain('LONG')
  })
})

describe('the long session offered at an hour', () => {
  const hour = activity(1, 'Run', { name: 'Köln Laufen', load: 59, intensity: 72, zoneSeconds: { Z2: 3600 } })
  const completion = (templateId: string): Completion => ({
    templateId,
    date: hour.date,
    compliance: null,
    activityId: hour.id,
    variant: 'short',
    evidence: 'similar',
  })
  const stimuliAfter = (run: Activity, templateId: string) =>
    withOfferedLong([run], [completion(templateId)]).flatMap(deliveredStimuli)

  it('counts as long on the day it was offered, whatever the watch called it', () => {
    expect(stimuliAfter(hour, 'run-long-80')).toContain('LONG')
  })

  it('stays an easy hour on any other day, and when it was much shorter', () => {
    expect(stimuliAfter(hour, 'run-easy-strides')).not.toContain('LONG')
    expect(stimuliAfter({ ...hour, movingTimeSec: 2400 }, 'run-long-80')).not.toContain('LONG')
  })
})
