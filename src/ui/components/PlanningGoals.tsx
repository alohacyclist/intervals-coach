import type { AthleteProfile } from '../../coach/types.ts'
import { t } from '../../coach/lang.ts'
import { goalErrors } from '../goal-draft.ts'
import type { GoalDraft } from '../goal-draft.ts'
import type { GoalChoice, GoalSlot, PlanningDraft, SlotKey } from '../planning.ts'
import { goalChoices, slotDrafts, withSecondGoal, withoutSecondGoal } from '../planning.ts'
import { GoalEditor } from './GoalEditor.tsx'

type Props = {
  readonly draft: PlanningDraft
  readonly onChange: (draft: PlanningDraft) => void
  readonly profile: AthleteProfile
  readonly today: string
  /** Before the first "Weiter", an empty field is not yet a mistake. */
  readonly showMissing: boolean
  /** Ids of goals kept outside the questions: a new goal must not reuse one. */
  readonly taken: readonly string[]
}

type SlotProps = Pick<Props, 'profile' | 'today' | 'showMissing'> & {
  readonly slotKey: SlotKey
  readonly legend: string
  readonly slot: GoalSlot
  readonly active: GoalDraft | null
  readonly onSlot: (slot: GoalSlot) => void
  readonly onRemove?: () => void
}

const SlotFields = ({ slotKey, legend, slot, active, onSlot, onRemove, profile, today, showMissing }: SlotProps) => {
  const choices = goalChoices(profile, slotKey)
  const choice: GoalChoice = active === null ? 'none' : active.kind
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="choices" role="radiogroup" aria-label={legend}>
        {choices.map((entry) => (
          <label key={entry.value} className="sports__toggle">
            <input
              type="radio"
              name={`goal-choice-${slotKey}`}
              checked={choice === entry.value}
              onChange={() => onSlot({ ...slot, choice: entry.value })}
            />
            {entry.label}
          </label>
        ))}
      </div>
      {active === null ? (
        <p className="hint">
          {t('Der Plan wechselt Grundlage und Aufbau in Vier-Wochen-Blöcken und setzt ab und zu eine Standortbestimmung. Ein Ziel kannst du jederzeit in den Einstellungen anlegen.')}
        </p>
      ) : (
        <GoalEditor
          draft={active}
          onChange={(next) => onSlot({ ...slot, drafts: { ...slot.drafts, [next.kind]: next } })}
          errors={goalErrors(active, profile, today)}
          showMissing={showMissing}
          profile={profile}
        />
      )}
      {onRemove && (
        <button type="button" className="planning__link" onClick={onRemove}>
          {t('Zweites Ziel entfernen')}
        </button>
      )}
    </fieldset>
  )
}

const PrimaryChoice = ({ draft, onChange }: Pick<Props, 'draft' | 'onChange'>) => (
  <fieldset>
    <legend>{t('Was ist wichtiger')}</legend>
    <div className="choices" role="radiogroup" aria-label={t('Was ist wichtiger')}>
      {(['first', 'second'] as const).map((key) => (
        <label key={key} className="sports__toggle">
          <input
            type="radio"
            name="goal-primary"
            checked={draft.primary === key}
            onChange={() => onChange({ ...draft, primary: key })}
          />
          {key === 'first' ? t('Erstes Ziel') : t('Zweites Ziel')}
        </label>
      ))}
    </div>
    <p className="hint">{t('Das wichtigere Ziel steuert Aufbau und harte Tage. Das andere läuft mit.')}</p>
  </fieldset>
)

export const PlanningGoals = ({ draft, onChange, profile, today, showMissing, taken }: Props) => {
  const active = slotDrafts(draft, profile)
  const shared = { profile, today, showMissing }
  return (
    <>
      <SlotFields
        {...shared}
        slotKey="first"
        legend={draft.second === null ? t('Was willst du erreichen') : t('Erstes Ziel')}
        slot={draft.first}
        active={active.first}
        onSlot={(first) => onChange({ ...draft, first })}
      />
      {draft.second !== null && (
        <SlotFields
          {...shared}
          slotKey="second"
          legend={t('Zweites Ziel')}
          slot={draft.second}
          active={active.second}
          onSlot={(second) => onChange({ ...draft, second })}
          onRemove={() => onChange(withoutSecondGoal(draft))}
        />
      )}
      {draft.second === null && active.first !== null && (
        <button type="button" className="planning__link" onClick={() => onChange(withSecondGoal(draft, taken))}>
          {t('Zweites Ziel dazu')}
        </button>
      )}
      {active.first !== null && active.second !== null && <PrimaryChoice draft={draft} onChange={onChange} />}
    </>
  )
}
