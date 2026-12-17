import { comparableIntervals } from './run-intervals.ts'
import type { IntervalsSource } from './source.ts'
import type { Completion, IntervalVerdict } from '../src/coach/progression.ts'
import { judgeIntervals } from '../src/coach/progression.ts'
import type {
  Activity,
  AthleteProfile,
  CoachConfig,
  Execution,
  Sport,
  ThresholdSuggestion,
  WorkoutTemplate,
} from '../src/coach/types.ts'
import type { ActualInterval } from '../src/coach/execution.ts'
import { compareExecution, comparesBlocks, heldEveryInterval, plannedBlocks } from '../src/coach/execution.ts'
import type { WorkReading } from '../src/coach/efficiency.ts'
import { workReading } from '../src/coach/efficiency.ts'
import { findTemplate } from '../src/coach/library.ts'
import { defaultThreshold, thresholdFor } from '../src/coach/thresholds.ts'
import { diffDays } from '../src/coach/dates.ts'
import { executionSuggestion } from '../src/coach/threshold-drift.ts'
import type { ReadSession } from '../src/coach/threshold-drift.ts'

/** Sessions older than this say little about today's threshold. */
const EXECUTION_DRIFT_DAYS = 28

/**
 * One recognised session, interval by interval, against the full template it
 * fulfilled. No trace: the drawing is for the card, the reading needs none of it.
 */
const executionAgainst = (
  template: WorkoutTemplate,
  profile: AthleteProfile,
  activityId: string,
  intervals: readonly ActualInterval[],
  activity: Activity | undefined,
): Execution => {
  const threshold = thresholdFor(profile, template.sport) ?? defaultThreshold(template.sport)
  return compareExecution({
    activityId,
    sport: template.sport,
    template,
    // A shortened version keeps its intervals and loses repetitions; pairing by order handles the rest.
    blocks: plannedBlocks(template, threshold, null),
    threshold,
    intervals,
    load: activity?.load ?? 0,
    movingSeconds: activity?.movingTimeSec ?? 0,
    compliance: activity?.compliance ?? null,
    trace: null,
  })
}

/**
 * The intervals of one session, null when they could not be read. One call to
 * intervals.icu — and a second, for the streams, only for a run reported in one piece.
 */
const readIntervals = async (
  source: IntervalsSource,
  profile: AthleteProfile,
  template: WorkoutTemplate,
  activityId: string,
): Promise<readonly ActualInterval[] | null> => {
  const reported = await source.intervals(activityId).catch(() => null)
  if (!reported) return null
  const threshold = thresholdFor(profile, template.sport) ?? defaultThreshold(template.sport)
  return comparableIntervals(template, plannedBlocks(template, threshold, null), threshold, reported, () =>
    source.streams(activityId, template.sport).catch(() => null),
  )
}

const readExecution = async (
  source: IntervalsSource,
  profile: AthleteProfile,
  completion: Completion,
  activity: Activity | undefined,
): Promise<Execution | null> => {
  const template = findTemplate(completion.templateId)
  if (!template || template.occasion !== undefined) return null
  const intervals = await readIntervals(source, profile, template, completion.activityId)
  if (!intervals) return null
  return executionAgainst(template, profile, completion.activityId, intervals, activity)
}

/** The work intervals of one recognised session, reduced to how far they sat from their targets. */
const readWork = async (
  source: IntervalsSource,
  profile: AthleteProfile,
  completion: Completion,
  activity: Activity | undefined,
): Promise<WorkReading | null> => {
  const execution = await readExecution(source, profile, completion, activity)
  return execution ? workReading(execution) : null
}

/**
 * Whether each session held every interval, by activity id, for the levels, and
 * the highest rung of its family it held. Read once per session;
 * the rungs above are judged on the same intervals. The ones that could not be
 * read are left out and keep the coarser rule.
 */
export const readHeld = async (
  source: IntervalsSource,
  profile: AthleteProfile,
  completions: readonly Completion[],
  activities: readonly Activity[],
): Promise<ReadonlyMap<string, IntervalVerdict>> => {
  const read = await Promise.all(
    completions.map(async (completion) => {
      const template = findTemplate(completion.templateId)
      if (!template || template.occasion !== undefined) return [completion.activityId, null] as const
      const intervals = await readIntervals(source, profile, template, completion.activityId)
      if (!intervals) return [completion.activityId, null] as const
      const activity = activities.find((entry) => entry.id === completion.activityId)
      const verdict = judgeIntervals(template, (candidate) =>
        heldEveryInterval(executionAgainst(candidate, profile, completion.activityId, intervals, activity)),
      )
      return [completion.activityId, verdict] as const
    }),
  )
  return new Map(read.filter((entry): entry is readonly [string, IntervalVerdict] => entry[1] !== null))
}

/** Readings for several sessions at once, by activity id; the ones that could not be read are left out. */
export const readWorkMany = async (
  source: IntervalsSource,
  profile: AthleteProfile,
  completions: readonly Completion[],
  activities: readonly Activity[],
): Promise<ReadonlyMap<string, WorkReading>> => {
  const unique = [...new Map(completions.map((completion) => [completion.activityId, completion])).values()]
  const read = await Promise.all(
    unique.map(async (completion) => {
      const activity = activities.find((entry) => entry.id === completion.activityId)
      return [completion.activityId, await readWork(source, profile, completion, activity)] as const
    }),
  )
  return new Map(read.filter((entry): entry is readonly [string, WorkReading] => entry[1] !== null))
}

/** Interval sessions whose targets can be held against the threshold: not tests, races or steady rides. */
const holdsTargets = (completion: Completion): boolean => {
  const template = findTemplate(completion.templateId)
  return (
    template !== undefined &&
    template.occasion === undefined &&
    template.measures !== 'threshold' &&
    comparesBlocks(template) &&
    // "Similar" only matched the hardness, not this template's intervals.
    completion.evidence !== 'similar'
  )
}

/**
 * The last two interval sessions per sport, set against their targets. Four calls
 * to intervals.icu at most for two sports, and only for sessions actually done.
 */
export const executionSuggestions = async (
  source: IntervalsSource,
  config: CoachConfig,
  completions: readonly Completion[],
  activities: readonly Activity[],
  today: string,
): Promise<readonly ThresholdSuggestion[]> => {
  const recent = completions
    .filter(holdsTargets)
    .filter((completion) => {
      const age = diffDays(completion.date, today)
      return age >= 0 && age <= EXECUTION_DRIFT_DAYS
    })
    .sort((left, right) => right.date.localeCompare(left.date))
  const sports = config.profile.sports.map((setting) => setting.sport)
  const latestTwo = (sport: Sport) =>
    recent.filter((completion) => findTemplate(completion.templateId)?.sport === sport).slice(0, 2)
  const readings = await readWorkMany(source, config.profile, sports.flatMap(latestTwo), activities)

  return sports.flatMap((sport) => {
    const sessions: readonly ReadSession[] = latestTwo(sport).flatMap((completion) => {
      const reading = readings.get(completion.activityId)
      return reading ? [{ date: completion.date, reading }] : []
    })
    const suggestion = executionSuggestion(config.profile, sport, sessions)
    return suggestion ? [suggestion] : []
  })
}
