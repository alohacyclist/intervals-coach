import type { BlockReading, DashboardRide, DashboardSummary, SteadyAnalysis, SteadyStatus } from '../../coach/dashboard.ts'
import type { SteadyBlock, SteadyFinding, SteadyRule, SteadyThresholds } from '../../coach/steady-block.ts'

/** German decimals with a fixed number of digits: 1,45. */
export const num = (value: number, digits = 0): string =>
  value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits })

/** A signed share as percent: +5,5 %. */
export const pct = (share: number): string => `${share >= 0 ? '+' : '−'}${num(Math.abs(share) * 100, 1)} %`

const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

/** "Do 12.11." from an ISO day. */
export const shortDate = (date: string): string => {
  const day = new Date(`${date}T00:00:00Z`)
  return `${WEEKDAYS[day.getUTCDay()]} ${date.slice(8, 10)}.${date.slice(5, 7)}.`
}

export const clock = (minute: number): string =>
  `${String(Math.floor(minute / 60)).padStart(1, '0')}:${String(minute % 60).padStart(2, '0')}`

export const RULE_NAMES: Readonly<Record<SteadyRule, string>> = {
  hrDrift: 'Puls-Drift',
  elevatedHr: 'Puls über Basis',
}

export const where = (indoor: boolean): string => (indoor ? 'Indoor' : 'Draußen')

/** HR per watt of the second block half against the first. */
export const driftOf = (block: SteadyBlock): number => block.secondHalfHrPerW / block.firstHalfHrPerW - 1

/** What a ride's status reads as in the table; a finding outranks every status. */
export const statusLabel = (status: SteadyStatus | undefined, warned: boolean): string => {
  if (warned) return 'Warnung'
  switch (status) {
    case 'checked':
      return 'Ruhig'
    case 'noBaseline':
      return 'Ohne Basis'
    case 'noBlock':
      return 'Kein Block'
    case 'pending':
      return 'Lädt'
    case 'unreadable':
      return 'Nicht lesbar'
    default:
      return 'Ausgelassen'
  }
}

export type Tone = 'warn' | 'calm' | 'muted'

export type FindingItem = {
  readonly rideId: string
  readonly code: string
  readonly date: string
  readonly title: string
  readonly line: string
  readonly tone: Tone
}

const findingTitle = (findings: readonly SteadyFinding[]): string =>
  findings.map((f) => (f.rule === 'hrDrift' ? 'Puls stieg im Block' : 'Puls über deiner Basis')).join(' · ')

const findingLine = (f: SteadyFinding): string =>
  f.rule === 'hrDrift'
    ? `${pct(f.deviation)} zweite Blockhälfte`
    : `${pct(f.deviation)} über ${f.referenceRides} vergleichbare Fahrten`

/** The findings of one ride, grouped: a ride may trip both rules at once. */
export const byRide = (findings: readonly SteadyFinding[]): ReadonlyMap<string, readonly SteadyFinding[]> =>
  findings.reduce(
    (map, f) => new Map([...map, [f.activityId, [...(map.get(f.activityId) ?? []), f]]]),
    new Map<string, readonly SteadyFinding[]>(),
  )

const SHOWN_DISMISSED = 2

/**
 * The list on the right: every ride with a finding, then the newest rides the
 * rules skipped for want of a steady block, so the athlete sees why an interval
 * day stays quiet. Without findings the newest calm ride stands in.
 */
export const findingItems = (summary: DashboardSummary, analysis: SteadyAnalysis): readonly FindingItem[] => {
  const rideOf = new Map(summary.rides.map((r) => [r.id, r]))
  const warned = [...byRide(analysis.findings).entries()].flatMap(([rideId, findings], i): FindingItem[] => {
    const ride = rideOf.get(rideId)
    if (!ride) return []
    return [
      {
        rideId,
        code: `Warnung ${String(i + 1).padStart(2, '0')} · ${findings.map((f) => RULE_NAMES[f.rule]).join(' + ')}`,
        date: shortDate(ride.date),
        title: findingTitle(findings),
        line: findings.map(findingLine).join(' · '),
        tone: 'warn',
      },
    ]
  })
  const withStatus = (status: SteadyStatus) => summary.rides.filter((r) => analysis.status[r.id] === status)
  const dismissed = withStatus('noBlock')
    .slice(0, SHOWN_DISMISSED)
    .map(
      (ride): FindingItem => ({
        rideId: ride.id,
        code: 'Prüfung · verworfen',
        date: shortDate(ride.date),
        title: 'Kein ruhiger Block, Regeln greifen nicht',
        line: ride.variabilityIndex === null ? 'wechselnde Leistung' : `VI ${num(ride.variabilityIndex, 2)} · wechselnde Leistung`,
        tone: 'muted',
      }),
    )
  const calmRide = summary.rides.find((r) => analysis.status[r.id] === 'checked' || analysis.status[r.id] === 'noBaseline')
  const calm: FindingItem[] =
    warned.length > 0 || !calmRide
      ? []
      : [
          {
            rideId: calmRide.id,
            code: 'Prüfung · ruhig',
            date: shortDate(calmRide.date),
            title: 'Puls pro Watt stabil',
            line: analysis.status[calmRide.id] === 'checked' ? 'beide Regeln geprüft, kein Treffer' : 'Drift geprüft, Basis fehlt noch',
            tone: 'calm',
          },
        ]
  return [...warned, ...calm, ...dismissed]
}

/** One plain sentence on why the selected ride got its verdict. */
export const verdictSentence = (
  status: SteadyStatus | undefined,
  findings: readonly SteadyFinding[],
  block: SteadyBlock | null,
  t: SteadyThresholds,
): string => {
  const drift = findings.find((f) => f.rule === 'hrDrift')
  const elevated = findings.find((f) => f.rule === 'elevatedHr')
  if (drift && elevated)
    return `Doppelt auffällig: Der Puls pro Watt lag schon zu Beginn ${pct(elevated.deviation)} über deiner Basis und stieg im Block weiter um ${pct(drift.deviation)}.`
  if (drift)
    return `Bei gleicher Leistung stieg der Puls pro Watt in der zweiten Blockhälfte um ${pct(drift.deviation)}, das Aufwärmen ist ausgelassen. Die Linie bei ${num(t.hrDrift * 100)} % ist eine Konvention aus der Trainingspraxis, kein geprüfter Grenzwert.`
  if (elevated)
    return `Schon die erste Blockhälfte lag ${pct(elevated.deviation)} über dem Mittel von ${elevated.referenceRides} vergleichbaren Fahrten der letzten ${t.baselineDays} Tage (gleiche Umgebung, Leistung ±${num(t.comparablePowerBand * 100)} %). Das spricht für einen anderen Tag, nicht für eine ermüdende Fahrt.`
  switch (status) {
    case 'checked':
      return `Beide Regeln geprüft, kein Treffer: Drift ${block ? pct(driftOf(block)) : '–'}, und der Puls pro Watt liegt im Rahmen deiner vergleichbaren Fahrten.`
    case 'noBaseline':
      return `Drift geprüft: ${block ? pct(driftOf(block)) : '–'}. Für den Vergleich mit früheren Fahrten fehlen noch ${t.baselineMinRides} vergleichbare Fahrten in derselben Umgebung.`
    case 'noBlock':
      return `Nach dem Aufwärmen gibt es keine ${num(t.minDurationS / 60)} Minuten mit gleichmäßiger Leistung. Bei wechselnder Last schwankt der Puls pro Watt mit der Last, nicht mit dem Körper: keine Aussage.`
    case 'unreadable':
      return 'Die Messreihe dieser Fahrt ließ sich nicht lesen. Die Regeln haben sie ausgelassen.'
    case 'pending':
      return 'Die Messreihe wird noch gelesen.'
    default:
      return `Kürzer als ${num((t.warmupS + t.minDurationS) / 60)} Minuten oder ohne Leistung und Puls: zu wenig für einen ruhigen Block.`
  }
}

export type RideRow = {
  readonly ride: DashboardRide
  readonly date: string
  readonly where: string
  readonly np: string
  readonly vi: string
  readonly ef: string
  readonly steady: string
  readonly status: string
  readonly tone: Tone
}

/** The ride table: block length and drift come from the blocks read so far. */
export const rideRows = (
  summary: DashboardSummary,
  analysis: SteadyAnalysis,
  readings: ReadonlyMap<string, BlockReading>,
): readonly RideRow[] => {
  const warned = new Set(analysis.findings.map((f) => f.activityId))
  return summary.rides.map((ride) => {
    const block = readings.get(ride.id)?.block ?? null
    const isWarned = warned.has(ride.id)
    const status = analysis.status[ride.id]
    return {
      ride,
      date: shortDate(ride.date),
      where: where(ride.indoor),
      np: ride.normalizedWatts === null ? '–' : num(ride.normalizedWatts),
      vi: ride.variabilityIndex === null ? '–' : num(ride.variabilityIndex, 2),
      ef: ride.efficiencyFactor === null ? '–' : num(ride.efficiencyFactor, 2),
      steady: block ? `${num(block.durationS / 60)} min · ${pct(driftOf(block))}` : '–',
      status: statusLabel(status, isWarned),
      tone: isWarned ? 'warn' : status === 'checked' ? 'calm' : 'muted',
    }
  })
}

const COVERAGE_TEXT: Readonly<Record<SteadyStatus, string>> = {
  checked: 'voll geprüft',
  noBaseline: 'ohne Basis',
  noBlock: 'ohne Block',
  skipped: 'zu kurz',
  pending: 'lädt',
  unreadable: 'nicht lesbar',
}

export const COVERAGE_ORDER: readonly SteadyStatus[] = ['checked', 'noBaseline', 'noBlock', 'skipped', 'pending', 'unreadable']

/** "12 voll geprüft · 4 ohne Block": only the statuses that occur. */
export const coverageLine = (coverage: Readonly<Record<SteadyStatus, number>>): string =>
  COVERAGE_ORDER.filter((s) => coverage[s] > 0)
    .map((s) => `${coverage[s]} ${COVERAGE_TEXT[s]}`)
    .join(' · ')

export const coverageLabel = (status: SteadyStatus): string => COVERAGE_TEXT[status]

export const DISCLAIMER =
  'Hinweis, keine Diagnose. Hitze, Trinken, Schlaf und Koffein misst niemand. Indoor und draußen werden nie miteinander verglichen.'

/** Per shown week: does a ride of that week carry a finding. */
export const warnedWeeks = (summary: DashboardSummary, findings: readonly SteadyFinding[]): readonly boolean[] => {
  const dateOf = new Map(summary.rides.map((r) => [r.id, r.date]))
  const days = findings.flatMap((f) => {
    const date = dateOf.get(f.activityId)
    return date ? [date] : []
  })
  return summary.weeks.map((w, i) => {
    const next = summary.weeks[i + 1]?.weekStart ?? '9999-12-31'
    return days.some((d) => d >= w.weekStart && d < next)
  })
}
