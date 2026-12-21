import { describe, expect, it } from 'vitest'
import { planDays } from '../src/coach/engine.ts'
import { buildState } from '../src/coach/state.ts'
import { deliveredStimuli, inferStimulus, isHardActivity } from '../src/coach/fitness.ts'
import { completionsFrom } from '../src/coach/progression.ts'
import { activity, baselineWellness, config, plannedEvent, TODAY, wellness } from './fixtures.ts'

/** Six weeks of ordinary training, none of it long: the long run is due. */
const history = Array.from({ length: 21 }, (_unused, index) => {
  const daysAgo = 3 + index * 2
  return index % 2 === 0
    ? activity(daysAgo, 'Ride', { load: 60, intensity: 72, movingTimeSec: 3600, zoneSeconds: { Z1: 900, Z2: 2700 } })
    : activity(daysAgo, 'Run', { load: 50, intensity: 72, movingTimeSec: 3000, zoneSeconds: { Z1: 600, Z2: 2400 } })
})

/** Yesterday: a long run just short of 90 minutes, with a stretch of tempo in it. */
const yesterdaysLongRun = activity(1, 'Run', {
  load: 98,
  intensity: 82,
  movingTimeSec: 88 * 60,
  zoneSeconds: { Z1: 600, Z2: 3780, Z3: 900 },
})

const measured = ['test-bike-ftp20', 'test-run-thr20'].flatMap((templateId) => {
  const event = plannedEvent(20, templateId, { externalId: `coach:2026-08-01:${templateId}` })
  const act = activity(20, 'Ride', { load: 80, pairedEventId: event.id, compliance: 95 })
  return completionsFrom([event], [act])
})

const roomy = { ...config, profile: { ...config.profile, sessionMinutes: { min: 45, normal: 60, max: 120 } } }

const stateFrom = (activities: Parameters<typeof buildState>[0]) =>
  buildState(activities, [wellness(0), ...baselineWellness()], TODAY)

describe('a long run done is a long run', () => {
  it('counts a run a few minutes short of 90 as long', () => {
    const run = activity(1, 'Run', { load: 70, intensity: 70, movingTimeSec: 85 * 60 })
    expect(inferStimulus(run)).toBe('LONG')
  })

  it('keeps the long ride at 90 minutes', () => {
    const ride = activity(1, 'Ride', { load: 70, intensity: 70, movingTimeSec: 85 * 60 })
    expect(deliveredStimuli(ride)).not.toContain('LONG')
  })

  it('keeps the long run when tempo in it files it as tempo', () => {
    expect(inferStimulus(yesterdaysLongRun)).toBe('TEMPO')
    expect(deliveredStimuli(yesterdaysLongRun)).toEqual(expect.arrayContaining(['TEMPO', 'LONG']))
  })

  it('keeps the long run of a session without zones filed as tempo', () => {
    const unzoned = { ...yesterdaysLongRun, zoneSeconds: {} }
    expect(deliveredStimuli(unzoned)).toEqual(expect.arrayContaining(['TEMPO', 'LONG']))
  })

  it('remembers yesterday’s long run', () => {
    const recency = stateFrom([...history, yesterdaysLongRun]).recency
    expect(recency.find((entry) => entry.sport === 'Run' && entry.stimulus === 'LONG')?.daysAgo).toBe(1)
  })
})

describe('a big day is a hard day', () => {
  const easyButBig = activity(1, 'Run', {
    load: 98,
    intensity: 76,
    movingTimeSec: 88 * 60,
    zoneSeconds: { Z1: 900, Z2: 4380 },
  })

  it('counts a load well above the usual day as hard, whatever the zones', () => {
    expect(isHardActivity(easyButBig, 40)).toBe(true)
  })

  it('leaves the same load easy for an athlete who carries it every day', () => {
    expect(isHardActivity(easyButBig, 80)).toBe(false)
  })

  it('never counts a load below the shortest planned long run as hard by load alone', () => {
    expect(isHardActivity({ ...easyButBig, load: 70 }, 20)).toBe(false)
  })

  it('counts yesterday’s long run in the week’s state as hard', () => {
    const state = stateFrom([...history, yesterdaysLongRun])
    expect(state.daysSinceHard.Run).toBe(1)
  })
})

describe('the day after a long run', () => {
  it('proposes neither another long run nor a hard day', () => {
    const [today] = planDays(stateFrom([...history, yesterdaysLongRun]), roomy, 1, measured)

    expect(today?.dayType).not.toBe('KEY')
    expect(today?.options.some((option) => option.sport === 'Run' && option.template.stimulus === 'LONG')).toBe(false)
  })

  it('still proposes the long run when it really is due', () => {
    const days = planDays(stateFrom(history), roomy, 7, measured)
    const runs = days.flatMap((day) => day.options).filter((option) => option.sport === 'Run')

    expect(runs.map((option) => option.template.stimulus)).toContain('LONG')
  })
})
