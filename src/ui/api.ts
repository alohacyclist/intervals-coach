import type { SessionTier } from '../coach/types.ts'
import type { CoachConfig, Execution, Plan, Progress, ZrlSettings, ZwiftRoute } from '../coach/types.ts'
import type { BlockReading, DashboardSummary, RideTrace } from '../coach/dashboard.ts'
import type { PlanningPrefill } from '../coach/planning.ts'
import type { ZrlRaceInput } from './zrl-rows.ts'
import { OFFLINE, humanError } from './error-message.ts'
import { LANGUAGE } from './language.ts'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly needsLogin = false,
    readonly needsOnboarding = false,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** Where a view sends an athlete whose session intervals.icu no longer accepts; Landing names the reason. */
export const EXPIRED_SESSION_URL = '/?fehler=abgelaufen'

const send = async (path: string, init?: RequestInit): Promise<Response> => {
  try {
    return await fetch(path, {
      ...init,
      // The server writes its sentences in the language this browser reads.
      headers: { 'Content-Type': 'application/json', 'X-Etmal-Lang': LANGUAGE, ...init?.headers },
    })
  } catch {
    throw new ApiError(humanError(OFFLINE), OFFLINE)
  }
}

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const response = await send(path, init)
  const payload = (await response.json().catch(() => ({}))) as {
    error?: string
    forAthlete?: boolean
    needsLogin?: boolean
    needsOnboarding?: boolean
  }
  if (!response.ok) {
    // The athlete gets a sentence; whoever debugs gets the server's own words.
    if (response.status >= 500) console.error(`${path}: ${response.status}`, payload.error)
    throw new ApiError(
      humanError(response.status, payload.error, payload.forAthlete === true),
      response.status,
      Boolean(payload.needsLogin),
      Boolean(payload.needsOnboarding),
    )
  }
  return payload as T
}

export type Me = {
  /** `demo`: the deployment with synthetic data, see worker/demo.ts. */
  readonly mode: 'single' | 'multi' | 'demo'
  readonly authenticated: boolean
  readonly onboarded: boolean
  readonly name?: string
  readonly athleteId?: string
  /** Proof that consent was given, shown back to the athlete who gave it. */
  readonly consentAt?: string | null
}

export type SportSettings = {
  readonly ftp: number | null
  readonly thresholdPaceSecPerKm: number | null
  readonly cssSecPer100m: number | null
}

export const getMe = (): Promise<Me> => request<Me>('/api/me')

/** The waitlist on the landing page; `website` is the honeypot and stays empty for people. */
export const joinWaitlist = (email: string, website: string): Promise<{ ok: true }> =>
  request<{ ok: true }>('/api/waitlist', { method: 'POST', body: JSON.stringify({ email, website }) })

/** Single user mode only: trades the shared password for a session cookie. */
export const login = (passwort: string): Promise<{ ok: true }> =>
  request<{ ok: true }>('/api/login', { method: 'POST', body: JSON.stringify({ passwort }) })

export const getSportSettings = (): Promise<SportSettings> =>
  request<SportSettings>('/api/sport-settings')

/** One completed session against the proposal it fulfilled; loaded when looked at. */
export const getExecution = (activityId: string, templateId: string, date: string): Promise<Execution> =>
  request<Execution>(
    `/api/execution/${encodeURIComponent(activityId)}?template=${encodeURIComponent(templateId)}&date=${date}`,
  )

export type HeartCorrection = { readonly status: 'written'; readonly noted: boolean }

/** Writes the estimated heart rate to intervals.icu — only what the athlete confirmed, or nothing. */
export const correctHeart = (
  activityId: string,
  templateId: string,
  date: string,
  expected: { readonly faultySeconds: number; readonly correctedAverage: number | null },
): Promise<HeartCorrection> =>
  request<HeartCorrection>(`/api/execution/${encodeURIComponent(activityId)}/heart`, {
    method: 'POST',
    body: JSON.stringify({ templateId, date, expected }),
  })

/** `fresh` skips the server's few minutes of memory — for the refresh button, not for reloads after a change. */
export const getPlan = (days: number, intent?: string, fresh = false, minutes?: number, coreAt?: number): Promise<Plan> =>
  request<Plan>(
    `/api/plan?days=${days}${intent ? `&intent=${intent}` : ''}${minutes ? `&minutes=${minutes}` : ''}${minutes && coreAt !== undefined ? `&coreAt=${coreAt}` : ''}${fresh ? '&frisch=1' : ''}`,
  )

export const getProgress = (days: number): Promise<Progress> =>
  request<Progress>(`/api/progress?days=${days}`)

export const getConfig = (): Promise<CoachConfig> => request<CoachConfig>('/api/config')

export const getPlanningPrefill = (): Promise<PlanningPrefill> =>
  request<PlanningPrefill>('/api/planning-prefill')

export const putConfig = (config: CoachConfig): Promise<CoachConfig> =>
  request<CoachConfig>('/api/config', { method: 'PUT', body: JSON.stringify(config) })

/** Chooses the level of one progression family; null hands it back to the intervals. */
export const chooseLevel = (family: string, level: number | null): Promise<CoachConfig> =>
  request<CoachConfig>('/api/level', { method: 'PUT', body: JSON.stringify({ family, level }) })

/** Sets a race goal's target for race day; null goes back to the goal time. */
export const putRaceTarget = (goalId: string, targetSec: number | null): Promise<CoachConfig> =>
  request<CoachConfig>('/api/race-target', { method: 'PUT', body: JSON.stringify({ goalId, targetSec }) })

export const fetchZwiftRoutes = (): Promise<readonly ZwiftRoute[]> =>
  request<readonly ZwiftRoute[]>('/api/zwift-routes')

export const putZrlSettings = (settings: ZrlSettings): Promise<CoachConfig> =>
  request<CoachConfig>('/api/zrl-settings', { method: 'PUT', body: JSON.stringify(settings) })

export const putZrlRaces = (races: readonly ZrlRaceInput[]): Promise<CoachConfig> =>
  request<CoachConfig>('/api/zrl', { method: 'PUT', body: JSON.stringify({ races }) })

export const syncSettings = (): Promise<{ config: CoachConfig }> =>
  request<{ config: CoachConfig }>('/api/sync-settings', { method: 'POST' })

export const adoptThreshold = (sport: string, observed: number): Promise<unknown> =>
  request('/api/threshold', { method: 'POST', body: JSON.stringify({ sport, observed }) })

/** Takes one of the ways out the progress page offered: another target, or another date. */
export const adjustGoal = (
  goalId: string,
  change: { readonly targetValue?: number; readonly targetDate?: string },
): Promise<CoachConfig> =>
  request<CoachConfig>('/api/goal-adjust', { method: 'POST', body: JSON.stringify({ goalId, ...change }) })

export const logStrength = (date: string, done: boolean): Promise<unknown> =>
  request('/api/strength', { method: 'POST', body: JSON.stringify({ date, done }) })

export const declareBreak = (kind: string, days: number): Promise<unknown> =>
  request('/api/break', { method: 'POST', body: JSON.stringify({ kind, days }) })

export const endBreak = (): Promise<unknown> => request('/api/break/end', { method: 'POST' })

export const pushWorkout = (
  date: string,
  templateId: string,
  variant: SessionTier = 'max',
  intent?: string,
  minutes?: number,
  coreAt?: number,
): Promise<{ name: string; alreadyScheduled: boolean }> => {
  const send = () =>
    request<{ name: string; alreadyScheduled: boolean }>('/api/push', {
      method: 'POST',
      body: JSON.stringify({ date, templateId, variant, intent, minutes, coreAt }),
    })
  // A gateway that did not answer is asked once more. Safe: the server reads the calendar
  // afresh before it writes, so a workout the first attempt did create is not sent twice.
  return send().catch(async (error: unknown) => {
    if (!(error instanceof ApiError) || !GATEWAY.includes(error.status)) throw error
    await new Promise((resolve) => setTimeout(resolve, PUSH_RETRY_MS))
    return send()
  })
}

const GATEWAY: readonly number[] = [502, 503, 504]
const PUSH_RETRY_MS = 1500

export const deleteAccount = (): Promise<{ ok: boolean }> =>
  request<{ ok: boolean }>('/api/account', { method: 'DELETE' })

export type StravaStatus = {
  /** False when the operator has not set up a Strava app; the app then says nothing about Strava. */
  readonly available: boolean
  readonly connected: boolean
  readonly name: string | null
  /** intervals.icu activities whose summary is already on Strava. */
  readonly posted: readonly string[]
}

export type StravaOutcome = {
  readonly status: 'posted' | 'not-found' | 'no-comparison'
  readonly activityId: string
  readonly stravaId?: string
}

const NO_STRAVA: StravaStatus = { available: false, connected: false, name: null, posted: [] }

/** Several cards ask at once; one request answers them all until something changes. */
let stravaStatus: Promise<StravaStatus> | null = null

/** Anything but a real answer — the app shell from a static host, an old server — means no Strava. */
const asStravaStatus = (payload: Partial<StravaStatus>): StravaStatus =>
  typeof payload.available === 'boolean' && typeof payload.connected === 'boolean' && Array.isArray(payload.posted)
    ? { available: payload.available, connected: payload.connected, name: payload.name ?? null, posted: payload.posted }
    : NO_STRAVA

export const getStrava = (fresh = false): Promise<StravaStatus> => {
  if (fresh || stravaStatus === null) {
    // The local Node server has no Strava; that is "not set up", not an error.
    stravaStatus = request<Partial<StravaStatus>>('/api/strava').then(asStravaStatus, () => NO_STRAVA)
  }
  return stravaStatus
}

export const disconnectStrava = async (): Promise<StravaStatus> => {
  await request('/api/strava', { method: 'DELETE' })
  return getStrava(true)
}

export const postToStrava = async (activityId: string, templateId: string, date: string): Promise<StravaOutcome> => {
  const outcome = await request<StravaOutcome>('/api/strava/sessions', {
    method: 'POST',
    body: JSON.stringify({ activityId, templateId, date }),
  })
  if (outcome.status === 'posted') void getStrava(true)
  return outcome
}

/** Everything the activity summaries tell, without a single stream. */
export const getDashboard = (weeks: number): Promise<DashboardSummary> =>
  request<DashboardSummary>(`/api/dashboard?wochen=${weeks}`)

/** Steady blocks of at most BLOCK_BATCH rides; the page asks batch by batch. */
export const getDashboardBlocks = (ids: readonly string[]): Promise<readonly BlockReading[]> =>
  request<readonly BlockReading[]>(`/api/dashboard/blocks?ids=${ids.map(encodeURIComponent).join(',')}`)

export const getRideTrace = (activityId: string): Promise<RideTrace> =>
  request<RideTrace>(`/api/dashboard/ride/${encodeURIComponent(activityId)}`)
