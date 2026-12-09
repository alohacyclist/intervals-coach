import type {
  AthleteProfile,
  CoachConfig,
  DayProposal,
  Goal,
  Sport,
  SportSetting,
  SessionMinutes,
  SportThreshold,
  TrainingBreak,
  WorkoutDestination,
  EnteredZrlRace,
  EstimatedBlock,
  RideEstimate,
  StoredRideEstimate,
  ZrlFormat,
  ZrlRace,
  ZrlSettings,
  ZwiftRoute,
} from './types.ts'
import { chosenLevel } from './progression.ts'
import { ALL_BREAK_KINDS, ALL_SPORTS, ZRL_FORMATS } from './types.ts'
import type { Equipment } from './types.ts'
import { MAX_PROPOSAL_DAYS } from './proposals.ts'
import { ftpOf } from './thresholds.ts'
import { t } from './lang.ts'

export class ValidationError extends Error {
  constructor(readonly issues: readonly string[]) {
    super(t`Ungültige Konfiguration: ${issues.join('; ')}`)
    this.name = 'ValidationError'
  }
}

const STARTER_CONFIG: Omit<CoachConfig, 'planStart'> = {
  profile: {
    equipment: 'dumbbells',
    sports: [
      { sport: 'Ride', threshold: { metric: 'power', ftp: 285 } },
      { sport: 'Run', threshold: { metric: 'pace', thresholdSecPerKm: 236 } },
    ],
    weightKg: 71,
    maxHr: null,
    lthr: null,
    weeklySessions: { min: 2, max: 3 },
    sessionMinutes: { min: 45, normal: 60, max: 90 },
  },
  goals: [
    {
      id: 'ftp-300',
      sport: 'Ride',
      kind: 'ftp',
      label: 'FTP 300W',
      targetValue: 300,
      currentValue: 285,
      targetDate: '2026-11-30',
      priority: 'A',
    },
    {
      id: '10k-sub36',
      sport: 'Run',
      kind: 'raceTime',
      label: '10km unter 36:00',
      targetValue: 2160,
      currentValue: 2280,
      distanceKm: 10,
      targetDate: '2027-05-31',
      priority: 'A',
    },
  ],
  strengthLog: [],
  breaks: [],
  proposals: [],
  zrlRaces: [],
  zrl: { enabled: false, taper: true },
  destinations: {},
}

/**
 * Today, read when it is asked for. Read once at module load, a Cloudflare
 * Worker gets the epoch — its clock stands still outside a request — and every
 * new athlete started their plan on 1 January 1970.
 */
const todayIso = (): string => new Date().toISOString().slice(0, 10)

/** The config a new athlete starts from, with the plan starting today. */
export const defaultConfig = (): CoachConfig => ({ ...STARTER_CONFIG, planStart: todayIso() })

/** Shape and calendar both: "2026-02-30" looks like a date and would break every weekday lookup. */
export const isIsoDate = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value

const positive = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0

/**
 * Earlier versions stored one session length, which meant the ceiling. A single
 * number was never the truth — there is a length that always works and one for
 * a good day — so it becomes the middle tier and the others are derived around it.
 */
const normaliseSessionMinutes = (profile: Record<string, unknown>): SessionMinutes => {
  const stored = profile['sessionMinutes']
  if (stored && typeof stored === 'object') {
    const entry = stored as Record<string, unknown>
    return {
      min: Number(entry['min']),
      normal: Number(entry['normal']),
      max: Number(entry['max']),
    }
  }
  const legacy = Number(profile['maxSessionMinutes'])
  if (!Number.isFinite(legacy) || legacy <= 0) return STARTER_CONFIG.profile.sessionMinutes
  return { min: Math.max(30, Math.round(legacy * 0.7)), normal: legacy, max: legacy }
}

/**
 * Earlier versions stored a single "sessions per week" number, which meant the
 * ceiling. Stored configurations are migrated in place rather than rejected.
 */
const normaliseWeeklySessions = (raw: unknown): Record<string, unknown> => {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return { min: Math.max(1, Math.round(raw) - 1), max: Math.round(raw) }
  }
  return (raw ?? {}) as Record<string, unknown>
}

const isSport = (value: unknown): value is Sport =>
  typeof value === 'string' && (ALL_SPORTS as readonly string[]).includes(value)

const validateThreshold = (raw: unknown, where: string, issues: string[]): SportThreshold => {
  const threshold = (raw ?? {}) as Record<string, unknown>
  const metric = threshold['metric']

  if (metric === 'power') {
    if (!positive(threshold['ftp'])) issues.push(`${where}.ftp muss > 0 sein`)
    return { metric: 'power', ftp: Number(threshold['ftp']) }
  }
  if (metric === 'pace') {
    if (!positive(threshold['thresholdSecPerKm'])) issues.push(`${where}.thresholdSecPerKm muss > 0 sein`)
    return { metric: 'pace', thresholdSecPerKm: Number(threshold['thresholdSecPerKm']) }
  }
  if (metric === 'swimPace') {
    if (!positive(threshold['cssSecPer100m'])) issues.push(`${where}.cssSecPer100m muss > 0 sein`)
    return { metric: 'swimPace', cssSecPer100m: Number(threshold['cssSecPer100m']) }
  }

  issues.push(t`${where}.metric muss power, pace oder swimPace sein`)
  return { metric: 'power', ftp: 0 }
}

/**
 * Configurations written before the app supported more than two sports carried
 * a flat `ftp` and `thresholdPaceSecPerKm`. They are migrated, not rejected.
 */
const normaliseSports = (profile: Record<string, unknown>): readonly unknown[] => {
  if (Array.isArray(profile['sports'])) return profile['sports']
  const legacy: SportSetting[] = []
  if (positive(profile['ftp'])) {
    legacy.push({ sport: 'Ride', threshold: { metric: 'power', ftp: Number(profile['ftp']) } })
  }
  if (positive(profile['thresholdPaceSecPerKm'])) {
    legacy.push({
      sport: 'Run',
      threshold: { metric: 'pace', thresholdSecPerKm: Number(profile['thresholdPaceSecPerKm']) },
    })
  }
  return legacy
}

const validateSports = (raw: unknown, issues: string[]): readonly SportSetting[] => {
  const entries = Array.isArray(raw) ? raw : []
  if (entries.length === 0) issues.push(t('profile.sports braucht mindestens eine Sportart'))

  const settings = entries.map((entry, index) => {
    const setting = (entry ?? {}) as Record<string, unknown>
    const where = `profile.sports[${index}]`
    if (!isSport(setting['sport'])) issues.push(t`${where}.sport muss Ride, Run oder Swim sein`)
    return {
      sport: (isSport(setting['sport']) ? setting['sport'] : 'Ride') as Sport,
      threshold: validateThreshold(setting['threshold'], `${where}.threshold`, issues),
    }
  })

  const seen = new Set(settings.map((setting) => setting.sport))
  if (seen.size !== settings.length) issues.push(t('profile.sports darf jede Sportart nur einmal enthalten'))
  return settings
}

const validateProfile = (raw: unknown, issues: string[]): AthleteProfile => {
  const profile = (raw ?? {}) as Record<string, unknown>
  const sports = validateSports(normaliseSports(profile), issues)
  if (!positive(profile['weightKg'])) issues.push('profile.weightKg muss > 0 sein')
  const sessions = normaliseWeeklySessions(profile['weeklySessions'])
  if (!positive(sessions['min'])) issues.push('profile.weeklySessions.min muss > 0 sein')
  if (!positive(sessions['max'])) issues.push('profile.weeklySessions.max muss > 0 sein')
  if (positive(sessions['min']) && positive(sessions['max']) && Number(sessions['min']) > Number(sessions['max'])) {
    issues.push(t('profile.weeklySessions.min darf nicht über max liegen'))
  }
  const sessionMinutes = normaliseSessionMinutes(profile)
  for (const [tier, value] of Object.entries(sessionMinutes)) {
    if (!positive(value)) issues.push(`profile.sessionMinutes.${tier} muss > 0 sein`)
  }

  const weeklyHours = profile['weeklyHours']
  if (weeklyHours !== undefined && weeklyHours !== null && !positive(weeklyHours)) {
    issues.push('profile.weeklyHours muss > 0 sein')
  }

  const equipment = profile['equipment']
  const validEquipment: Equipment =
    equipment === 'gym' || equipment === 'dumbbells' || equipment === 'bodyweight'
      ? equipment
      : // Assume the least equipment rather than prescribing what cannot be done.
        'dumbbells'

  return {
    sports,
    equipment: validEquipment,
    weightKg: Number(profile['weightKg']),
    maxHr: positive(profile['maxHr']) ? Number(profile['maxHr']) : null,
    lthr: positive(profile['lthr']) ? Number(profile['lthr']) : null,
    weeklySessions: { min: Number(sessions['min']), max: Number(sessions['max']) },
    sessionMinutes,
    ...(positive(weeklyHours) ? { weeklyHours } : {}),
  }
}

/**
 * Race goals were once saved without a distance and read as 10 km everywhere.
 * Only running goals could be saved then, so those keep meaning what the athlete
 * was shown; every new race goal has to say how far.
 */
const LEGACY_RACE_DISTANCE_KM = 10

const legacyDistance = (goal: Record<string, unknown>): Record<string, unknown> =>
  goal['kind'] === 'raceTime' && goal['sport'] === 'Run' && goal['distanceKm'] === undefined
    ? { ...goal, distanceKm: LEGACY_RACE_DISTANCE_KM }
    : goal

const outcomeOf = (raw: unknown): Goal['outcome'] | null => {
  const outcome = (raw ?? {}) as Record<string, unknown>
  const date = outcome['date']
  return isIsoDate(date) && positive(outcome['value']) ? { date, value: outcome['value'] } : null
}

const formerBestOf = (raw: unknown): Goal['formerBest'] | null => {
  const best = (raw ?? {}) as Record<string, unknown>
  const year = best['year']
  const plausible = typeof year === 'number' && Number.isInteger(year) && year >= 1950 && year <= 2100
  return positive(best['value']) && plausible ? { value: best['value'], year } : null
}

const validateGoal = (raw: unknown, index: number, issues: string[]): Goal => {
  const goal = legacyDistance((raw ?? {}) as Record<string, unknown>)
  const where = `goals[${index}]`
  if (!isSport(goal['sport'])) issues.push(t`${where}.sport muss Ride, Run oder Swim sein`)
  if (goal['kind'] !== 'ftp' && goal['kind'] !== 'raceTime') issues.push(t`${where}.kind muss ftp oder raceTime sein`)
  if (goal['kind'] === 'ftp' && goal['sport'] !== 'Ride') issues.push(t`${where}: ein FTP-Ziel gibt es nur fürs Rad`)
  if (goal['kind'] === 'raceTime' && !positive(goal['distanceKm'])) {
    issues.push(`${where}.distanceKm muss > 0 sein`)
  }
  if (!positive(goal['targetValue'])) issues.push(`${where}.targetValue muss > 0 sein`)
  if (!positive(goal['currentValue'])) issues.push(`${where}.currentValue muss > 0 sein`)
  if (goal['targetDate'] !== undefined && !isIsoDate(goal['targetDate'])) {
    issues.push(`${where}.targetDate muss YYYY-MM-DD sein`)
  }
  const formerBest = goal['formerBest'] === undefined ? null : formerBestOf(goal['formerBest'])
  if (goal['formerBest'] !== undefined && formerBest === null) {
    issues.push(`${where}.formerBest braucht einen Wert > 0 und ein Jahr`)
  }
  const outcome = goal['outcome'] === undefined ? null : outcomeOf(goal['outcome'])
  if (goal['outcome'] !== undefined && outcome === null) {
    issues.push(`${where}.outcome braucht ein Datum und einen Wert > 0`)
  }

  return {
    id: String(goal['id'] ?? `goal-${index}`),
    sport: goal['sport'] as Goal['sport'],
    kind: goal['kind'] as Goal['kind'],
    label: String(goal['label'] ?? t('Ziel')),
    targetValue: Number(goal['targetValue']),
    currentValue: Number(goal['currentValue']),
    ...(positive(goal['distanceKm']) ? { distanceKm: Number(goal['distanceKm']) } : {}),
    ...(isIsoDate(goal['targetDate']) ? { targetDate: goal['targetDate'] } : {}),
    priority: goal['priority'] === 'B' ? 'B' : 'A',
    ...(formerBest ? { formerBest } : {}),
    ...(outcome ? { outcome } : {}),
    // Only a race has a race day; anything else is a stale field, dropped rather than refused.
    ...(goal['taper'] === false ? { taper: false } : {}),
    ...(goal['kind'] === 'raceTime' && positive(goal['raceDayTargetSec'])
      ? { raceDayTargetSec: Math.round(Number(goal['raceDayTargetSec'])) }
      : {}),
  }
}

/** Dates only, deduplicated, newest last, and bounded so KV never grows unchecked. */
const MAX_STRENGTH_LOG = 400

const validateStrengthLog = (raw: unknown): readonly string[] => {
  const entries = Array.isArray(raw) ? raw : []
  return [...new Set(entries.filter(isIsoDate))].sort().slice(-MAX_STRENGTH_LOG)
}

const MAX_BREAKS = 60

/** A malformed entry is dropped rather than rejected: a break is not worth a 400. */
const validateBreaks = (raw: unknown): readonly TrainingBreak[] => {
  const entries = Array.isArray(raw) ? raw : []
  return entries
    .map((entry) => (entry ?? {}) as Record<string, unknown>)
    .filter(
      (entry) =>
        typeof entry['id'] === 'string' &&
        ALL_BREAK_KINDS.includes(entry['kind'] as TrainingBreak['kind']) &&
        isIsoDate(entry['from']) &&
        isIsoDate(entry['until']) &&
        String(entry['until']) >= String(entry['from']),
    )
    .map((entry) => ({
      id: String(entry['id']),
      kind: entry['kind'] as TrainingBreak['kind'],
      from: String(entry['from']),
      until: String(entry['until']),
    }))
    .sort((left, right) => left.from.localeCompare(right.from))
    .slice(-MAX_BREAKS)
}

/** Written by the server as the plan is opened; a broken entry is simply forgotten. */
const validateProposals = (raw: unknown): readonly DayProposal[] => {
  const entries = Array.isArray(raw) ? raw : []
  return entries
    .map((entry) => (entry ?? {}) as Record<string, unknown>)
    .filter(
      (entry) =>
        isIsoDate(entry['date']) &&
        (entry['recommended'] === null || typeof entry['recommended'] === 'string') &&
        Array.isArray(entry['templateIds']),
    )
    .map((entry) => ({
      date: String(entry['date']),
      recommended: entry['recommended'] === null ? null : String(entry['recommended']),
      templateIds: (entry['templateIds'] as unknown[]).filter(
        (id): id is string => typeof id === 'string',
      ),
    }))
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(-MAX_PROPOSAL_DAYS)
}

/** Half a year of rides without power is far more than a sensor ever fails; older ones go first. */
export const MAX_RIDE_ESTIMATES = 60
const VERDICTS: readonly EstimatedBlock['verdict'][] = ['found', 'unclear', 'missing']

const validateEstimatedBlock = (raw: unknown): EstimatedBlock | null => {
  const block = (raw ?? {}) as Record<string, unknown>
  const numbers = ['startSecond', 'seconds', 'workWatts', 'restWatts', 'targetWatts'] as const
  if (!numbers.every((key) => finite(block[key]) && Number(block[key]) >= 0)) return null
  const verdict = VERDICTS.find((entry) => entry === block['verdict'])
  if (!verdict) return null
  return {
    startSecond: Number(block['startSecond']),
    seconds: Number(block['seconds']),
    verdict,
    workWatts: Number(block['workWatts']),
    restWatts: Number(block['restWatts']),
    targetWatts: Number(block['targetWatts']),
  }
}

const validateRideEstimate = (raw: unknown): RideEstimate | null => {
  const estimate = (raw ?? {}) as Record<string, unknown>
  const numbers = ['version', 'load', 'intensity', 'weightedWatts', 'averageWatts'] as const
  if (!numbers.every((key) => finite(estimate[key]) && Number(estimate[key]) >= 0)) return null
  const zones = (estimate['zoneSeconds'] ?? {}) as Record<string, unknown>
  const blocks = Array.isArray(estimate['blocks']) ? estimate['blocks'].map(validateEstimatedBlock) : []
  if (blocks.some((block) => block === null)) return null
  return {
    version: Number(estimate['version']),
    load: Number(estimate['load']),
    intensity: Number(estimate['intensity']),
    weightedWatts: Number(estimate['weightedWatts']),
    averageWatts: Number(estimate['averageWatts']),
    zoneSeconds: Object.fromEntries(
      Object.entries(zones).filter(
        (entry): entry is [string, number] => /^(Z[1-7]|SS)$/.test(entry[0]) && finite(entry[1]) && entry[1] >= 0,
      ),
    ),
    blocks: blocks.filter((block): block is EstimatedBlock => block !== null),
  }
}

/** Only levels a family has; anything else falls back to what the intervals earned. */
export const validateLevelChoices = (raw: unknown): Readonly<Record<string, number>> =>
  raw !== null && typeof raw === 'object' && !Array.isArray(raw)
    ? Object.fromEntries(
        Object.entries(raw as Record<string, unknown>).flatMap(([family, level]) =>
          typeof level === 'number' && chosenLevel(family, { [family]: level }) !== null ? [[family, level]] : [],
        ),
      )
    : {}

const validateRideEstimates = (raw: unknown): readonly StoredRideEstimate[] =>
  (Array.isArray(raw) ? raw : [])
    .map((entry) => (entry ?? {}) as Record<string, unknown>)
    .filter(
      (entry) =>
        typeof entry['activityId'] === 'string' &&
        entry['activityId'].length > 0 &&
        isIsoDate(entry['date']) &&
        finite(entry['version']) &&
        (entry['templateId'] === null || typeof entry['templateId'] === 'string'),
    )
    .map((entry) => ({
      activityId: String(entry['activityId']),
      date: String(entry['date']),
      templateId: entry['templateId'] === null ? null : String(entry['templateId']),
      version: Number(entry['version']),
      estimate: entry['estimate'] === null ? null : validateRideEstimate(entry['estimate']),
    }))
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(-MAX_RIDE_ESTIMATES)

/** A round is six races; a season holds four rounds. Past races are kept for a while, then dropped. */
export const MAX_ZRL_RACES = 40
export const MAX_ZRL_LAPS = 20

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

const validateRoute = (raw: unknown): ZwiftRoute | null => {
  const route = (raw ?? {}) as Record<string, unknown>
  const numbers = ['id', 'distanceKm', 'elevationM', 'leadInKm', 'leadInElevationM'] as const
  if (!numbers.every((key) => finite(route[key]) && Number(route[key]) >= 0)) return null
  if (typeof route['name'] !== 'string' || typeof route['world'] !== 'string') return null
  if (Number(route['distanceKm']) <= 0) return null
  return {
    id: Number(route['id']),
    name: route['name'],
    world: route['world'],
    distanceKm: Number(route['distanceKm']),
    elevationM: Number(route['elevationM']),
    leadInKm: Number(route['leadInKm']),
    leadInElevationM: Number(route['leadInElevationM']),
  }
}

/** One race per date, newest entry winning; a broken entry is dropped, not rejected. */
export const validateZrlRaces = (raw: unknown): readonly EnteredZrlRace[] => {
  const entries = Array.isArray(raw) ? raw : []
  const valid = entries
    .map((entry) => (entry ?? {}) as Record<string, unknown>)
    .filter(
      (entry) =>
        isIsoDate(entry['date']) &&
        ZRL_FORMATS.includes(entry['format'] as ZrlFormat) &&
        Number.isInteger(entry['laps']) &&
        Number(entry['laps']) >= 1 &&
        Number(entry['laps']) <= MAX_ZRL_LAPS,
    )
    .map((entry) => ({
      date: String(entry['date']),
      format: entry['format'] as ZrlFormat,
      route: entry['route'] == null ? null : validateRoute(entry['route']),
      laps: Number(entry['laps']),
    }))
  const byDate = new Map(valid.map((race) => [race.date, race]))
  return [...byDate.values()]
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(-MAX_ZRL_RACES)
}

/**
 * Stored before the switch existed, a config with races entered was planning
 * around them, so it keeps doing that; one without never raced in the app.
 */
const validateZrlSettings = (raw: unknown, races: readonly ZrlRace[]): ZrlSettings => {
  const entry = (raw ?? {}) as Record<string, unknown>
  return {
    enabled: typeof entry['enabled'] === 'boolean' ? entry['enabled'] : races.length > 0,
    taper: typeof entry['taper'] === 'boolean' ? entry['taper'] : true,
  }
}

export const ALL_DESTINATIONS: readonly WorkoutDestination[] = [
  'garmin',
  'wahoo',
  'zwift',
  'coros',
  'suunto',
]

/** A sport without an entry keeps whatever intervals.icu is set to; an empty list means nowhere. */
const validateDestinations = (raw: unknown): CoachConfig['destinations'] => {
  const input = (raw ?? {}) as Record<string, unknown>
  return Object.fromEntries(
    ALL_SPORTS.filter((sport) => Array.isArray(input[sport])).map((sport) => [
      sport,
      (input[sport] as unknown[]).filter((entry): entry is WorkoutDestination =>
        ALL_DESTINATIONS.includes(entry as WorkoutDestination),
      ),
    ]),
  )
}

/**
 * An FTP goal starts from the FTP the profile has now: however the FTP changed —
 * a test adopted, a sync from intervals.icu, a hand edit — the goal follows,
 * instead of holding the value it was set up with.
 */
const inStepWithFtp = (goals: readonly Goal[], profile: AthleteProfile): readonly Goal[] => {
  const ftp = ftpOf(profile)
  return ftp === null
    ? goals
    : goals.map((goal) => (goal.kind === 'ftp' && goal.currentValue !== ftp ? { ...goal, currentValue: ftp } : goal))
}

export const validateConfig = (raw: unknown): CoachConfig => {
  const issues: string[] = []
  const input = (raw ?? {}) as Record<string, unknown>
  // No goal is a goal too: staying fit runs the open-ended base and build blocks.
  const goalsInput = Array.isArray(input['goals']) ? input['goals'] : []

  const profile = validateProfile(input['profile'], issues)
  const config: CoachConfig = {
    profile,
    goals: inStepWithFtp(
      goalsInput.map((goal, index) => validateGoal(goal, index, issues)),
      profile,
    ),
    strengthLog: validateStrengthLog(input['strengthLog']),
    breaks: validateBreaks(input['breaks']),
    proposals: validateProposals(input['proposals']),
    zrlRaces: validateZrlRaces(input['zrlRaces']),
    zrl: validateZrlSettings(input['zrl'], validateZrlRaces(input['zrlRaces'])),
    destinations: validateDestinations(input['destinations']),
    planStart: isIsoDate(input['planStart']) ? input['planStart'] : todayIso(),
    // Only once there is one, so a config without rides to estimate reads back as it was written.
    ...(Array.isArray(input['rideEstimates']) ? { rideEstimates: validateRideEstimates(input['rideEstimates']) } : {}),
    // Likewise only once a level was chosen.
    ...(input['levelChoices'] !== undefined && Object.keys(validateLevelChoices(input['levelChoices'])).length > 0
      ? { levelChoices: validateLevelChoices(input['levelChoices']) }
      : {}),
  }

  if (issues.length > 0) throw new ValidationError(issues)
  return config
}

/** Raised when a user is authenticated but has not completed onboarding yet. */
export class MissingConfigError extends Error {
  constructor() {
    super(t('Onboarding noch nicht abgeschlossen'))
    this.name = 'MissingConfigError'
  }
}

/** Persistence for the athlete configuration — file backed locally, KV in production. */
export type ConfigStore = {
  readonly load: () => Promise<CoachConfig>
  readonly save: (config: CoachConfig) => Promise<CoachConfig>
}

