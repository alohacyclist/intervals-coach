import type {
  Block,
  CoachConfig,
  DayType,
  Goal,
  PlannedSession,
  RacePlanDetails,
  RaceVerdict,
  Repeat,
  Sport,
  Step,
  WorkoutTemplate,
} from './types.ts'
import { diffDays, formatClock, formatSeconds } from './dates.ts'
import { breakLimit } from './breaks.ts'
import { buildSession } from './session.ts'
import { projectedRaceTime } from './forecast.ts'
import { thresholdFor } from './thresholds.ts'
import { primaryGoal } from './phase.ts'

/**
 * A running race the athlete set as a goal. ZRL races have their own rules in
 * race-day.ts; this is the race the whole training block was for.
 */
export type GoalRace = {
  readonly goal: Goal
  readonly distanceKm: number
  /** 0 on race day. */
  readonly daysOut: number
  /** What the race plan aims for: the athlete's race-day choice, else the goal. */
  readonly targetSec: number
  readonly thresholdSecPerKm: number
}

/** From here on quality is race pace only: VO2max would still be in the legs on race day. */
const SHARPEN_DAYS = 5
/** Two days out nothing hard is left that could help; it can only cost. */
const LAST_HARD_DAYS = 2

const EASY = '72-78% Pace'
const JOG = '62-68% Pace'
const STRIDE = '110-115% Pace'

/** The athlete's own race-day target wins over the goal, as long as it is a time at all. */
export const raceTargetOf = (goal: Goal): number =>
  goal.raceDayTargetSec !== undefined && goal.raceDayTargetSec > 0 ? goal.raceDayTargetSec : goal.targetValue

const runPace = (config: CoachConfig): number | null => {
  const threshold = thresholdFor(config.profile, 'Run')
  return threshold?.metric === 'pace' ? threshold.thresholdSecPerKm : null
}

/**
 * The nearest running race goal within the sharpening window. A break on the day
 * or on race day means the race is not run, so it shapes nothing.
 */
export const goalRaceAround = (
  config: CoachConfig,
  sports: readonly Sport[],
  date: string,
): GoalRace | null => {
  const thresholdSecPerKm = runPace(config)
  if (thresholdSecPerKm === null || !sports.includes('Run')) return null
  const free = (day: string) => breakLimit(config.breaks, day) === null
  if (!free(date)) return null
  const steering = primaryGoal(config.goals, date)
  const races = config.goals.flatMap((goal) => {
    if (goal.kind !== 'raceTime' || goal.sport !== 'Run' || goal.outcome !== undefined) return []
    if (!goal.targetDate || !goal.distanceKm || !free(goal.targetDate)) return []
    const daysOut = diffDays(date, goal.targetDate)
    // A B race on the way to an A goal is run out of training: two easy days, no sharpening.
    const onTheWay = goal.priority === 'B' && steering?.priority === 'A'
    if (daysOut < 0 || daysOut > (onTheWay ? LAST_HARD_DAYS : SHARPEN_DAYS)) return []
    return [{ goal, distanceKm: goal.distanceKm, daysOut, targetSec: raceTargetOf(goal), thresholdSecPerKm }]
  })
  return [...races].sort((left, right) => left.daysOut - right.daysOut)[0] ?? null
}

type Decision = {
  readonly dayType: DayType
  readonly reason: string
  readonly optional: boolean
  readonly easyOnly?: boolean
}

const inDays = (daysOut: number): string => (daysOut === 1 ? 'morgen' : `in ${daysOut} Tagen`)

/**
 * The race takes the plan over in its last days: race day is the race, the day
 * before is openers, two days out is easy, and a quality day before that is
 * race pace instead of whatever the rotation had due.
 */
export const aroundGoalRace = (decision: Decision, race: GoalRace | null): Decision => {
  if (race === null) return decision
  const { label } = race.goal
  if (race.daysOut === 0) {
    return {
      dayType: 'KEY',
      optional: false,
      reason: `Wettkampftag: ${label}, Ziel ${formatClock(race.targetSec)}. Erst das Warm-up, dann der Rennplan.`,
    }
  }
  if (race.daysOut === 1) {
    return {
      dayType: 'EASY',
      optional: false,
      easyOnly: true,
      reason: `Morgen ${label} — heute nur locker mit ein paar Antritten, damit die Beine wach sind`,
    }
  }
  if (race.daysOut <= LAST_HARD_DAYS) {
    if (decision.dayType !== 'KEY' && decision.dayType !== 'EASY') return decision
    return {
      dayType: 'EASY',
      optional: false,
      easyOnly: true,
      reason: `${label} ${inDays(race.daysOut)} — ab jetzt nichts Hartes mehr, die Form ist da`,
    }
  }
  if (decision.dayType !== 'KEY') return decision
  return {
    ...decision,
    reason: `${label} ${inDays(race.daysOut)} — statt VO2max kurz Renntempo: das Tempo einprägen, ohne müde zu werden`,
  }
}

const step = (duration: string, target: string, label?: string): Step => ({
  kind: 'step',
  duration,
  target,
  ...(label ? { label } : {}),
})

const repeat = (times: number, steps: readonly Step[]): Repeat => ({ kind: 'repeat', times, steps })

const oneDecimal = (value: number): number => Math.round(value * 10) / 10

/** intervals.icu reads pace percentages as speed: faster than threshold is above 100. */
const paceBand = (race: GoalRace, secPerKm: number): string => {
  const percent = (race.thresholdSecPerKm / secPerKm) * 100
  return `${oneDecimal(percent - 0.5)}-${oneDecimal(percent + 0.5)}% Pace`
}

const racePace = (race: GoalRace): number => race.targetSec / race.distanceKm

const base = (race: GoalRace) => ({
  sport: 'Run' as const,
  phases: ['BASE', 'BUILD', 'SPECIFIC', 'TAPER', 'RECOVERY'] as const,
  goalKind: 'raceTime' as const,
  minutes: 0,
  load: 0,
  name: race.goal.label,
})

const sharpener = (race: GoalRace): WorkoutTemplate => {
  const pace = racePace(race)
  return {
    ...base(race),
    id: 'run-race-sharpener',
    stimulus: 'THRESHOLD',
    name: `Renntempo 3x1km (${formatSeconds(pace)}/km)`,
    minutes: Math.round(12 + 4 + (3 * pace) / 60 + 9 + 8),
    load: 45,
    coachNote: `Kein Training mehr für die Form, nur Erinnerung ans Tempo. Jeder Kilometer in ${formatSeconds(pace)}/km, nicht schneller. Danach sollst du dich frischer fühlen als vorher.`,
    blocks: [
      step('12m', EASY, 'Einlaufen'),
      repeat(4, [step('15s', STRIDE, 'Steigerung'), step('45s', JOG)]),
      repeat(3, [step('1km', paceBand(race, pace), 'Renntempo'), step('3m', JOG, 'Traben')]),
      step('8m', '72% Pace', 'Auslaufen'),
    ],
  }
}

const openers = (race: GoalRace): WorkoutTemplate => ({
  ...base(race),
  id: 'run-race-openers',
  stimulus: 'ENDURANCE',
  occasion: 'pre-race',
  name: 'Vorbelastung vor dem Wettkampf',
  minutes: 30,
  load: 25,
  coachNote:
    'Kurz und locker. Die Antritte wecken die Beine, sie sollen nicht müde machen. Danach Beine hoch, viel trinken, Startnummer und Schuhe bereitlegen.',
  blocks: [
    step('15m', EASY, 'Locker'),
    repeat(3, [step('1m', paceBand(race, racePace(race)), 'Renntempo'), step('1m', JOG)]),
    repeat(4, [step('15s', STRIDE, 'Steigerung'), step('45s', JOG)]),
    step('5m', '72% Pace', 'Auslaufen'),
  ],
})

/** Long races need the legs more than the warm-up: less of it from here on. */
const LONG_RACE_KM = 15

const warmup = (race: GoalRace): WorkoutTemplate => {
  const long = race.distanceKm >= LONG_RACE_KM
  return {
    ...base(race),
    id: 'run-race-warmup',
    stimulus: 'ENDURANCE',
    occasion: 'race',
    name: `Warm-up ${race.goal.label}`,
    minutes: long ? 21 : 26,
    load: long ? 15 : 20,
    coachNote:
      'Fertig etwa 10 Minuten vor dem Start, danach warm anziehen und in Bewegung bleiben. Fühlt sich das Renntempo leicht an, hat der Taper gewirkt.',
    blocks: [
      step('10m', '65-72% Pace', 'Einlaufen'),
      step(long ? '3m' : '5m', '65-72% Pace', 'Lauf-ABC'),
      repeat(long ? 1 : 2, [step('1m', paceBand(race, racePace(race)), 'Renntempo'), step('1m', JOG, 'Traben')]),
      repeat(long ? 3 : 4, [step('15s', STRIDE, 'Steigerung'), step('45s', JOG)]),
      step('3m', JOG, 'Traben, dann zum Start'),
    ],
  }
}

/** Within this share of the projection a target is what the threshold says, not a bet. */
const FITTING_SHARE = 0.01

const verdictOf = (targetSec: number, projectedSec: number | null): RaceVerdict | null => {
  if (projectedSec === null) return null
  const gap = (targetSec - projectedSec) / projectedSec
  if (gap < -FITTING_SHARE) return 'ambitious'
  return gap > FITTING_SHARE ? 'conservative' : 'fitting'
}

const recommendation = (details: RacePlanDetails): string => {
  const target = formatClock(details.targetSec)
  const last = `Letztes Ergebnis ${formatClock(details.lastSec)}, Ziel ${formatClock(details.goalSec)}.`
  if (details.projectedSec === null || details.verdict === null) return `Empfehlung: gleichmäßig laufen. ${last}`
  const projected = formatClock(details.projectedSec)
  const gap = formatSeconds(Math.abs(details.targetSec - details.projectedSec))
  const advice: Record<RaceVerdict, string> = {
    ambitious: `${target} ist ${gap} schneller als die ${projected} aus deiner Schwelle. Möglich an einem sehr guten Tag. Sicherer: im Tempo für ${projected} (${formatSeconds(details.projectedSec / details.distanceKm)}/km) anlaufen und ab der Hälfte entscheiden.`,
    fitting: `${target} passt zu deiner Schwelle (${projected}). Gleichmäßig laufen, hinten raus zulegen.`,
    conservative: `Deine Schwelle sagt ${projected}, ${gap} schneller als ${target}. Du hast Luft: ab der Hälfte darfst du schneller werden.`,
  }
  return `Empfehlung: ${advice[details.verdict]} ${last}`
}

type Segment = { readonly km: number; readonly secPerKm: number; readonly label: string }

/** Distances as intervals.icu reads them: whole kilometres, otherwise metres. */
const distance = (km: number): string =>
  Number.isInteger(km) ? `${km}km` : `${Math.round(km * 1000)}mtr`

/**
 * A slightly held-back start, even middle and a faster finish, adding up to the
 * target exactly: going out too fast costs more at the end than it gains early.
 */
const segmentsOf = (race: GoalRace): readonly Segment[] => {
  const pace = racePace(race)
  const startKm = Math.min(2, Math.max(0.5, oneDecimal(race.distanceKm * 0.1)))
  const finishKm = oneDecimal(race.distanceKm * 0.2)
  const middleKm = race.distanceKm - startKm - finishKm
  const start = pace + 3
  const finish = pace - 2
  const middle = (race.targetSec - startKm * start - finishKm * finish) / middleKm
  return [
    { km: startKm, secPerKm: start, label: 'Start kontrolliert' },
    { km: middleKm, secPerKm: middle, label: 'Mitte Zieltempo' },
    { km: finishKm, secPerKm: finish, label: 'Schluss zulegen' },
  ]
}

const segmentNote = (segment: Segment): string =>
  `${segment.label} ${distance(segment.km).replace('mtr', ' m')}: ${formatSeconds(segment.secPerKm)}/km`

const racePlan = (race: GoalRace, details: RacePlanDetails): WorkoutTemplate => {
  const segments = segmentsOf(race)
  const percent = race.thresholdSecPerKm / racePace(race)
  const minutes = Math.round(race.targetSec / 60)
  return {
    ...base(race),
    id: `run-race-plan-${race.targetSec}`,
    stimulus: 'THRESHOLD',
    occasion: 'race',
    name: `Rennplan ${race.goal.label} ${formatClock(race.targetSec)}`,
    minutes,
    load: Math.round((minutes / 60) * percent * percent * 100),
    coachNote: [
      `Ziel ${formatClock(race.targetSec)}, im Schnitt ${formatSeconds(racePace(race))}/km.`,
      segments.map(segmentNote).join(' · '),
      recommendation(details),
    ].join('\n'),
    blocks: segments.map(
      (segment): Block => step(distance(segment.km), paceBand(race, segment.secPerKm), segment.label),
    ),
  }
}

export const racePlanDetails = (race: GoalRace, config: CoachConfig): RacePlanDetails => {
  const projectedSec = projectedRaceTime(config.profile, 'Run', race.distanceKm)
  return {
    goalId: race.goal.id,
    distanceKm: race.distanceKm,
    targetSec: race.targetSec,
    goalSec: race.goal.targetValue,
    lastSec: race.goal.currentValue,
    projectedSec,
    verdict: verdictOf(race.targetSec, projectedSec),
  }
}

/** Race day is the warm-up and the race plan, in the order they are run, and nothing else. */
export const raceDaySessions = (
  race: GoalRace | null,
  dayType: DayType,
  config: CoachConfig,
  date: string,
  reason: string,
): readonly PlannedSession[] | null => {
  if (race === null || race.daysOut !== 0 || dayType !== 'KEY') return null
  const details = racePlanDetails(race, config)
  return [
    buildSession(warmup(race), config, reason, date),
    { ...buildSession(racePlan(race, details), config, reason, date), racePlan: details },
  ]
}

/** The race's sport before race day: race pace on a quality day, openers the day before. */
export const goalRaceSession = (
  race: GoalRace | null,
  sport: Sport,
  dayType: DayType,
  config: CoachConfig,
  date: string,
  reason: string,
): PlannedSession | null => {
  if (race === null || race.daysOut === 0 || sport !== race.goal.sport) return null
  if (dayType === 'KEY') return buildSession(sharpener(race), config, reason, date)
  if (race.daysOut === 1 && dayType === 'EASY') return buildSession(openers(race), config, reason, date)
  return null
}

/** Which sport the day is about, when the race decides it. */
export const goalRaceSport = (race: GoalRace | null, dayType: DayType): Sport | null => {
  if (race === null) return null
  return dayType === 'KEY' || (race.daysOut === 1 && dayType === 'EASY') ? race.goal.sport : null
}

/** Strength stays out of the last days: sore legs on race day are the one thing it can still do. */
export const keepsStrengthOut = (race: GoalRace | null): boolean =>
  race !== null && race.daysOut <= LAST_HARD_DAYS
