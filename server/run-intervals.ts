import type { ActualInterval } from '../src/coach/execution.ts'
import { paceFloor } from '../src/coach/execution.ts'
import { isUnsplit, splitByPace } from '../src/coach/pace-split.ts'
import type { ActivityStreams } from '../src/coach/trace.ts'
import type { Block, SportThreshold, WorkoutTemplate } from '../src/coach/types.ts'

/**
 * The intervals a run is compared by: as intervals.icu reports them, or read from
 * the pace where it reports the whole run as one. A run in one piece whose pace
 * cannot be read either is passed on as no intervals at all — "could not be
 * compared" is true then, "not run" is not. The streams are only asked for when
 * they are needed.
 */
export const comparableIntervals = async (
  template: WorkoutTemplate,
  blocks: readonly Block[],
  threshold: SportThreshold,
  reported: readonly ActualInterval[],
  streams: () => Promise<ActivityStreams | null>,
): Promise<readonly ActualInterval[]> => {
  if (threshold.metric !== 'pace' || !isUnsplit(reported)) return reported
  const floor = paceFloor(template, blocks, threshold)
  if (floor === null) return []
  const read = await streams()
  return (read && splitByPace(read, threshold, floor)) ?? []
}
