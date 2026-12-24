import type { ProfileSegment } from '../../coach/types.ts'
import { t } from '../../coach/lang.ts'
import { axisTicks, blockLabels } from '../profile-labels.ts'

/**
 * The workout as a shape. Drawn in viewBox units and stretched to the card's
 * width, so the height stays the same on any screen while the time axis fills
 * whatever room there is.
 */

const WIDTH = 320
const BASE = 46
const TOP = 4
/** A hairline of ground between blocks, so four intervals read as four. */
const GAP = 1.1
/**
 * A fixed ceiling, so height means the same on every card: a recovery ride has
 * to draw flat next to a VO2 session, which it did not while each workout was
 * scaled to its own peak. Only a session that goes above it moves the ceiling,
 * because clipping the one bar that matters would be worse.
 */
const SCALE_TOP = 130

/** How high a block of this intensity is drawn, in viewBox units. */
const heightOf = (percent: number, ceiling: number): number => Math.max(1.5, (percent / ceiling) * (BASE - TOP))

type Props = {
  readonly profile: readonly ProfileSegment[]
  readonly minutes: number
}

export const WorkoutProfile = ({ profile, minutes }: Props) => {
  const total = profile.reduce((sum, segment) => sum + segment.seconds, 0)
  if (total === 0) return null

  const peak = Math.max(...profile.map((segment) => segment.percent))
  const ceiling = Math.max(SCALE_TOP, peak)
  const hard = profile.filter((segment) => segment.intensity === 'hard').length

  let cursor = 0
  const bars = profile.map((segment, index) => {
    const width = (segment.seconds / total) * WIDTH
    const height = heightOf(segment.percent, ceiling)
    const bar = {
      key: `${index}-${segment.seconds}`,
      index,
      x: cursor,
      // Every block gives up the gap, the last one included; and a block
      // narrower than the gap keeps its own width instead of borrowing the
      // next one's, which would draw the two on top of each other.
      width: Math.min(width, Math.max(0.35, width - GAP)),
      y: BASE - height,
      height,
      intensity: segment.intensity,
    }
    cursor += width
    return bar
  })

  const spoken =
    t`Profil über ${minutes} Minuten, ${profile.length} Abschnitte, ` +
    t`${hard === 0 ? t('keiner davon hart') : t`${hard} davon hart`}, Spitze bei ${peak} Prozent der Schwelle.`

  const labels = blockLabels(profile)
  const ticks = axisTicks(profile)

  return (
    <figure className="profile">
      <div className="profile__stage">
        {/* What to hold, on top of the block it belongs to; the table below says the same in full. */}
        {labels.map((label) => (
          <span
            key={`${label.at}-${label.text}`}
            className="profile__target readout"
            aria-hidden="true"
            style={{ left: `${label.at}%`, bottom: `calc(${heightOf(label.percent, ceiling) / (BASE + 1)} * var(--plot-height))` }}
          >
            {label.text}
          </span>
        ))}
      <svg
        className="profile__plot"
        viewBox={`0 0 ${WIDTH} ${BASE + 1}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={spoken}
      >
        {bars.map((bar) =>
          bar.intensity === 'moderate' ? (
            // Hollow rather than a third grey: an outline separates at any
            // contrast, where a middle tone stops being distinguishable.
            <rect
              key={bar.key}
              x={bar.x + 0.5}
              y={bar.y + 0.5}
              width={Math.max(0.35, bar.width - 1)}
              height={Math.max(1, bar.height - 1)}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ) : (
            <rect
              key={bar.key}
              x={bar.x}
              y={bar.y}
              width={bar.width}
              height={bar.height}
              className="profile__bar"
              style={{ animationDelay: `${Math.min(bar.index, 24) * 25}ms` }}
              fill={bar.intensity === 'hard' ? 'var(--accent)' : 'var(--rule-loud)'}
            />
          ),
        )}
        <line
          x1="0"
          y1={BASE + 0.5}
          x2={WIDTH}
          y2={BASE + 0.5}
          stroke="var(--rule-loud)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      </div>
      {/* Minutes where the blocks begin and end; the end of the axis is the length of the session. */}
      <figcaption className="profile__axis readout">
        {ticks.map((tick) => (
          <span key={tick.at} style={{ left: `${tick.at}%` }} aria-hidden="true">
            {tick.minutes}
          </span>
        ))}
        <span className="profile__end">{minutes}{t(' min')}</span>
      </figcaption>
    </figure>
  )
}
