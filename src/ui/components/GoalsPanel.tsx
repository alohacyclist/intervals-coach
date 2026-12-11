import type { Forecast, Goal, GoalOption } from '../../coach/types.ts'
import { formatClock } from '../../coach/dates.ts'
import { formatDistance } from '../../coach/format.ts'
import { goalAhead } from '../../coach/phase.ts'
import { t } from '../../coach/lang.ts'
import { GoalAdjust } from './GoalAdjust.tsx'

const VERDICT_LABEL: Record<Forecast['verdict'], string> = {
  likely: t('wahrscheinlich'),
  possible: t('möglich'),
  unlikely: t('unwahrscheinlich'),
}

const onDistance = (goal: Goal): string =>
  goal.distanceKm === undefined ? '' : t` auf ${formatDistance(goal.sport, goal.distanceKm)}`

/** Where the athlete stands now, not where they stood when the plan was set up. */
const goalValue = (goal: Goal, current: number): string =>
  goal.kind === 'ftp'
    ? `${current} W → ${goal.targetValue} W`
    : `${formatClock(current)} → ${formatClock(goal.targetValue)}${onDistance(goal)}`

const germanDate = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`

const remaining = (goal: Goal, weeksLeft: number | null): string => {
  if (goal.targetDate === undefined) return t('ohne Zieldatum')
  const weeks = Math.round(weeksLeft ?? 0)
  const until = germanDate(goal.targetDate)
  return weeks === 1 ? t`noch 1 Woche · bis ${until}` : t`noch ${weeks} Wochen · bis ${until}`
}

/** A finished goal is a result: what it ended at, and when. */
const outcomeText = (goal: Goal, outcome: NonNullable<Goal['outcome']>): string => {
  const value = goal.kind === 'ftp' ? `${outcome.value} W` : formatClock(outcome.value)
  return t`Ergebnis ${value}${onDistance(goal)} · ${germanDate(outcome.date)}`
}

/** A goal whose day is gone and whose result nobody entered yet. */
const openResult = (goal: Goal, today: string): boolean => goal.outcome === undefined && !goalAhead(goal, today)

const targetText = (goal: Goal): string =>
  goal.kind === 'ftp' ? t`Ziel ${goal.targetValue} W` : t`Ziel ${formatClock(goal.targetValue)}${onDistance(goal)}`

/** Goals still ahead first; the ones that are over below them. */
const ordered = (goals: readonly Goal[], today: string): readonly Goal[] => [
  ...goals.filter((goal) => goalAhead(goal, today)),
  ...goals.filter((goal) => openResult(goal, today)),
  ...goals.filter((goal) => goal.outcome !== undefined),
]

const valueText = (goal: Goal, assessment: Forecast | undefined, today: string): string => {
  if (goal.outcome) return outcomeText(goal, goal.outcome)
  if (openResult(goal, today) && goal.targetDate) return t`${targetText(goal)} · war am ${germanDate(goal.targetDate)}`
  return `${goalValue(goal, assessment?.currentValue ?? goal.currentValue)} · ${remaining(goal, assessment?.weeksLeft ?? null)}`
}

type Props = {
  readonly goals: readonly Goal[]
  readonly forecast: readonly Forecast[]
  readonly today: string
  /** No goal lies ahead any more: the plan keeps the athlete fit until a new one is set. */
  readonly idle: boolean
  readonly options: readonly GoalOption[]
  readonly onAdjusted: () => void
}

type EntryProps = Pick<Props, 'forecast' | 'today' | 'options' | 'onAdjusted'> & { readonly goal: Goal }

const GoalEntry = ({ goal, forecast, today, options, onAdjusted }: EntryProps) => {
  const assessment = forecast.find((entry) => entry.goalId === goal.id)
  const offered = options.filter((option) => option.goalId === goal.id)
  // A new target or a later date is one tap where it can be worked out; only then the sentence is spared.
  const hints = (assessment?.options ?? []).filter((option) => offered.length === 0 || option.kind === 'more-time')
  return (
    <article className="goal">
      <div className="goal__head">
        <strong>{goal.label}</strong>
        {assessment && <span className={`badge badge--${assessment.verdict}`}>{VERDICT_LABEL[assessment.verdict]}</span>}
        {goal.outcome && <span className="badge badge--done">{t('abgeschlossen')}</span>}
        {openResult(goal, today) && <span className="badge">{t('vorbei')}</span>}
      </div>
      <p className="goal__value">{valueText(goal, assessment, today)}</p>
      {openResult(goal, today) && <p className="goal__message">{t('Ergebnis noch offen.')}</p>}
      {assessment && <p className="goal__message">{assessment.message}</p>}
      {hints.length > 0 && (
        <ul className="goal__options">
          {hints.map((option) => (
            <li key={option.kind}>{option.text}</li>
          ))}
        </ul>
      )}
      {offered.map((option) => (
        <GoalAdjust key={option.goalId} goal={goal} option={option} onAdjusted={onAdjusted} />
      ))}
    </article>
  )
}

export const GoalsPanel = ({ goals, forecast, today, idle, options, onAdjusted }: Props) => (
  <section className="goals">
    <h2>{t('Ziele')}</h2>
    {idle && (
      <p className="goal__message">
        {t('Kein konkretes Ziel – fit bleiben. Der Plan wechselt Grundlage und Aufbau in Vier-Wochen-Blöcken; ein Ziel legst du in den Einstellungen an.')}
      </p>
    )}
    {ordered(goals, today).map((goal) => (
      <GoalEntry key={goal.id} goal={goal} forecast={forecast} today={today} options={options} onAdjusted={onAdjusted} />
    ))}
  </section>
)
