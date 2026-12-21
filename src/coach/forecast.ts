import type { AthleteProfile, CoachConfig, Forecast, ForecastOption, Goal, Sport } from './types.ts'
import type { Completion } from './progression.ts'
import type { VolumeHistory } from './season.ts'
import { diffDays, formatClock, formatSeconds } from './dates.ts'
import { formatDistance, racePaceSecPer100m, racePaceSecPerKm } from './format.ts'
import { locale, t } from './lang.ts'
import { findTemplate, thresholdTestFor } from './library.ts'
import { goalAhead } from './phase.ts'
import { ftpOf, thresholdFor } from './thresholds.ts'
import { weekTarget } from './week-target.ts'

/**
 * What a goal date can bring, as a range instead of one number. It starts at
 * what is measured today and adds what training usually brings. The load curve
 * is deliberately left out: a session recorded without heart rate empties it
 * without one minute less being trained.
 */

type Rates = { readonly low: number; readonly high: number }

/**
 * Erfahrungswerte, not study results: the percent twelve weeks of structured
 * training bring an amateur who already trains. Two tests of the athlete's own
 * replace them.
 */
const GAIN_PER_BLOCK: Readonly<Record<Goal['kind'], Rates>> = {
  ftp: { low: 2, high: 6 },
  raceTime: { low: 1, high: 3 },
}
const BLOCK_WEEKS = 12
/** Every further twelve weeks bring less than the ones before. */
const DECAY = 0.6
/** What was reached once comes back faster, as long as it is not too long ago. */
const FORMER_BEST_FACTOR = 2
const FORMER_BEST_YEARS = 3
/** From here on the weeks ahead hold more training than the athlete is used to. */
const MORE_VOLUME = 1.25
/** Two tests closer together than this say more about the day than about the trend. */
const MEASURED_GAP_DAYS = 56
const HORIZON_WEEKS = 156
/** Without a date the goal to adjust to is what a year can bring. */
const ADJUST_WEEKS = 52
const WEEKS_PER_MONTH = 4.345
/**
 * How long each threshold is held all out. Run threshold pace is roughly the
 * hour; critical swim speed roughly thirty minutes, as the library says too.
 * Treating CSS as an hour's pace made every swim distance come out too fast.
 */
const ANCHOR_SECONDS: Readonly<Partial<Record<Sport, number>>> = { Run: 3600, Swim: 1800 }
/**
 * Riegel's exponent: how a race time grows with distance. Swimming slows less
 * with distance than running; with 1.03 a 400 m comes out a few seconds per
 * 100 m faster than CSS and 1500 m close to it, which is what CSS tests show.
 */
const RIEGEL: Readonly<Partial<Record<Sport, number>>> = { Run: 1.06, Swim: 1.03 }

/** A threshold as a test measured it: watts, s/km or s/100m, whatever the sport trains by. */
export type Measurement = {
  readonly sport: Sport
  readonly date: string
  readonly value: number
}

export type ForecastContext = {
  readonly today: string
  /** The weeks really trained. Without them the forecast assumes training as usual. */
  readonly history?: VolumeHistory
  /** Says whether the threshold was ever tested; unknown without them. */
  readonly completions?: readonly Completion[]
  readonly measurements?: readonly Measurement[]
}

/** Percent gained on the way to the goal: `low` and `high` of one point in time. */
type Span = { readonly low: number; readonly high: number }

type Model = {
  /** Percent per twelve weeks. */
  readonly rates: Rates
  /** Percent up to the former best; 0 without one. */
  readonly formerGap: number
  /** Which part of the range the weekly volume leaves; `whole` once the rates are measured. */
  readonly half: 'lower' | 'upper' | 'whole'
}

type Case = {
  readonly goal: Goal
  readonly current: number
  /** Percent still missing to the goal. */
  readonly needed: number
  readonly model: Model
  /** Minutes of a normal week; null when no history says. */
  readonly average: number | null
}

type Outcome = Pick<Forecast, 'verdict' | 'range' | 'message' | 'options'>

const secondsPerKm = (profile: AthleteProfile, sport: Sport): number | null => {
  const threshold = thresholdFor(profile, sport)
  if (threshold?.metric === 'pace') return threshold.thresholdSecPerKm
  if (threshold?.metric === 'swimPace') return threshold.cssSecPer100m * 10
  return null
}

/**
 * The race time the current threshold predicts, so every distance follows from
 * the one pace the plan already believes, instead of a number typed in months
 * ago. Null where the sport has no pace to project from, or nothing to project to.
 */
export const projectedRaceTime = (
  profile: AthleteProfile,
  sport: Sport,
  distanceKm: number | undefined,
): number | null => {
  const pace = secondsPerKm(profile, sport)
  const anchor = ANCHOR_SECONDS[sport]
  const exponent = RIEGEL[sport]
  if (pace === null || anchor === undefined || exponent === undefined) return null
  if (distanceKm === undefined || !(distanceKm > 0)) return null
  return Math.round(anchor * (distanceKm / (anchor / pace)) ** exponent)
}

/** Weeks from today to the goal date — half a week at the very least, so the maths holds. */
const weeksUntil = (goal: Goal, today: string): number | null =>
  goal.targetDate ? Math.max(0.5, diffDays(today, goal.targetDate) / 7) : null

/** Percent better: more watts, or fewer seconds. */
const gainTo = (kind: Goal['kind'], from: number, to: number): number =>
  ((kind === 'ftp' ? to - from : from - to) / from) * 100

const valueAfter = (goal: Goal, current: number, gain: number): number =>
  goal.kind === 'ftp' ? current * (1 + gain / 100) : current * (1 - gain / 100)

/** Twelve-week blocks trained by then, each worth less than the one before. */
const blocksWorth = (weeks: number): number =>
  Array.from({ length: Math.ceil(weeks / BLOCK_WEEKS) }, (_unused, block) => block).reduce(
    (sum, block) => sum + DECAY ** block * Math.min(1, weeks / BLOCK_WEEKS - block),
    0,
  )

/** Up to the former best the upper edge runs twice as fast, beyond it as for everyone. */
const highGain = (model: Model, worth: number): number => {
  const { high } = model.rates
  const fast = FORMER_BEST_FACTOR * high * worth
  if (fast <= model.formerGap) return fast
  return model.formerGap + high * (worth - model.formerGap / (FORMER_BEST_FACTOR * high))
}

const spanAt = (model: Model, weeks: number): Span => {
  const worth = blocksWorth(weeks)
  const low = model.rates.low * worth
  const high = highGain(model, worth)
  const mid = (low + high) / 2
  if (model.half === 'lower') return { low, high: mid }
  if (model.half === 'upper') return { low: mid, high }
  return { low, high }
}

const formerGap = (goal: Goal, current: number, today: string): number => {
  const best = goal.formerBest
  if (!best || Number(today.slice(0, 4)) - best.year > FORMER_BEST_YEARS) return 0
  return Math.max(0, gainTo(goal.kind, current, best.value))
}

/**
 * The athlete's own rate between the first and the last test. It stays inside
 * what the assumption allows at all, so one lucky test does not promise the moon.
 */
const measuredRates = (goal: Goal, measurements: readonly Measurement[]): Rates | null => {
  // Watts do not translate into a time on the road one to one.
  if (goal.kind === 'raceTime' && goal.sport === 'Ride') return null
  const own = measurements
    .filter((measurement) => measurement.sport === goal.sport)
    .sort((left, right) => left.date.localeCompare(right.date))
  const first = own[0]
  const last = own[own.length - 1]
  if (!first || !last) return null
  const days = diffDays(first.date, last.date)
  if (days < MEASURED_GAP_DAYS) return null
  const { low, high } = GAIN_PER_BLOCK[goal.kind]
  const perBlock = (gainTo(goal.kind, first.value, last.value) * BLOCK_WEEKS * 7) / days
  const rate = Math.min(FORMER_BEST_FACTOR * high, Math.max(low, perBlock))
  return { low: rate / 2, high: rate }
}

const weeksToReach = (gainAt: (weeks: number) => number, needed: number): number | null =>
  Array.from({ length: HORIZON_WEEKS }, (_unused, index) => index + 1).find((weeks) => gainAt(weeks) >= needed) ??
  null

const show = (goal: Goal, value: number): string =>
  goal.kind === 'ftp' ? `${Math.round(value)} W` : formatClock(Math.round(value))

const rangeOf = (goal: Goal, current: number, span: Span): NonNullable<Forecast['range']> => {
  const edges = [valueAfter(goal, current, span.low), valueAfter(goal, current, span.high)].map(Math.round)
  return { low: Math.min(...edges), high: Math.max(...edges) }
}

export const showRange = (goal: Pick<Goal, 'kind'>, range: NonNullable<Forecast['range']>): string =>
  goal.kind === 'ftp'
    ? `${range.low}–${range.high} W`
    : `${formatClock(range.low)}–${formatClock(range.high)}`

const months = (weeks: number): number => Math.round(weeks / WEEKS_PER_MONTH)

const duration = (weeks: number): string => {
  if (weeks >= BLOCK_WEEKS) return months(weeks) === 1 ? t('1 Monat') : t`${months(weeks)} Monaten`
  return weeks === 1 ? t('1 Woche') : t`${weeks} Wochen`
}

const period = (from: number, to: number): string => {
  if (duration(from) === duration(to)) return duration(from)
  if (from >= BLOCK_WEEKS) return `${months(from)}–${duration(to)}`
  if (to < BLOCK_WEEKS) return `${from}–${duration(to)}`
  return t`${duration(from)} bis ${duration(to)}`
}

/** Where a race time stands today and where that number comes from. */
const standing = (goal: Goal, current: number, projected: boolean): string => {
  const perHundred = goal.sport === 'Swim'
  const source = !projected
    ? t('eingetragen')
    : perHundred
      ? t('aus deiner CSS hochgerechnet')
      : t('aus deiner Schwellenpace hochgerechnet')
  // No distance, no projection: a guessed 10 km would be absurd for a swim and wrong for a marathon.
  if (goal.distanceKm === undefined) {
    return t`Stand heute ${formatClock(current)} (${source}, ohne Distanz keine Hochrechnung).`
  }
  const pace = formatSeconds(
    perHundred ? racePaceSecPer100m(current, goal.distanceKm) : racePaceSecPerKm(current, goal.distanceKm),
  )
  const where = formatDistance(goal.sport, goal.distanceKm)
  return t`Stand heute ${formatClock(current)} auf ${where} (${pace}${perHundred ? '/100m' : '/km'}, ${source}).`
}

/** The weekly hours from which the upper half of the range applies, in half hours. */
const moreHours = (average: number): number => Math.ceil((average * MORE_VOLUME) / 30) / 2

/** Dropped where the athlete already trains more than usual, or where more would not be enough either. */
const moreTime = (item: Case, weeks: number | null): ForecastOption | null => {
  if (item.model.half !== 'lower' || item.average === null) return null
  const upper: Model = { ...item.model, half: 'upper' }
  const value = moreHours(item.average)
  const lead = t`Mehr Zeit: ab ${value.toLocaleString(locale())} h pro Woche`
  if (weeks === null) {
    const earliest = weeksToReach((week) => spanAt(upper, week).high, item.needed)
    return earliest === null ? null : { kind: 'more-time', value, text: t`${lead} frühestens in ${duration(earliest)}.` }
  }
  const top = spanAt(upper, weeks).high
  if (item.needed > top) return null
  const reach = show(item.goal, valueAfter(item.goal, item.current, top))
  return { kind: 'more-time', value, text: t`${lead} sind bis zu ${reach} drin.` }
}

const adjust = (item: Case, span: Span, when = ''): ForecastOption => {
  const likely = valueAfter(item.goal, item.current, (span.low + span.high) / 2)
  const possible = valueAfter(item.goal, item.current, span.high)
  return {
    kind: 'adjust',
    value: Math.round(likely),
    text: t`Ziel anpassen: ${when}${show(item.goal, likely)} wäre wahrscheinlich, ${show(item.goal, possible)} möglich.`,
  }
}

/** When the range reaches the goal: from its upper edge to its lower one. */
const later = (item: Case): ForecastOption | null => {
  const earliest = weeksToReach((weeks) => spanAt(item.model, weeks).high, item.needed)
  if (earliest === null) return null
  const latest = weeksToReach((weeks) => spanAt(item.model, weeks).low, item.needed)
  const text =
    latest === null
      ? t`Später: frühestens in ${duration(earliest)}.`
      : t`Später: erreichbar in ${period(earliest, latest)}.`
  return { kind: 'later', value: earliest, text }
}

const offered = (options: readonly (ForecastOption | null)[]): readonly ForecastOption[] =>
  options.filter((option): option is ForecastOption => option !== null)

const measured = (item: Case): boolean => item.model.half === 'whole'

/**
 * The lower part of the range is what training as planned usually brings, so a
 * goal inside it is likely; the upper part needs things to go well.
 */
const dated = (item: Case, weeks: number): Outcome => {
  const span = spanAt(item.model, weeks)
  const verdict =
    item.needed <= (span.low + span.high) / 2 ? 'likely' : item.needed <= span.high ? 'possible' : 'unlikely'
  const range = rangeOf(item.goal, item.current, span)
  const lead = measured(item) ? t('Aus deinen Tests geschätzt') : t('Schätzung')
  return {
    verdict,
    range,
    message: t`${lead} bis zum Termin: ${showRange(item.goal, range)}.`,
    options: verdict === 'likely' ? [] : offered([moreTime(item, weeks), adjust(item, span), later(item)]),
  }
}

const openEnded = (item: Case): Outcome => {
  const earliest = weeksToReach((weeks) => spanAt(item.model, weeks).high, item.needed)
  const latest = weeksToReach((weeks) => spanAt(item.model, weeks).low, item.needed)
  const verdict = latest !== null ? 'likely' : earliest !== null ? 'possible' : 'unlikely'
  const reach =
    earliest === null
      ? t('Mit dem jetzigen Training außer Reichweite')
      : latest === null
        ? t`Frühestens in ${duration(earliest)} erreichbar`
        : t`Erreichbar in rund ${period(earliest, latest)}`
  const year = adjust(item, spanAt(item.model, ADJUST_WEEKS), `${t('in einem Jahr')} `)
  return {
    verdict,
    range: null,
    message: t`Kein Termin. ${reach} (${measured(item) ? t('aus deinen Tests geschätzt') : t('Schätzung')}).`,
    options: verdict === 'likely' ? [] : offered([moreTime(item, null), verdict === 'unlikely' ? year : null]),
  }
}

/** A threshold nobody tested is itself a guess, and so is everything built on it. */
const untested = (goal: Goal, completions: readonly Completion[] | undefined): boolean => {
  if (completions === undefined || thresholdTestFor(goal.sport) === undefined) return false
  return !completions.some((completion) => {
    const template = findTemplate(completion.templateId)
    return template?.measures === 'threshold' && template.sport === goal.sport
  })
}

type Volume = { readonly more: boolean; readonly average: number | null }

const volumeOf = (config: CoachConfig, context: ForecastContext): Volume => {
  const { history, today } = context
  if (!history || history.weeklyMinutes.length === 0) return { more: false, average: null }
  const target = weekTarget(config, today, history)
  return { more: target.budget >= target.average * MORE_VOLUME, average: target.average }
}

const modelFor = (goal: Goal, current: number, volume: Volume, context: ForecastContext): Model => {
  const own = measuredRates(goal, context.measurements ?? [])
  if (own) return { rates: own, formerGap: 0, half: 'whole' }
  return {
    rates: GAIN_PER_BLOCK[goal.kind],
    formerGap: formerGap(goal, current, context.today),
    half: volume.more ? 'upper' : 'lower',
  }
}

const forecastGoal = (goal: Goal, config: CoachConfig, volume: Volume, context: ForecastContext): Forecast => {
  const projected = goal.kind === 'raceTime' ? projectedRaceTime(config.profile, goal.sport, goal.distanceKm) : null
  const current = (goal.kind === 'ftp' ? ftpOf(config.profile) : projected) ?? goal.currentValue
  const weeks = weeksUntil(goal, context.today)
  const where = goal.kind === 'raceTime' ? `${standing(goal, current, projected !== null)} ` : ''
  const needed = gainTo(goal.kind, current, goal.targetValue)
  const base = { goalId: goal.id, currentValue: current, weeksLeft: weeks }

  if (needed <= 0) {
    const message =
      goal.kind === 'ftp'
        ? t`Ziel erreicht: jetzt ${current} W, angepeilt waren ${goal.targetValue} W.`
        : t`${where}Die Zielzeit liegt bereits im Bereich deiner aktuellen Form.`
    return { ...base, verdict: 'likely', range: null, basis: 'assumption', firstEstimate: false, message, options: [] }
  }

  const model = modelFor(goal, current, volume, context)
  const item: Case = { goal, current, needed, model, average: volume.average }
  const outcome = weeks === null ? openEnded(item) : dated(item, weeks)
  const firstEstimate = !measured(item) && untested(goal, context.completions)
  return {
    ...base,
    ...outcome,
    basis: measured(item) ? 'measured' : 'assumption',
    firstEstimate,
    message: `${where}${outcome.message}${firstEstimate ? ` ${t('Erste Schätzung, bis dein Test da ist.')}` : ''}`,
  }
}

export const forecastGoals = (config: CoachConfig, context: ForecastContext): readonly Forecast[] => {
  const volume = volumeOf(config, context)
  // A goal whose day is gone has nothing left to forecast: the plan asks for its result instead.
  return config.goals
    .filter((goal) => goalAhead(goal, context.today))
    .map((goal) => forecastGoal(goal, config, volume, context))
}

/**
 * Finished goals as measurements: a race says what the threshold was that day,
 * read backwards through the curve the forecast projects with. Together with a
 * test they show how fast this athlete improves.
 */
export const outcomeMeasurements = (goals: readonly Goal[]): readonly Measurement[] =>
  goals.flatMap((goal) => {
    const outcome = goal.outcome
    if (!outcome) return []
    if (goal.kind === 'ftp') return [{ sport: goal.sport, date: outcome.date, value: outcome.value }]
    const anchor = ANCHOR_SECONDS[goal.sport]
    const exponent = RIEGEL[goal.sport]
    if (anchor === undefined || exponent === undefined || !goal.distanceKm) return []
    const secPerKm = (anchor * (outcome.value / anchor) ** (1 / exponent)) / goal.distanceKm
    // Swimming thresholds are kept per 100 m.
    return [{ sport: goal.sport, date: outcome.date, value: goal.sport === 'Swim' ? secPerKm / 10 : secPerKm }]
  })
