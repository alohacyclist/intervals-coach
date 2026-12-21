import type { CoachConfig, Phase, PlannedSession, Sport, TrainingState, WorkoutTemplate } from './types.ts'
import { SPORT_LABELS } from './types.ts'
import { addDays } from './dates.ts'
import { PLATEAU_GAIN } from './fitness.ts'
import { BASE_LOAD_PER_HOUR, MIN_SAVING_MINUTES } from './variant.ts'
import type { DayDecision } from './day-decision.ts'
import { FAST_RAMP, effectiveWeeklyMin } from './day-decision.ts'
import { locale, t } from './lang.ts'

/**
 * How long a ride a day with more time may become. Easy riding costs the body
 * little beyond the load itself, so fitness sets the limit: a ride whose load is
 * three times the fitness (CTL) is a long day, not an overreach. A ride done this
 * season, or a quarter past the longest of the last six weeks, is in reach too.
 */
const LONG_RIDE_CTL_MULTIPLE = 3
const RIDE_GROWTH = 1.25
/**
 * A run carries every stride through tendons and bones, which adapt slower than
 * heart and lungs: a tenth past the longest run of the last six weeks, at least
 * ten minutes, as the usual rule for long runs says.
 */
const RUN_GROWTH = 1.1
const RUN_MIN_STEP = 10

/*
 * Less than PLATEAU_GAIN CTL gained over one 3:1 cycle, with every promised
 * session done, is a plateau: the body has adapted to the load it gets. More
 * intensity is the wrong answer to that — the cheapest lever is volume at low
 * intensity, so the sessions grow by easy base, not by harder work.
 */
/** Below this many sessions with load there is no curve to read yet. */
const PLATEAU_MIN_SESSIONS = 8
/** A session grows by a quarter, and at least by enough to be a different session. */
const PLATEAU_GROWTH = 1.25
const PLATEAU_MIN_STEP = 15
/** A break this recent explains a flat curve on its own. */
const PLATEAU_WINDOW_DAYS = 28

/**
 * A day with more time than usual. Whether it is used is still the plan's call:
 * a recovery day stays short however much time there is. How far is the athlete's:
 * a session runs as long as the time set, and where that is more than recent
 * training suggests, the day says so.
 */
export type ExtraTime = {
  /** Minutes a sport may run to today; absent where it is not lengthened. */
  readonly ceilings: Partial<Record<Sport, number>>
  /** What the extra time is used for — said only where a session actually got longer. */
  readonly lead: TimeNote | null
  readonly notes: readonly TimeNote[]
}

/** A few words on the day itself, the reason behind them in the background. */
type TimeNote = { readonly short: string; readonly long: string }

export const NO_EXTRA: ExtraTime = { ceilings: {}, lead: null, notes: [] }

const roundDownToFive = (minutes: number): number => Math.floor(minutes / 5) * 5

/** How long a session of this sport recent training suggests today, and in the athlete's words why not longer. */
const capacityFor = (
  sport: Sport,
  state: TrainingState,
  fast: boolean,
): { readonly minutes: number; readonly why: string } => {
  const recent = state.longestRecentMinutes[sport]
  const slowly = fast ? t(' Die Fitness steigt gerade schnell — deshalb nicht über deine längste Einheit hinaus.') : ''
  if (sport === 'Run') {
    const minutes = fast ? recent : Math.max(roundDownToFive(recent * RUN_GROWTH), recent + RUN_MIN_STEP)
    return {
      minutes: recent === 0 ? 0 : minutes,
      why:
        recent === 0
          ? t('in den letzten sechs Wochen kein Lauf, an dem sich mehr messen ließe.')
          : t`dein längster Lauf der letzten sechs Wochen waren ${recent} min, und Laufen wächst in kleinen Schritten.${slowly}`,
    }
  }
  const season = state.longestSeasonMinutes[sport]
  const ctl = Math.round(state.overall.ctl)
  const fromFitness = roundDownToFive(((LONG_RIDE_CTL_MULTIPLE * ctl) / (BASE_LOAD_PER_HOUR.Ride ?? 46)) * 60)
  const minutes = fast
    ? Math.max(recent, season)
    : Math.max(roundDownToFive(recent * RIDE_GROWTH), season, fromFitness)
  return {
    minutes,
    why: t`mehr tragen deine Fitness (CTL ${ctl}) und deine längsten Fahrten (${season} min in zwölf Wochen) heute noch nicht.${slowly}`,
  }
}

export const extraTimeFor = (
  wanted: number | undefined,
  decision: DayDecision,
  state: TrainingState,
  config: CoachConfig,
  sports: readonly Sport[],
  raceAround: boolean,
  coreAt: number | undefined,
): ExtraTime => {
  const usual = config.profile.sessionMinutes.max
  if (wanted === undefined || wanted <= usual) return NO_EXTRA
  const unchanged = (word: string, why: string): ExtraTime => ({
    ceilings: {},
    lead: null,
    notes: [{ short: t`Mehr Zeit: heute nicht (${word})`, long: t`Mehr Zeit ändert heute nichts: ${why}` }],
  })
  if (raceAround) return unchanged(t('Rennen'), t('das Rennen bestimmt den Tag.'))
  if (decision.dayType === 'REST') return unchanged(t('Pause'), t('heute ist Pause.'))
  if (decision.dayType === 'RECOVERY' || decision.easyOnly === true) {
    return unchanged(t('Erholung'), t('Erholung hat Vorrang — die zusätzliche Zeit wäre Belastung, keine Grundlage.'))
  }

  const fast = state.rampRate > FAST_RAMP
  // The time set is the time ridden: what fitness and the longest recent sessions would
  // suggest is said, not imposed. Swimming is planned in metres and keeps its length.
  const lengthened = sports.filter((sport) => sport !== 'Swim').map((sport) => {
    const capacity = capacityFor(sport, state, fast)
    const label = SPORT_LABELS[sport]
    const beyond: TimeNote | null =
      capacity.minutes >= wanted
        ? null
        : capacity.minutes === 0
          ? { short: t`${label}: lange nicht gemacht`, long: t`${label} ${wanted} min wie eingestellt — Vorsicht: ${capacity.why}` }
          : {
              short: t`${label}: mehr als empfohlen (${capacity.minutes} min)`,
              long: t`${label} ${wanted} min wie eingestellt — empfohlen wären bis ${capacity.minutes} min: ${capacity.why}`,
            }
    return { sport, beyond }
  })
  return {
    ceilings: Object.fromEntries(lengthened.map((entry) => [entry.sport, wanted])),
    lead:
      decision.dayType === 'KEY'
        ? coreAt === undefined
          ? {
              short: t('Mehr Zeit: lockere Grundlage nach den Intervallen'),
              long: t('Mehr Zeit an einem Qualitätstag: die Intervalle bleiben, wie sie sind — die zusätzliche Zeit ist lockere Grundlage danach.'),
            }
          : {
              short: t`Mehr Zeit: Intervalle ab Minute ${coreAt}`,
              long: t`Mehr Zeit an einem Qualitätstag: die Intervalle bleiben, wie sie sind — lockere Grundlage davor, bis sie ab Minute ${coreAt} beginnen, der Rest danach.`,
            }
        : { short: t('Mehr Zeit: längere Grundlage'), long: t('Mehr Zeit an einem lockeren Tag: mehr Grundlage, nicht mehr Tempo.') },
    notes: lengthened.flatMap((entry) => (entry.beyond ? [entry.beyond] : [])),
  }
}

/** What the day says about its extra time, once it is known which sessions took it. */
export const extraTimeNotes = (extra: ExtraTime, options: readonly PlannedSession[]): readonly TimeNote[] => {
  if (Object.keys(extra.ceilings).length === 0) return extra.notes
  if (options.some((option) => option.variants.some((variant) => variant.tier === 'extra'))) {
    return extra.lead ? [extra.lead, ...extra.notes] : extra.notes
  }
  const measuring = options.some((option) => option.template.measures !== undefined)
  return measuring
    ? [
        {
          short: t('Mehr Zeit: Test bleibt, wie er ist'),
          long: t('Mehr Zeit ändert heute nichts: ein Test bleibt, wie er ist — verlängert misst er etwas anderes.'),
        },
        ...extra.notes,
      ]
    : extra.notes
}

export type Plateau =
  | { readonly kind: 'none' }
  /** Fewer sessions than promised: the curve is flat because training is missing, not because it stopped working. */
  | { readonly kind: 'missing'; readonly note: string }
  | { readonly kind: 'adapted'; readonly note: string }

export const NO_PLATEAU: Plateau = { kind: 'none' }

export const plateauFor = (state: TrainingState, config: CoachConfig, phase: Phase, date: string): Plateau => {
  // A recovery week and a taper flatten the curve on purpose.
  if (phase === 'RECOVERY' || phase === 'TAPER') return NO_PLATEAU
  if (state.loadedActivityCount < PLATEAU_MIN_SESSIONS || state.ctlGain28 >= PLATEAU_GAIN) return NO_PLATEAU
  const breakSince = addDays(date, -PLATEAU_WINDOW_DAYS)
  if (config.breaks.some((entry) => entry.until >= breakSince && entry.from <= date)) return NO_PLATEAU
  const gain = `${state.ctlGain28 >= 0 ? '+' : ''}${state.ctlGain28.toLocaleString(locale())}`
  const promised = config.profile.weeklySessions.min
  if (state.sessionsPerWeekRecent < promised) {
    // Where the plan already plans with fewer, that note says it; a second one would only repeat it.
    if (effectiveWeeklyMin(config, state) < promised) return NO_PLATEAU
    return {
      kind: 'missing',
      note: t`Fitness in vier Wochen ${gain} — es fehlen Einheiten (${state.sessionsPerWeekRecent.toLocaleString(locale())} statt ${promised} pro Woche), nicht Härte`,
    }
  }
  return {
    kind: 'adapted',
    note: t`Fitness in vier Wochen nur ${gain} bei vollem Pensum — die Einheiten werden mit lockerer Grundlage länger, nicht härter. Eine Einheit mehr pro Woche hilft ebenso.`,
  }
}

/** How long a session may grow on a plateau: a quarter, within the athlete's longest day and what recent training carries. */
export const plateauStretch = (template: WorkoutTemplate, config: CoachConfig, state: TrainingState): number | undefined => {
  if (template.sport === 'Swim') return undefined
  const grown = Math.max(roundDownToFive(template.minutes * PLATEAU_GROWTH), template.minutes + PLATEAU_MIN_STEP)
  const capacity = capacityFor(template.sport, state, state.rampRate > FAST_RAMP).minutes
  const target = Math.min(grown, config.profile.sessionMinutes.max, capacity)
  return target >= template.minutes + MIN_SAVING_MINUTES ? target : undefined
}
