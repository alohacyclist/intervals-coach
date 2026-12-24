import type { ExecutionRoute, ExecutionTrace } from '../../coach/types.ts'
import { t } from '../../coach/lang.ts'

/**
 * Where the session went, as a line without a map under it: no tiles are loaded, so
 * nobody else learns where the athlete trains. Hard stretches are drawn in the
 * accent, the rest quietly, and the moment under the finger on the curve is a dot here.
 */

const PAD = 40
/** At and above this share of threshold a stretch counts as work. */
const HARD_PERCENT = 88

type Props = { readonly route: ExecutionRoute; readonly trace: ExecutionTrace; readonly cursor: number | null }

type Run = { readonly hard: boolean; readonly points: readonly (readonly [number, number])[] }

/** Consecutive points of the same kind as one line; a gap in the recording ends the line. */
export const routeRuns = (route: ExecutionRoute, trace: ExecutionTrace): readonly Run[] => {
  const runs: Run[] = []
  let current: { hard: boolean; points: (readonly [number, number])[] } | null = null
  route.points.forEach((point, index) => {
    if (point === null) {
      current = null
      return
    }
    const hard = (trace.points[index]?.percent ?? 0) >= HARD_PERCENT
    if (current && current.hard === hard) {
      current.points.push(point)
      return
    }
    // The new line starts where the last one ended, so the colours meet without a hole.
    const joint = current?.points[current.points.length - 1]
    current = { hard, points: joint ? [joint, point] : [point] }
    runs.push(current)
  })
  return runs.filter((run) => run.points.length > 1)
}

const pathOf = (points: readonly (readonly [number, number])[]): string =>
  points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`).join(' ')

export const RouteShape = ({ route, trace, cursor }: Props) => {
  const runs = routeRuns(route, trace)
  const known = route.points.filter((point) => point !== null)
  const start = known[0]
  const end = known[known.length - 1]
  if (runs.length === 0 || !start || !end) return null
  const here = cursor === null ? null : (route.points[cursor] ?? null)

  return (
    <figure className="route">
      <svg
        viewBox={`${-PAD} ${-PAD} ${route.width + 2 * PAD} ${route.height + 2 * PAD}`}
        role="img"
        aria-label={t('Form der Strecke, ohne Karte')}
      >
        {runs
          .filter((run) => !run.hard)
          .map((run, index) => (
            <path key={`e${index}`} d={pathOf(run.points)} className="route__line" />
          ))}
        {runs
          .filter((run) => run.hard)
          .map((run, index) => (
            <path key={`h${index}`} d={pathOf(run.points)} className="route__line route__line--hard" />
          ))}
        <circle cx={start[0]} cy={start[1]} r="14" className="route__start" />
        <circle cx={end[0]} cy={end[1]} r="14" className="route__end" />
        {here && <circle cx={here[0]} cy={here[1]} r="20" className="route__here" />}
      </svg>
      <figcaption className="route__key">
        <span className="route__swatch route__swatch--hard" />
        {t('hart')}
        <span className="route__swatch" />
        {t('locker')}
        <span className="route__note">{t('Nur die Form – ohne Karte, ohne Ort.')}</span>
      </figcaption>
    </figure>
  )
}
