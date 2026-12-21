import type { Forecast, ForecastOption, Goal } from '../../coach/types.ts'
import { showRange } from '../../coach/forecast.ts'
import { perLang, t } from '../../coach/lang.ts'
import type { Assessment } from '../planning.ts'
import { SeasonBand } from './SeasonBand.tsx'

const VERDICT_LABEL: Record<Forecast['verdict'], string> = perLang(() => ({
  likely: t('wahrscheinlich'),
  possible: t('möglich'),
  unlikely: t('unwahrscheinlich'),
}))

type Props = {
  readonly goals: readonly Goal[]
  readonly assessment: Assessment
  readonly onOption: (goalId: string, option: ForecastOption) => void
}

const GoalAssessment = ({ goal, entry, onOption }: { goal: Goal; entry: Forecast } & Pick<Props, 'onOption'>) => (
  <article className="goal">
    <div className="goal__head">
      <strong>{goal.label}</strong>
      <span className={`badge badge--${entry.verdict}`}>{VERDICT_LABEL[entry.verdict]}</span>
    </div>
    {entry.range !== null && <p className="goal__value">{t`Schätzung: ${showRange(goal, entry.range)}`}</p>}
    <p className="goal__message">{entry.message}</p>
    {entry.options.length > 0 && (
      <div className="planning__options">
        {entry.options.map((option) =>
          option.value === undefined ? (
            <p key={option.kind} className="goal__message">
              {option.text}
            </p>
          ) : (
            <button key={option.kind} type="button" onClick={() => onOption(goal.id, option)}>
              {option.text}
            </button>
          ),
        )}
      </div>
    )}
  </article>
)

export const PlanningAssessment = ({ goals, assessment, onOption }: Props) => (
  <fieldset>
    <legend>{t('Einschätzung')}</legend>
    {goals.length === 0 && (
      <p className="hint">
        {t('Ohne Ziel wechselt der Plan Grundlage und Aufbau in Vier-Wochen-Blöcken und setzt ab und zu eine Standortbestimmung.')}
      </p>
    )}
    {goals.map((goal) => {
      const entry = assessment.forecast.find((forecast) => forecast.goalId === goal.id)
      return entry ? <GoalAssessment key={goal.id} goal={goal} entry={entry} onOption={onOption} /> : null
    })}
    <SeasonBand season={assessment.season} note={assessment.note} />
    {assessment.firstTest && <p className="hint">{t('Erste Woche: Test. Danach wird die Einschätzung genauer.')}</p>}
  </fieldset>
)
