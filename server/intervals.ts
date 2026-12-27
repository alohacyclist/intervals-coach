import type { ActualInterval } from '../src/coach/execution.ts'
import type { ActivityStreams } from '../src/coach/trace.ts'
import { withTrustedSpeed } from '../src/coach/run-speed.ts'
import type {
  Activity,
  DestinationState,
  PlannedEvent,
  PowerBest,
  RideStats,
  Sport,
  Wellness,
  WorkoutDestination,
} from '../src/coach/types.ts'
import { t } from '../src/coach/lang.ts'

/**
 * Credentials for one athlete. A personal API key covers the single user setup;
 * OAuth bearer tokens are what intervals.icu requires for multi user apps.
 */
export type IntervalsAuth = (
  | { readonly kind: 'apiKey'; readonly apiKey: string; readonly athleteId: string }
  | { readonly kind: 'bearer'; readonly accessToken: string; readonly athleteId: string }
) & {
  /** Where the Worker keeps recent answers for this athlete; absent under Node and in the cron. */
  readonly cache?: ResponseCache
}

/**
 * A few minutes of memory for GET answers of one athlete. intervals.icu grants
 * about a hundred requests per athlete and day, and one plan takes five or six;
 * reloading after a settings change should not spend them again. Any write
 * through `request` clears it, because it may have changed what was read.
 */
export type ResponseCache = {
  readonly read: (path: string) => Promise<unknown>
  readonly write: (path: string, value: unknown) => Promise<void>
  readonly clear: () => Promise<void>
}

/** For an explicit refresh: asks intervals.icu again and keeps the new answers. */
export const bypassingReads = (auth: IntervalsAuth): IntervalsAuth =>
  auth.cache ? { ...auth, cache: { ...auth.cache, read: async () => undefined } } : auth

const BASE_URL = 'https://intervals.icu/api/v1'

const RIDE_TYPES = new Set(['Ride', 'VirtualRide', 'GravelRide', 'MountainBikeRide', 'EBikeRide'])
const RUN_TYPES = new Set(['Run', 'TrailRun', 'VirtualRun', 'Treadmill'])
const SWIM_TYPES = new Set(['Swim', 'OpenWaterSwim'])
const STRENGTH_TYPES = new Set(['WeightTraining', 'Workout', 'Crossfit'])

export class IntervalsError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'IntervalsError'
  }
}

/**
 * The athlete's grant is gone — revoked on intervals.icu, or the refresh was
 * refused. Only a new sign-in helps, so the session ends with it.
 */
export class ReauthRequiredError extends Error {
  constructor(message = t('Die Anmeldung bei intervals.icu ist abgelaufen. Bitte neu anmelden.')) {
    super(message)
    this.name = 'ReauthRequiredError'
  }
}

/**
 * What the athlete reads. The upstream body stays in the logs: it can carry
 * internals of intervals.icu that are nobody's business in the browser.
 */
export const upstreamMessage = (kind: IntervalsAuth['kind'], status: number): string => {
  if (status === 429) return t('intervals.icu drosselt gerade die Anfragen. Bitte in ein paar Minuten noch einmal versuchen.')
  if (status >= 500) return t('intervals.icu ist gerade nicht erreichbar. Bitte später noch einmal versuchen.')
  if (status === 401 || status === 403) {
    return kind === 'apiKey'
      ? t`intervals.icu ${status} — API-Key oder Athlete-ID prüfen (intervals.icu → Settings → Developer).`
      : // A missing scope, not a lost session: signing out and in again grants the current scopes.
        t`intervals.icu ${status}: Zugriff verweigert. Abmelden und neu anmelden erteilt die nötigen Rechte.`
  }
  return t`intervals.icu ${status}: Anfrage abgelehnt.`
}

const UNREACHABLE = 599

/**
 * intervals.icu reports its allowance as "<15 minutes>,<day>" in
 * X-RateLimit-Limit and X-RateLimit-Remaining. True once a tenth of the day's
 * allowance is left — the moment the operator should hear of it, before
 * athletes see 429s.
 */
export const allowanceLow = (limit: string | null, remaining: string | null): boolean => {
  const daily = (header: string | null): number => Number(header?.split(',')[1] ?? Number.NaN)
  const total = daily(limit)
  const left = daily(remaining)
  return Number.isFinite(total) && Number.isFinite(left) && total > 0 && left < total / 10
}

// btoa exists in both Node and workerd, unlike Buffer.
const authHeader = (auth: IntervalsAuth): string =>
  auth.kind === 'bearer' ? `Bearer ${auth.accessToken}` : `Basic ${btoa(`API_KEY:${auth.apiKey}`)}`

const request = async <T>(
  auth: IntervalsAuth,
  path: string,
  init: RequestInit = {},
): Promise<T> => {
  const reading = (init.method ?? 'GET') === 'GET'
  if (reading && auth.cache) {
    const hit = await auth.cache.read(path)
    if (hit !== undefined) return hit as T
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: authHeader(auth),
      'Content-Type': 'application/json',
      ...init.headers,
    },
  }).catch((error: unknown) => {
    console.error('intervals.icu unreachable', path, error)
    throw new IntervalsError(upstreamMessage(auth.kind, UNREACHABLE), UNREACHABLE)
  })

  if (!response.ok) {
    const body = await response.text().catch(() => '')
    console.error('intervals.icu refused', response.status, init.method ?? 'GET', path, body.slice(0, 300))
    // RFC 6750: 401 is a dead token, 403 a scope the grant lacks — only the first ends the session.
    if (auth.kind === 'bearer' && response.status === 401) throw new ReauthRequiredError()
    throw new IntervalsError(upstreamMessage(auth.kind, response.status), response.status)
  }

  const remaining = response.headers.get('X-RateLimit-Remaining')
  if (allowanceLow(response.headers.get('X-RateLimit-Limit'), remaining)) {
    console.warn('intervals.icu daily allowance running low', remaining)
  }

  const value = response.status === 204 ? null : ((await response.json()) as T)
  if (auth.cache) await (reading ? auth.cache.write(path, value) : auth.cache.clear())
  return value as T
}

const toSport = (type: unknown): Sport | 'Other' => {
  if (typeof type !== 'string') return 'Other'
  if (RIDE_TYPES.has(type)) return 'Ride'
  if (RUN_TYPES.has(type)) return 'Run'
  if (SWIM_TYPES.has(type)) return 'Swim'
  return 'Other'
}

const num = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback

const nullableNum = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null

type RawActivity = Record<string, unknown>
type RawWellness = Record<string, unknown>

const isIndoor = (raw: RawActivity): boolean =>
  raw['trainer'] === true || raw['type'] === 'VirtualRide' || raw['type'] === 'VirtualRun' || raw['type'] === 'Treadmill'

const mapActivity = (raw: RawActivity): Activity => ({
  id: String(raw['id'] ?? ''),
  source: typeof raw['source'] === 'string' ? raw['source'] : null,
  date: String(raw['start_date_local'] ?? '').slice(0, 10),
  startedAt: typeof raw['start_date'] === 'string' ? raw['start_date'] : null,
  sport: toSport(raw['type']),
  name: String(raw['name'] ?? ''),
  load: num(raw['icu_training_load']),
  intensity: num(raw['icu_intensity']),
  movingTimeSec: num(raw['moving_time']),
  distanceM: num(raw['distance']),
  elevationM: num(raw['total_elevation_gain']),
  isStrength: typeof raw['type'] === 'string' && STRENGTH_TYPES.has(raw['type']),
  pairedEventId: raw['paired_event_id'] == null ? null : String(raw['paired_event_id']),
  compliance: nullableNum(raw['compliance']),
  averageHr: nullableNum(raw['average_heartrate']),
  zoneSeconds: zoneSecondsOf(raw),
  device: typeof raw['device_name'] === 'string' && raw['device_name'].length > 0 ? raw['device_name'] : null,
  indoor: isIndoor(raw),
  rideStats: mapRideStats(raw),
})

/** Field names from the Activity schema of the official API description (api/v1/docs). */
export const mapRideStats = (raw: RawActivity): RideStats | null => {
  const averageWatts = nullableNum(raw['icu_average_watts'])
  if (toSport(raw['type']) !== 'Ride' || averageWatts === null || averageWatts <= 0) return null
  return {
    averageWatts,
    normalizedWatts: nullableNum(raw['icu_weighted_avg_watts']),
    efficiencyFactor: nullableNum(raw['icu_efficiency_factor']),
    variabilityIndex: nullableNum(raw['icu_variability_index']),
    decouplingPct: nullableNum(raw['decoupling']),
    indoor: isIndoor(raw),
  }
}

const mapEvent = (raw: Record<string, unknown>): PlannedEvent => ({
  id: String(raw['id'] ?? ''),
  date: String(raw['start_date_local'] ?? '').slice(0, 10),
  name: String(raw['name'] ?? ''),
  sport: toSport(raw['type']),
  externalId: typeof raw['external_id'] === 'string' ? raw['external_id'] : null,
  pairedActivityId: raw['paired_activity_id'] == null ? null : String(raw['paired_activity_id']),
})

/**
 * Power zones when a meter was used, heart rate zones otherwise — and the two
 * arrive in different shapes. Power comes as `{ id: 'Z4', secs }` objects, heart
 * rate as a bare array of seconds where the position is the zone. Reading only
 * the first shape silently dropped every run, because a runner has no power meter.
 */
export const mapZoneTimes = (raw: unknown): Record<string, number> => {
  if (!Array.isArray(raw)) return {}
  const positional = raw.every((entry) => typeof entry === 'number')
  const pairs = positional
    ? raw.map((secs, index) => [`Z${index + 1}`, num(secs)] as const)
    : raw
        .map((entry) => entry as Record<string, unknown>)
        .map((entry) => [String(entry['id'] ?? ''), num(entry['secs'])] as const)
  return Object.fromEntries(pairs.filter(([id, secs]) => id.length > 0 && secs > 0))
}

/** intervals.icu writes the top of the open highest zone as this. */
const OPEN_TOP = 999
/** intervals.icu's default run pace zones: the top of each, in percent of threshold pace. */
const DEFAULT_PACE_ZONES = [77.5, 87.7, 94.3, 100, 103.4, 111.5, OPEN_TOP]
/** The open top zone ends nowhere; this far above its start stands for it. */
const OPEN_ZONE_SPAN = 5
/**
 * Where the coach's zones begin for a run, in percent of threshold pace. They
 * follow the targets of the run library: easy and long below 86, tempo up to 96,
 * threshold up to 106 and VO2max beyond. Pace in percent is not power in
 * percent — an easy run at 78 % would be tempo on the bike.
 */
const RUN_ZONES = [
  { from: 106, zone: 'Z5' },
  { from: 96, zone: 'Z4' },
  { from: 86, zone: 'Z3' },
  { from: 0, zone: 'Z2' },
] as const

/**
 * Time in pace zones, put into the coach's zones. intervals.icu counts it in the
 * athlete's own pace zones, so each one goes where its middle lies; the lowest
 * by its top, because it starts at a standstill.
 */
export const mapPaceZoneTimes = (raw: unknown, tops: unknown): Record<string, number> => {
  if (!Array.isArray(raw) || !raw.every((entry) => typeof entry === 'number')) return {}
  const ownTops = Array.isArray(tops) && tops.length === raw.length && tops.every((top) => typeof top === 'number')
  const bounds: readonly number[] = ownTops ? tops : DEFAULT_PACE_ZONES
  if (bounds.length !== raw.length) return {}
  return raw.reduce<Record<string, number>>((zones, secs, index) => {
    const top = bounds[index] ?? 0
    const bottom = index === 0 ? 0 : (bounds[index - 1] ?? 0)
    const middle = index === 0 ? top : top >= OPEN_TOP ? bottom + OPEN_ZONE_SPAN : (bottom + top) / 2
    const zone = RUN_ZONES.find((band) => middle >= band.from)?.zone ?? 'Z2'
    const seconds = num(secs)
    return seconds > 0 ? { ...zones, [zone]: (zones[zone] ?? 0) + seconds } : zones
  }, {})
}

/**
 * A run is read by its pace, a ride by its power: the work itself, not the heart
 * rate that lags it and that a loose wrist sensor gets wrong. Heart rate only
 * stands in where neither was recorded — a ride without a meter, a treadmill run
 * without a foot pod, a swim. Graded pace first, so a hill counts as the effort it was.
 */
const zoneSecondsOf = (raw: RawActivity): Record<string, number> => {
  if (toSport(raw['type']) === 'Run') {
    const pace = mapPaceZoneTimes(raw['gap_zone_times'] ?? raw['pace_zone_times'], raw['pace_zones'])
    if (Object.keys(pace).length > 0) return pace
  }
  return mapZoneTimes(raw['icu_zone_times'] ?? raw['icu_hr_zone_times'])
}

const mapEftp = (raw: unknown): Partial<Record<Sport, number>> => {
  if (!Array.isArray(raw)) return {}
  return Object.fromEntries(
    raw
      .map((entry) => entry as Record<string, unknown>)
      .map((entry) => [toSport(entry['type']), nullableNum(entry['eftp'])] as const)
      .filter((pair): pair is readonly [Sport, number] => pair[0] !== 'Other' && pair[1] !== null),
  )
}

const mapWellness = (raw: RawWellness): Wellness => ({
  date: String(raw['id'] ?? '').slice(0, 10),
  eftpBySport: mapEftp(raw['sportInfo']),
  hrv: nullableNum(raw['hrv']),
  restingHr: nullableNum(raw['restingHR']),
  sleepSecs: nullableNum(raw['sleepSecs']),
  fatigue: nullableNum(raw['fatigue']),
  soreness: nullableNum(raw['soreness']),
})

export const fetchActivities = async (
  auth: IntervalsAuth,
  oldest: string,
  newest: string,
): Promise<readonly Activity[]> => {
  const raw = await request<RawActivity[]>(
    auth,
    `/athlete/${auth.athleteId}/activities?oldest=${oldest}&newest=${newest}`,
  )
  return (raw ?? []).map(mapActivity).filter((activity) => activity.date.length === 10)
}

export const fetchWellness = async (
  auth: IntervalsAuth,
  oldest: string,
  newest: string,
): Promise<readonly Wellness[]> => {
  const raw = await request<RawWellness[]>(
    auth,
    `/athlete/${auth.athleteId}/wellness?oldest=${oldest}&newest=${newest}`,
  )
  return (raw ?? []).map(mapWellness).filter((entry) => entry.date.length === 10)
}

/**
 * Every ride's best per duration, as intervals.icu answers it: the durations once,
 * then a list of watts per ride in the same order, empty past the end of a short ride.
 */
export const mapPowerBests = (raw: unknown): readonly PowerBest[] => {
  const answer = (raw ?? {}) as Record<string, unknown>
  const durations: readonly unknown[] = Array.isArray(answer['secs']) ? answer['secs'] : []
  const rides = (Array.isArray(answer['curves']) ? answer['curves'] : []) as readonly Record<string, unknown>[]
  return rides.flatMap((ride) => {
    const activityId = String(ride['id'] ?? '')
    const date = String(ride['start_date_local'] ?? '').slice(0, 10)
    const watts: readonly unknown[] = Array.isArray(ride['watts']) ? ride['watts'] : []
    if (activityId === '' || date.length !== 10) return []
    return durations.flatMap((duration, index) => {
      const seconds = nullableNum(duration)
      const value = nullableNum(watts[index])
      return seconds === null || value === null || value <= 0 ? [] : [{ seconds, watts: value, date, activityId }]
    })
  })
}

/** Ride by ride rather than the records only: a second best can confirm the best, or stand in once that is old. */
export const fetchPowerBests = async (
  auth: IntervalsAuth,
  oldest: string,
  newest: string,
  seconds: readonly number[],
): Promise<readonly PowerBest[]> =>
  mapPowerBests(
    await request<unknown>(
      auth,
      `/athlete/${auth.athleteId}/activity-power-curves?oldest=${oldest}&newest=${newest}&type=Ride&secs=${seconds.join(',')}`,
    ),
  )

/** Planned workouts on the calendar, used to tell what was actually followed. */
export const fetchEvents = async (
  auth: IntervalsAuth,
  oldest: string,
  newest: string,
): Promise<readonly PlannedEvent[]> => {
  const raw = await request<Record<string, unknown>[]>(
    auth,
    `/athlete/${auth.athleteId}/events?oldest=${oldest}&newest=${newest}`,
  )
  return (raw ?? [])
    .filter((event) => event['category'] === 'WORKOUT')
    .map(mapEvent)
    .filter((event) => event.date.length === 10)
}

export type SportSettings = {
  readonly ftp: number | null
  readonly thresholdPaceSecPerKm: number | null
  readonly cssSecPer100m: number | null
  readonly lthr: number | null
  readonly maxHr: number | null
}

/** Reads FTP and threshold pace straight from intervals.icu so the plan uses the same numbers. */
export const fetchSportSettings = async (auth: IntervalsAuth): Promise<SportSettings> => {
  const raw = await request<Record<string, unknown>[]>(
    auth,
    `/athlete/${auth.athleteId}/sport-settings`,
  )
  const forSport = (sport: Sport) =>
    (raw ?? []).find((entry) => {
      const types = entry['types']
      return Array.isArray(types) && types.some((type) => toSport(type) === sport)
    })

  const ride = forSport('Ride')
  const run = forSport('Run')
  const swim = forSport('Swim')
  const thresholdSpeed = nullableNum(run?.['threshold_pace'])
  const swimSpeed = nullableNum(swim?.['threshold_pace'])

  return {
    ftp: nullableNum(ride?.['ftp']),
    // intervals.icu stores threshold pace as metres per second.
    thresholdPaceSecPerKm:
      thresholdSpeed && thresholdSpeed > 0 ? Math.round(1000 / thresholdSpeed) : null,
    cssSecPer100m: swimSpeed && swimSpeed > 0 ? Math.round(100 / swimSpeed) : null,
    lthr: nullableNum(ride?.['lthr']),
    maxHr: nullableNum(ride?.['max_hr']),
  }
}

export type CalendarEvent = {
  readonly date: string
  readonly sport: Sport
  readonly templateId: string
  readonly name: string
  readonly description: string
  /** Also in the external id, so each pushed version can be told apart. */
  readonly minutes: number
}

/**
 * Writes a threshold back to intervals.icu. It matters because intervals.icu
 * computes training load, intensity and workout compliance with its own values —
 * leaving them stale means the plan reads numbers built on the wrong basis.
 * The path accepts an activity type in place of the numeric settings id.
 */
export const updateSportThreshold = async (
  auth: IntervalsAuth,
  sport: Sport,
  value: number,
): Promise<unknown> => {
  const body =
    sport === 'Ride'
      ? // Indoor and outdoor are kept together; a split only distorts the load.
        { ftp: Math.round(value), indoor_ftp: Math.round(value) }
      : sport === 'Run'
        ? { threshold_pace: 1000 / value }
        : { threshold_pace: 100 / value }

  return request(auth, `/athlete/${auth.athleteId}/sport-settings/${sport}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

const DESTINATION_FIELDS: Readonly<Record<WorkoutDestination, string>> = {
  garmin: 'icu_garmin_upload_workouts',
  wahoo: 'wahoo_upload_workouts',
  zwift: 'zwift_upload_workouts',
  coros: 'coros_upload_workouts',
  suunto: 'suunto_upload_workouts',
}

const DESTINATION_LABELS: Readonly<Record<WorkoutDestination, string>> = {
  garmin: 'Garmin Connect',
  wahoo: 'Wahoo',
  zwift: 'Zwift',
  coros: 'Coros',
  suunto: 'Suunto',
}

const readAthlete = (auth: IntervalsAuth) =>
  request<Record<string, unknown>>(auth, `/athlete/${auth.athleteId}`)

/** What tells a linked platform from one that was never connected. */
const CONNECTION_FIELDS: Readonly<Record<WorkoutDestination, string>> = {
  garmin: 'icu_garmin_training',
  wahoo: 'wahoo_user_id',
  zwift: 'zwift_user_id',
  coros: 'coros_user_id',
  suunto: 'suunto_user_id',
}

export const fetchDestinations = async (
  auth: IntervalsAuth,
): Promise<readonly DestinationState[]> => {
  const athlete = await readAthlete(auth)
  return (Object.keys(DESTINATION_FIELDS) as WorkoutDestination[]).map((destination) => ({
    destination,
    label: DESTINATION_LABELS[destination],
    enabled: athlete[DESTINATION_FIELDS[destination]] === true,
    connected: Boolean(athlete[CONNECTION_FIELDS[destination]]),
  }))
}

/** Which flags have to change so that exactly `wanted` receives the next workout. */
export const destinationChanges = (
  current: Readonly<Record<WorkoutDestination, boolean>>,
  wanted: readonly WorkoutDestination[],
): Readonly<Partial<Record<WorkoutDestination, boolean>>> =>
  Object.fromEntries(
    (Object.keys(DESTINATION_FIELDS) as WorkoutDestination[])
      .map((destination) => [destination, wanted.includes(destination)] as const)
      .filter(([destination, next]) => current[destination] !== next),
  )

/**
 * intervals.icu forwards per athlete, not per workout, so the switches are set
 * to match the sport right before its workout is written. Each flag goes over on
 * its own: writing the whole athlete record back is refused with 403.
 */
export const applyDestinations = async (
  auth: IntervalsAuth,
  wanted: readonly WorkoutDestination[],
): Promise<readonly DestinationState[]> => {
  const states = await fetchDestinations(auth)
  const current = Object.fromEntries(
    states.map((state) => [state.destination, state.enabled]),
  ) as Record<WorkoutDestination, boolean>

  for (const [destination, enabled] of Object.entries(destinationChanges(current, wanted))) {
    await request(auth, `/athlete/${auth.athleteId}`, {
      method: 'PUT',
      body: JSON.stringify({ [DESTINATION_FIELDS[destination as WorkoutDestination]]: enabled }),
    })
  }
  return states.map((state) => ({ ...state, enabled: wanted.includes(state.destination) }))
}

export type WorkInterval = {
  readonly seconds: number
  readonly averageWatts: number | null
  readonly averageSpeedMps: number | null
}

/**
 * Every interval intervals.icu detected in one activity, in order. The order is
 * what the planned-against-done comparison pairs by, so recoveries stay in.
 */
export const fetchIntervals = async (
  auth: IntervalsAuth,
  activityId: string,
): Promise<readonly ActualInterval[]> => {
  const raw = (await request(auth, `/activity/${activityId}/intervals`)) as Record<string, unknown>
  const list = Array.isArray(raw['icu_intervals']) ? raw['icu_intervals'] : []
  return list
    .map((entry) => entry as Record<string, unknown>)
    .map((entry) => ({
      kind: entry['type'] === 'WORK' ? ('work' as const) : ('recovery' as const),
      seconds: num(entry['moving_time']),
      averageWatts: nullableNum(entry['average_watts']),
      averageSpeedMps: nullableNum(entry['average_speed']),
      averageHeartrate: nullableNum(entry['average_heartrate']),
      startSeconds: nullableNum(entry['start_time']),
      endSeconds: nullableNum(entry['end_time']),
    }))
}

const STREAM_TYPES = ['time', 'watts', 'velocity_smooth', 'heartrate'] as const
/**
 * A run needs the hills: power already carries them, pace does not. So does a
 * ride without power, whose effort is read from speed and the climb.
 */
const HILL_TYPES = ['altitude', 'distance'] as const

/**
 * The recorded streams of one activity, for drawing the session over time and
 * checking its heart rate. Only what those need is asked for; an hour is still
 * 3600 samples of each.
 */
/** Where the session went. Asked for only by the card that draws the route, never by the plan or a sync. */
const POSITION_TYPE = 'latlng'

/**
 * intervals.icu sends latitude in `data` and longitude in `data2`; some answers pair
 * them in `data` instead. Both are read, and anything else is no position.
 */
const positionsOf = (entry: Record<string, unknown> | undefined): ActivityStreams['position'] => {
  const first = entry?.['data']
  const second = entry?.['data2']
  if (!Array.isArray(first)) return null
  const pair = (latitude: unknown, longitude: unknown): readonly [number, number] | null => {
    const lat = nullableNum(latitude)
    const lng = nullableNum(longitude)
    return lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180 ? null : [lat, lng]
  }
  return Array.isArray(second)
    ? first.map((latitude, index) => pair(latitude, second[index]))
    : first.map((sample) => (Array.isArray(sample) ? pair(sample[0], sample[1]) : null))
}

export const fetchStreams = async (
  auth: IntervalsAuth,
  activityId: string,
  sport: Sport | null = null,
  hills: boolean = sport === 'Run',
  position: boolean = false,
): Promise<ActivityStreams> => {
  const types = [...STREAM_TYPES, ...(hills ? HILL_TYPES : []), ...(position ? [POSITION_TYPE] : [])]
  const raw = await request<unknown>(auth, `/activity/${activityId}/streams.json?types=${types.join(',')}`)
  const list = Array.isArray(raw) ? raw.map((entry) => entry as Record<string, unknown>) : []
  const stream = (type: string): readonly (number | null)[] | null => {
    const data = list.find((entry) => entry['type'] === type)?.['data']
    return Array.isArray(data) ? data.map(nullableNum) : null
  }
  const streams: ActivityStreams = {
    time: stream('time') ?? [],
    watts: stream('watts'),
    speed: stream('velocity_smooth'),
    heartRate: stream('heartrate'),
    ...(hills ? { altitude: stream('altitude'), distance: stream('distance') } : {}),
    ...(position ? { position: positionsOf(list.find((entry) => entry['type'] === POSITION_TYPE)) } : {}),
  }
  return sport === 'Run' ? withTrustedSpeed(streams) : streams
}

/**
 * Replaces the heart rate of one activity with the given samples, one per row of
 * its streams. Only the streams sent are touched: power, pace and the rest stay
 * as recorded. Destructive — the caller asks the athlete first.
 */
export const replaceHeartRate = async (
  auth: IntervalsAuth,
  activityId: string,
  heartRate: readonly (number | null)[],
): Promise<void> => {
  await request(auth, `/activity/${activityId}/streams`, {
    method: 'PUT',
    body: JSON.stringify([{ type: 'heartrate', data: heartRate }]),
  })
}

/** A note under the activity on intervals.icu, where the athlete and a coach read it. */
export const addActivityNote = async (auth: IntervalsAuth, activityId: string, content: string): Promise<void> => {
  await request(auth, `/activity/${activityId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  })
}

/**
 * The work intervals of one activity. Fetched for a completed threshold test:
 * the app prescribed a maximal block, so it should read what the block actually
 * produced instead of waiting for someone else's estimate to move.
 */
export const fetchActivityIntervals = async (
  auth: IntervalsAuth,
  activityId: string,
): Promise<readonly WorkInterval[]> =>
  (await fetchIntervals(auth, activityId))
    .filter((interval) => interval.kind === 'work')
    .map(({ seconds, averageWatts, averageSpeedMps }) => ({ seconds, averageWatts, averageSpeedMps }))

/** One activity, for the comparison view — the plan loads its list in bulk. */
export const fetchActivity = async (auth: IntervalsAuth, activityId: string): Promise<Activity> =>
  mapActivity(await request<RawActivity>(auth, `/activity/${activityId}`))

/** Takes a workout off the calendar: one the app sent and has since replaced. */
export const deleteWorkoutEvent = async (auth: IntervalsAuth, eventId: string): Promise<void> => {
  await request(auth, `/athlete/${auth.athleteId}/events/${eventId}`, { method: 'DELETE' })
}

export const createWorkoutEvent = async (
  auth: IntervalsAuth,
  event: CalendarEvent,
): Promise<unknown> =>
  request(auth, `/athlete/${auth.athleteId}/events`, {
    method: 'POST',
    body: JSON.stringify({
      category: 'WORKOUT',
      start_date_local: `${event.date}T00:00:00`,
      type: event.sport,
      name: event.name,
      description: event.description,
      moving_time: event.minutes * 60,
      // Marks the event as ours, so adherence only judges this app's proposals.
      external_id: `coach:${event.date}:${event.templateId}:${event.minutes}`,
    }),
  })
