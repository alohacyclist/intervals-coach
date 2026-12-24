import type { Progress } from '../../coach/types.ts'
import { milestonesOf, nextStep, weekStreak } from '../../coach/milestones.ts'
import type { MilestoneKind } from '../../coach/milestones.ts'
import { t } from '../../coach/lang.ts'

const LABELS: Readonly<Record<MilestoneKind, string>> = {
  sessions: t('Einheiten'),
  hours: t('Stunden'),
  week: t('Stärkste Woche'),
  fitness: t('Fitness-Bestwert'),
  levels: t('Stufen ganz oben'),
}

/**
 * What has been put together in the span shown: a row of weeks, a few marks passed, and
 * the next one in reach. It counts turning up and what the intervals earned — never load
 * for its own sake, so nothing here asks for more than the plan does.
 */
export const Milestones = ({ progress }: { readonly progress: Progress }) => {
  const streak = weekStreak(progress.weeks)
  const marks = milestonesOf(progress)
  const next = nextStep(progress)
  const reached = marks.filter((mark) => mark.reached).length

  return (
    <section className="milestones">
      <div className="milestones__head">
        <h2>{t('Meilensteine')}</h2>
        <span className="readout">{t`${reached} von ${marks.length} erreicht`}</span>
      </div>

      {streak > 1 && (
        <p className="milestones__streak">
          <strong className="readout">{streak}</strong>
          <span>
            {t('Wochen in Folge trainiert')}
            <small>{t('Eine ruhige Woche zählt mit, eine ganz ohne Einheit nicht.')}</small>
          </span>
        </p>
      )}

      <ul className="milestones__marks">
        {marks.map((mark) => (
          <li key={mark.kind} className={mark.reached ? 'badge-hex badge-hex--on' : 'badge-hex'}>
            <b className="readout">{mark.value}</b>
            <span>{LABELS[mark.kind]}</span>
            {!mark.reached && <span className="sr-only">{t('noch offen')}</span>}
          </li>
        ))}
      </ul>

      {next && (
        <div className="milestones__next">
          <p>
            <strong>
              {next.kind === 'sessions' ? t`Als Nächstes: ${next.target} Einheiten` : t`Als Nächstes: ${next.target} Stunden`}
            </strong>
            <span className="readout">
              {next.current} / {next.target}
            </span>
          </p>
          <progress max={next.target} value={next.current} />
        </div>
      )}
    </section>
  )
}
