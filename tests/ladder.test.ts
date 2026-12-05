import { describe, expect, it } from 'vitest'
import { ladderDone, levelFor } from '../src/coach/progression.ts'
import type { Completion } from '../src/coach/progression.ts'
import { LIBRARY } from '../src/coach/library.ts'
import { buildProgress } from '../src/coach/progress.ts'
import { TODAY } from './fixtures.ts'

const BIKE_TEST = 'test-bike-ftp20'
const RUN_TEST = 'test-run-thr20'

const day = (index: number): string => `2026-08-${String(index).padStart(2, '0')}`

const done = (templateId: string, index: number, overrides: Partial<Completion> = {}): Completion => ({
  templateId,
  date: day(index),
  compliance: 95,
  activityId: `${templateId}:${index}`,
  variant: 'full',
  evidence: 'calendar',
  ...overrides,
})

describe('the ladders of the library', () => {
  it('gives every hard bike and run ladder a step past the old top', () => {
    const top = (family: string) => Math.max(...LIBRARY.filter((t) => t.family === family).map((t) => t.level ?? 1))
    expect(top('bike-threshold')).toBe(5)
    expect(top('bike-vo2')).toBe(4)
    expect(top('run-threshold')).toBe(5)
    expect(top('run-vo2')).toBe(3)
    expect(top('run-racepace')).toBe(3)
  })

  it('never makes a higher level shorter or lighter than the one below', () => {
    const families = [...new Set(LIBRARY.map((t) => t.family).filter(Boolean))] as string[]
    for (const family of families) {
      const members = LIBRARY.filter((t) => t.family === family).sort((l, r) => (l.level ?? 1) - (r.level ?? 1))
      members.slice(1).forEach((member, index) => {
        expect(member.minutes, member.id).toBeGreaterThanOrEqual(members[index]!.minutes)
        expect(member.load, member.id).toBeGreaterThan(members[index]!.load)
      })
    }
  })
})

describe('a threshold test restarts the ladder', () => {
  it('sets the ladder two levels back', () => {
    const climbed = [done('bike-thr-2x25', 3)]
    expect(levelFor('bike-threshold', climbed)).toBe(5)
    expect(levelFor('bike-threshold', [...climbed, done(BIKE_TEST, 10)])).toBe(3)
  })

  it('climbs again from there', () => {
    const completions = [done('bike-thr-2x25', 3), done(BIKE_TEST, 10), done('bike-thr-2x20', 14)]
    expect(levelFor('bike-threshold', completions)).toBe(4)
  })

  it('reads the order from the dates, not from the list', () => {
    const completions = [done(BIKE_TEST, 10), done('bike-thr-2x20', 14), done('bike-thr-2x25', 3)]
    expect(levelFor('bike-threshold', completions)).toBe(4)
  })

  it('never drops below the first level', () => {
    expect(levelFor('bike-threshold', [done('bike-thr-short-3x8', 3), done(BIKE_TEST, 10)])).toBe(1)
  })

  it('leaves a test before the first session without effect', () => {
    expect(levelFor('bike-threshold', [done(BIKE_TEST, 1), done('bike-thr-short-3x8', 3)])).toBe(2)
  })

  it('keeps the long ladder: it grows by time, not by the threshold', () => {
    expect(levelFor('bike-long', [done('bike-long-150', 3), done(BIKE_TEST, 10)])).toBe(4)
  })

  it('restarts only the ladders of the tested sport', () => {
    expect(levelFor('bike-threshold', [done('bike-thr-2x20', 3), done(RUN_TEST, 10)])).toBe(4)
  })
})

describe('a ladder that is climbed out', () => {
  const top = [done('bike-thr-2x25', 12), done('bike-thr-2x25', 19)]

  it('is done once the top level was held twice', () => {
    expect(ladderDone('Ride', top, 90)).toBe(true)
    expect(ladderDone('Ride', top.slice(1), 90)).toBe(false)
  })

  it('counts only what came after the last test', () => {
    expect(ladderDone('Ride', [...top, done(BIKE_TEST, 20)], 90)).toBe(false)
    expect(ladderDone('Ride', [done(BIKE_TEST, 10), ...top], 90)).toBe(true)
  })

  it('does not count a session that was not held', () => {
    expect(ladderDone('Ride', [top[0]!, done('bike-thr-2x25', 19, { held: false })], 90)).toBe(false)
  })

  it('takes the highest level that fits the longest session as the top', () => {
    // 75 minutes: 3x12 fits, 2x20 does not.
    const reachable = [done('bike-thr-3x12', 12), done('bike-thr-3x12', 19)]
    expect(ladderDone('Ride', reachable, 75)).toBe(true)
    expect(ladderDone('Ride', reachable, 90)).toBe(false)
  })

  it('ignores the long ladder and the other sport', () => {
    const long = [done('bike-long-210', 12), done('bike-long-210', 19)]
    expect(ladderDone('Ride', long, 240)).toBe(false)
    expect(ladderDone('Run', top, 90)).toBe(false)
  })
})

describe('the ladder as shown', () => {
  const shown = (longestMinutes: number) =>
    buildProgress([], [], TODAY, 180, 12, {
      benchmark: { due: false, weeksSinceLast: null, intervalWeeks: 0, sessions: [], results: [] },
      feasibility: [],
      sports: ['Ride'],
      longestMinutes,
    }).levels

  it('ends at the longest session the athlete has', () => {
    const threshold = shown(75).find((entry) => entry.family === 'bike-threshold')
    expect(threshold?.top).toBe(2)
    expect(shown(240).find((entry) => entry.family === 'bike-threshold')?.top).toBe(5)
  })

  it('leaves out a ladder no session of fits', () => {
    expect(shown(60).some((entry) => entry.family === 'bike-long')).toBe(false)
  })
})
