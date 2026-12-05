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
  /** Fixed reference session, repeated unchanged so results stay comparable. */
  readonly benchmark?: boolean
  /**
   * What the reference session answers. The eight week rotation tracks 'vo2';
   * 'threshold' is the sustained maximal effort that settles an FTP, and is
   * offered when the configured value is in doubt rather than on a schedule.
   */
  readonly measures?: 'vo2' | 'threshold'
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
  /** On a goal race's race plan: the target and what the threshold says about it. */
  readonly racePlan?: RacePlanDetails
}

/** How a race-day target compares with what the current threshold projects. */
export type RaceVerdict = 'ambitious' | 'fitting' | 'conservative'

export type RacePlanDetails = {
  readonly goalId: string
  readonly distanceKm: number
  readonly targetSec: number
  readonly goalSec: number
  /** The athlete's latest result over the distance. */
  readonly lastSec: number
  /** From the current threshold; null where there is none to project from. */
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
}

export type BenchmarkResult = {
  readonly sport: Sport
  readonly date: string
  readonly averageHr: number | null
  readonly previousDate: string | null
  readonly previousAverageHr: number | null
  readonly verdict: 'first' | 'better' | 'unchanged' | 'worse' | 'unknown'
  /** Compared over the work intervals, pace per beat; or over the whole activity, heart rate alone. */
  readonly basis: 'intervals' | 'activity'
  /** Pace or power per heartbeat against last time, in percent; positive is better. */
  readonly efficiencyChange: number | null
  readonly message: string
}

export type BenchmarkStatus = {
  readonly due: boolean
  readonly weeksSinceLast: number | null
  readonly intervalWeeks: number
  readonly sessions: readonly { readonly sport: Sport; readonly templateId: string; readonly name: string }[]
  readonly results: readonly BenchmarkResult[]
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
  readonly level: number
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
export type ExecutionSegment = ProfileSegment & {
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
  /** For the reference session: how it compares with the one before. Only the card asks for it. */
  readonly benchmark?: BenchmarkResult | null
  /** Null without a usable stream: pool swims, or a ride without a meter. */
  readonly trace: ExecutionTrace | null
  /** "Garmin <device>" when the session was recorded on a Garmin; the card and the picture name it. */
  readonly garmin?: string | null
  /** Set when the heart rate recording failed somewhere; the card names it under the session. */
  readonly heart?: HeartNote | null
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

export type Progress = {
  readonly today: string
  readonly historyDays: number
  readonly fitness: readonly FitnessPoint[]
  readonly weeks: readonly WeekLoad[]
  readonly levels: readonly FamilyLevel[]
  readonly benchmark: BenchmarkStatus
  readonly forecast: readonly Forecast[]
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
