import type {
  Block,
  CoachConfig,
  Goal,
  PlannedSession,
  RacePlanDetails,
  RaceVerdict,
  Repeat,
  Step,
  WorkoutTemplate,
} from './types.ts'
import { formatClock, formatSeconds } from './dates.ts'
import { projectedRaceTime } from './feasibility.ts'
import { thresholdFor } from './thresholds.ts'
import { buildSession } from './session.ts'
import { t } from './lang.ts'

/**
 * A running race paced from the athlete's threshold: race pace in the days before
 * it, and on the day a warm-up and a race plan to hold. Other races keep the single
 * race session of goal-race.ts.
 */
type PacedRace = {
  readonly goal: Goal
  readonly distanceKm: number
  /** What the plan aims for: the athlete's race-day choice, else the goal. */
  readonly targetSec: number
  readonly thresholdSecPerKm: number
}

const EASY = '72-78% Pace'
const JOG = '62-68% Pace'
const STRIDE = '110-115% Pace'
const PHASES: WorkoutTemplate['phases'] = ['BASE', 'BUILD', 'SPECIFIC', 'TAPER', 'RECOVERY']

/** The athlete's own race-day target wins over the goal, as long as it is a time at all. */
export const raceTargetOf = (goal: Goal): number =>
  goal.raceDayTargetSec !== undefined && goal.raceDayTargetSec > 0 ? goal.raceDayTargetSec : goal.targetValue

const pacedRace = (goal: Goal, config: CoachConfig): PacedRace | null => {
  const threshold = thresholdFor(config.profile, 'Run')
  if (goal.sport !== 'Run' || goal.kind !== 'raceTime' || !goal.distanceKm) return null
  if (threshold?.metric !== 'pace') return null
  return {
    goal,
    distanceKm: goal.distanceKm,
    targetSec: raceTargetOf(goal),
    thresholdSecPerKm: threshold.thresholdSecPerKm,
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
const paceBand = (race: PacedRace, secPerKm: number): string => {
  const percent = (race.thresholdSecPerKm / secPerKm) * 100
  return `${oneDecimal(percent - 0.5)}-${oneDecimal(percent + 0.5)}% Pace`
}

const racePace = (race: PacedRace): number => race.targetSec / race.distanceKm

const base = { sport: 'Run', phases: PHASES, goalKind: 'raceTime' } as const

/** Three to five days out: race pace to remember, not fitness to build. */
const sharpenerOf = (race: PacedRace): WorkoutTemplate => {
  const pace = racePace(race)
  const clock = formatSeconds(pace)
  return {
    ...base,
    id: 'run-race-sharpener',
    stimulus: 'THRESHOLD',
    name: t`Renntempo 3x1km (${clock}/km)`,
    minutes: Math.round(12 + 4 + (3 * pace) / 60 + 9 + 8),
    load: 45,
    coachNote: t`Kein Training mehr für die Form, nur Erinnerung ans Tempo. Jeder Kilometer in ${clock}/km, nicht schneller. Danach sollst du dich frischer fühlen als vorher.`,
    blocks: [
      step('12m', EASY, t('Einlaufen')),
      repeat(4, [step('15s', STRIDE, t('Steigerung')), step('45s', JOG)]),
      repeat(3, [step('1km', paceBand(race, pace), t('Renntempo')), step('3m', JOG, t('Traben'))]),
      step('8m', '72% Pace', t('Auslaufen')),
    ],
  }
}

export const raceSharpener = (goal: Goal, config: CoachConfig): WorkoutTemplate | null => {
  const race = pacedRace(goal, config)
  return race ? sharpenerOf(race) : null
}

/** Long races need the legs more than the warm-up: less of it from here on. */
const LONG_RACE_KM = 15

const warmupOf = (race: PacedRace): WorkoutTemplate => {
  const long = race.distanceKm >= LONG_RACE_KM
  return {
    ...base,
    id: 'run-race-warmup',
    stimulus: 'ENDURANCE',
    occasion: 'race',
    name: t`Warm-up ${race.goal.label}`,
    minutes: long ? 21 : 26,
    load: long ? 15 : 20,
    coachNote: t('Fertig etwa 10 Minuten vor dem Start, danach warm anziehen und in Bewegung bleiben. Fühlt sich das Renntempo leicht an, hat der Taper gewirkt.'),
    blocks: [
      step('10m', '65-72% Pace', t('Einlaufen')),
      step(long ? '3m' : '5m', '65-72% Pace', t('Lauf-ABC')),
      repeat(long ? 1 : 2, [step('1m', paceBand(race, racePace(race)), t('Renntempo')), step('1m', JOG, t('Traben'))]),
      repeat(long ? 3 : 4, [step('15s', STRIDE, t('Steigerung')), step('45s', JOG)]),
      step('3m', JOG, t('Traben, dann zum Start')),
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

const advice = (details: RacePlanDetails, projectedSec: number, verdict: RaceVerdict): string => {
  const target = formatClock(details.targetSec)
  const projected = formatClock(projectedSec)
  const gap = formatSeconds(Math.abs(details.targetSec - projectedSec))
  if (verdict === 'ambitious') {
    const pace = formatSeconds(projectedSec / details.distanceKm)
    return t`${target} ist ${gap} schneller als die ${projected} aus deiner Schwelle. Möglich an einem sehr guten Tag. Sicherer: im Tempo für ${projected} (${pace}/km) anlaufen und ab der Hälfte entscheiden.`
  }
  if (verdict === 'fitting') return t`${target} passt zu deiner Schwelle (${projected}). Gleichmäßig laufen, hinten raus zulegen.`
  return t`Deine Schwelle sagt ${projected}, ${gap} schneller als ${target}. Du hast Luft: ab der Hälfte darfst du schneller werden.`
}

const recommendation = (details: RacePlanDetails): string => {
  const last = t`Letztes Ergebnis ${formatClock(details.lastSec)}, Ziel ${formatClock(details.goalSec)}.`
  const { projectedSec, verdict } = details
  const text = projectedSec === null || verdict === null ? t('gleichmäßig laufen.') : advice(details, projectedSec, verdict)
  return t`Empfehlung: ${text} ${last}`
}

type Segment = { readonly km: number; readonly secPerKm: number; readonly label: string }

/** Distances as intervals.icu reads them: whole kilometres, otherwise metres. */
const distance = (km: number): string => (Number.isInteger(km) ? `${km}km` : `${Math.round(km * 1000)}mtr`)

/**
 * A slightly held-back start, even middle and a faster finish, adding up to the
 * target exactly: going out too fast costs more at the end than it gains early.
 */
const segmentsOf = (race: PacedRace): readonly Segment[] => {
  const pace = racePace(race)
  const startKm = Math.min(2, Math.max(0.5, oneDecimal(race.distanceKm * 0.1)))
  const finishKm = oneDecimal(race.distanceKm * 0.2)
  const middleKm = race.distanceKm - startKm - finishKm
  const start = pace + 3
  const finish = pace - 2
  const middle = (race.targetSec - startKm * start - finishKm * finish) / middleKm
  return [
    { km: startKm, secPerKm: start, label: t('Start kontrolliert') },
    { km: middleKm, secPerKm: middle, label: t('Mitte Zieltempo') },
    { km: finishKm, secPerKm: finish, label: t('Schluss zulegen') },
  ]
}

const segmentNote = (segment: Segment): string =>
  `${segment.label} ${distance(segment.km).replace('mtr', ' m')}: ${formatSeconds(segment.secPerKm)}/km`

const RACE_PLAN_PREFIX = 'run-race-plan-'

/** The race plan of a race day, whatever target it was built for. */
export const isRacePlan = (templateId: string): boolean => templateId.startsWith(RACE_PLAN_PREFIX)

const racePlanOf = (race: PacedRace, details: RacePlanDetails): WorkoutTemplate => {
  const segments = segmentsOf(race)
  const percent = race.thresholdSecPerKm / racePace(race)
  const minutes = Math.round(race.targetSec / 60)
  const clock = formatClock(race.targetSec)
  return {
    ...base,
    // The target is in the id: another target is another workout on the calendar.
    id: `${RACE_PLAN_PREFIX}${race.targetSec}`,
    stimulus: 'THRESHOLD',
    occasion: 'race',
    name: t`Rennplan ${race.goal.label} ${clock}`,
    minutes,
    load: Math.round((minutes / 60) * percent * percent * 100),
    coachNote: [
      t`Ziel ${clock}, im Schnitt ${formatSeconds(racePace(race))}/km.`,
      segments.map(segmentNote).join(' · '),
      recommendation(details),
    ].join('\n'),
    blocks: segments.map((segment): Block => step(distance(segment.km), paceBand(race, segment.secPerKm), segment.label)),
  }
}

const detailsOf = (race: PacedRace, config: CoachConfig): RacePlanDetails => {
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

/** Race day as two calendar entries in the order they are run: the warm-up, then the race plan. */
export const pacedRaceDay = (goal: Goal, config: CoachConfig, date: string, reason: string): readonly PlannedSession[] | null => {
  const race = pacedRace(goal, config)
  if (race === null) return null
  const details = detailsOf(race, config)
  return [
    buildSession(warmupOf(race), config, reason, date),
    { ...buildSession(racePlanOf(race, details), config, reason, date), racePlan: details },
  ]
}
