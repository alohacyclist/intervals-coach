import { useState } from 'react'
import type { CoachConfig, Equipment, Goal, GoalKind } from '../../coach/types.ts'
import { EQUIPMENT_LABELS } from '../../coach/types.ts'
import { putConfig, syncSettings } from '../api.ts'
import { ftpOf } from '../../coach/thresholds.ts'
import { localIsoDate } from '../../coach/dates.ts'
import { isPastGoal } from '../../coach/goals.ts'
import { SportPicker } from './SportPicker.tsx'
import { GoalEditor } from './GoalEditor.tsx'
import type { ThresholdSources } from '../threshold-input.ts'
import type { GoalDraft } from '../goal-draft.ts'
import { draftFromGoal, emptyGoalDraft, goalErrors, goalFromDraft, hasErrors } from '../goal-draft.ts'

const MINUTE_LABELS = {
  min: t('Min. — schaffe ich immer'),
  normal: t('Min. — normalerweise'),
  max: t('Min. — wenn viel Zeit ist'),
} as const
import { DeleteAccount } from './DeleteAccount.tsx'
import { StravaPanel } from './StravaPanel.tsx'
import { t } from '../../coach/lang.ts'

type Props = {
  readonly config: CoachConfig
  readonly onSaved: (config: CoachConfig) => void
  readonly onClose: () => void
  /** Single user mode has no account to erase — the key lives in a secret. */
  readonly canDelete: boolean
}

export const SettingsPanel = ({ config, onSaved, onClose, canDelete }: Props) => {
  const [draft, setDraft] = useState<CoachConfig>(config)
  const ftp = ftpOf(draft.profile)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sources, setSources] = useState<ThresholdSources>({})
  const [thresholdsValid, setThresholdsValid] = useState(true)

  const patchProfile = (patch: Partial<CoachConfig['profile']>) =>
    setDraft((current) => ({ ...current, profile: { ...current.profile, ...patch } }))

  const [goals, setGoals] = useState<readonly GoalDraft[]>(() => config.goals.map(draftFromGoal))
  const [attempted, setAttempted] = useState(false)
  const today = localIsoDate()
  // A stored goal whose date has passed may stay as it is; a newly set date may not lie behind us.
  const earliest = (goal: GoalDraft): string | null =>
    config.goals.some((stored) => stored.id === goal.id && (stored.targetDate ?? '') === goal.targetDate)
      ? null
      : today
  const errors = goals.map((goal) => goalErrors(goal, draft.profile, earliest(goal)))

  const setGoal = (next: GoalDraft) =>
    setGoals((current) => current.map((goal) => (goal.id === next.id ? next : goal)))
  // A goal whose day has passed is kept out of the way: it has nothing left to edit, only to keep or clear away.
  const behind = new Set(
    config.goals.filter((stored) => isPastGoal(stored, today)).map((stored) => stored.id),
  )
  const isBehind = (goal: GoalDraft): boolean =>
    behind.has(goal.id) && config.goals.some((stored) => stored.id === goal.id && stored.targetDate === goal.targetDate)
  const ahead = goals.filter((goal) => !isBehind(goal))
  const past = goals.filter(isBehind)
  /** The same goal again, for a day still to be set: the values stay, the passed date goes. */
  const again = (goal: GoalDraft) =>
    setGoals((current) => [
      ...current.filter((entry) => entry.id !== goal.id),
      { ...goal, id: `goal-${Date.now().toString(36)}`, targetDate: '' },
    ])
  const dayOf = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`

  const removeGoal = (id: string) => setGoals((current) => current.filter((goal) => goal.id !== id))
  const addGoal = (kind: GoalKind) =>
    setGoals((current) => [
      ...current,
      emptyGoalDraft(`goal-${Date.now().toString(36)}`, kind, draft.profile.sports[0]?.sport ?? 'Run'),
    ])

  const save = () => {
    setAttempted(true)
    const built = goals.map((goal) => goalFromDraft(goal, draft.profile, earliest(goal)))
    if (!thresholdsValid || errors.some(hasErrors) || built.some((goal) => goal === null)) {
      setError(t('Bitte die markierten Felder prüfen.'))
      return
    }
    void run(() => putConfig({ ...draft, goals: built.filter((goal): goal is Goal => goal !== null) }))
  }

  const run = async (action: () => Promise<CoachConfig>) => {
    setBusy(true)
    setError(null)
    try {
      onSaved(await action())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('Fehler'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="settings">
      <div className="settings__head">
        <h2>{t('Einstellungen')}</h2>
        <button type="button" onClick={onClose}>
          {t('Schließen')}
        </button>
      </div>

      <div className="settings__group">
        <h3>{t('Sportarten und Schwellen')}</h3>
        <p className="settings__lead">{t('Aus der Schwelle werden alle Watt- und Pace-Vorgaben berechnet.')}</p>
        <SportPicker
          sports={draft.profile.sports}
          sources={sources}
          onChange={(sports, next) => {
            patchProfile({ sports })
            setSources(next)
          }}
          onValidity={setThresholdsValid}
        />
        <button
          type="button"
          className="settings__quiet"
          disabled={busy}
          onClick={() => run(async () => (await syncSettings()).config)}
        >
          {t('Schwellen von intervals.icu holen')}
        </button>
      </div>

      <div className="settings__group">
        <h3>{t('Deine Zeit')}</h3>
        <p className="settings__lead">{t('Wie oft und wie lange du trainieren kannst – der Plan bleibt in diesem Rahmen.')}</p>
        <div className="grid">
          <label>
            {t('Einheiten / Woche (mindestens)')}
            <input
              type="number"
              min={1}
              max={14}
              value={draft.profile.weeklySessions.min}
              onChange={(event) =>
                patchProfile({
                  weeklySessions: { ...draft.profile.weeklySessions, min: Number(event.target.value) },
                })
              }
            />
          </label>
          <label>
            {t('Einheiten / Woche (höchstens)')}
            <input
              type="number"
              min={1}
              max={14}
              value={draft.profile.weeklySessions.max}
              onChange={(event) =>
                patchProfile({
                  weeklySessions: { ...draft.profile.weeklySessions, max: Number(event.target.value) },
                })
              }
            />
          </label>
        </div>
        <div className="grid">
          {(['min', 'normal', 'max'] as const).map((tier) => (
            <label key={tier}>
              {MINUTE_LABELS[tier]}
              <input
                type="number"
                value={draft.profile.sessionMinutes[tier]}
                onChange={(event) =>
                  patchProfile({
                    sessionMinutes: {
                      ...draft.profile.sessionMinutes,
                      [tier]: Number(event.target.value),
                    },
                  })
                }
              />
            </label>
          ))}
        </div>
      </div>

      <div className="settings__group">
        <h3>{t('Ziele')}</h3>
        {ahead.length === 0 && (
          <p className="settings__lead">
            {past.length > 0
              ? t('Kein aktuelles Ziel – der Plan hält dich fit, bis du ein neues setzt.')
              : t('Kein konkretes Ziel – fit bleiben.')}
          </p>
        )}
        {ahead.map((goal) => (
          <div key={goal.id} className="goal-card">
            <GoalEditor
              draft={goal}
              onChange={setGoal}
              errors={errors[goals.indexOf(goal)] ?? {}}
              showMissing={attempted}
              profile={draft.profile}
              detailed
              onRemove={() => removeGoal(goal.id)}
            />
          </div>
        ))}
        <div className="settings__actions">
          <button type="button" onClick={() => addGoal('raceTime')}>
            {t('Wettkampfziel hinzufügen')}
          </button>
          {ftp !== null && (
            <button type="button" onClick={() => addGoal('ftp')}>
              {t('FTP-Ziel hinzufügen')}
            </button>
          )}
        </div>

        {past.length > 0 && (
          <div className="goals-past">
            <div className="goals-past__head">
              <h4>{t('Vorbei')}</h4>
              {past.length > 1 && (
                <button type="button" className="settings__quiet" onClick={() => past.forEach((goal) => removeGoal(goal.id))}>
                  {t('Alle aufräumen')}
                </button>
              )}
            </div>
            <ul>
              {past.map((goal) => (
                <li key={goal.id}>
                  <span className="goals-past__name">
                    <strong>{goal.label || t('Ziel')}</strong>
                    <small>{t`war am ${dayOf(goal.targetDate)}`}</small>
                  </span>
                  <button type="button" className="settings__quiet" onClick={() => again(goal)}>
                    {t('Noch einmal')}
                  </button>
                  <button type="button" className="settings__quiet" onClick={() => removeGoal(goal.id)}>
                    {t('Aufräumen')}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="settings__group">
        <h3>{t('Kraft, Körper und Plan')}</h3>
        <div className="grid">
          <label>
            {t('Krafttraining mit')}
            <select
              value={draft.profile.equipment}
              onChange={(event) => patchProfile({ equipment: event.target.value as Equipment })}
            >
              {(Object.keys(EQUIPMENT_LABELS) as Equipment[]).map((option) => (
                <option key={option} value={option}>
                  {EQUIPMENT_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('Gewicht (kg)')}
            <input
              type="number"
              value={draft.profile.weightKg}
              onChange={(event) => patchProfile({ weightKg: Number(event.target.value) })}
            />
          </label>
          <label>
            {t('Planstart')}
            <input
              type="date"
              value={draft.planStart}
              onChange={(event) => setDraft((current) => ({ ...current, planStart: event.target.value }))}
            />
          </label>
        </div>
      </div>

      {/* Always in reach: the panel is long, and what was changed at the top is saved at the bottom. */}
      <div className="settings__save">
        {error && <p className="error" role="alert">{error}</p>}
        <button type="button" className="button--primary" disabled={busy} onClick={save}>
          {t('Speichern')}
        </button>
        <button type="button" disabled={busy} onClick={onClose}>
          {t('Abbrechen')}
        </button>
      </div>

      <StravaPanel />

      {canDelete && <DeleteAccount />}
    </section>
  )
}
