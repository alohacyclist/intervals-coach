import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { DayCard } from '../src/ui/components/DayCard.tsx'
import type { AdherenceDay, CoachConfig, PlannedDay } from '../src/coach/types.ts'
import { planDays } from '../src/coach/engine.ts'
import { buildState } from '../src/coach/state.ts'
import { addDays } from '../src/coach/dates.ts'
import { dayState, pastRows, planRow, runsTogether } from '../src/ui/week-line.ts'
import { activity, baselineWellness, config, TODAY, wellness } from './fixtures.ts'

const history = (date: string, patch: Partial<AdherenceDay> = {}): AdherenceDay =>
  ({
    date,
    weekday: 'Mo',
    status: 'rest',
    planned: [],
    completed: null,
    completedSport: null,
    templateId: null,
    load: null,
    ...patch,
  }) as AdherenceDay

const baseCompleted = { name: 'Morgenrunde', sport: 'Ride', minutes: 0, load: 0 } as PlannedDay['completed'][number]

const plannedDays = planDays(
  buildState([activity(9, 'Ride'), activity(11, 'Run')], [wellness(0), ...baselineWellness()], TODAY),
  config,
  7,
)

describe('dayState', () => {
  it('gives recovery the colour of an easy day, because colour only means intensity', () => {
    expect(dayState('RECOVERY')).toBe('easy')
    expect(dayState('KEY')).toBe('key')
    expect(dayState('REST')).toBe('rest')
  })
})

describe('pastRows', () => {
  // 2026-10-31 is a Saturday, 2026-10-26 its Monday.
  const saturday = '2026-10-31'

  it('keeps this week before today and nothing else', () => {
    const rows = pastRows(
      [history('2026-10-25'), history('2026-10-26'), history('2026-10-30'), history(saturday)],
      saturday,
    )
    expect(rows.map((row) => row.date)).toEqual(['2026-10-26', '2026-10-30'])
  })

  it('has nothing to show on a Monday', () => {
    expect(pastRows([history('2026-10-25')], '2026-10-26')).toEqual([])
  })

  it('names the planned session of a missed day without inventing a sport', () => {
    const [row] = pastRows([history('2026-10-29', { status: 'missed', planned: ['Schwelle', 'Lauf'] })], saturday)
    expect(row).toMatchObject({ mark: 'missed', sport: null, title: 'Schwelle oder Lauf', load: null })
  })

  it('leaves the intensity neutral when the training matches no known template', () => {
    const [row] = pastRows(
      [
        history('2026-10-28', {
          status: 'unplanned',
          completed: 'Pendeln',
          completedSport: 'Ride',
          templateId: 'no-such-template',
          load: 30,
        }),
      ],
      saturday,
    )
    expect(row).toMatchObject({ mark: 'neutral', sport: 'Ride', title: 'Pendeln', load: 30 })
  })

  it('shows no sport icon for a sport the app has no icon for', () => {
    const [row] = pastRows([history('2026-10-28', { status: 'unplanned', completedSport: 'Other' })], saturday)
    expect(row?.sport).toBeNull()
  })
})

describe('planRow', () => {
  const trainable = plannedDays.find((day) => day.recommended !== 'REST')!

  it('leads with the recommended session of the day', () => {
    const pick = trainable.options.find((option) => option.sport === trainable.recommended)!
    expect(planRow(trainable)).toMatchObject({ sport: pick.sport, date: trainable.date })
    expect(planRow(trainable).note).toMatch(/^\d+ min$/)
  })

  it('shows what was trained once a day is done, summed over its sessions', () => {
    const done: PlannedDay = {
      ...trainable,
      completed: [
        { ...baseCompleted, minutes: 30.4, load: 20.2 },
        { ...baseCompleted, name: '', minutes: 20, load: 10 },
      ],
    }
    expect(planRow(done)).toMatchObject({
      title: 'Morgenrunde · Einheit ohne Namen',
      load: 30,
      note: '✓ 50 min',
      sport: 'Ride',
    })
  })

  it('reads a day without any pick as a rest stop', () => {
    const rest: PlannedDay = { ...trainable, recommended: 'REST', dayType: 'REST', options: [], completed: [] }
    expect(planRow(rest)).toMatchObject({ mark: 'rest', sport: null, title: 'Ruhetag', load: null })
  })

  it('says so when a day has no proposal instead of showing a stale session', () => {
    const none: PlannedDay = { ...trainable, options: [], completed: [] }
    expect(planRow(none)).toMatchObject({ mark: 'rest', title: 'Kein Vorschlag' })
  })
})

describe('race day of a paced run', () => {
  const raceIn4: CoachConfig = {
    ...config,
    goals: config.goals.map((goal) => (goal.id === '10k-sub36' ? { ...goal, targetDate: addDays(TODAY, 4) } : goal)),
  }
  const raceDay = planDays(
    buildState([activity(3, 'Ride'), activity(5, 'Run')], [wellness(0), ...baselineWellness()], TODAY),
    raceIn4,
    5,
  )[4]!
  const trainable = plannedDays.find((day) => day.recommended !== 'REST' && day.options.length > 1)!

  it('runs warm-up and race plan one after the other instead of offering a choice', () => {
    expect(raceDay.options.map((option) => option.template.id)).toEqual(['run-race-warmup', 'run-race-plan-2160'])
    expect(runsTogether(raceDay)).toBe(true)
  })

  it('keeps a choice for a normal day, a single race and a race next to an alternative', () => {
    expect(runsTogether(trainable)).toBe(false)
    expect(runsTogether({ ...raceDay, options: [raceDay.options[1]!] })).toBe(false)
    expect(runsTogether({ ...raceDay, options: [raceDay.options[0]!, trainable.options[0]!] })).toBe(false)
  })

  it('shows both sessions in the week line, with their minutes and load added up', () => {
    const [warmup, plan] = raceDay.options
    expect(planRow(raceDay)).toMatchObject({
      mark: 'key',
      sport: 'Run',
      title: `${warmup!.template.name} + ${plan!.template.name}`,
      load: warmup!.template.load + plan!.template.load,
      note: `${warmup!.template.minutes + plan!.template.minutes} min`,
    })
  })

  it('shows both cards on the day card, each titled and with its own send button', () => {
    const html = renderToStaticMarkup(
      createElement(DayCard, {
        day: raceDay,
        index: 4,
        strengthDone: false,
        onStrengthLogged: () => {},
        destinations: {},
        scheduled: [],
        onPlanChanged: () => {},
      }),
    )
    const [warmup, plan] = raceDay.options
    expect(html).toContain(`<h3>${warmup!.template.name}</h3>`)
    expect(html).toContain(`<h3>${plan!.template.name}</h3>`)
    expect(html).not.toMatch(/hidden=""/)
    expect(html).not.toContain('class="picks"')
    expect(html.match(/class="session__push"/g)).toHaveLength(2)
    expect(html).toContain('race-target')
  })
})
