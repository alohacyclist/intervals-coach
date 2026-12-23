import { describe, expect, it } from 'vitest'
import { planDays } from '../src/coach/engine.ts'
import { buildState } from '../src/coach/state.ts'
import { deliveredStimuli, isHardActivity } from '../src/coach/fitness.ts'
import { completionsFrom } from '../src/coach/progression.ts'
import { activity, baselineWellness, config, plannedEvent, TODAY, wellness } from './fixtures.ts'

const easyZones = { Z2: 2650, Z3: 300 }
const run = (name: string, load = 55) =>
  activity(1, 'Run', { name, load, intensity: 74, movingTimeSec: 2950, zoneSeconds: easyZones })

const hills = run('Running up that hill 10x')

const history = Array.from({ length: 20 }, (_unused, index) =>
  activity(3 + index * 2, index % 2 === 0 ? 'Ride' : 'Run', {
    load: 50,
    intensity: 70,
    zoneSeconds: { Z1: 600, Z2: 3000 },
  }),
)

const measured = ['test-bike-ftp20', 'test-run-thr20'].flatMap((templateId) => {
  const event = plannedEvent(20, templateId, { externalId: `coach:2026-08-01:${templateId}` })
  const act = activity(20, 'Ride', { load: 80, pairedEventId: event.id, compliance: 95 })
  return completionsFrom([event], [act])
})

const stateFrom = (activities: Parameters<typeof buildState>[0]) =>
  buildState(activities, [wellness(0), ...baselineWellness()], TODAY)

describe('hill repeats and sprints', () => {
  it.each([
    'Running up that hill 10x',
    'Hügelsprints 8x20s',
    'Köln - Hill sprints 8x20s',
    '6 x Berg',
    'Bergsprints',
    'Hill repeats',
  ])('reads "%s" as sprints and as hard', (name) => {
    expect(deliveredStimuli(run(name))).toContain('NEURO')
    expect(isHardActivity(run(name))).toBe(true)
  })

  it.each(['Notting Hill Running', 'Heidelberg Laufen', 'Bergisch Gladbach 10x', 'Heidelberg 5x1km', 'Lauf am Berg'])(
    'does not take "%s" for sprints',
    (name) => {
      expect(deliveredStimuli(run(name))).not.toContain('NEURO')
      expect(isHardActivity(run(name))).toBe(false)
    },
  )

  it('sees sprints in the pace of a run named after a place, but not in intervals', () => {
    const named = (zoneSeconds: Record<string, number>) => ({ ...run('Köln Laufen'), zoneSeconds })
    expect(deliveredStimuli(named({ Z2: 2460, Z5: 160 }))).toContain('NEURO')
    expect(deliveredStimuli(named({ Z2: 1560, Z5: 1416 }))).not.toContain('NEURO')
    expect(deliveredStimuli(named({ Z2: 1500, Z4: 400, Z5: 300 }))).not.toContain('NEURO')
  })

  it('knows strides, and keeps the easy run around them easy', () => {
    const strides = run('Locker 40min + Steigerungen', 42)
    expect(deliveredStimuli(strides)).toContain('NEURO')
    expect(isHardActivity(strides)).toBe(false)
  })

  it('does not spend a hard slot on a few sprints in a short run', () => {
    expect(isHardActivity(run('Hügelsprints 4x20s', 25))).toBe(false)
  })
})

describe('the day after hill repeats', () => {
  const state = stateFrom([...history, hills])

  it('remembers them, and counts them as a hard session', () => {
    expect(state.recency.find((entry) => entry.sport === 'Run' && entry.stimulus === 'NEURO')?.daysAgo).toBe(1)
    expect(state.daysSinceHard.Run).toBe(1)
    expect(state.hardSessionsThisWeek).toBe(1)
  })

  it('proposes neither a quality day nor hill sprints', () => {
    const [today] = planDays(state, config, 1, measured)
    expect(today?.dayType).not.toBe('KEY')
    expect(today?.options.some((option) => option.template.stimulus === 'NEURO')).toBe(false)
  })
})
