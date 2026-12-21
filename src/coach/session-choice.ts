import type {
  CoachConfig,
  DayType,
  GoalKind,
  IntensityClass,
  Phase,
  RecentWorkout,
  SeasonFocus,
  Sport,
  Stimulus,
  TrainingState,
  WorkoutTemplate,
} from './types.ts'
import { STIMULUS_LABELS } from './types.ts'
import { formNote } from './wording.ts'
import { PHASE_LABELS, goalForSport, primaryGoal } from './phase.ts'
import { breakLimit, returnWindow } from './breaks.ts'
import { intensityClass, isPreferredSport, namesOf, templatesFor } from './library.ts'
import { chosenLevel, ladderTest } from './progression.ts'
import { STALE_STIMULUS_DAYS, legsRecovering, stimulusAge } from './simulation.ts'
import type { Simulation } from './simulation.ts'
import type { DayDecision } from './day-decision.ts'
import { FAST_RAMP, effectiveWeeklyMin } from './day-decision.ts'
import { locale, t } from './lang.ts'

/** A gap this long means the body has detrained; VO2max is the wrong way back in. */
const LAYOFF_DAYS = 10

const ALLOWED_CLASSES: Readonly<Record<DayType, readonly IntensityClass[]>> = {
  KEY: ['hard'],
  EASY: ['easy', 'moderate'],
  RECOVERY: ['easy'],
  REST: ['easy'],
}

/**
 * What a day may fall back to when everything it would normally offer is the
 * session the athlete has just done. Repeating a workout two days later is worse
 * than dropping one notch in intensity, which is what a coach would say too.
 */
const FALLBACK_CLASSES: Readonly<Record<DayType, readonly IntensityClass[]>> = {
  KEY: ['hard', 'moderate'],
  EASY: ['easy', 'moderate'],
  RECOVERY: ['easy', 'moderate'],
  REST: ['easy'],
}

/** Words worth comparing: real terms and rep patterns, not units or filler. */
const SIGNIFICANT = /[a-zäöüß]{4,}|\d+x\d+/g

const signature = (name: string): readonly string[] => name.toLowerCase().match(SIGNIFICANT) ?? []

/**
 * A session done outside the app carries the device's own name: "Cologne —
 * Schwelle kompakt 3x1@3:50/km" is what this library calls "Schwelle kompakt
 * 3x1km". A substring test misses that and offers the same workout two days
 * later, so two shared terms count as a repeat — one common word like
 * "Schwelle" does not, or every threshold session would block the next.
 */
const looksLikeRepeat = (
  template: WorkoutTemplate,
  recent: readonly RecentWorkout[],
): boolean => {
  // An activity keeps the name of the language its session was sent in.
  const wanted = namesOf(template.id).map(signature)
  return recent
    // Only within one sport: "Schwelle kompakt" means a different session on a
    // bike than in running shoes, and the words alone cannot tell them apart.
    .filter((workout) => workout.sport === template.sport)
    .some((workout) => {
      const seen = new Set(signature(workout.name))
      return wanted.some((terms) => terms.filter((term) => seen.has(term)).length >= 2)
    })
}

/** How well a stimulus serves the current phase — keeps the block focused. */
const phaseAffinity = (phase: Phase, stimulus: Stimulus): number => {
  const affinities: Readonly<Record<Phase, Partial<Record<Stimulus, number>>>> = {
    BASE: { SWEETSPOT: 1.5, TEMPO: 1.2, THRESHOLD: 1, LONG: 1.2, NEURO: 0.8, ENDURANCE: 0.8 },
    BUILD: { VO2: 1.5, THRESHOLD: 1.3, SWEETSPOT: 0.8, LONG: 0.8 },
    SPECIFIC: { THRESHOLD: 1.5, VO2: 1.2, TEMPO: 0.8, LONG: 0.6 },
    TAPER: { VO2: 1, THRESHOLD: 0.8, NEURO: 0.8, RECOVERY: 1 },
    RECOVERY: { RECOVERY: 1.5, ENDURANCE: 1.2, NEURO: 0.6 },
  }
  return affinities[phase][stimulus] ?? 0
}

export const scoreTemplate = (
  template: WorkoutTemplate,
  simulation: Simulation,
  state: TrainingState,
  phase: Phase,
  budgetMinutes: number,
  returning: boolean,
  goalKind: GoalKind | undefined,
  /** The main stimulus of the current build block. */
  focus: SeasonFocus | null = null,
): number => {
  const dueness = Math.min(stimulusAge(simulation, template.sport, template.stimulus), STALE_STIMULUS_DAYS) / STALE_STIMULUS_DAYS
  const fit = template.minutes <= budgetMinutes ? 1 : -5
  const usesBudget = template.minutes / budgetMinutes
  // The sport that normally carries this stimulus gets the nod, all else equal.
  const roleBonus = isPreferredSport(template.stimulus, template.sport) ? 1 : 0
  // Coming back, the first hard session is threshold, not VO2max — whether the
  // gap was measured or declared.
  const layoffPenalty =
    (state.daysSinceAnySession >= LAYOFF_DAYS || returning) && template.stimulus === 'VO2' ? -4 : 0
  const alreadyOffered = simulation.usedTemplateIds.includes(template.id) ? -2.5 : 0
  // Doing the same workout again days later is a different matter from seeing it
  // twice in the three day view, and needs to lose against anything else on offer.
  const alreadyDone = looksLikeRepeat(template, state.recentWorkouts) ? -5 : 0
  // Written for this athlete's kind of goal — decisive in the specific phase,
  // a nudge while the block is still general.
  const goalBonus =
    template.goalKind !== undefined && template.goalKind === goalKind
      ? phase === 'SPECIFIC'
        ? 1.5
        : 0.7
      : 0
  const focusBonus = focus !== null && template.stimulus === focus ? 1 : 0
  return (
    3 * dueness +
    phaseAffinity(phase, template.stimulus) +
    focusBonus +
    goalBonus +
    roleBonus +
    layoffPenalty +
    fit +
    0.5 * usesBudget +
    alreadyOffered +
    alreadyDone
  )
}

/** A level is a ceiling, not an exact match, so the short version stays available. */
const withinLevel = (
  template: WorkoutTemplate,
  ceilings: Readonly<Record<string, number>>,
): boolean =>
  template.family === undefined || (template.level ?? 1) <= (ceilings[template.family] ?? 1)

/**
 * A lower rung is the short version for a day too tight for the one earned —
 * not a variation to rotate in. Offered beside the higher rung that fits, it won
 * whenever that one had been done in the last days, and an athlete who earned
 * the 5x1km kept getting the 3x1km. Below a rung that fits the phase and the
 * time, it goes; a repeat of that rung leaves room for another stimulus instead.
 */
const belowReachableRung = (
  template: WorkoutTemplate,
  allowed: readonly WorkoutTemplate[],
  phase: Phase,
  budgetMinutes: number,
): boolean =>
  template.family !== undefined &&
  allowed.some(
    (higher) =>
      higher.family === template.family &&
      (higher.level ?? 1) > (template.level ?? 1) &&
      higher.phases.includes(phase) &&
      higher.minutes <= budgetMinutes,
  )

export const candidatesFor = (
  sport: Sport,
  dayType: DayType,
  phase: Phase,
  budgetMinutes: number,
  ceilings: Readonly<Record<string, number>>,
  recent: readonly RecentWorkout[],
  goalKind: GoalKind | undefined,
  easyOnly: boolean,
): readonly WorkoutTemplate[] => {
  const allowed = templatesFor(sport)
    // Benchmarks are scheduled deliberately, never offered as ordinary work; nor is anything made for a race.
    .filter((template) => template.benchmark !== true && template.occasion === undefined)
    // Race pace belongs to whoever is racing; a watt goal has no use for it.
    .filter((template) => template.goalKind === undefined || template.goalKind === goalKind)
    .filter((template) => withinLevel(template, ceilings))
  const available = allowed.filter((template) => !belowReachableRung(template, allowed, phase, budgetMinutes))

  const byClass = (classes: readonly IntensityClass[]) =>
    available.filter((template) => classes.includes(intensityClass(template.stimulus)))
  const inPhase = (list: readonly WorkoutTemplate[]) =>
    list.filter((template) => template.phases.includes(phase))
  const fitting = (list: readonly WorkoutTemplate[]) =>
    list.filter((template) => template.minutes <= budgetMinutes)
  const fresh = (list: readonly WorkoutTemplate[]) =>
    list.filter((template) => !looksLikeRepeat(template, recent))

  // An easy day that exists because yesterday was hard, or because fatigue,
  // recovery values or a break call for it, is a recovery day in all but name.
  // Tempo would turn the week into one long middle, which is the most common way
  // an amateur plan fails.
  const restricted = dayType === 'EASY' && easyOnly
  const pool = byClass(restricted ? ['easy'] : ALLOWED_CLASSES[dayType])
  // Nor does running out of fresh easy sessions bring tempo back on such a day.
  const wider = restricted ? pool : byClass(FALLBACK_CLASSES[dayType])

  return (
    [
      fresh(fitting(inPhase(pool))),
      fresh(fitting(inPhase(wider))),
      fresh(fitting(pool)),
      fitting(inPhase(pool)),
      fitting(pool),
      inPhase(pool),
      pool,
    ].find((list) => list.length > 0) ?? pool
  )
}

/**
 * Where the session sits on its ladder, and on the top offered rung what opens
 * the next one. A level longer than the athlete's longest session is not a next one.
 */
const levelNote = (
  template: WorkoutTemplate,
  ceilings: Readonly<Record<string, number>>,
  budgetMinutes: number,
  choices: Readonly<Record<string, number>> | undefined,
): string => {
  const { family } = template
  if (family === undefined) return ''
  const own = template.level ?? 1
  const fitting = templatesFor(template.sport)
    .filter((candidate) => candidate.family === family && candidate.minutes <= budgetMinutes)
    .map((candidate) => candidate.level ?? 1)
  const ceiling = ceilings[family] ?? 1
  const offered = Math.max(own, ...fitting.filter((level) => level <= ceiling))
  if (own < offered) return t` · Stufe ${own} von ${offered} verfügbar — Stufe ${offered} passt heute nicht in Zeit oder Phase`
  if (chosenLevel(family, choices) !== null) return t` · Stufe ${own}, selbst gewählt`
  if (fitting.includes(own + 1)) {
    return t` · Stufe ${own} — Stufe ${own + 1} kommt, sobald jedes Intervall voll und mindestens im Zielbereich gefahren ist`
  }
  return ladderTest(family) === undefined
    ? t` · Stufe ${own}`
    : t` · Stufe ${own} — hältst du sie zweimal, kommt der nächste Test früher`
}

export const reasonFor = (
  template: WorkoutTemplate,
  dayType: DayType,
  phase: Phase,
  simulation: Simulation,
  ceilings: Readonly<Record<string, number>>,
  budgetMinutes: number,
  choices?: Readonly<Record<string, number>>,
): string => {
  const age = stimulusAge(simulation, template.sport, template.stimulus)
  const ageText =
    age >= STALE_STIMULUS_DAYS
      ? t('dieser Reiz fehlt seit über vier Wochen')
      : t`${STIMULUS_LABELS[template.stimulus]} zuletzt vor ${age} Tagen`
  if (dayType === 'KEY') return t`${PHASE_LABELS[phase]}, Qualitätstag — ${ageText}${levelNote(template, ceilings, budgetMinutes, choices)}`
  if (dayType === 'EASY') return t`Lockerer Tag zwischen zwei harten Einheiten (${PHASE_LABELS[phase]})`
  return t`Regeneration hat Vorrang (${PHASE_LABELS[phase]})`
}

/** What the week still has room for when a day is handed to a sport. */
export type WeekRoom = {
  /** Hard sessions the week allows in all. */
  readonly hardBudget: number
  /** Running minutes left under the cap; null for an athlete who does not run. */
  readonly runMinutes: number | null
}

/**
 * The hard day of the week. The sport of the steering goal carries the hard work.
 * A second sport gets one hard session a week when it has a goal of its own and
 * the week allows two; without one it is there for easy volume.
 */
const hardSport = (
  steering: Sport,
  open: readonly Sport[],
  simulation: Simulation,
  config: CoachConfig,
  date: string,
  hardBudget: number,
): Sport => {
  const lead = open.includes(steering) ? steering : (open[0] ?? steering)
  if (hardBudget < 2 || simulation.hardThisWeekBySport[steering] === 0) return lead
  const second = open.find(
    (sport) =>
      sport !== steering &&
      simulation.hardThisWeekBySport[sport] === 0 &&
      goalForSport(config.goals, sport, date) !== undefined,
  )
  return second ?? lead
}

/** A run still fits while the cap has room for half a short one: a few minutes over are the same week. */
const runFits = (room: WeekRoom, config: CoachConfig): boolean =>
  room.runMinutes === null || room.runMinutes >= config.profile.sessionMinutes.min / 2

export const chooseRecommended = (
  dayType: DayType,
  simulation: Simulation,
  config: CoachConfig,
  date: string,
  sports: readonly Sport[],
  room: WeekRoom,
): Sport | 'REST' => {
  if (dayType === 'REST') return 'REST'
  const fallback = sports[0] ?? 'Ride'
  const goalSport = primaryGoal(config.goals, date)?.sport
  const steering = goalSport && sports.includes(goalSport) ? goalSport : undefined

  const mostRested = [...sports].sort(
    (left, right) => simulation.daysSinceHard[right] - simulation.daysSinceHard[left],
  )
  // Running minutes stay under the cap, hard ones too; what the week has left goes to the other sports.
  const fitting = mostRested.filter((sport) => sport !== 'Run' || runFits(room, config))
  const open = fitting.length > 0 ? fitting : mostRested

  if (dayType === 'KEY') {
    // Legs still carrying a hard run hand the quality to another sport, unless
    // there is none — then the athlete asked for it.
    const ready = open.filter((sport) => !legsRecovering(simulation, sport))
    const candidates = ready.length > 0 ? ready : open
    if (steering) return hardSport(steering, candidates, simulation, config, date, room.hardBudget)
    // Without a goal no sport leads: one with no quality work this week comes
    // first; among several, the one that has waited longest.
    const first = candidates.includes(fallback) ? fallback : (candidates[0] ?? fallback)
    const neglected = candidates.filter((sport) => simulation.hardThisWeekBySport[sport] === 0)
    if (neglected.length > 0 && !neglected.includes(first)) return neglected[0] ?? first
    return first
  }

  // A running goal is built by running: its easy minutes come first, as far as the cap carries them.
  if (steering === 'Run' && open.includes('Run')) return 'Run'
  return open[0] ?? fallback
}

export const notesFor = (
  decision: DayDecision,
  state: TrainingState,
  simulation: Simulation,
  config: CoachConfig,
  dayIndex: number,
  date: string,
): readonly string[] => {
  const notes: string[] = [decision.reason]
  if (dayIndex === 0 && state.readiness.reasons[0] !== t('Keine Warnsignale')) {
    notes.push(...state.readiness.reasons)
  }
  notes.push(formNote(simulation.fitness))
  if (state.daysSinceAnySession >= LAYOFF_DAYS && state.daysSinceAnySession < 99) {
    notes.push(
      t`${state.daysSinceAnySession} Tage ohne Training — Wiedereinstieg über die Schwelle, VO₂max erst danach`,
    )
  }
  const coming = returnWindow(config.breaks, date)
  if (coming) notes.push(coming.note)

  const promised = config.profile.weeklySessions.min
  const min = effectiveWeeklyMin(config, state)
  // A break is not a shortfall, so the weekly count stays quiet during and just after one.
  if (simulation.sessionsThisWeek < min && !breakLimit(config.breaks, date) && !coming) {
    notes.push(t`Diese Woche ${simulation.sessionsThisWeek} von mindestens ${min} Einheiten`)
  }
  if (min < promised) {
    notes.push(
      t`Vorgenommen ${promised} Einheiten/Woche, zuletzt ${state.sessionsPerWeekRecent.toLocaleString(locale())} — geplant wird mit ${min}`,
    )
  }
  if (state.rampRate > FAST_RAMP) notes.push(t`Fitness steigt schnell (+${state.rampRate}/Woche) — Verletzungsrisiko beachten`)
  return notes
}
