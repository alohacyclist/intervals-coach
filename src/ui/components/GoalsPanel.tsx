import type { Forecast, Goal } from '../../coach/types.ts'
import { formatClock } from '../../coach/dates.ts'
import { formatDistance } from '../../coach/format.ts'

const VERDICT_LABEL: Record<Forecast['verdict'], string> = {
  likely: 'wahrscheinlich',
  possible: 'möglich',
  unlikely: 'unwahrscheinlich',
}

/** Where the athlete stands now, not where they stood when the plan was set up. */
const goalValue = (goal: Goal, current: number): string =>
  goal.kind === 'ftp'
    ? `${current} W → ${goal.targetValue} W`
    : `${formatClock(current)} → ${formatClock(goal.targetValue)}${goal.distanceKm === undefined ? '' : ` auf ${formatDistance(goal.sport, goal.distanceKm)}`}`

const remaining = (goal: Goal, weeksLeft: number | null): string => {
  if (goal.targetDate === undefined) return 'ohne Zieldatum'
  const weeks = Math.round(weeksLeft ?? 0)
  return `noch ${weeks} Woche${weeks === 1 ? '' : 'n'} · bis ${goal.targetDate.slice(8, 10)}.${goal.targetDate.slice(5, 7)}.${goal.targetDate.slice(0, 4)}`
}

type Props = {
  readonly goals: readonly Goal[]
  readonly forecast: readonly Forecast[]
}

export const GoalsPanel = ({ goals, forecast }: Props) => (
  <section className="goals">
    <h2>Ziele</h2>
    {goals.length === 0 && (
      <p className="goal__message">
        Kein konkretes Ziel – fit bleiben. Der Plan wechselt Grundlage und Aufbau in
        Vier-Wochen-Blöcken; ein Ziel legst du in den Einstellungen an.
      </p>
    )}
    {goals.map((goal) => {
      const assessment = forecast.find((entry) => entry.goalId === goal.id)
      return (
        <article key={goal.id} className="goal">
          <div className="goal__head">
            <strong>{goal.label}</strong>
            {assessment && (
              <span className={`badge badge--${assessment.verdict}`}>
                {VERDICT_LABEL[assessment.verdict]}
              </span>
            )}
          </div>
          <p className="goal__value">
            {goalValue(goal, assessment?.currentValue ?? goal.currentValue)} ·{' '}
            {remaining(goal, assessment?.weeksLeft ?? null)}
          </p>
          {assessment && <p className="goal__message">{assessment.message}</p>}
          {assessment && assessment.options.length > 0 && (
            <ul className="goal__options">
              {assessment.options.map((option) => (
                <li key={option.kind}>{option.text}</li>
              ))}
            </ul>
          )}
        </article>
      )
    })}
  </section>
)
