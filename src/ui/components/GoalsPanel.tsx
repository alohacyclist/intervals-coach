import type { Forecast, Goal } from '../../coach/types.ts'
import { formatClock } from '../../coach/dates.ts'
import { formatDistance } from '../../coach/format.ts'
import { goalAhead } from '../../coach/phase.ts'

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

const germanDate = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`

const remaining = (goal: Goal, weeksLeft: number | null): string => {
  if (goal.targetDate === undefined) return 'ohne Zieldatum'
  const weeks = Math.round(weeksLeft ?? 0)
  return `noch ${weeks} Woche${weeks === 1 ? '' : 'n'} · bis ${germanDate(goal.targetDate)}`
}

/** A finished goal is a result: what it ended at, and when. */
const outcomeText = (goal: Goal, outcome: NonNullable<Goal['outcome']>): string => {
  const value = goal.kind === 'ftp' ? `${outcome.value} W` : formatClock(outcome.value)
  const distance = goal.distanceKm === undefined ? '' : ` auf ${formatDistance(goal.sport, goal.distanceKm)}`
  return `Ergebnis ${value}${distance} · ${germanDate(outcome.date)}`
}

/** A goal whose day is gone and whose result nobody entered yet. */
const openResult = (goal: Goal, today: string): boolean => goal.outcome === undefined && !goalAhead(goal, today)

const targetText = (goal: Goal): string => {
  if (goal.kind === 'ftp') return `Ziel ${goal.targetValue} W`
  const distance = goal.distanceKm === undefined ? '' : ` auf ${formatDistance(goal.sport, goal.distanceKm)}`
  return `Ziel ${formatClock(goal.targetValue)}${distance}`
}

/** Goals still ahead first; the ones that are over below them. */
const ordered = (goals: readonly Goal[], today: string): readonly Goal[] => [
  ...goals.filter((goal) => goalAhead(goal, today)),
  ...goals.filter((goal) => openResult(goal, today)),
  ...goals.filter((goal) => goal.outcome !== undefined),
]

const valueText = (goal: Goal, assessment: Forecast | undefined, today: string): string => {
  if (goal.outcome) return outcomeText(goal, goal.outcome)
  if (openResult(goal, today) && goal.targetDate) return `${targetText(goal)} · war am ${germanDate(goal.targetDate)}`
  return `${goalValue(goal, assessment?.currentValue ?? goal.currentValue)} · ${remaining(goal, assessment?.weeksLeft ?? null)}`
}

type Props = {
  readonly goals: readonly Goal[]
  readonly forecast: readonly Forecast[]
  readonly today: string
}

export const GoalsPanel = ({ goals, forecast, today }: Props) => (
  <section className="goals">
    <h2>Ziele</h2>
    {!goals.some((goal) => goalAhead(goal, today)) && (
      <p className="goal__message">
        Kein konkretes Ziel – fit bleiben. Der Plan wechselt Grundlage und Aufbau in
        Vier-Wochen-Blöcken; ein Ziel legst du in den Einstellungen an.
      </p>
    )}
    {ordered(goals, today).map((goal) => {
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
            {goal.outcome && <span className="badge badge--done">abgeschlossen</span>}
            {openResult(goal, today) && <span className="badge">vorbei</span>}
          </div>
          <p className="goal__value">{valueText(goal, assessment, today)}</p>
          {openResult(goal, today) && <p className="goal__message">Ergebnis noch offen.</p>}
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
