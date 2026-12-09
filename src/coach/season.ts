import type {
  BlockKind,
  CoachConfig,
  Goal,
  Phase,
  SeasonFocus,
  SeasonWeek,
  TrainingBreak,
  WeekMinutes,
} from './types.ts'
import { addDays, diffDays, startOfWeek } from './dates.ts'
import { primaryGoal, tapers } from './phase.ts'
import { breakLimit } from './breaks.ts'
import { t } from './lang.ts'
import { weeklyBudgetMinutes, weeklyFloorMinutes } from './volume.ts'

/**
 * The season as four-week blocks, one plan for every sport.
 *
 * A dated goal is planned backwards: the race block ends in the goal week, two
 * build blocks lead into it, and whatever time lies before that alternates
 * between a volume block and a build block. Counting weeks down to the date
 * instead left anyone with a goal eight months out in base training for half a
 * year. Without a date the same two blocks simply repeat.
 *
 * Nothing is stored. A block's kind follows from the calendar and from the
 * weeks trained before the block began, so a missed week never rewrites it.
 */

const BLOCK_WEEKS = 4
/** A volume block needs room to grow into: this much budget above what is trained already. */
const VOLUME_ROOM = 1.15
const AVERAGE_WEEKS = 3
const LOOKBACK_WEEKS = 6
/** Seconds. A race longer than this is tapered for over two weeks (Bosquet 2007). */
const LONG_RACE_SEC = 90 * 60

/** What the plan knows about the weeks trained so far. */
export type VolumeHistory = {
  readonly today: string
  readonly weeklyMinutes: readonly WeekMinutes[]
}

export type SeasonPosition = {
  readonly weekStart: string
  readonly phase: Phase
  readonly block: BlockKind
  readonly blockStart: string
  /** Week within the block, counted from zero. */
  readonly blockWeek: number
  readonly blockWeeks: number
  /** The main stimulus of a build block. */
  readonly focus: SeasonFocus | null
  /** A volume block that became a build block because the budget is already used. */
  readonly replaced: boolean
}

type Layout = {
  /** Monday the blocks are counted from. */
  readonly origin: string
  readonly entryWeeks: number
  /** Four-week blocks up to and including the race block; null without a date. */
  readonly fullBlocks: number | null
  /** Shorter than four weeks only when the goal is nearer than that. */
  readonly raceWeeks: number
  readonly taperWeeks: number
  readonly goalDate: string | null
}

type Block = {
  readonly kind: BlockKind
  readonly start: string
  readonly weeks: number
  /** Position among the four-week blocks; -1 for the entry weeks. */
  readonly index: number
}

type Slot = { readonly block: Block; readonly blockWeek: number }

const weekOffset = (from: string, to: string): number => Math.floor(diffDays(from, to) / 7)

/**
 * A main goal is tapered for unless the athlete switched that off. A side goal
 * is raced out of training: it gets its easy days (coach/goal-race.ts), no week.
 */
const taperWeeksFor = (goal: Goal): number => {
  if (goal.priority !== 'A' || !tapers(goal)) return 0
  return goal.kind === 'raceTime' && goal.targetValue > LONG_RACE_SEC ? 2 : 1
}

/** A main goal race that was run: one on a break was not. */
const isMainRace = (config: CoachConfig, goal: Goal): boolean =>
  goal.kind === 'raceTime' &&
  goal.priority === 'A' &&
  goal.targetDate !== undefined &&
  breakLimit(config.breaks, goal.targetDate) === null

/**
 * The calendar week after a main race is a recovery week in every sport: the
 * taper before it took load off, the race put more on than any week of
 * training, and building again straight away leaves the athlete sore and the
 * plan unaware. The blocks start over from the week after it.
 */
const recoversFromRace = (config: CoachConfig, weekStart: string): boolean =>
  config.goals.some(
    (goal) => isMainRace(config, goal) && addDays(startOfWeek(goal.targetDate!), 7) === weekStart,
  )

/**
 * Blocks start over after a goal of the same rank: the week after a race is the
 * first week of what comes next, not week three of a block that began in spring.
 */
const originFor = (config: CoachConfig, date: string, goal: Goal | undefined): string => {
  const planWeek = startOfWeek(config.planStart)
  const starts = config.goals
    .filter((entry) => goal === undefined || goal.priority === 'B' || entry.priority === 'A')
    .flatMap((entry) =>
      entry.targetDate !== undefined && entry.targetDate < date
        ? [addDays(startOfWeek(entry.targetDate), isMainRace(config, entry) ? 14 : 7)]
        : [],
    )
    .sort()
  const afterGoal = starts.at(-1) ?? planWeek
  return weekOffset(planWeek, afterGoal) > 0 ? afterGoal : planWeek
}

const layoutFor = (config: CoachConfig, date: string): Layout => {
  const goal = primaryGoal(config.goals, date)
  const start = originFor(config, date, goal)
  if (goal?.targetDate === undefined) {
    return { origin: start, entryWeeks: 0, fullBlocks: null, raceWeeks: BLOCK_WEEKS, taperWeeks: 1, goalDate: null }
  }
  const goalWeek = startOfWeek(goal.targetDate)
  const origin = weekOffset(start, goalWeek) < 0 ? goalWeek : start
  const total = weekOffset(origin, goalWeek) + 1
  const short = total < BLOCK_WEEKS
  return {
    origin,
    entryWeeks: short ? 0 : total % BLOCK_WEEKS,
    fullBlocks: short ? 1 : Math.floor(total / BLOCK_WEEKS),
    raceWeeks: short ? total : BLOCK_WEEKS,
    taperWeeks: taperWeeksFor(goal),
    goalDate: goal.targetDate,
  }
}

/** The kind the calendar gives a block, before the weeks trained have a say. */
const nominalKind = (layout: Layout, index: number): BlockKind => {
  if (layout.fullBlocks !== null) {
    if (index === layout.fullBlocks - 1) return 'RACE'
    if (index >= layout.fullBlocks - 3) return 'BUILD'
  }
  return index % 2 === 0 ? 'VOLUME' : 'BUILD'
}

const blockAt = (layout: Layout, index: number): Block => ({
  kind: nominalKind(layout, index),
  start: addDays(layout.origin, (layout.entryWeeks + index * BLOCK_WEEKS) * 7),
  weeks: layout.fullBlocks !== null && index === layout.fullBlocks - 1 ? layout.raceWeeks : BLOCK_WEEKS,
  index,
})

const slotAt = (layout: Layout, weekStart: string): Slot => {
  const offset = weekOffset(layout.origin, weekStart)
  if (offset < 0) return { block: { kind: 'ENTRY', start: weekStart, weeks: 1, index: -1 }, blockWeek: 0 }
  if (offset < layout.entryWeeks) {
    return { block: { kind: 'ENTRY', start: layout.origin, weeks: layout.entryWeeks, index: -1 }, blockWeek: offset }
  }
  const weeksIn = offset - layout.entryWeeks
  const index = Math.floor(weeksIn / BLOCK_WEEKS)
  return { block: blockAt(layout, index), blockWeek: weeksIn - index * BLOCK_WEEKS }
}

const phaseIn = (kind: BlockKind, slot: Slot, taperWeeks: number): Phase => {
  if (kind === 'ENTRY') return 'BASE'
  if (kind === 'RACE') return slot.blockWeek >= slot.block.weeks - taperWeeks ? 'TAPER' : 'SPECIFIC'
  if (slot.blockWeek === BLOCK_WEEKS - 1) return 'RECOVERY'
  return kind === 'VOLUME' ? 'BASE' : 'BUILD'
}

/** Reduced and taper weeks sit at fixed places, whatever a volume block turns into. */
const reducedAt = (layout: Layout, weekStart: string): boolean => {
  const slot = slotAt(layout, weekStart)
  const phase = phaseIn(slot.block.kind, slot, layout.taperWeeks)
  return phase === 'RECOVERY' || phase === 'TAPER'
}

export const inBreak = (breaks: readonly TrainingBreak[], weekStart: string): boolean =>
  breaks.some((entry) => entry.from <= addDays(weekStart, 6) && entry.until >= weekStart)

/**
 * Minutes of a normal week before `before`: the last three load weeks. Reduced
 * weeks, breaks and empty weeks are left out — an empty week is as likely a gap
 * in the data as a week off. Never below what the profile promises.
 */
const averageMinutes = (
  config: CoachConfig,
  layout: Layout,
  before: string,
  history: VolumeHistory | undefined,
): number => {
  const floor = weeklyFloorMinutes(config.profile)
  if (history === undefined) return floor
  const thisWeek = startOfWeek(history.today)
  const cutoff = before < thisWeek ? before : thisWeek
  const earliest = addDays(cutoff, -LOOKBACK_WEEKS * 7)
  const load = history.weeklyMinutes
    .filter(
      (week) =>
        week.start >= earliest &&
        week.start < cutoff &&
        week.minutes > 0 &&
        !reducedAt(layout, week.start) &&
        !inBreak(config.breaks, week.start),
    )
    .slice(-AVERAGE_WEEKS)
  if (load.length === 0) return floor
  return Math.max(floor, load.reduce((sum, week) => sum + week.minutes, 0) / load.length)
}

/** A normal week as trained before `before`, in the season `date` belongs to. */
export const normalWeekMinutes = (
  config: CoachConfig,
  date: string,
  before: string,
  history?: VolumeHistory,
): number => averageMinutes(config, layoutFor(config, date), before, history)

/** Decided when the block begins, from the weeks before it: a missed week does not flip it. */
const volumeHolds = (
  config: CoachConfig,
  layout: Layout,
  block: Block,
  history: VolumeHistory | undefined,
): boolean =>
  weeklyBudgetMinutes(config.profile) >= averageMinutes(config, layout, block.start, history) * VOLUME_ROOM

const isReplaced = (
  config: CoachConfig,
  layout: Layout,
  block: Block,
  history: VolumeHistory | undefined,
): boolean => block.kind === 'VOLUME' && !volumeHolds(config, layout, block, history)

const buildBlocksAfter = (layout: Layout, index: number, fullBlocks: number): number =>
  Array.from({ length: Math.max(0, fullBlocks - 1 - index) }, (_unused, step) =>
    nominalKind(layout, index + 1 + step),
  ).filter((kind) => kind === 'BUILD').length

/**
 * Threshold and VO2max take turns from build block to build block, and the last
 * one before the race block is VO2max. A block that stands in for a volume
 * block takes the other stimulus than its neighbour.
 */
const focusFor = (
  config: CoachConfig,
  layout: Layout,
  block: Block,
  history: VolumeHistory | undefined,
): SeasonFocus | null => {
  if (block.kind === 'ENTRY' || block.kind === 'RACE') return null
  const standsIn = isReplaced(config, layout, block, history)
  if (block.kind === 'VOLUME' && !standsIn) return null
  const followsStandIn =
    block.kind === 'BUILD' &&
    block.index > 0 &&
    isReplaced(config, layout, blockAt(layout, block.index - 1), history)

  if (layout.fullBlocks === null) {
    if (standsIn) return 'THRESHOLD'
    if (followsStandIn) return 'VO2'
    return ((block.index - 1) / 2) % 2 === 0 ? 'THRESHOLD' : 'VO2'
  }
  if (standsIn || followsStandIn) {
    return (layout.fullBlocks - 1 - block.index) % 2 === 1 ? 'VO2' : 'THRESHOLD'
  }
  return buildBlocksAfter(layout, block.index, layout.fullBlocks) % 2 === 0 ? 'VO2' : 'THRESHOLD'
}

/** Where `date` sits in the season. Weeks before the plan began count as entry weeks. */
export const seasonAt = (config: CoachConfig, date: string, history?: VolumeHistory): SeasonPosition => {
  const layout = layoutFor(config, date)
  const weekStart = startOfWeek(date)
  const slot = slotAt(layout, weekStart)
  const replaced = isReplaced(config, layout, slot.block, history)
  const kind: BlockKind = replaced ? 'BUILD' : slot.block.kind
  // The last days before the date are a taper wherever the week boundary falls:
  // a race on a Monday would otherwise get a single day of it.
  const tapering = layout.goalDate !== null && diffDays(date, layout.goalDate) < layout.taperWeeks * 7
  return {
    weekStart,
    phase: tapering ? 'TAPER' : recoversFromRace(config, weekStart) ? 'RECOVERY' : phaseIn(kind, slot, layout.taperWeeks),
    block: kind,
    blockStart: slot.block.start,
    blockWeek: slot.blockWeek,
    blockWeeks: slot.block.weeks,
    focus: focusFor(config, layout, slot.block, history),
    replaced,
  }
}

export const phaseAt = (config: CoachConfig, date: string, history?: VolumeHistory): Phase =>
  seasonAt(config, date, history).phase

/** The reduced week closes every volume and build block; the race block ends in the taper instead. */
export const isRecoveryWeek = (config: CoachConfig, date: string): boolean =>
  phaseAt(config, date) === 'RECOVERY'

const loadPhase = (position: SeasonPosition): Phase => {
  if (position.phase !== 'RECOVERY') return position.phase
  return position.block === 'VOLUME' ? 'BASE' : 'BUILD'
}

/**
 * The weeks from here to the goal. The calendar decides them; only whether a
 * volume block has room is read from the weeks trained, and that is settled
 * once a block has begun.
 */
export const seasonBand = (
  config: CoachConfig,
  today: string,
  maxWeeks = 16,
  history?: VolumeHistory,
): readonly SeasonWeek[] => {
  const goal = primaryGoal(config.goals, today)
  const thisWeek = startOfWeek(today)
  const weeksToTarget = goal?.targetDate ? weekOffset(thisWeek, startOfWeek(goal.targetDate)) + 1 : maxWeeks
  const weeks = Math.max(1, Math.min(weeksToTarget, maxWeeks))

  return Array.from({ length: weeks }, (_unused, index) => {
    const start = addDays(thisWeek, index * 7)
    // This week is read today: on its Monday a goal passed since would still steer.
    const position = seasonAt(config, index === 0 ? today : start, history)
    return {
      start,
      phase: loadPhase(position),
      recovery: position.phase === 'RECOVERY',
      current: index === 0,
      goalWeek: goal?.targetDate !== undefined && startOfWeek(goal.targetDate) === start,
      block: position.block,
      focus: position.focus,
    }
  })
}

/** The one sentence the plan owes when it leaves the base work out. */
export const seasonNote = (config: CoachConfig, today: string, history?: VolumeHistory): string | null => {
  const position = seasonAt(config, today, history)
  if (position.replaced) {
    return t('Statt mehr Umfang folgt ein Aufbau-Block: Dein Wochenbudget ist schon ausgeschöpft.')
  }
  const { fullBlocks } = layoutFor(config, today)
  if (fullBlocks !== null && fullBlocks <= 3 && position.block !== 'RACE') {
    return t('Für einen Grundlagenblock reicht die Zeit nicht.')
  }
  return null
}
