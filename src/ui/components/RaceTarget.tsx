import { useState } from 'react'
import type { RacePlanDetails, RaceVerdict } from '../../coach/types.ts'
import { TIME_FORMAT_HINT, formatClock, formatSeconds, parseTime } from '../format-input.ts'
import { putRaceTarget } from '../api.ts'
import { t } from '../../coach/lang.ts'

type Props = {
  readonly details: RacePlanDetails
  /** The plan is rebuilt around the new target, so the card reloads it. */
  readonly onChanged: () => void
}

const VERDICT_BADGES: Readonly<Record<RaceVerdict, string>> = {
  ambitious: 'badge--ambitious',
  fitting: 'badge--on-track',
  conservative: 'badge--easy',
}

const verdictLabel = (verdict: RaceVerdict): string =>
  verdict === 'ambitious' ? t('ambitioniert') : verdict === 'fitting' ? t('passt zur Form') : t('mit Luft')

/** The race-day target, changed right up to the start, with what the threshold says about it. */
export const RaceTarget = ({ details, onChanged }: Props) => {
  const [value, setValue] = useState(() => formatClock(details.targetSec))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const parsed = parseTime(value)
  const { projectedSec, verdict } = details

  const save = async (targetSec: number | null) => {
    setBusy(true)
    setError(null)
    try {
      await putRaceTarget(details.goalId, targetSec)
      onChanged()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('Fehler'))
    } finally {
      setBusy(false)
    }
  }

  const facts = [
    `${formatSeconds(details.targetSec / details.distanceKm)}/km`,
    projectedSec === null ? null : t`Form sagt ${formatClock(projectedSec)}`,
    t`Ziel ${formatClock(details.goalSec)}`,
    t`zuletzt ${formatClock(details.lastSec)}`,
  ]

  return (
    <form
      className="race-target"
      onSubmit={(event) => {
        event.preventDefault()
        if (parsed !== null) void save(parsed)
      }}
    >
      <div className="race-target__row">
        <label className="race-target__label">
          {t('Zielzeit')}
          <input
            value={value}
            inputMode="numeric"
            aria-invalid={parsed === null}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        <button type="submit" disabled={busy || parsed === null || parsed === details.targetSec}>
          {busy ? t('Speichert…') : t('Übernehmen')}
        </button>
        {verdict && <span className={`badge ${VERDICT_BADGES[verdict]}`}>{verdictLabel(verdict)}</span>}
      </div>
      <p className="race-target__facts readout">{facts.filter(Boolean).join(' · ')}</p>
      <div className="race-target__picks">
        {projectedSec !== null && projectedSec !== details.targetSec && (
          <button type="button" disabled={busy} onClick={() => void save(projectedSec)}>
            {t`Empfehlung ${formatClock(projectedSec)} übernehmen`}
          </button>
        )}
        {details.targetSec !== details.goalSec && (
          <button type="button" disabled={busy} onClick={() => void save(null)}>
            {t`Zurück zum Ziel ${formatClock(details.goalSec)}`}
          </button>
        )}
      </div>
      {parsed === null && <p className="error">{TIME_FORMAT_HINT}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
