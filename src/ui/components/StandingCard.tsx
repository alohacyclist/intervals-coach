import { useState } from 'react'
import type { ExpectedFtp, Goal, GoalOption, SportStanding, StandingVerdict } from '../../coach/types.ts'
import { SPORT_LABELS } from '../../coach/types.ts'
import { addDays, diffDays, formatClock } from '../../coach/dates.ts'
import { formatDistance } from '../../coach/format.ts'
import { t } from '../../coach/lang.ts'
import { bandText, hasTrainingSince, proofText, sinceText } from '../expected-ftp-text.ts'
import { SportIcon } from './SportIcon.tsx'
import { GoalAdjust } from './GoalAdjust.tsx'

/**
 * What the athlete could do today if it counted, per sport: the number first,
 * then how it has moved and where the line through the last weeks meets the
 * goal. Estimates from training, said as such on the card.
 */

const dayMonth = (date: string): string => `${date.slice(8, 10)}.${date.slice(5, 7)}.`
const fullDate = (date: string): string => `${dayMonth(date)}${date.slice(0, 4)}`

const valueText = (standing: SportStanding, value: number): string =>
  standing.measure === 'ftp' ? `${Math.round(value)} W` : formatClock(value)

/** Watts up is better; seconds down is better, and both read as a signed change. */
const changeText = (standing: SportStanding): string | null => {
  if (standing.change === null) return null
  if (standing.measure === 'ftp') {
    const watts = Math.round(standing.change)
    return t`${watts > 0 ? '+' : watts < 0 ? '−' : '±'}${Math.abs(watts)} W in 4 Wochen`
  }
  // A plus on a race time means slower, which a sign alone does not say.
  const seconds = Math.round(standing.change)
  if (seconds === 0) return t('Gleich wie vor 4 Wochen')
  return seconds < 0
    ? t`${formatClock(-seconds)} schneller als vor 4 Wochen`
    : t`${formatClock(seconds)} langsamer als vor 4 Wochen`
}

const VERDICT_MARK: Readonly<Record<StandingVerdict, string>> = {
  reached: '✓',
  'in-reach': '↑',
  'on-track': '↗',
  late: '!',
  stalled: '→',
}

/** Without readings enough for a line there is no trend to speak of — typical progress stands in, said as such. */
const typicalText = (standing: SportStanding): string | null => {
  switch (standing.verdict) {
    case 'on-track':
      return standing.reachBy ? t`Noch kein Trend messbar. Mit typischem Fortschritt ungefähr am ${fullDate(standing.reachBy)}` : null
    case 'late':
      return standing.reachBy
        ? t`Noch kein Trend messbar. Mit typischem Fortschritt erst ungefähr am ${fullDate(standing.reachBy)}`
        : null
    case 'stalled':
      return t('Noch kein Trend messbar. Mit typischem Fortschritt nicht in den nächsten zwei Jahren')
    default:
      return null
  }
}

const verdictText = (standing: SportStanding): string | null => {
  if (standing.verdict === 'reached') return t('Ziel erreicht')
  if (standing.verdict === 'in-reach') return t('Nach deinem Training in Reichweite: ein Test zeigt, ob das Ziel schon steht')
  if (standing.basis === 'typical') return typicalText(standing)
  switch (standing.verdict) {
    case 'on-track':
      return standing.reachBy ? t`Bei diesem Trend ungefähr am ${fullDate(standing.reachBy)}` : null
    case 'late':
      return standing.reachBy ? t`Bei diesem Trend erst ungefähr am ${fullDate(standing.reachBy)}` : null
    case 'stalled':
      return t('Der Trend der letzten acht Wochen zeigt nicht zum Ziel')
    default:
      return null
  }
}

/** A race over the distance shown is the number itself; any other distance is worked out from it. */
const sameDistance = (standing: SportStanding): boolean =>
  standing.race !== null && Math.abs(standing.race.distanceKm - (standing.distanceKm ?? 0)) < 0.05

const sourceText = (standing: SportStanding): string => {
  if (standing.source === 'eftp') return t('Geschätzte FTP (eFTP) von intervals.icu')
  if (standing.source === 'runs') return t('Aus Tempo und Puls deiner Läufe der letzten sechs Wochen')
  if (standing.source === 'race' && standing.race) {
    const race = standing.race
    const result = `${formatDistance(standing.sport, race.distanceKm)} in ${formatClock(race.seconds)}`
    return sameDistance(standing)
      ? t`Gemessen in deinem Rennen am ${fullDate(race.date)}`
      : t`Umgerechnet aus deinem Rennen am ${fullDate(race.date)} (${result})`
  }
  return standing.measure === 'ftp'
    ? t('Deine eingetragene FTP — für eine Schätzung fehlt die eFTP')
    : t('Aus deiner eingetragenen Schwellenpace — für eine Schätzung fehlen Läufe mit Puls')
}

/** What a test would likely show, where the training since the last proof has something to say about it. */
const expectedOf = (standing: SportStanding): ExpectedFtp | null =>
  standing.expected !== null && hasTrainingSince(standing.expected) ? standing.expected : null

/**
 * The estimate only knows what was attempted; this is what the training since
 * suggests a test would show. Its own line, so the two numbers are not confused.
 */
const Expected = ({ expected }: { readonly expected: ExpectedFtp }) => (
  <div className="standing__expected">
    <p className="standing__expected-value readout">
      <span className="standing__expected-label">{t('Im Test zu erwarten')}</span>
      <strong>≈ {expected.value} W</strong>
      <span className="standing__expected-band">{bandText(expected)}</span>
    </p>
    <p className="standing__expected-why">
      {[
        proofText(expected),
        sinceText(expected),
        t`Im Test wären das rund ${expected.testWatts} W über die 20 Minuten.`,
      ]
        .filter(Boolean)
        .join(' ')}
    </p>
  </div>
)

type Point = { readonly date: string; readonly value: number }

/**
 * The series, and the line on from today to where the trend meets the goal —
 * cut at half the span ahead, so the weeks behind keep most of the width. On
 * the bike the trend follows what the training suggests, drawn dashed above
 * what was shown, and the line ahead starts from there.
 */
const Trend = ({ standing }: { readonly standing: SportStanding }) => {
  const [hover, setHover] = useState<Point | null>(null)
  const { series, goal } = standing
  const first = series[0]
  const last = series.at(-1)
  if (!first || !last || series.length < 2) return null

  const today = last.date
  const behind = diffDays(first.date, today)
  // Only a trend that reaches the goal earns room ahead; otherwise there is nothing to draw there.
  const ahead =
    goal === null || standing.reachBy === null
      ? 0
      : Math.max(0, Math.min(Math.round(behind / 2), diffDays(today, standing.reachBy)))
  const end = addDays(today, ahead)
  const total = behind + ahead

  // What a test would likely have shown, over the same weeks; a single point is no line.
  const suggested = standing.expectedSeries.filter((point) => point.date >= first.date)
  const expected = suggested.length >= 2 ? suggested : []
  const from: Point = { date: today, value: standing.trendFrom }
  // Only where it stands apart from what was shown: two dots on one spot say nothing.
  const apart = expected.length > 0 && Math.abs(from.value - last.value) >= 1

  // The projection runs from today towards the goal, reaching it at `reachBy` — or cut where the chart ends.
  const projection: readonly Point[] =
    goal !== null && standing.reachBy !== null && ahead > 0
      ? [
          from,
          {
            date: end,
            value:
              from.value +
              (goal.value - from.value) * Math.min(1, ahead / Math.max(1, diffDays(today, standing.reachBy))),
          },
        ]
      : []

  const values = [...series, ...expected, ...projection].map((point) => point.value).concat(goal ? [goal.value] : [])
  const low = Math.min(...values)
  const high = Math.max(...values)
  const pad = Math.max((high - low) * 0.12, standing.measure === 'ftp' ? 3 : 15)
  const [bottom, top] = [low - pad, high + pad]
  // Faster is better: a run's chart puts the shorter time higher, so up means better in both.
  const better = standing.measure === 'ftp' ? 1 : -1
  const yOf = (value: number) => {
    const share = (value - bottom) / (top - bottom)
    return Math.round((better === 1 ? 1 - share : share) * 1000) / 10
  }
  const xOf = (date: string) => Math.round((diffDays(first.date, date) / total) * 10000) / 10
  const line = (points: readonly Point[]) => points.map((point) => `${xOf(point.date)},${yOf(point.value)}`).join(' ')

  const expectedAt = (date: string): number | undefined => expected.find((point) => point.date === date)?.value

  const pick = (fraction: number) => {
    const date = addDays(first.date, Math.round(fraction * total))
    const nearest = series.reduce((best, point) =>
      Math.abs(diffDays(point.date, date)) < Math.abs(diffDays(best.date, date)) ? point : best,
    )
    setHover(nearest)
  }

  return (
    <>
      <div
        className="plot standing__plot"
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect()
          pick(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)))
        }}
        onPointerLeave={() => setHover(null)}
      >
        {goal && (
          <span className="plot__tick readout standing__goal-tick" style={{ top: `${yOf(goal.value)}%` }}>
            {t('Ziel')}
          </span>
        )}
        <svg
          className="plot__svg"
          viewBox="0 0 1000 100"
          preserveAspectRatio="none"
          role="img"
          aria-label={t`${SPORT_LABELS[standing.sport]}: von ${valueText(standing, first.value)} am ${dayMonth(first.date)} auf ${valueText(standing, last.value)} heute.`}
        >
          {goal && (
            <line
              x1="0"
              y1={yOf(goal.value)}
              x2="1000"
              y2={yOf(goal.value)}
              stroke="var(--faint)"
              strokeWidth="1"
              strokeDasharray="6 5"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {ahead > 0 && (
            <line
              x1={xOf(today)}
              y1="0"
              x2={xOf(today)}
              y2="100"
              stroke="var(--rule-soft)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {projection.length > 0 && (
            <polyline
              points={line(projection)}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2"
              strokeDasharray="2 5"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {expected.length > 0 && (
            <polyline
              points={line(expected)}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="1.5"
              strokeDasharray="5 4"
              strokeLinejoin="round"
              opacity="0.7"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <polyline
            points={line(series)}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {hover && (
            <line
              x1={xOf(hover.date)}
              y1="0"
              x2={xOf(hover.date)}
              y2="100"
              stroke="var(--faint)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {/* Markers stay round however the plot is stretched, so they are HTML, not SVG. */}
        <i className="standing__dot" style={{ left: `${xOf(last.date) / 10}%`, top: `${yOf(last.value)}%` }} />
        {/* Above the line where the training suggests more than was shown: the gap a test would close. */}
        {apart && (
          <i
            className="standing__dot standing__dot--expected"
            style={{ left: `${xOf(from.date) / 10}%`, top: `${yOf(from.value)}%` }}
          />
        )}
        {hover && (
          <>
            <i
              className="standing__dot standing__dot--hover"
              style={{ left: `${xOf(hover.date) / 10}%`, top: `${yOf(hover.value)}%` }}
            />
            <span
              className="standing__tip readout"
              style={{
                left: `${Math.min(expectedAt(hover.date) === undefined ? 80 : 40, Math.max(0, xOf(hover.date) / 10 - 10))}%`,
              }}
            >
              <span>{dayMonth(hover.date)}</span>
              <span>{valueText(standing, hover.value)}</span>
              {expectedAt(hover.date) !== undefined && (
                <span>{t`erwartet ${valueText(standing, expectedAt(hover.date)!)}`}</span>
              )}
            </span>
          </>
        )}
      </div>
      <div className="chart__axis readout standing__axis">
        <span>{dayMonth(first.date)}</span>
        <span>{t('heute')}</span>
        {ahead > 0 && <span>{dayMonth(end)}</span>}
      </div>
      {expected.length > 0 && (
        <p className="standing__legend readout">
          <span>
            <i className="standing__key" /> {t('gezeigt (eFTP)')}
          </span>
          <span>
            <i className="standing__key standing__key--expected" /> {t('erwartet, daran hängt der Trend')}
          </span>
        </p>
      )}
    </>
  )
}

type PanelProps = {
  readonly standing: SportStanding
  /** The goal shown, with its ways out where it will not happen as set. */
  readonly goal: Goal | undefined
  readonly option: GoalOption | undefined
  readonly onAdjusted: () => void
}

const SportPanel = ({ standing, goal, option, onAdjusted }: PanelProps) => {
  const change = changeText(standing)
  const verdict = verdictText(standing)
  const expected = expectedOf(standing)
  const measure =
    standing.measure === 'ftp' ? 'FTP' : formatDistance(standing.sport, standing.distanceKm ?? 10)
  return (
    <article className="standing__sport">
      <div className="standing__label">
        <SportIcon sport={standing.sport} />
        <span>{SPORT_LABELS[standing.sport]}</span>
        <span aria-hidden="true">·</span>
        <span>{measure}</span>
      </div>
      <p className="standing__value readout">
        {standing.source === 'setting' || (standing.source === 'race' && sameDistance(standing)) ? '' : '≈ '}
        {valueText(standing, standing.current)}
        {standing.goal && (
          <span className="standing__target">
            {t`Ziel ${valueText(standing, standing.goal.value)}`}
            {standing.goal.date ? t` bis ${fullDate(standing.goal.date)}` : ''}
          </span>
        )}
      </p>
      {change && <p className="standing__change readout">{change}</p>}
      {expected && <Expected expected={expected} />}
      <Trend standing={standing} />
      {verdict && standing.verdict && (
        <p className={`standing__verdict standing__verdict--${standing.verdict}`}>
          <span aria-hidden="true">{VERDICT_MARK[standing.verdict]}</span> {verdict}
        </p>
      )}
      {goal && option && <GoalAdjust goal={goal} option={option} onAdjusted={onAdjusted} />}
      <p className="standing__source">{sourceText(standing)}</p>
    </article>
  )
}

type Props = {
  readonly standing: readonly SportStanding[]
  readonly goals: readonly Goal[]
  readonly options: readonly GoalOption[]
  readonly onAdjusted: () => void
}

/** What the numbers rest on: a race measured, an estimate, or both side by side. */
const spanText = (standing: readonly SportStanding[]): string => {
  const raced = standing.filter((entry) => entry.source === 'race').length
  if (raced === 0) return t('geschätzt, nicht getestet')
  return raced === standing.length ? t('im Rennen gemessen') : t('teils gemessen, teils geschätzt')
}

export const StandingCard = ({ standing, goals, options, onAdjusted }: Props) => {
  if (standing.length === 0) return null
  // The hint to race is for the numbers still estimated: next to a race it would only say what the card already does.
  const estimated = standing.some((entry) => entry.source !== 'race')
  return (
    <section className="standing">
      <div className="totals__head">
        <h2>{t('Leistungsstand')}</h2>
        <span className="totals__span readout">{spanText(standing)}</span>
      </div>
      <div className="standing__grid">
        {standing.map((entry) => (
          <SportPanel
            key={entry.sport}
            standing={entry}
            goal={goals.find((goal) => goal.id === entry.goal?.id)}
            option={options.find((option) => option.goalId === entry.goal?.id)}
            onAdjusted={onAdjusted}
          />
        ))}
      </div>
      {estimated && (
        <p className="standing__note">{t('Ein Test oder ein Rennen misst genauer als jede Schätzung.')}</p>
      )}
    </section>
  )
}
