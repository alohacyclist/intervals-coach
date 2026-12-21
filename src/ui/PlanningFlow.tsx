import { useState } from 'react'
import type { CoachConfig } from '../coach/types.ts'
import { perLang, t } from '../coach/lang.ts'
import type { PlanningPrefill } from '../coach/planning.ts'
import { recentHours } from '../coach/planning.ts'
import { PlanningAssessment } from './components/PlanningAssessment.tsx'
import { PlanningGoals } from './components/PlanningGoals.tsx'
import { PlanningTime } from './components/PlanningTime.tsx'
import type { PlanningDraft, TimeDraft } from './planning.ts'
import { assess, plannedConfig, plannedGoals, timeAnswersOf, timeErrors, withOption } from './planning.ts'

/**
 * Three questions and one honest answer: goal, time, assessment. The draft
 * lives with the caller, so stepping out and back in keeps what was typed.
 */

type Step = 'goal' | 'time' | 'assessment'

const STEPS: readonly { readonly key: Step; readonly label: string }[] = perLang(() => [
  { key: 'goal', label: t('Ziel') },
  { key: 'time', label: t('Zeit') },
  { key: 'assessment', label: t('Einschätzung') },
])

type Props = {
  /** The config the plan builds on; its goals are the ones kept as they are. */
  readonly base: CoachConfig
  readonly draft: PlanningDraft
  readonly onChange: (draft: PlanningDraft) => void
  readonly prefill: PlanningPrefill | null
  readonly today: string
  readonly busy: boolean
  readonly error: string | null
  /** Where "back" leads from the first question. */
  readonly leave: { readonly label: string; readonly run: () => void }
  readonly onSubmit: (config: CoachConfig) => void
}

const checkFields = (): string => t('Bitte die markierten Felder prüfen.')

export const PlanningFlow = ({ base, draft, onChange, prefill, today, busy, error, leave, onSubmit }: Props) => {
  const [step, setStep] = useState<Step>('goal')
  const [attempted, setAttempted] = useState(false)

  const goals = plannedGoals(draft, base.profile, today)
  const answers = timeAnswersOf(draft.time)
  const config = goals === null || answers === null ? null : plannedConfig(base, goals, answers, today)
  const assessment = step === 'assessment' && config !== null ? assess(config, prefill, today) : null
  const blocked = attempted && ((step === 'goal' && goals === null) || (step === 'time' && answers === null))

  const go = (next: Step) => {
    setAttempted(false)
    setStep(next)
  }
  const forward = () => {
    setAttempted(true)
    if (step === 'goal' && goals !== null) go('time')
    if (step === 'time' && answers !== null) go('assessment')
    if (step === 'assessment' && config !== null) onSubmit(config)
  }
  const back = () => {
    if (step === 'goal') leave.run()
    else go(step === 'time' ? 'goal' : 'time')
  }
  // Before the first "Weiter", an empty field is not yet a mistake.
  const timeIssues = Object.fromEntries(
    Object.entries(timeErrors(draft.time)).filter(
      ([key]) => attempted || draft.time[key as keyof TimeDraft].trim() !== '',
    ),
  )
  const unlikely = assessment?.forecast.some((entry) => entry.verdict === 'unlikely') ?? false
  const forwardLabel = step !== 'assessment' ? t('Weiter') : unlikely ? t('Trotzdem versuchen') : t('Plan erstellen')

  return (
    <div className="planning">
      <ol className="planning__steps">
        {STEPS.map((entry) => (
          <li key={entry.key} aria-current={entry.key === step ? 'step' : undefined}>
            {entry.label}
          </li>
        ))}
      </ol>

      {step === 'goal' && (
        <PlanningGoals
          draft={draft}
          onChange={onChange}
          profile={base.profile}
          today={today}
          showMissing={attempted}
          taken={base.goals.map((goal) => goal.id)}
        />
      )}
      {step === 'time' && (
        <PlanningTime
          time={draft.time}
          onChange={(time) => onChange({ ...draft, time })}
          errors={timeIssues}
          recent={prefill === null ? null : recentHours(prefill.history)}
        />
      )}
      {assessment !== null && goals !== null && (
        <PlanningAssessment
          goals={goals}
          assessment={assessment}
          onOption={(goalId, option) => onChange(withOption(draft, goalId, option, today))}
        />
      )}

      {(blocked || error) && (
        <p className="error" role="alert">
          {blocked ? checkFields() : error}
        </p>
      )}

      <div className="planning__nav">
        <button type="button" disabled={busy} onClick={back}>
          {step === 'goal' ? leave.label : t('Zurück')}
        </button>
        <button type="button" className="cta cta--button" disabled={busy} onClick={forward}>
          {busy ? t('Speichert…') : forwardLabel}
        </button>
      </div>
    </div>
  )
}
