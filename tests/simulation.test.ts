import { describe, expect, it } from 'vitest'
import { advance, initSimulation } from '../src/coach/simulation.ts'
import { buildState } from '../src/coach/state.ts'
import { addDays, startOfWeek } from '../src/coach/dates.ts'
import type { Effort } from '../src/coach/done.ts'
import { baselineWellness, config, TODAY, wellness } from './fixtures.ts'

const SUNDAY = addDays(startOfWeek(TODAY), 6)
const ride: Effort = { sport: 'Ride', load: 80, minutes: 60, hard: true, stimuli: ['THRESHOLD'] }

const simulationOn = (today: string) =>
  initSimulation(buildState([], [wellness(0), ...baselineWellness()], today), config, [])

describe('the simulated week', () => {
  it('counts a session and its strength work into the running week', () => {
    const next = advance(simulationOn(TODAY), [ride], [], true, addDays(TODAY, 1), [], false)
    expect([next.sessionsThisWeek, next.strengthThisWeek]).toEqual([1, 1])
    expect([next.hardThisWeek, next.hardThisWeekBySport.Ride]).toEqual([1, 1])
  })

  it('starts the new week empty: Sunday belongs to the week it closes', () => {
    const monday = advance(simulationOn(SUNDAY), [ride], [], true, addDays(SUNDAY, 1), [], false)
    expect([monday.sessionsThisWeek, monday.strengthThisWeek]).toEqual([0, 0])
    expect([monday.hardThisWeek, monday.hardThisWeekBySport.Ride]).toEqual([0, 0])
    expect(monday.weekStart).toBe(addDays(SUNDAY, 1))
  })
})
