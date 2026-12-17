import { useId } from 'react'
import { locale, perLang, t } from '../../coach/lang.ts'
import type { TimeDraft, TimeErrors } from '../planning.ts'

type Props = {
  readonly time: TimeDraft
  readonly onChange: (time: TimeDraft) => void
  readonly errors: TimeErrors
  /** Hours a week trained lately; null without history. */
  readonly recent: number | null
}

const FIELDS: readonly { readonly key: keyof TimeDraft; readonly label: string; readonly mode: 'decimal' | 'numeric' }[] = perLang(() => [
  { key: 'hours', label: t('Stunden pro Woche'), mode: 'decimal' },
  { key: 'longest', label: t('Längste Einheit (Minuten)'), mode: 'numeric' },
  { key: 'sessions', label: t('Einheiten pro Woche höchstens'), mode: 'numeric' },
])

export const PlanningTime = ({ time, onChange, errors, recent }: Props) => {
  const baseId = useId()
  return (
    <fieldset>
      <legend>{t('Wie viel Zeit hast du')}</legend>
      <p className="hint">
        {t('Der Plan startet bei dem, was du zuletzt trainiert hast, und wächst höchstens bis hierhin.')}
      </p>
      <div className="grid">
        {FIELDS.map(({ key, label, mode }) => {
          const message = errors[key] ?? null
          return (
            <label key={key}>
              {label}
              {key === 'hours' && recent !== null ? t` · zuletzt ${recent.toLocaleString(locale())} h` : ''}
              <input
                type="text"
                inputMode={mode}
                value={time[key]}
                onChange={(event) => onChange({ ...time, [key]: event.target.value })}
                aria-invalid={message !== null}
                aria-describedby={message === null ? undefined : `${baseId}-${key}`}
              />
              {message !== null && (
                <small id={`${baseId}-${key}`} className="error">
                  {message}
                </small>
              )}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
