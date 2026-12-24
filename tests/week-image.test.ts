import { describe, expect, it } from 'vitest'
import { weekFigures, weekRange } from '../src/ui/week-image.ts'
import type { AdherenceDay, AdherenceStatus } from '../src/coach/types.ts'

const day = (date: string, status: AdherenceStatus, load: number, planned: readonly string[] = []): AdherenceDay => ({
  date,
  weekday: 'Mo',
  status,
  planned,
  completed: load > 0 ? 'Einheit' : null,
  completedSport: load > 0 ? 'Ride' : null,
  compliance: null,
  load,
  activityId: null,
  templateId: null,
})

const history = [
  day('2026-11-26', 'done', 55, ['Grundlage']),
  day('2026-11-27', 'rest', 0),
  day('2026-11-28', 'done', 53, ['Lang']),
  day('2026-11-29', 'unplanned', 48),
  day('2026-11-30', 'rest', 0),
  day('2026-12-01', 'missed', 0, ['Schwelle']),
  day('2026-12-02', 'open', 0, ['VO2max']),
]

describe('the figures on a shared week', () => {
  it('adds up the load and counts the days trained', () => {
    expect(weekFigures(history)).toMatchObject({ load: 156, trained: 3 })
  })

  it('counts what was done as planned against the days that are over, leaving today open', () => {
    expect(weekFigures(history)).toMatchObject({ planned: 3, done: 2 })
  })

  it('names the days it covers', () => {
    expect(weekRange(history)).toBe('26.11. – 02.12.')
    expect(weekRange([])).toBe('')
  })
})
