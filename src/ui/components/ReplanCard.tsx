import { useState } from 'react'
import type { Goal, Replan } from '../../coach/types.ts'
import { formatClock } from '../../coach/dates.ts'
import { t } from '../../coach/lang.ts'
import { parseTime, TIME_FORMAT_HINT } from '../format-input.ts'
import { TimeField } from './TimeField.tsx'

/**
 * A goal is over. One optional question — how it ended — and the way into the
 * new planning. The result is kept with the goal; without one the goal just goes.
 */

type Outcome = NonNullable<Goal['outcome']>

type Props = {
  readonly replan: Replan
  /** The goal as stored; undefined once it was removed elsewhere. */
  readonly goal: Goal | undefined
  readonly today: string
  readonly onStart: (result: Outcome | null) => void
}

const valueText = (goal: Goal, value: number): string => (goal.kind === 'ftp' ? String(value) : formatClock(value))

/** Null for an empty field, NaN for one that cannot be read. */
const valueOf = (goal: Goal, text: string): number | null => {
  if (text.trim() === '') return null
  if (goal.kind === 'raceTime') return parseTime(text) ?? Number.NaN
  const watts = Number(text.trim())
  return Number.isInteger(watts) && watts > 0 ? watts : Number.NaN
}

export const ReplanCard = ({ replan, goal, today, onStart }: Props) => {
  const [text, setText] = useState(() =>
    goal === undefined || replan.result === null ? '' : valueText(goal, replan.result.value),
  )
  const [error, setError] = useState<string | null>(null)

  const start = () => {
    const value = goal === undefined ? null : valueOf(goal, text)
    if (value !== null && Number.isNaN(value)) {
      setError(goal?.kind === 'ftp' ? t('FTP in Watt, z. B. 285') : TIME_FORMAT_HINT)
      return
    }
    const date = replan.result?.date ?? goal?.targetDate ?? today
    onStart(value === null ? null : { date, value })
  }
  const change = (next: string) => {
    setText(next)
    setError(null)
  }

  return (
    <section className="replan" aria-label={t('Neue Planung')}>
      <h2 className="replan__title">
        {replan.label} · {replan.reason === 'reached' ? t('erreicht') : t('vorbei')}
      </h2>
      <div className="replan__row">
        {goal?.kind === 'raceTime' && (
          <TimeField label={t('Ergebnis (optional)')} value={text} onChange={change} error={error} placeholder="38:30" />
        )}
        {goal?.kind === 'ftp' && (
          <label>
            {t('Ergebnis: FTP in Watt (optional)')}
            <input type="text" inputMode="numeric" value={text} onChange={(event) => change(event.target.value)} />
            {error !== null && <small className="error">{error}</small>}
          </label>
        )}
        <button type="button" className="cta cta--button" onClick={start}>
          {t('Neue Planung')}
        </button>
      </div>
      {replan.result !== null && <p className="hint">{t('Ergebnis aus deinen Daten erkannt. Du kannst es ändern.')}</p>}
    </section>
  )
}
