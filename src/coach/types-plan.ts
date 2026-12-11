import type {
  Sport,
  SportThreshold,
  Phase,
  Stimulus,
  IntensityClass,
  SessionTier,
  GoalKind,
  ZrlRace,
  ScheduledWorkout,
} from './types-config.ts'
import type {
  GarminAttribution,
  AdherenceDay,
  EstimateSummary,
  RideEstimate,
  StrengthSuggestion,
  StimulusRecency,
  TrainingState,
} from './types-state.ts'

export type Step = {
  readonly kind: 'step'
  readonly label?: string
  readonly duration: string
  readonly target: string
  readonly cadence?: string
}

export type Repeat = {
  readonly kind: 'repeat'
  readonly times: number
  readonly steps: readonly Step[]
}

export type Block = Step | Repeat

export type WorkoutTemplate = {
  readonly id: string
  readonly sport: Sport
  readonly stimulus: Stimulus
  readonly name: string
  readonly minutes: number
  readonly load: number
  readonly blocks: readonly Block[]
  readonly phases: readonly Phase[]
  readonly coachNote: string
  /** Progression family; harder levels unlock once the previous one was done. */
  readonly family?: string
  readonly level?: number
  /** A test: fixed, never progressed, and scheduled only when it is due, never as ordinary work. */
  readonly benchmark?: boolean
  /**
   * What the test measures: 'threshold' is the sustained maximal effort that
   * settles an FTP, a threshold pace or a CSS.
   */
  readonly measures?: 'threshold'
  /** Only offered around a race: the race itself, or the openers the day before. */
  readonly occasion?: 'race' | 'pre-race'
  /**
   * Written for one kind of goal and offered only to athletes who carry it. Race
   * pace is not a better threshold session, it is a different one — and useless
   * to someone chasing a watt number.
   */
  readonly goalKind?: GoalKind
}

export type DayType = 'KEY' | 'EASY' | 'RECOVERY' | 'REST'

/** What the athlete wants today, overriding what the plan worked out. */
export type Intent = 'hard' | 'easy' | 'rest'

/**
 * The same session in less time. Offered alongside the full version so a short
 * day does not become a skipped day.
 */
/** One drawn block of a workout profile: how long, how hard, what it is called. */
export type ProfileSegment = {
  readonly seconds: number
  /** Percent of threshold at the middle of the step, so a ramp gets one height. */
  readonly percent: number
  readonly intensity: IntensityClass
  readonly label: string | null
  /** The watts or pace to hold, as printed on the block: "277–289 W"; null where there is no one value. */
  readonly target: string | null
}

export type SessionVariant = {
  readonly tier: SessionTier
  /** The template's name, with the counts of this version: "VO2max 3x4x40/20". */
  readonly name: string
  readonly minutes: number
  readonly load: number
  readonly blocks: readonly Block[]
  readonly description: string
  readonly humanSteps: readonly string[]
  /** The same steps as a shape, drawn instead of read. */
  readonly profile: readonly ProfileSegment[]
  /** What was removed, so the athlete can see the stimulus survived. */
  readonly cuts: readonly string[]
  /** For the `extra` version: what was added, so the athlete can see nothing of the work grew. */
  readonly added?: readonly string[]
  /** For an `extra` version with work in it: the minute the work begins, and the latest it could. */
  readonly core?: { readonly from: number; readonly latest: number }
}

export type PlannedSession = {
  readonly sport: Sport
  readonly template: WorkoutTemplate
  readonly reason: string
  readonly description: string
  readonly humanSteps: readonly string[]
  /** The same session at each configured time budget, shortest first. */
  readonly variants: readonly SessionVariant[]
  /** The version shown first: the usual one, or the one the week still asks for. */
  readonly suggestedTier: SessionTier
  readonly race?: RaceDetails
  /** The plan of a race goal's race day, with what the threshold says about its target. */
  readonly racePlan?: RacePlanDetails
}

export type RaceVerdict = 'ambitious' | 'fitting' | 'conservative'

export type RacePlanDetails = {
  readonly goalId: string
  readonly distanceKm: number
  readonly targetSec: number
  readonly goalSec: number
  readonly lastSec: number
  /** From the threshold; null without a pace threshold. */
  readonly projectedSec: number | null
  readonly verdict: RaceVerdict | null
}

export type RaceDetails = {
  readonly race: ZrlRace
  /** Race only, without the warm-up. */
  readonly raceMinutes: number
  readonly distanceKm: number | null
  readonly elevationM: number | null
  /** How many own races of the same kind the estimate rests on. */
  readonly basedOn: number
  /** Too little history or no route yet: a first guess, not a forecast. */
  readonly rough: boolean
}

export type PlannedDay = {
  readonly date: string
  readonly weekday: string
  readonly dayType: DayType
  readonly phase: Phase
  readonly recommended: Sport | 'REST'
  readonly options: readonly PlannedSession[]
  readonly notes: readonly string[]
  /** On a day with more time: in a few words what it is used for and where it stops; the why is in the notes. */
  readonly moreTime: readonly string[]
  /** Beyond the athlete's stated weekly capacity — a suggestion, not a plan. */
  readonly optional: boolean
  /** Strength belongs on a hard day, never the day before one. */
  readonly strength: StrengthSuggestion | null
  /** Already trained on this day; the proposals stay as they were that morning. */
  readonly completed: readonly CompletedSession[]
}

export type CompletedSession = {
  readonly activityId: string
  readonly name: string
  readonly sport: Sport | 'Other'
  readonly load: number
  readonly minutes: number
  readonly compliance: number | null
  /** The proposal it fulfilled, when the athlete pushed it from the app. */
  readonly templateId: string | null
  /** Load estimated from speed and the climb: the ride had neither power nor heart rate. */
  readonly estimate?: EstimateSummary
}

/** A way out of a goal that is not likely: train more, aim lower, or take longer. */
export type ForecastOption = {
  readonly kind: 'more-time' | 'adjust' | 'later'
  readonly text: string
  /** Hours per week, the adjusted goal in its unit, or weeks from today. */
  readonly value?: number
}

export type Forecast = {
  readonly goalId: string
  readonly verdict: 'likely' | 'possible' | 'unlikely'
  /** Where the athlete stands today, measured rather than entered at plan start. */
  readonly currentValue: number
  readonly weeksLeft: number | null
  /**
   * What the goal date can bring, in the goal's unit and in numeric order: for a
   * race time the low end is the fast one. Null once reached or without a date.
   */
  readonly range: { readonly low: number; readonly high: number } | null
  /** `measured` once two of the athlete's own tests replace the assumed rates. */
  readonly basis: 'assumption' | 'measured'
  /** The threshold it starts from was never tested. */
  readonly firstEstimate: boolean
  readonly message: string
  readonly options: readonly ForecastOption[]
}

/** Configured threshold has drifted away from what intervals.icu observes. */
export type ThresholdSuggestion = {
  readonly sport: Sport
  readonly metric: SportThreshold['metric']
  readonly configured: number
  readonly observed: number
  readonly driftPercent: number
  /** Adopt a proven gain; verify a drop before believing it. */
  readonly action: 'adopt' | 'verify'
  readonly message: string
  /** The day a test or a race measured it; absent for estimates, which have no single day. */
  readonly measuredOn?: string
}

/** What a completed threshold test measured, and whether the targets should follow it. */
export type TestOutcome = {
  readonly sport: Sport
  readonly metric: SportThreshold['metric']
  /** The threshold set now, in the sport's own unit. */
  readonly configured: number
  /** The threshold the test gives; null when the block was not held and nothing is read from it. */
  readonly measured: number | null
  /** Only a value that differs after rounding is worth adopting. */
  readonly adoptable: boolean
  readonly message: string
}

/** Where intervals.icu forwards planned workouts. Global per athlete, not per session. */
export type WorkoutDestination = 'garmin' | 'wahoo' | 'zwift' | 'coros' | 'suunto'

export type DestinationState = {
  readonly destination: WorkoutDestination
  readonly label: string
  readonly enabled: boolean
  /** Linked in intervals.icu at all; an unlinked platform can receive nothing. */
  readonly connected: boolean
}

/** One week of training volume, as the athlete actually plans in weeks. */
export type WeekLoad = {
  readonly start: string
  readonly end: string
  readonly load: number
  readonly sessions: number
  /** The running week is incomplete; drawing it as a full one would lie. */
  readonly partial: boolean
}

export type FitnessPoint = {
  readonly date: string
  readonly ctl: number
  readonly atl: number
}

/** Where the athlete stands in one progression family, and what is next. */
export type FamilyLevel = {
  readonly family: string
  readonly sport: Sport
  readonly label: string
  /** The level on offer: the chosen one where the athlete chose, else the earned one. */
  readonly level: number
  /** The level the intervals have earned, whatever was chosen. */
  readonly earned: number
  /** The level the athlete chose, null while the family follows its intervals. */
  readonly chosen: number | null
  readonly top: number
  readonly current: string | null
  readonly next: string | null
}

/** One planned work interval set against the detected one it was paired with. */
export type ExecutedStep = {
  readonly index: number
  readonly plannedSeconds: number
  /** Target band, percent of threshold. */
  readonly low: number
  readonly high: number
  /** Null when no detected interval was left to pair with this one. */
  readonly actualSeconds: number | null
  readonly actualPercent: number | null
  /** "297 W" or "3:52 /km", as the athlete reads it on the device. */
  readonly actualValue: string | null
  readonly verdict: 'on' | 'over' | 'under' | null
  readonly cutShort: boolean
  /** Detected pieces joined into this interval: more than one means it was interrupted. */
  readonly pieces: number
  /** Where the paired pieces lie in the activity, in elapsed seconds; null when unknown. */
  readonly span: { readonly from: number; readonly to: number } | null
  readonly heartRate: number | null
  /** The heart rate above is partly estimated, because the recording failed there. */
  readonly heartEstimated?: boolean
}

/** One slice of the session as drawn: elapsed time, share of threshold, heart rate. */
export type TracePoint = {
  readonly seconds: number
  readonly percent: number | null
  /** Watts, or metres per second for pace — what the readout names. */
  readonly value: number | null
  readonly heartRate: number | null
  /** Estimated from the intensity, because the recording failed here. */
  readonly heartEstimated?: boolean
}

/**
 * A heart rate recording that does not fit what was ridden or run: a watch that
 * counted steps, lost contact or sat too loose. Named under the session, so the
 * number on the card is not taken for a measurement.
 */
export type HeartNote = {
  /** Seconds whose heart rate was dropped as faulty. */
  readonly faultySeconds: number
  readonly recordedSeconds: number
  /** The faulty stretches, in elapsed seconds. */
  readonly spans: readonly { readonly from: number; readonly to: number }[]
  /** Whether the faulty stretches were filled in from the clean ones, or left out. */
  readonly estimated: boolean
  /** Average over the session as recorded, and with the faulty stretches replaced or left out. */
  readonly measuredAverage: number | null
  readonly correctedAverage: number | null
  readonly message: string
  /** The estimate may replace the recording on intervals.icu: only with an API key, whose access covers it. */
  readonly writable?: boolean
}

/** The session over time, already reduced to what a card can draw. */
export type ExecutionTrace = {
  readonly seconds: number
  /** Seconds each point stands for. */
  readonly step: number
  /** Seconds the intensity was averaged over, so the legend can say so. */
  readonly smoothing: number
  readonly points: readonly TracePoint[]
}

/** A planned step as drawn in the execution strip. */
export type ExecutionSegment = Omit<ProfileSegment, 'target'> & {
  readonly state: 'rest' | 'on' | 'off' | 'missing'
  /** Share of the planned duration actually ridden or run, 0 to 1. */
  readonly done: number
}

export type Execution = {
  readonly activityId: string
  readonly templateName: string
  readonly sport: Sport
  readonly metric: SportThreshold['metric']
  readonly steps: readonly ExecutedStep[]
  readonly segments: readonly ExecutionSegment[]
  readonly workPlannedSeconds: number
  readonly workDoneSeconds: number
  readonly inTargetSeconds: number
  /** For a long session the length is the whole point, so it is compared too. */
  readonly duration: { readonly planned: number; readonly actual: number }
  readonly load: { readonly planned: number; readonly actual: number }
  readonly compliance: number | null
  /** Why no interval could be compared at all, in words for the athlete. */
  readonly unavailable: string | null
  /** For a threshold test: what it measured and what follows, right under the session. */
  readonly test?: TestOutcome | null
  /** A few sentences on what the session means and what follows from it; empty when nothing is worth saying. */
  readonly feedback?: readonly string[]
  /** Null without a usable stream: pool swims, or a ride without a meter. */
  readonly trace: ExecutionTrace | null
  /** "Garmin <device>" when the session was recorded on a Garmin; the card and the picture name it. */
  readonly garmin?: string | null
  /** Set when the heart rate recording failed somewhere; the card names it under the session. */
  readonly heart?: HeartNote | null
  /** A ride without power, read from speed and the climb: where the sets lay and roughly what they took. */
  readonly estimate?: RideEstimate | null
}

/** The four-week blocks a season is built from; the entry weeks are what is left over at its start. */
export type BlockKind = 'ENTRY' | 'VOLUME' | 'BUILD' | 'RACE'

/** The main stimulus of a build block. */
export type SeasonFocus = 'THRESHOLD' | 'VO2'

/**
 * One calendar week of the season. Derived from the plan start, the goal date
 * and the weeks before its block began, so this band reads the same tomorrow
 * whatever today's training does.
 */
export type SeasonWeek = {
  readonly start: string
  /** The phase of the block; a reduced week keeps it and sets `recovery`. */
  readonly phase: Phase
  readonly recovery: boolean
  readonly current: boolean
  readonly goalWeek: boolean
  readonly block: BlockKind
  readonly focus: SeasonFocus | null
}

/**
 * What is still open this week, without nailing it to a day. A missed Tuesday
 * moves nothing here; it only leaves the count where it was.
 */
export type WeekOutlook = {
  readonly weekStart: string
  /** Days remaining in the week, today included. */
  readonly daysLeft: number
  readonly sessions: { readonly done: number; readonly planned: number; readonly max: number }
  readonly quality: { readonly done: number; readonly budget: number }
  /** Minutes trained against the week's target. The target rates, it does not block. */
  readonly minutes: { readonly done: number; readonly target: number }
  /** One sentence when the settings no longer describe the athlete, else null. */
  readonly note: string | null
  readonly phase: Phase
  readonly recoveryWeek: boolean
  readonly longDone: boolean
  /** Stimuli the athlete's sports can deliver and have not seen in a fortnight. */
  readonly openStimuli: readonly StimulusRecency[]
}

/** One weekly reading of what the athlete could do: watts for a ride, seconds over a distance for a run. */
export type StandingPoint = {
  readonly date: string
  readonly value: number
}

/** Where the line through the last weeks puts the goal. */
export type StandingVerdict = 'reached' | 'on-track' | 'late' | 'stalled'

/**
 * What the athlete could do today if it counted, estimated from training: FTP on
 * the bike, a race time over the goal distance on foot.
 */
export type SportStanding = {
  readonly sport: Sport
  readonly measure: 'ftp' | 'race'
  /** The race distance for `race`; null for `ftp`. */
  readonly distanceKm: number | null
  /** Watts for `ftp`, seconds for `race`. */
  readonly current: number
  /** Against four weeks ago, in the same unit; null without a reading that old. */
  readonly change: number | null
  /** Weekly, oldest first, the last one today. Empty where only the setting is known. */
  readonly series: readonly StandingPoint[]
  readonly goal: { readonly id: string; readonly value: number; readonly date: string | null } | null
  /** The line through the last eight weeks, per week in the measure's unit; null with too few readings. */
  readonly trendPerWeek: number | null
  /** When the trend of the last eight weeks reaches the goal — or, without one, typical progress. */
  readonly reachBy: string | null
  readonly verdict: StandingVerdict | null
  /**
   * What the forecast leans on: trend, the line through the athlete's own readings;
   * typical, what training usually brings, where there are too few readings to draw
   * a line. Too few readings is no trend, and never a flat one. Null without a forecast.
   */
  readonly basis: 'trend' | 'typical' | null
  /** The recent run race that stands for today, where there is one. */
  readonly race: { readonly date: string; readonly distanceKm: number; readonly seconds: number } | null
  /**
   * eftp: intervals.icu's estimate; runs: pace and heart rate of the runs;
   * race: a recent run race, measured; setting: the athlete's own value.
   */
  readonly source: 'eftp' | 'runs' | 'race' | 'setting'
}

/**
 * Two ways out for a goal that will not happen as set, worked out from the
 * athlete's own trend where there is one: a target the date allows, or a date
 * the target needs. Either may be missing where it would say nothing.
 */
export type GoalOption = {
  readonly goalId: string
  /** trend: the athlete's last eight weeks; typical: what training usually brings, where the trend does not rise. */
  readonly basis: 'trend' | 'typical'
  /** Whether there were readings enough for a trend at all; without, typical stands in for a trend not yet measured, not a falling one. */
  readonly measured: boolean
  /** The gain per week the options assume, in the goal's unit (watts, or seconds faster). */
  readonly perWeek: number
  /** Where the options start from. */
  readonly current: number
  readonly value: { readonly targetValue: number; readonly label: string } | null
  readonly date: { readonly targetDate: string } | null
}

/** Where fitness settles at the load of the last four weeks, shown once it will not rise much further. */
export type FitnessCeiling = {
  /** flat: closing in on the level; falling: the level lies below today's fitness. */
  readonly kind: 'flat' | 'falling'
  /** The fitness the recent load settles at: its average per day. */
  readonly level: number
  /** Fitness the next four weeks bring at that load; negative when it falls. */
  readonly ahead: number
  readonly hoursPerWeek: number
  /** Easy minutes more per week that lift the level enough to keep gaining. */
  readonly moreMinutes: number
  /** The level with those minutes added. */
  readonly raised: number
  /** What the profile allows at most per week: sessions times the longest session. */
  readonly budgetHours: number
  /** The extra time does not fit in that budget: it takes more time set aside, not just using it. */
  readonly budgetFull: boolean
}

export type Progress = {
  readonly today: string
  readonly historyDays: number
  readonly fitness: readonly FitnessPoint[]
  /** Absent where the curve still has room to rise, or a break, recovery week or taper explains it. */
  readonly ceiling: FitnessCeiling | null
  readonly weeks: readonly WeekLoad[]
  readonly levels: readonly FamilyLevel[]
  readonly forecast: readonly Forecast[]
  /** What the athlete could do today, per sport, and how it has moved. */
  readonly standing: readonly SportStanding[]
  /** Ways to make the goals that will not happen as set realistic again. */
  readonly goalOptions: readonly GoalOption[]
  readonly season: readonly SeasonWeek[]
  /** One sentence when the season leaves the base work out, else null. */
  readonly seasonNote: string | null
  readonly totals: {
    readonly sessions: number
    readonly load: number
    readonly hours: number
    readonly days: number
    readonly sessionsBySport: Readonly<Record<string, number>>
    readonly longestBreak: number
  }
  readonly garmin?: GarminAttribution | null
}

/** A goal that is over: its date has passed or it was reached. The plan then asks what comes next. */
export type Replan = {
  readonly goalId: string
  readonly label: string
  readonly reason: 'passed' | 'reached'
  /** What the goal ended at, in its unit. Null where the data cannot tell and the card asks. */
  readonly result: { readonly date: string; readonly value: number } | null
}

export type Plan = {
  readonly generatedAt: string
  /** Set while a goal is over and no new planning has answered it. */
  readonly replan: Replan | null
  readonly state: TrainingState
  readonly history: readonly AdherenceDay[]
  readonly thresholdSuggestions: readonly ThresholdSuggestion[]
  readonly destinations: readonly DestinationState[]
  readonly days: readonly PlannedDay[]
  readonly scheduled: readonly ScheduledWorkout[]
  readonly week: WeekOutlook
  readonly garmin?: GarminAttribution | null
}
