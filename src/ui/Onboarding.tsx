import { useEffect, useState } from 'react'
import type { CoachConfig, Equipment, SportSetting } from '../coach/types.ts'
import { EQUIPMENT_LABELS } from '../coach/types.ts'
import { localIsoDate } from '../coach/dates.ts'
import type { PlanningPrefill } from '../coach/planning.ts'
import type { SportSettings } from './api.ts'
import { getPlanningPrefill, getSportSettings, putConfig } from './api.ts'
import { SportPicker } from './components/SportPicker.tsx'
import { PlanningFlow } from './PlanningFlow.tsx'
import type { PlanningDraft } from './planning.ts'
import { defaultTimeBudget, planningDraftFor, prefilledTime } from './planning.ts'
import type { ThresholdSources } from './threshold-input.ts'
import { prefillSports, prefilledThreshold } from './threshold-input.ts'
import { t } from '../coach/lang.ts'

type Draft = {
  sports: readonly SportSetting[]
  sources: ThresholdSources
  equipment: Equipment
  weightKg: string
}

const EMPTY: Draft = {
  sports: [
    { sport: 'Ride', threshold: { metric: 'power', ftp: 250 } },
    { sport: 'Run', threshold: { metric: 'pace', thresholdSecPerKm: 270 } },
  ],
  sources: {},
  equipment: 'dumbbells',
  weightKg: '75',
}

/** The time asked for before any history is known; replaced once, when the history arrives. */
const UNTOUCHED_TIME = prefilledTime(null)

export const Onboarding = ({ onDone }: { readonly onDone: () => void }) => {
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [planning, setPlanning] = useState<PlanningDraft>(() => planningDraftFor([], UNTOUCHED_TIME, []))
  const [step, setStep] = useState<'sports' | 'planning'>('sports')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [thresholdsValid, setThresholdsValid] = useState(true)
  const [intervals, setIntervals] = useState<SportSettings | null>(null)
  const [prefill, setPrefill] = useState<PlanningPrefill | null>(null)

  useEffect(() => {
    // Prefill from the athlete's own intervals.icu settings so the numbers match;
    // whatever intervals.icu does not know stays visibly an estimate.
    const apply = (settings: SportSettings | null) => {
      setIntervals(settings)
      setDraft((current) => ({ ...current, ...prefillSports(current.sports, current.sources, settings) }))
    }
    getSportSettings()
      .then(apply)
      .catch(() => apply(null))
    // What was trained lately answers the time question first; without it the defaults stand.
    getPlanningPrefill()
      .then((loaded) => {
        setPrefill(loaded)
        setPlanning((current) =>
          current.time === UNTOUCHED_TIME ? { ...current, time: prefilledTime(loaded) } : current,
        )
      })
      .catch(() => setPrefill(null))
  }, [])

  const set = (key: 'weightKg' | 'equipment') => (event: { target: { value: string } }) =>
    setDraft((current) => ({ ...current, [key]: event.target.value }))

  const today = localIsoDate()
  const base: CoachConfig = {
    profile: {
      sports: draft.sports,
      equipment: draft.equipment,
      weightKg: Number(draft.weightKg),
      maxHr: null,
      lthr: null,
      ...defaultTimeBudget(),
    },
    goals: [],
    strengthLog: [],
    breaks: [],
    proposals: [],
    zrlRaces: [],
    zrl: { enabled: false, taper: true },
    destinations: {},
    planStart: today,
  }

  const toPlanning = () => {
    if (draft.sports.length === 0) {
      setError(t('Wähl mindestens eine Sportart.'))
      return
    }
    if (!thresholdsValid || !(base.profile.weightKg > 0)) {
      setError(t('Bitte die markierten Felder prüfen.'))
      return
    }
    setError(null)
    setStep('planning')
  }

  const save = async (config: CoachConfig) => {
    setBusy(true)
    setError(null)
    try {
      await putConfig(config)
      onDone()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('Speichern fehlgeschlagen'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="onboarding">
      <h1>{t('Kurz einrichten')}</h1>
      <p className="onboarding__lead">{t('Zwei Minuten. Alles lässt sich später ändern.')}</p>

      {step === 'planning' ? (
        <PlanningFlow
          base={base}
          draft={planning}
          onChange={setPlanning}
          prefill={prefill}
          today={today}
          busy={busy}
          error={error}
          leave={{ label: t('Zurück'), run: () => setStep('sports') }}
          onSubmit={(config) => void save(config)}
        />
      ) : (
        <>
          <fieldset>
            <legend>{t('Was trainierst du')}</legend>
            <p className="hint">
              {t('Der Plan zeigt für jeden Tag zu jeder gewählten Sportart eine Einheit — du nimmst die, für die du Zeit hast. FTP, Laufpace und CSS holt er, wenn möglich, aus deinen intervals.icu-Einstellungen.')}
            </p>
            <SportPicker
              sports={draft.sports}
              sources={draft.sources}
              onChange={(sports, sources) => setDraft((current) => ({ ...current, sports, sources }))}
              onValidity={setThresholdsValid}
              prefill={(sport) => prefilledThreshold(sport, intervals)}
            />
            <div className="grid">
              <label>
                {t('Gewicht (kg)')}
                <input type="number" value={draft.weightKg} onChange={set('weightKg')} />
              </label>
              <label>
                {t('Krafttraining mit')}
                <select value={draft.equipment} onChange={set('equipment')}>
                  {(Object.keys(EQUIPMENT_LABELS) as Equipment[]).map((option) => (
                    <option key={option} value={option}>
                      {EQUIPMENT_LABELS[option]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </fieldset>

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <div className="planning__nav">
            <button type="button" className="cta cta--button" onClick={toPlanning}>
              {t('Weiter')}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
