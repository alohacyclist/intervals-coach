import { describe, expect, it } from 'vitest'
import { PROFILE_DAYS, powerProfile } from '../src/coach/power-profile.ts'
import { addDays } from '../src/coach/dates.ts'
import type { PowerBest } from '../src/coach/types.ts'

const TODAY = '2026-12-02'
const KG = 70
const CP = 260
const W_PRIME = 18_000

const best = (seconds: number, watts: number, ride: string, daysAgo = 10): PowerBest => ({
  seconds,
  watts,
  activityId: ride,
  date: addDays(TODAY, -daysAgo),
})
/** An effort ridden all out by a rider with exactly this CP and W′. */
const full = (seconds: number, ride: string, daysAgo = 10): PowerBest => best(seconds, CP + W_PRIME / seconds, ride, daysAgo)

const profile = (...bests: readonly PowerBest[]) => powerProfile(bests, KG, TODAY)

describe('power profile', () => {
  it('finds the critical power and W′ the efforts were made with', () => {
    const { model, need } = profile(full(180, 'a'), full(480, 'b'), full(1200, 'c'))!
    expect(model).toMatchObject({ cp: CP, wPrimeKj: 18, rides: 3, solid: true })
    expect(need).toBeNull()
  })

  it('calls two efforts rough, and asks for a third in the middle with its watts', () => {
    const { model, need } = profile(full(180, 'a'), full(1200, 'c'))!
    expect(model).toMatchObject({ cp: CP, rides: 2, solid: false })
    expect(need).toEqual({ reason: 'confirm', seconds: 480, watts: Math.round(CP + W_PRIME / 480) })
  })

  it('does not let an effort held back pull the line down', () => {
    const { model, points } = profile(full(180, 'a'), best(300, 280, 'x'), best(720, 255, 'y'), full(1200, 'c'))!
    expect(model).toMatchObject({ cp: CP, wPrimeKj: 18, rides: 2 })
    expect(points.filter((point) => point.below).map((point) => point.seconds)).toEqual([300, 720])
  })

  it('leaves out a long effort a better one proves to be too low', () => {
    // Twenty minutes ridden easy; the twelve were all out and lie above any line through the twenty.
    const { model } = profile(full(180, 'a'), full(720, 'b'), best(1200, 230, 'c'))!
    expect(model?.cp).toBe(CP)
  })

  it('does not take the windows of one ride for confirmation', () => {
    const line = (seconds: number) => CP + W_PRIME / seconds
    const { model } = profile(full(180, 'a'), best(480, line(480) * 0.98, 'c'), best(720, line(720) * 0.99, 'c'), full(1200, 'c'))!
    expect(model).toMatchObject({ rides: 2, solid: false })
  })

  it('gives no number from a single steady test, and asks for the short effort', () => {
    const steady = [180, 300, 480, 720, 1200].map((seconds) => best(seconds, 270 + 200 / seconds, 'test'))
    expect(profile(...steady)).toMatchObject({ model: null, need: { reason: 'short', seconds: 180, watts: null } })
  })

  it('gives no number where the long effort was held back, and asks for it', () => {
    expect(profile(best(180, 420, 'a'), best(1200, 200, 'b'))).toMatchObject({ model: null, need: { reason: 'long' } })
  })

  it('names the kind of effort that is missing altogether', () => {
    expect(profile(full(180, 'a'))?.need?.reason).toBe('long')
    expect(profile(full(1200, 'a'))?.need?.reason).toBe('short')
  })

  it('is no longer solid once an effort it rests on is old, and asks for that one again', () => {
    const { model, need, points } = profile(full(180, 'a'), full(480, 'b'), full(1200, 'c', 60))!
    expect(model).toMatchObject({ cp: CP, solid: false })
    expect(need).toEqual({ reason: 'refresh', seconds: 1200, watts: CP + W_PRIME / 1200 })
    expect(points.find((point) => point.seconds === 1200)?.fresh).toBe(false)
  })

  it('takes a recent effort as good as the old record in its place', () => {
    const long = CP + W_PRIME / 1200
    const again = profile(full(180, 'a'), full(480, 'b'), full(1200, 'old', 60), best(1200, long * 0.99, 'new', 5))!
    expect(again.model?.solid).toBe(true)
    expect(again.need).toBeNull()
    // Clearly weaker than the record: it may be the day or the form, so the record is what has to be ridden again.
    const weaker = profile(full(180, 'a'), full(480, 'b'), full(1200, 'old', 60), best(1200, long * 0.95, 'new', 5))!
    expect(weaker.need).toMatchObject({ reason: 'refresh', seconds: 1200 })
  })

  it('counts a second best in the middle as confirmation, but not another go at the same duration', () => {
    const middle = CP + W_PRIME / 480
    // The better eight minutes come from the ride of the long effort, so only the second best is a third ride.
    const confirmed = profile(full(180, 'a'), full(1200, 'c'), best(480, middle, 'c'), best(480, middle * 0.985, 'd'))!
    expect(confirmed.model).toMatchObject({ rides: 3, solid: true })
    const repeated = profile(full(180, 'a'), best(180, 355, 'e'), full(1200, 'c'))!
    expect(repeated.model).toMatchObject({ rides: 2, solid: false })
  })

  it('is less certain the closer the two efforts lie together', () => {
    const wide = profile(full(180, 'a'), full(1200, 'b'))!.model!
    const narrow = profile(full(300, 'a'), full(720, 'b'))!.model!
    expect(narrow.cpError).toBeGreaterThan(wide.cpError)
    expect(narrow.wPrimeErrorKj).toBeGreaterThan(wide.wPrimeErrorKj)
  })

  it('keeps sprints out of the line', () => {
    const { model, points } = profile(best(5, 900, 's'), best(60, 480, 's'), full(180, 'a'), full(1200, 'c'))!
    expect(model?.cp).toBe(CP)
    expect(points.slice(0, 2).map((point) => point.expected)).toEqual([null, null])
  })

  it('ignores spikes, empty values and what lies outside the window', () => {
    expect(profile(best(5, 6000, 'a'), best(180, 0, 'a'), full(300, 'b', PROFILE_DAYS + 1), full(300, 'c', -1))).toBeNull()
    expect(profile()).toBeNull()
  })
})
