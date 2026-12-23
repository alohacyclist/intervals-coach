import type { Activity, PlannedEvent, ScheduledWorkout, WorkoutTemplate } from './types.ts'
import { HARD_STIMULI, isHardActivity } from './fitness.ts'
import { LIBRARY, findTemplate } from './library.ts'

/** Without readable intervals: below this the session was not executed closely enough to earn the next level. */
const GOOD_COMPLIANCE = 75
/** Sessions per family and level whose intervals are read; older ones keep the coarser rule. */
const READS_PER_LEVEL = 2
const EXTERNAL_ID_PREFIX = 'coach:'

export type Completion = {
  readonly templateId: string
  readonly date: string
  readonly compliance: number | null
  readonly activityId: string
  readonly variant: 'full' | 'short'
  /**
   * How it is known: paired on the calendar, or recognised from the activity —
   * `exact` when it delivered the proposal's own stimulus, `similar` when it only
   * came close enough to call the day done.
   */
  readonly evidence: 'calendar' | 'exact' | 'similar'
  /**
   * Whether every work interval of the full session was ridden to length and at
   * least in its target band. Read from the intervals where they can be, and then
   * the only thing that decides the next level: too hard moves the threshold and
   * too long the load, neither holds the level back. Absent when not read.
   */
  readonly held?: boolean | null
}

type Pushed = {
  readonly templateId: string
  readonly minutes: number | null
  readonly variant: 'full' | 'short'
}

/**
 * `coach:<date>:<templateId>:<minutes>` is written when the app pushes a workout.
 * Older pushes end in `:short` or nothing, which says less about the duration.
 */
export const pushedOf = (event: PlannedEvent): Pushed | null => {
  if (event.externalId?.startsWith(EXTERNAL_ID_PREFIX) !== true) return null
  const [, , templateId, suffix] = event.externalId.split(':')
  if (!templateId) return null
  if (suffix === 'short') return { templateId, minutes: null, variant: 'short' }
  const full = findTemplate(templateId)?.minutes ?? null
  const pushed = Number(suffix)
  const minutes = suffix !== undefined && Number.isFinite(pushed) && pushed > 0 ? pushed : full
  const variant = minutes !== null && full !== null && minutes < full ? 'short' : 'full'
  return { templateId, minutes, variant }
}

/** Every version of a proposal already sent to the calendar, by its duration. */
export const scheduledFrom = (events: readonly PlannedEvent[]): readonly ScheduledWorkout[] =>
  events.flatMap((event) => {
    const pushed = pushedOf(event)
    return pushed?.minutes != null
      ? [{ date: event.date, templateId: pushed.templateId, minutes: pushed.minutes }]
      : []
  })

/**
 * Pushed sessions that intervals.icu paired with a real activity. A workout that
 * was planned but skipped proves nothing.
 */
export const completionsFrom = (
  events: readonly PlannedEvent[],
  activities: readonly Activity[],
): readonly Completion[] =>
  events.flatMap((event) => {
    const pushed = pushedOf(event)
    if (!pushed) return []
    const activity =
      activities.find((candidate) => candidate.pairedEventId === event.id) ??
      activities.find((candidate) => candidate.id === event.pairedActivityId)
    return activity
      ? [
          {
            templateId: pushed.templateId,
            date: event.date,
            compliance: activity.compliance,
            activityId: activity.id,
            variant: pushed.variant,
            evidence: 'calendar' as const,
          },
        ]
      : []
  })

const levelsIn = (family: string): readonly number[] =>
  LIBRARY.filter((template) => template.family === family)
    .map((template) => template.level ?? 1)
    .sort((left, right) => left - right)

/**
 * Whether a session earns the next level. Its intervals decide where they could
 * be read. Without them the coarser signs stand in: the full version, and
 * intervals.icu's compliance or a recognition of the session's own work.
 */
const cleared = (completion: Completion): boolean =>
  completion.held != null
    ? completion.held
    : completion.variant === 'full' &&
      (completion.compliance !== null
        ? completion.compliance >= GOOD_COMPLIANCE
        : completion.evidence === 'exact')

/**
 * The level an athlete has earned in one progression family: one above the
 * highest level they have completed cleanly, capped by what exists. Doing half
 * the intervals proves the athlete can hold the pace, not that they can hold it
 * for the whole session.
 */
export const levelFor = (family: string, completions: readonly Completion[]): number => {
  const levels = levelsIn(family)
  const top = levels[levels.length - 1] ?? 1
  const clearedLevels = completions
    .filter(cleared)
    .map((completion) => LIBRARY.find((template) => template.id === completion.templateId))
    .filter((template) => template?.family === family)
    .map((template) => template?.level ?? 1)

  return clearedLevels.length === 0 ? (levels[0] ?? 1) : Math.min(Math.max(...clearedLevels) + 1, top)
}

/**
 * The sessions worth reading interval by interval for the levels: the newest few
 * of every family and level. "Similar" ones too — they only matched the hardness,
 * and held against the template's intervals they either prove the session or not.
 */
export const toJudge = (completions: readonly Completion[]): readonly Completion[] => {
  const newestFirst = [...completions].sort((left, right) => right.date.localeCompare(left.date))
  const taken = new Map<string, number>()
  return newestFirst.filter((completion) => {
    const template = LIBRARY.find((entry) => entry.id === completion.templateId)
    if (template?.family === undefined) return false
    const key = `${template.family}:${template.level ?? 1}`
    const count = taken.get(key) ?? 0
    if (count >= READS_PER_LEVEL) return false
    taken.set(key, count + 1)
    return true
  })
}

/** What the intervals of one session showed: whether they held, and as which session of the family. */
export type IntervalVerdict = { readonly held: boolean; readonly templateId: string }

/**
 * Judges a session by its intervals, and keeps climbing its family while they
 * hold: a 3x12 ridden on a day that offered the 3x8 counts as the 3x12. Each rung
 * has to hold in turn, so a level is never skipped. Null when the intervals
 * could not be read at all.
 */
export const judgeIntervals = (
  template: WorkoutTemplate,
  holds: (candidate: WorkoutTemplate) => boolean | null,
): IntervalVerdict | null => {
  const own = holds(template)
  if (own === null) return null
  if (!own || template.family === undefined) return { held: own, templateId: template.id }
  const higher = LIBRARY.filter(
    (candidate) => candidate.family === template.family && (candidate.level ?? 1) > (template.level ?? 1),
  ).sort((left, right) => (left.level ?? 1) - (right.level ?? 1))
  let reached = template
  for (const candidate of higher) {
    if (holds(candidate) !== true) break
    reached = candidate
  }
  return { held: true, templateId: reached.id }
}

/** The interval verdicts, by activity id, laid onto the sessions they belong to. */
export const withHeld = (
  completions: readonly Completion[],
  verdicts: ReadonlyMap<string, IntervalVerdict>,
): readonly Completion[] =>
  completions.map((completion) => {
    const verdict = verdicts.get(completion.activityId)
    return verdict ? { ...completion, held: verdict.held, templateId: verdict.templateId } : completion
  })

/**
 * The activities, with the hard sessions their zones missed marked as such. Only
 * a session that held every interval is, and only where it did not count as hard
 * already: what the zones do show is left as they show it.
 */
export const withProvenWork = (
  activities: readonly Activity[],
  completions: readonly Completion[],
): readonly Activity[] =>
  activities.map((activity) => {
    const completion = completions.find((entry) => entry.activityId === activity.id)
    const stimulus = completion?.held ? findTemplate(completion.templateId)?.stimulus : undefined
    return stimulus !== undefined && HARD_STIMULI.includes(stimulus) && !isHardActivity(activity)
      ? { ...activity, proven: stimulus }
      : activity
  })

/** The version of a long session for a normal day; anything shorter is an easy hour. */
const OFFERED_LONG_SEC = 55 * 60

/**
 * The plan offers its long sessions at an hour too, on a day without more time.
 * Done under a name of its own such an hour reads as an easy one, and the long
 * session came back the next morning as missing.
 */
export const withOfferedLong = (
  activities: readonly Activity[],
  completions: readonly Completion[],
): readonly Activity[] =>
  activities.map((activity) => {
    const completion = completions.find((entry) => entry.activityId === activity.id)
    const long = completion !== undefined && findTemplate(completion.templateId)?.stimulus === 'LONG'
    return long && activity.movingTimeSec >= OFFERED_LONG_SEC && !isHardActivity(activity)
      ? { ...activity, offeredAs: 'LONG' }
      : activity
  })

/** Every progression family, with the levels it has. */
export const familyLevels = (): Readonly<Record<string, readonly number[]>> => {
  const families = [...new Set(LIBRARY.map((template) => template.family).filter(Boolean))] as string[]
  return Object.fromEntries(families.map((family) => [family, levelsIn(family)]))
}

/** A chosen level, when it names a level its family has; anything else is no choice. */
export const chosenLevel = (
  family: string,
  choices: Readonly<Record<string, number>> | undefined,
): number | null => {
  const wanted = choices?.[family]
  return wanted !== undefined && levelsIn(family).includes(wanted) ? wanted : null
}

/**
 * Level ceilings per family, so the engine can filter candidates in one pass. A
 * level the athlete chose stands, in either direction: they know a session
 * the intervals could not read, or a week that calls for less.
 */
export const levelCeilings = (
  completions: readonly Completion[],
  choices?: Readonly<Record<string, number>>,
): Readonly<Record<string, number>> =>
  Object.fromEntries(
    Object.keys(familyLevels()).map((family) => [
      family,
      chosenLevel(family, choices) ?? levelFor(family, completions),
    ]),
  )
