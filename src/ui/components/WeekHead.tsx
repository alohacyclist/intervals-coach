import type { WeekOutlook } from '../../coach/types.ts'
import { isoWeek } from '../../coach/dates.ts'
import { PHASE_LABELS } from '../../coach/phase.ts'
import { t } from '../../coach/lang.ts'

/** Radii of the two rings, in the drawing's own units. */
const OUTER = 38
const INNER = 26

/** The part of a ring that is filled, as a dash and the full way round. */
export const ringDash = (done: number, total: number, radius: number): { readonly filled: number; readonly round: number } => {
  const round = 2 * Math.PI * radius
  const share = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0
  return { filled: Math.round(share * round * 10) / 10, round: Math.round(round * 10) / 10 }
}

const Ring = ({ radius, done, total, kind }: { readonly radius: number; readonly done: number; readonly total: number; readonly kind: 'hard' | 'all' }) => {
  const { filled, round } = ringDash(done, total, radius)
  return (
    <>
      <circle className="rings__track" cx="46" cy="46" r={radius} />
      {filled > 0 && (
        <circle
          className={`rings__fill rings__fill--${kind}`}
          cx="46"
          cy="46"
          r={radius}
          strokeDasharray={`${filled} ${round}`}
          transform="rotate(-90 46 46)"
        />
      )}
    </>
  )
}

/** Does this week still add up: answered without claiming which day anything lands on. */
export const WeekHead = ({ week, today }: { readonly week: WeekOutlook; readonly today: string }) => (
  <>
    <h1 className="week-title">
      {t('KW ')}{isoWeek(today)}, {PHASE_LABELS[week.phase]}
      {week.recoveryWeek && week.phase !== 'RECOVERY' ? t(', reduziert') : ''}{' '}
      <span>{week.daysLeft === 1 ? t('noch heute') : t`noch ${week.daysLeft} Tage`}</span>
    </h1>
    <div className="rings">
      <svg viewBox="0 0 92 92" aria-hidden="true">
        <Ring radius={OUTER} done={week.quality.done} total={week.quality.budget} kind="hard" />
        <Ring radius={INNER} done={week.sessions.done} total={week.sessions.planned} kind="all" />
      </svg>
      <ul className="rings__legend">
        <li className="rings__item rings__item--hard">
          {t`${week.quality.done} von ${week.quality.budget} harten Einheiten`}
        </li>
        <li className="rings__item rings__item--all">
          {t`${week.sessions.done} von ${week.sessions.planned} Einheiten${
            week.sessions.max > week.sessions.planned ? t`, bis ${week.sessions.max}` : ''
          }`}
        </li>
      </ul>
    </div>
  </>
)
