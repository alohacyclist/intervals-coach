import { perLang, t } from './lang.ts'
export type Sport = 'Ride' | 'Run' | 'Swim'

export const ALL_SPORTS: readonly Sport[] = ['Ride', 'Run', 'Swim'] as const

export const SPORT_LABELS: Readonly<Record<Sport, string>> = perLang(() => ({
  Ride: t('Rad'),
  Run: t('Laufen'),
  Swim: t('Schwimmen'),
}))

/**
 * How a session is said to have been done. A run is not "gefahren", and a text
 * that serves every sport has to ask for the word instead of assuming the bike.
 */
export const SPORT_DONE: Readonly<Record<Sport, string>> = perLang(() => ({
  Ride: t('gefahren'),
  Run: t('gelaufen'),
  Swim: t('geschwommen'),
}))

/**
 * Every sport is steered by a different quantity. Keeping them in one union lets
 * the engine stay sport-agnostic while each sport keeps its own natural metric.
 */
export type SportThreshold =
  | { readonly metric: 'power'; readonly ftp: number }
  | { readonly metric: 'pace'; readonly thresholdSecPerKm: number }
  | { readonly metric: 'swimPace'; readonly cssSecPer100m: number }

export type SportSetting = {
  readonly sport: Sport
  readonly threshold: SportThreshold
}

/** Training phase derived from the distance to a goal date. */
export type Phase = 'BASE' | 'BUILD' | 'SPECIFIC' | 'TAPER' | 'RECOVERY'

/** What a session is meant to develop. */
export type Stimulus =
  | 'VO2'
  | 'THRESHOLD'
  | 'SWEETSPOT'
  | 'TEMPO'
  | 'NEURO'
  | 'ENDURANCE'
  | 'LONG'
  | 'RECOVERY'

/** How a stimulus is named to the athlete; the enum names are for the code only. */
export const STIMULUS_LABELS: Readonly<Record<Stimulus, string>> = perLang(() => ({
  VO2: 'VO2max',
  THRESHOLD: t('Schwelle'),
  SWEETSPOT: 'Sweetspot',
  TEMPO: 'Tempo',
  NEURO: t('Antritte'),
  ENDURANCE: t('Grundlage'),
  LONG: t('Lange Einheit'),
  RECOVERY: t('Regeneration'),
}))

export type IntensityClass = 'hard' | 'moderate' | 'easy'

/**
 * Three honest answers to "how long have you got", because one number is never
 * true: the time that always works, the time that usually works, and the time
 * on a good day. Every session is offered at each of them.
 */
export type SessionMinutes = {
  /** Always doable — the version that keeps a bad week from becoming a lost one. */
  readonly min: number
  /** The usual day, and what the plan shows first. */
  readonly normal: number
  /** When there is room, and the ceiling for what gets picked from the library. */
  readonly max: number
}

/** The configured budgets, and on a day with more time a version past all of them. */
export type SessionTier = keyof SessionMinutes | 'extra'

export const TIER_LABELS: Readonly<Record<SessionTier, string>> = perLang(() => ({
  min: 'knapp',
  normal: 'normal',
  max: t('lang'),
  extra: t('mehr Zeit'),
}))

export type WeeklySessions = {
  readonly min: number
  readonly max: number
}

export type AthleteProfile = {
  /** The sports this athlete trains, in the order they are shown. */
  readonly sports: readonly SportSetting[]
  readonly equipment: Equipment
  readonly weightKg: number
  readonly maxHr: number | null
  readonly lthr: number | null
  /** Sessions per week: `min` is the commitment, `max` the ceiling time allows. */
  readonly weeklySessions: WeeklySessions
  /** Time budget for a single session in minutes. */
  readonly sessionMinutes: SessionMinutes
}

export type GoalKind = 'ftp' | 'raceTime'

export type Goal = {
  readonly id: string
  readonly sport: Sport
  readonly kind: GoalKind
  readonly label: string
  /** Watts for `ftp`, seconds for `raceTime`. */
  readonly targetValue: number
  /**
   * Watts for `ftp`, seconds for `raceTime`. An FTP goal always carries the
   * profile's FTP; a race time is the athlete's own latest result.
   */
  readonly currentValue: number
  readonly distanceKm?: number
  /** ISO date (YYYY-MM-DD). Absent for open-ended goals. */
  readonly targetDate?: string
  readonly priority: 'A' | 'B'
  /**
   * Whether the days before it are kept fresh. Absent means yes. For a main goal
   * that is the taper week in every sport; for a side goal, which gets no block
   * of its own, the two days before the race stay easy in every sport.
   */
  readonly taper?: boolean
  /** A race goal's target for race day, set right before the start; absent means the goal time. */
  readonly raceDayTargetSec?: number
}

/** Why training is on hold. Each kind recovers differently — see coach/breaks.ts. */
export type BreakKind = 'illness' | 'vaccination' | 'injury' | 'pause'

export const ALL_BREAK_KINDS: readonly BreakKind[] = ['illness', 'vaccination', 'injury', 'pause']

export type ZrlFormat = 'scratch' | 'points' | 'ttt' | 'truth'

export const ZRL_FORMATS: readonly ZrlFormat[] = ['scratch', 'points', 'ttt', 'truth']

export const ZRL_FORMAT_LABELS: Readonly<Record<ZrlFormat, string>> = perLang(() => ({
  scratch: 'Scratch',
  points: t('Punkterennen'),
  ttt: t('Mannschaftszeitfahren'),
  truth: 'Race of Truth',
}))

/** A Zwift route as the race uses it, copied in when the round is entered. */
export type ZwiftRoute = {
  readonly id: number
  readonly name: string
  readonly world: string
  readonly distanceKm: number
  readonly elevationM: number
  readonly leadInKm: number
  readonly leadInElevationM: number
}

/**
 * Whether the league shapes the plan at all, and whether the day before a race
 * is kept easy. While enabled, every Tuesday counts as a race day; an entered
 * race only adds format and route to it.
 */
export type ZrlSettings = {
  readonly enabled: boolean
  readonly taper: boolean
}

export type ZrlRace = {
  readonly date: string
  /** Null for a league Tuesday assumed from the settings but not entered yet. */
  readonly format: ZrlFormat | null
  /** Null until WTRL publishes it; the estimate then leans on past races only. */
  readonly route: ZwiftRoute | null
  readonly laps: number
}

/** What the athlete entered: always with a format, the route may still be open. */
export type EnteredZrlRace = ZrlRace & { readonly format: ZrlFormat }

/** A league race the athlete already rode, as read from the activity. */
export type RaceSample = {
  readonly date: string
  /** Team time trial by name; the entered format wins where one exists. */
  readonly teamTimeTrial: boolean
  readonly minutes: number
  readonly distanceKm: number
  readonly elevationM: number
  /** Intensity factor in percent, as intervals.icu reports it. */
  readonly intensity: number
  readonly load: number
}

/** Every session offered on one day, however often the plan was opened. */
export type DayProposal = {
  readonly date: string
  /** The template the day recommended, or null for a rest day. */
  readonly recommended: string | null
  readonly templateIds: readonly string[]
}

/** One version of a proposal already on the intervals.icu calendar. */
export type ScheduledWorkout = {
  readonly date: string
  readonly templateId: string
  readonly minutes: number
}

export type TrainingBreak = {
  readonly id: string
  readonly kind: BreakKind
  readonly from: string
  /** Inclusive: the last day the break still restricts. */
  readonly until: string
}

export type CoachConfig = {
  readonly profile: AthleteProfile
  readonly goals: readonly Goal[]
  /**
   * Dates of completed strength sessions. intervals.icu does not carry them for
   * most athletes, so the app keeps its own record and progresses from it.
   */
  readonly strengthLog: readonly string[]
  /** Declared interruptions — illness, a vaccination, an injury, plain absence. */
  readonly breaks: readonly TrainingBreak[]
  /** What the app offered each day, so training is recognised without the calendar. */
  readonly proposals: readonly DayProposal[]
  /** Zwift Racing League dates of the current round, entered once per round. */
  readonly zrlRaces: readonly EnteredZrlRace[]
  readonly zrl: ZrlSettings
  /**
   * Where each sport's workouts go. A sport without an entry is left alone, so
   * whatever is switched on in intervals.icu keeps applying to it.
   */
  readonly destinations: Partial<Record<Sport, readonly WorkoutDestination[]>>
  /** ISO date the plan started, anchors the 3:1 build/recovery cycle. */
  readonly planStart: string
  /** Rides without power, read from speed and the climb once and kept. */
  readonly rideEstimates?: readonly StoredRideEstimate[]
  /**
   * Levels the athlete chose per progression family, overriding the earned one
   * in either direction. A family without an entry follows its intervals.
   */
  readonly levelChoices?: Readonly<Record<string, number>>
}

export type Activity = {
  readonly id: string
  /** Where intervals.icu got the activity from — STRAVA payloads arrive empty. */
  readonly source: string | null
  readonly date: string
  /** The start as an instant (UTC, ISO 8601): what finds the same session on another platform. */
  readonly startedAt: string | null
  readonly sport: Sport | 'Other'
  readonly name: string
  readonly load: number
  readonly intensity: number
  readonly movingTimeSec: number
  readonly distanceM: number
  readonly elevationM: number
  readonly isStrength: boolean
  /** Set by intervals.icu when this activity fulfilled a planned workout. */
  readonly pairedEventId: string | null
  /** Percentage match against the planned workout, 0–100. */
  readonly compliance: number | null
  readonly averageHr: number | null
  /** Seconds per training zone, keyed Z1..Z7 and SS, from power or heart rate. */
  readonly zoneSeconds: Readonly<Record<string, number>>
  /** The recording device as intervals.icu names it, e.g. "Garmin Edge 530". */
  readonly device?: string | null
  /** On a trainer or in Zwift: wheel speed there says nothing about the road. */
  readonly indoor?: boolean
  /**
   * Set when load, intensity and time in zone were estimated by this app from
   * speed and the climb, because the ride was recorded without power and heart rate.
   */
  readonly estimate?: EstimateSummary
  /**
   * Set when the intervals proved a hard session that time in zone missed: the
   * stimulus of the session that was held, start to finish.
   */
  readonly proven?: Stimulus
  /**
   * Set when the activity did the long session of its day in a shorter version:
   * too short to be read as long by itself, but what the plan had asked for.
   */
  readonly offeredAs?: Stimulus
  /** Power and heart rate summary intervals.icu computes per ride; absent without a power meter. */
  readonly rideStats?: RideStats | null
}

/** One set of a session, looked for in a ride without power. */
export type EstimatedBlock = {
  /** Seconds since the start of the recording. */
  readonly startSecond: number
  readonly seconds: number
  /** Found where its work stands out and comes near the target; unclear where the ride cannot be read there. */
  readonly verdict: 'found' | 'unclear' | 'missing'
  readonly workWatts: number
  readonly restWatts: number
  readonly targetWatts: number
}

/** What speed and the climb say about a ride without power. */
export type RideEstimate = {
  readonly version: number
  readonly load: number
  /** Weighted power over FTP, in percent, where intervals.icu would give its intensity. */
  readonly intensity: number
  /** The square mean of the thirty-second power — normalised power would weigh the wind. */
  readonly weightedWatts: number
  readonly averageWatts: number
  readonly zoneSeconds: Readonly<Record<string, number>>
  readonly blocks: readonly EstimatedBlock[]
}

/** A ride estimate as the views need it. */
export type EstimateSummary = {
  readonly blocksFound: number
  readonly blocksUnclear: number
  readonly blocksTotal: number
}

/** A ride estimate kept by the app, so the streams are read once. Null: tried and not readable. */
export type StoredRideEstimate = {
  readonly activityId: string
  readonly date: string
  readonly templateId: string | null
  readonly estimate: RideEstimate | null
  readonly version: number
}

/**
 * Per-ride numbers as intervals.icu computes them over the whole ride. Only the
 * dashboard reads them; the steady block rules work on the streams instead.
 */
export type RideStats = {
  readonly averageWatts: number
  readonly normalizedWatts: number | null
  /** Normalized power per heartbeat, W/bpm. */
  readonly efficiencyFactor: number | null
  /** Normalized power over average power; 1.0 is perfectly even. */
  readonly variabilityIndex: number | null
  /** Pw:HR change between the halves of the whole ride, in percent. */
  readonly decouplingPct: number | null
  /** On a trainer: a virtual ride or the activity's trainer flag. */
  readonly indoor: boolean
}

/**
 * Garmin's API terms want every view built on data from their devices to say
 * so, naming the device where it is known. Null when no Garmin data is involved.
 */
export type GarminAttribution = { readonly devices: readonly string[] }

/** A workout on the intervals.icu calendar. */
export type PlannedEvent = {
  readonly id: string
  readonly date: string
  readonly name: string
  readonly sport: Sport | 'Other'
  readonly externalId: string | null
  readonly pairedActivityId: string | null
}

export type AdherenceStatus = 'done' | 'race' | 'switched' | 'missed' | 'open' | 'unplanned' | 'rest'

export type AdherenceDay = {
  readonly date: string
  readonly weekday: string
  readonly status: AdherenceStatus
  /** Names of the sessions this app proposed for that day. */
  readonly planned: readonly string[]
  /** What was actually trained, if anything. */
  readonly completed: string | null
  readonly completedSport: Sport | 'Other' | null
  readonly compliance: number | null
  readonly load: number
  /** The activity shown as done, so the comparison view can be opened from here. */
  readonly activityId: string | null
  /** The proposal it fulfilled, when one is known. */
  readonly templateId: string | null
  /** Whether the day's load includes an estimate from speed and the climb. */
  readonly estimated?: boolean
}

export type StrengthExercise = {
  readonly name: string
  readonly sets: string
  readonly load: string
}

export type StrengthPhase = 'intro' | 'full' | 'maintain'

/** What the athlete can actually train with. */
export type Equipment = 'gym' | 'dumbbells' | 'bodyweight'

export const EQUIPMENT_LABELS: Readonly<Record<Equipment, string>> = perLang(() => ({
  gym: t('Studio / Langhantel'),
  dumbbells: t('Kurzhanteln bis 10 kg'),
  bodyweight: t('Nur Körpergewicht'),
}))

export type StrengthSuggestion = {
  readonly name: string
  readonly phase: StrengthPhase
  readonly minutes: number
  readonly note: string
  readonly exercises: readonly StrengthExercise[]
  /** Sessions logged so far, which is what moves the phase along. */
  readonly completed: number
  readonly perWeek: number
}

export type Wellness = {
  readonly date: string
  /** intervals.icu carries its estimated FTP per sport on the daily record. */
  readonly eftpBySport: Partial<Record<Sport, number>>
  readonly hrv: number | null
  readonly restingHr: number | null
  readonly sleepSecs: number | null
  readonly fatigue: number | null
  readonly soreness: number | null
}

export type Fitness = {
  readonly ctl: number
  readonly atl: number
  readonly tsb: number
}

export type ReadinessScore = 'green' | 'amber' | 'red'

export type Readiness = {
  readonly score: ReadinessScore
  readonly reasons: readonly string[]
}

export type StimulusRecency = {
  readonly sport: Sport
  readonly stimulus: Stimulus
  readonly daysAgo: number
}

export type TrainingState = {
  readonly today: string
  readonly overall: Fitness
  readonly bySport: Readonly<Record<Sport, Fitness>>
  readonly daysSinceHard: Readonly<Record<Sport, number>>
  /** Load of that most recent hard session — how much recovery it actually bought. */
  readonly lastHardLoad: Readonly<Record<Sport, number>>
  /** Longest session per sport over the last six weeks, in minutes — how much more time can be used. */
  readonly longestRecentMinutes: Readonly<Record<Sport, number>>
  /** The same over twelve weeks. */
  readonly longestSeasonMinutes: Readonly<Record<Sport, number>>
  /** Sessions per week over the last four weeks — what the athlete really manages. */
  readonly sessionsPerWeekRecent: number
  readonly hardSessionsLast7: number
  readonly hardSessionsThisWeek: number
  readonly sessionsThisWeek: number
  readonly hardThisWeekBySport: Readonly<Record<Sport, number>>
  /** Named sessions of the last ten days, by sport — a run cannot repeat a ride. */
  readonly recentWorkouts: readonly RecentWorkout[]
  /** League races ridden so far; what the next one will cost is estimated from them. */
  readonly raceHistory: readonly RaceSample[]
  readonly loadLast7: number
  /** CTL change over the last 7 days. */
  readonly rampRate: number
  /** CTL change over the last 28 days: one full 3:1 cycle, so a recovery week does not read as a plateau. */
  readonly ctlGain28: number
  readonly readiness: Readiness
  readonly recency: readonly StimulusRecency[]
  /** The newest activity the plan was built from — makes stale data visible. */
  readonly lastActivity: RecentActivity | null
  /** Everything intervals.icu returned, including auto-detected walks. */
  readonly activityCount: number
  /** Only those carrying a training load — what the plan actually reacts to. */
  readonly loadedActivityCount: number
  readonly dataIssue: DataIssue | null
  /** Days since any session at all — a long gap changes how training resumes. */
  readonly daysSinceAnySession: number
  readonly strengthSessionsThisWeek: number
  /** Rest days immediately before today — three in a row start to cost fitness. */
  readonly consecutiveRestDays: number
}

/**
 * Something is wrong with the incoming data itself, not with the plan. Surfaced
 * to the athlete because the fix is in their intervals.icu account, not here.
 */
export type RecentWorkout = {
  readonly sport: Sport
  readonly name: string
}

export type DataIssue = {
  readonly kind: 'strava-blocked' | 'no-load'
  readonly affected: number
  readonly total: number
}

export type RecentActivity = {
  readonly date: string
  readonly name: string
  readonly sport: Sport | 'Other'
  readonly load: number
  readonly daysAgo: number
}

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
   * settles an FTP, a threshold pace or a CSS; 'criticalPower' one all-out effort
   * the power profile is missing. It sets no target.
   */
  readonly measures?: 'threshold' | 'criticalPower'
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
  readonly race?: RaceDetails
  /** The plan of a race goal's race day, with what the threshold says about its target. */
  readonly racePlan?: RacePlanDetails
  /** For the FTP test: the number to aim at, from the training since the last proof. */
  readonly testTarget?: ExpectedFtp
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

export type Feasibility = {
  readonly goalId: string
  readonly verdict: 'on-track' | 'ambitious' | 'unrealistic'
  /** Where the athlete stands today, measured rather than entered at plan start. */
  readonly currentValue: number
  readonly weeksLeft: number | null
  readonly message: string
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

/**
 * One calendar week of the season. Derived from the plan start and the goal date
 * alone, so this band reads the same tomorrow whatever today's training does.
 */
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

/**
 * Where the session went, as a shape only: projected on the server into a box of its
 * own, so no coordinate leaves it and the drawing says nothing about where it lies.
 */
export type ExecutionRoute = {
  /** The box the points lie in; the longer side is 1000. */
  readonly width: number
  readonly height: number
  /** One per point of the trace, so a moment on the curve is a place on the route; null without a position then. */
  readonly points: readonly (readonly [number, number] | null)[]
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
  /** Absent or null without GPS, on the trainer, or where the route was not asked for. */
  readonly route?: ExecutionRoute | null
  /** "Garmin <device>" when the session was recorded on a Garmin; the card and the picture name it. */
  readonly garmin?: string | null
  /** Set when the heart rate recording failed somewhere; the card names it under the session. */
  readonly heart?: HeartNote | null
  /** A ride without power, read from speed and the climb: where the sets lay and roughly what they took. */
  readonly estimate?: RideEstimate | null
}

export type SeasonWeek = {
  readonly start: string
  readonly phase: Phase
  readonly recovery: boolean
  readonly current: boolean
  readonly goalWeek: boolean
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
  /** For `ftp`: what a test would likely show, from the training since the last proof. Null where there is none to start from. */
  readonly expected: ExpectedFtp | null
}

/**
 * What an FTP test would likely show today: the best the athlete has proven
 * lately, plus what the hard rides since usually bring. A number to aim at in the
 * test, and never a measurement.
 */
export type ExpectedFtp = {
  /** Watts. */
  readonly value: number
  /** The band a test can be expected to land in. */
  readonly low: number
  readonly high: number
  /** Where it starts from: a test where one was ridden that day, otherwise the best effort intervals.icu read. */
  readonly proof: { readonly value: number; readonly date: string; readonly kind: 'test' | 'effort' }
  /** Hard rides since the proof, as far as they count: no more than two a week. */
  readonly qualitySessions: number
  /** Whole weeks since the proof without any training at all. */
  readonly idleWeeks: number
  /** The average over the twenty minutes of the test that gives `value`. */
  readonly testWatts: number
}

/** The highest average power over one duration, and the ride it was held in. */
export type PowerBest = {
  readonly seconds: number
  readonly watts: number
  readonly date: string
  readonly activityId: string
}

export type PowerProfilePoint = PowerBest & {
  /** What the line through the maximal efforts gives here; null for sprints and without a line. */
  readonly expected: number | null
  /** Ridden within the last six weeks. */
  readonly fresh: boolean
  /** Clearly under the line: this duration was not ridden all out. */
  readonly below: boolean
}

/**
 * The one all-out effort that would say the most. short and long: without it
 * there is no number at all; refresh: the one it rests on is old; confirm: a
 * further ride would show whether it holds.
 */
export type PowerNeed = {
  readonly reason: 'short' | 'long' | 'refresh' | 'confirm'
  readonly seconds: number
  /** What to aim at, where there is a line to read it from. */
  readonly watts: number | null
}

/** Critical power and the work above it, from the best efforts of the last ninety days. */
export type PowerProfile = {
  readonly points: readonly PowerProfilePoint[]
  readonly model: {
    readonly cp: number
    readonly cpError: number
    readonly wPrimeKj: number
    readonly wPrimeErrorKj: number
    /** Different rides the numbers rest on. */
    readonly rides: number
    /** Three rides agree and the efforts are recent. */
    readonly solid: boolean
  } | null
  /** Null where nothing is missing. */
  readonly need: PowerNeed | null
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
  readonly feasibility: readonly Feasibility[]
  /** What the athlete could do today, per sport, and how it has moved. */
  readonly standing: readonly SportStanding[]
  /** From the best efforts on the bike; null without power, or where they could not be read. */
  readonly powerProfile?: PowerProfile | null
  /** Ways to make the goals that will not happen as set realistic again. */
  readonly goalOptions: readonly GoalOption[]
  readonly season: readonly SeasonWeek[]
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

export type Plan = {
  readonly generatedAt: string
  readonly state: TrainingState
  readonly history: readonly AdherenceDay[]
  readonly thresholdSuggestions: readonly ThresholdSuggestion[]
  readonly destinations: readonly DestinationState[]
  readonly days: readonly PlannedDay[]
  readonly scheduled: readonly ScheduledWorkout[]
  readonly week: WeekOutlook
  readonly garmin?: GarminAttribution | null
}
