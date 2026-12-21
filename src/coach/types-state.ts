import type { Sport, Stimulus, RaceSample } from './types-config.ts'
import { perLang, t } from './lang.ts'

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

/** Minutes trained in one complete calendar week. */
export type WeekMinutes = {
  readonly start: string
  readonly minutes: number
  /** The running among them: what the legs are used to. */
  readonly runMinutes: number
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
  /** Minutes trained this week, with or without a load. */
  readonly minutesThisWeek: number
  readonly runMinutesThisWeek: number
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
  /** Complete weeks of the fetched history, oldest first — what a normal week really is. */
  readonly weeklyMinutes: readonly WeekMinutes[]
  /** Sessions per sport over the last six weeks, with or without a load. */
  readonly sessionsLast6Weeks: Readonly<Record<Sport, number>>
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
