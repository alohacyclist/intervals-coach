import { useEffect, useState } from 'react'
import type { CoachConfig, Goal, Replan } from '../coach/types.ts'
import { t } from '../coach/lang.ts'
import type { PlanningPrefill } from '../coach/planning.ts'
import { timeAnswersFrom } from '../coach/planning.ts'
import { getPlanningPrefill, putConfig } from './api.ts'
import { PlanningFlow } from './PlanningFlow.tsx'
import type { PlanningDraft } from './planning.ts'
import { openGoals, planningDraftFor, replanBase, timeDraftFrom } from './planning.ts'

/** The planning questions asked again once a goal is over, starting from the goals still ahead. */

type Props = {
  readonly config: CoachConfig
  readonly replan: Replan
  /** How the goal ended; null when the athlete gave none. */
  readonly result: NonNullable<Goal['outcome']> | null
  readonly today: string
  readonly onSaved: (config: CoachConfig) => void
  readonly onCancel: () => void
}

const MAX_GOALS = 2

export const ReplanFlow = ({ config, replan, result, today, onSaved, onCancel }: Props) => {
  const [asked] = useState(() => openGoals(config, replan.goalId, today).slice(0, MAX_GOALS))
  const [draft, setDraft] = useState<PlanningDraft>(() =>
    planningDraftFor(
      asked,
      timeDraftFrom(timeAnswersFrom(config.profile)),
      config.goals.map((goal) => goal.id),
    ),
  )
  const [prefill, setPrefill] = useState<PlanningPrefill | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // The questions work without the history; the assessment is then made from the settings alone.
    getPlanningPrefill()
      .then(setPrefill)
      .catch(() => setPrefill(null))
  }, [])

  const save = async (next: CoachConfig) => {
    setBusy(true)
    setError(null)
    try {
      onSaved(await putConfig(next))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('Speichern fehlgeschlagen'))
      setBusy(false)
    }
  }

  return (
    <section className="onboarding">
      <h1>{t('Neue Planung')}</h1>
      <p className="onboarding__lead">
        {replan.reason === 'reached'
          ? t`${replan.label} ist erreicht. Was kommt als Nächstes?`
          : t`${replan.label} ist vorbei. Was kommt als Nächstes?`}
      </p>
      <PlanningFlow
        base={replanBase(
          config,
          replan.goalId,
          result,
          asked.map((goal) => goal.id),
        )}
        draft={draft}
        onChange={setDraft}
        prefill={prefill}
        today={today}
        busy={busy}
        error={error}
        leave={{ label: t('Abbrechen'), run: onCancel }}
        onSubmit={(next) => void save(next)}
      />
    </section>
  )
}
