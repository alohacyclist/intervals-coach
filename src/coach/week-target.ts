import type { CoachConfig, PlannedSession, SessionMinutes, SessionVariant, TrainingState } from './types.ts'
import { addDays, startOfWeek } from './dates.ts'
import { returnWindow } from './breaks.ts'
import { effectiveWeeklyMin } from './day-decision.ts'
import { t } from './lang.ts'
import { intensityClass } from './library.ts'
import type { VolumeHistory } from './season.ts'
import { inBreak, normalWeekMinutes, seasonAt } from './season.ts'
import { selectedSports } from './thresholds.ts'
import { weeklyBudgetMinutes } from './volume.ts'

/**
 * How many minutes a week should hold. It starts at what was really trained,
 * not at what the settings allow: a plan that opens above the athlete's normal
 * week asks for a jump nobody ordered. Only a volume block raises it, in three
 * steps, and never past the weekly budget.
 *
 * The target rates the week and sizes the proposal. It never takes a session
 * away, and which length is trained stays the athlete's choice.
 */

/** Per load week of a volume block, on top of the average the block began with. */
const VOLUME_STEP = 0.08
const VOLUME_STEPS = 3
const REDUCED_SHARE = 0.65
/** Bosquet 2007: about half the volume, with the intensity kept. */
const TAPER_SHARE = 0.5
/** Running grows slower than the heart allows: tendons set the pace. */
const RUN_GROWTH = 1.15
const RUN_WEEKS = 3
/** A few minutes over the budget are the same week. */
const OVER_BUDGET = 1.1
const ROUND_TO = 5

export type WeekTarget = {
  readonly minutes: number
  /** A normal week as trained lately, never below what the profile promises. */
  readonly average: number
  readonly budget: number
  /** Running minutes the week should stay within; null for an athlete who does not run. */
  readonly runCap: number | null
}

/** What the week holds before the session that is being sized. */
export type WeekProgress = {
  readonly minutes: number
  readonly runMinutes: number
  /** Sessions the week usually still has, this one included. */
  readonly sessionsLeft: number
}

const rounded = (minutes: number): number => Math.round(minutes / ROUND_TO) * ROUND_TO

/** A week that begins in a break or on the way back from one does not add volume. */
const grows = (config: CoachConfig, weekStart: string): boolean =>
  !inBreak(config.breaks, weekStart) && returnWindow(config.breaks, weekStart) === null

const volumeSteps = (config: CoachConfig, blockStart: string, blockWeek: number): number => {
  const weeks = Array.from({ length: blockWeek + 1 }, (_unused, index) => addDays(blockStart, index * 7))
  return Math.min(VOLUME_STEPS, weeks.filter((start) => grows(config, start)).length)
}

/**
 * At most 15 % above the strongest of the last three weeks; two short runs
 * without any. A week without a single minute was not recorded, not rested.
 */
const runCapFor = (config: CoachConfig, weekStart: string, history: VolumeHistory | undefined): number | null => {
  if (!selectedSports(config.profile).includes('Run')) return null
  const entry = 2 * config.profile.sessionMinutes.min
  if (history === undefined) return entry
  const thisWeek = startOfWeek(history.today)
  const cutoff = weekStart < thisWeek ? weekStart : thisWeek
  const recent = history.weeklyMinutes.filter((week) => week.start < cutoff && week.minutes > 0).slice(-RUN_WEEKS)
  const strongest = Math.max(0, ...recent.map((week) => week.runMinutes))
  return Math.max(entry, Math.round(strongest * RUN_GROWTH))
}

export const weekTarget = (config: CoachConfig, date: string, history?: VolumeHistory): WeekTarget => {
  const season = seasonAt(config, date, history)
  const budget = weeklyBudgetMinutes(config.profile)
  const average = normalWeekMinutes(config, date, season.weekStart, history)
  const growing = season.block === 'VOLUME' && grows(config, season.weekStart)
  const grown = growing
    ? normalWeekMinutes(config, date, season.blockStart, history) *
      (1 + VOLUME_STEP * volumeSteps(config, season.blockStart, season.blockWeek))
    : 0
  // Whoever trains more than the settings say keeps their week: the target follows them.
  const load = Math.max(average, Math.min(budget, grown))
  const share = season.phase === 'RECOVERY' ? REDUCED_SHARE : season.phase === 'TAPER' ? TAPER_SHARE : 1
  return {
    minutes: rounded(load * share),
    average: Math.round(average),
    budget,
    runCap: runCapFor(config, season.weekStart, history),
  }
}

/** The one sentence the target owes: the settings no longer describe the athlete. */
export const targetNote = (target: WeekTarget): string | null =>
  target.average > target.budget * OVER_BUDGET ? t('Du trainierst mehr als eingestellt.') : null

/** Sessions of a usual week: what the athlete manages, inside what they set. */
export const usualSessions = (config: CoachConfig, state: TrainingState): number => {
  const managed = Math.round(state.sessionsPerWeekRecent)
  return Math.min(config.profile.weeklySessions.max, Math.max(effectiveWeeklyMin(config, state), managed))
}

const wantedMinutes = (
  session: PlannedSession,
  target: WeekTarget,
  progress: WeekProgress,
  sessionMinutes: SessionMinutes,
): number => {
  const open = Math.max(0, target.minutes - progress.minutes)
  const left = Math.max(1, progress.sessionsLeft)
  const { stimulus } = session.template
  // The long session takes what the week can spare; the others share it evenly.
  const share = stimulus === 'LONG' ? open - (left - 1) * sessionMinutes.min : open / left
  // Volume moves through easy minutes: the intervals stay as they are in a full week and in a thin one.
  const usual = session.variants.find((variant) => variant.tier === session.suggestedTier)?.minutes
  const wanted = intensityClass(stimulus) === 'hard' && usual !== undefined ? usual : share
  if (session.sport !== 'Run' || target.runCap === null) return wanted
  return Math.min(wanted, Math.max(0, target.runCap - progress.runMinutes))
}

/** Shortest first, so of two equally close versions the shorter one stays. */
const closest = (variants: readonly SessionVariant[], wanted: number): SessionVariant | undefined =>
  variants.reduce<SessionVariant | undefined>(
    (best, variant) =>
      best === undefined || Math.abs(variant.minutes - wanted) < Math.abs(best.minutes - wanted) ? variant : best,
    undefined,
  )

/**
 * The same session with the length the week still asks for put first. A test or
 * a race comes in one piece and stays that way, however full the week is.
 */
export const sizedFor = (
  session: PlannedSession,
  target: WeekTarget,
  progress: WeekProgress,
  sessionMinutes: SessionMinutes,
): PlannedSession => {
  const fitting = closest(session.variants, wantedMinutes(session, target, progress, sessionMinutes))
  return fitting ? { ...session, suggestedTier: fitting.tier } : session
}
