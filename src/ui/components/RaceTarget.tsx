import { useState } from 'react'
import type { RacePlanDetails, RaceVerdict } from '../../coach/types.ts'
import { formatClock, formatSeconds } from '../../coach/dates.ts'
import { TIME_FORMAT_HINT, parseTime } from '../format-input.ts'
import { putRaceTarget } from '../api.ts'

type Props = {
  readonly details: RacePlanDetails
  /** The plan is rebuilt around the new target, so the card reloads it. */
  readonly onChanged: () => void
}

const VERDICTS: Readonly<Record<RaceVerdict, { readonly label: string; readonly badge: string }>> = {
  ambitious: { label: 'ambitioniert', badge: 'badge--ambitious' },
  fitting: { label: 'passt zur Form', badge: 'badge--on-track' },
  conservative: { label: 'mit Luft', badge: 'badge--easy' },
}

/** The race-day target, changed right up to the start, with what the threshold says about it. */
export const RaceTarget = ({ details, onChanged }: Props) => {
  const [value, setValue] = useState(() => formatClock(details.targetSec))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const parsed = parseTime(value)
  const { projectedSec } = details
  const verdict = details.verdict ? VERDICTS[details.verdict] : null

  const save = async (targetSec: number | null) => {
    setBusy(true)
    setError(null)
    try {
      await putRaceTarget(details.goalId, targetSec)
      onChanged()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Fehler')
    } finally {
      setBusy(false)
    }
  }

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
          Zielzeit
          <input
            value={value}
            inputMode="numeric"
            aria-invalid={parsed === null}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        <button type="submit" disabled={busy || parsed === null || parsed === details.targetSec}>
          {busy ? 'Speichert…' : 'Übernehmen'}
        </button>
        {verdict && <span className={`badge ${verdict.badge}`}>{verdict.label}</span>}
      </div>
      <p className="race-target__facts readout">
        {formatSeconds(details.targetSec / details.distanceKm)}/km
        {projectedSec !== null && ` · Form sagt ${formatClock(projectedSec)}`}
        {` · Ziel ${formatClock(details.goalSec)} · zuletzt ${formatClock(details.lastSec)}`}
      </p>
      <div className="race-target__picks">
        {projectedSec !== null && projectedSec !== details.targetSec && (
          <button type="button" disabled={busy} onClick={() => void save(projectedSec)}>
            Empfehlung {formatClock(projectedSec)} übernehmen
          </button>
        )}
        {details.targetSec !== details.goalSec && (
          <button type="button" disabled={busy} onClick={() => void save(null)}>
            Zurück zum Ziel {formatClock(details.goalSec)}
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
