import { useState } from 'react'
import type { Progress } from '../../coach/types.ts'
import { milestoneDetails, milestonesOf, nextStep, weekStreak } from '../../coach/milestones.ts'
import type { MilestoneDetail, MilestoneKind } from '../../coach/milestones.ts'
import { t } from '../../coach/lang.ts'

const LABELS: Readonly<Record<MilestoneKind, string>> = {
  sessions: t('Einheiten'),
  hours: t('Stunden'),
  week: t('Stärkste Woche'),
  fitness: t('Fitness-Bestwert'),
  levels: t('Stufen ganz oben'),
}

/** Where the athlete stands on one milestone, in a line. */
const standing = (detail: MilestoneDetail): string => {
  switch (detail.kind) {
    case 'sessions':
      return t`${detail.current} Einheiten im gewählten Zeitraum.`
    case 'hours':
      return t`${detail.current} Stunden im gewählten Zeitraum.`
    case 'week':
      return detail.current > 0 ? t`Deine stärkste abgeschlossene Woche: ${detail.current} TSS.` : t('Noch keine abgeschlossene Woche.')
    case 'fitness':
      return t`Höchster Fitnesswert im Zeitraum: ${detail.current}, heute ${detail.today ?? 0}.`
    case 'levels':
      return t`${detail.current} deiner Stufen sind ganz oben.`
  }
}

/** What to do for the next one — said plainly, and never as a call to pile on load. */
const wayThere = (detail: MilestoneDetail): string => {
  switch (detail.kind) {
    case 'sessions':
      return detail.next === null
        ? t('Alle Marken erreicht.')
        : t`Noch ${detail.missing ?? 0} bis ${detail.next}: jede absolvierte Einheit zählt, auch die kurze und die lockere.`
    case 'hours':
      return detail.next === null
        ? t('Alle Marken erreicht.')
        : t`Noch ${detail.missing ?? 0} bis ${detail.next}: jede trainierte Stunde zählt, in jeder Sportart.`
    case 'week':
      return t`Eine neue Bestmarke gibt es für eine abgeschlossene Woche mit mehr als ${detail.current} TSS. Die kommt mit dem Plan – eine Woche extra vollzupacken bringt nur Müdigkeit.`
    case 'fitness':
      return t`Ein neuer Bestwert braucht ${detail.missing ?? 1} Punkte mehr als heute. Fitness steigt, wenn du über Wochen regelmäßig trainierst; sie fällt in Pausen und beim Tapern, und das ist gewollt.`
    case 'levels':
      return detail.next === null
        ? t('Alle Stufen sind oben – die Einheiten wachsen jetzt über die Schwelle.')
        : t`Noch ${detail.missing ?? 0} bis alle ${detail.next} oben sind: eine Stufe steigt, sobald du in einer Einheit jedes Intervall voll und im Zielbereich hältst.`
  }
}

const Detail = ({ detail }: { readonly detail: MilestoneDetail }) => (
  <>
    <strong>{LABELS[detail.kind]}</strong>
    <span>{standing(detail)}</span>
    <span className="milestones__way">{wayThere(detail)}</span>
    {detail.steps && (
      <span className="milestones__steps">
        {detail.steps.map((step) => (
          <i key={step.value} className={step.reached ? 'milestones__step milestones__step--on' : 'milestones__step'}>
            {step.reached && <span aria-hidden="true">✓ </span>}
            {step.value}
            {step.reached && <span className="sr-only"> {t('erreicht')}</span>}
          </i>
        ))}
      </span>
    )}
  </>
)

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
  const details = milestoneDetails(progress)
  // The badge under the cursor or the finger; on a phone a tap pins it, a second tap lets go.
  const [shown, setShown] = useState<MilestoneKind | null>(null)
  const [pinned, setPinned] = useState<MilestoneKind | null>(null)
  const active = details.find((detail) => detail.kind === (shown ?? pinned)) ?? null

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
          <li key={mark.kind}>
            <button
              type="button"
              className={mark.reached ? 'badge-hex badge-hex--on' : 'badge-hex'}
              aria-pressed={pinned === mark.kind}
              aria-describedby="milestone-detail"
              onMouseEnter={() => setShown(mark.kind)}
              onMouseLeave={() => setShown(null)}
              onFocus={() => setShown(mark.kind)}
              onBlur={() => setShown(null)}
              onClick={() => setPinned((current) => (current === mark.kind ? null : mark.kind))}
            >
              <b className="readout">{mark.value}</b>
              <span>{LABELS[mark.kind]}</span>
              {!mark.reached && <span className="sr-only">{t('noch offen')}</span>}
            </button>
          </li>
        ))}
      </ul>

      {/* One box, two readings: the next step while nothing is asked, the badge's own story when one is. */}
      <div id="milestone-detail" className="milestones__next" aria-live="polite">
        {active ? (
          <Detail detail={active} />
        ) : next ? (
          <>
            <p>
              <strong>
                {next.kind === 'sessions' ? t`Als Nächstes: ${next.target} Einheiten` : t`Als Nächstes: ${next.target} Stunden`}
              </strong>
              <span className="readout">
                {next.current} / {next.target}
              </span>
            </p>
            <progress max={next.target} value={next.current} />
            <small className="milestones__hint">{t('Abzeichen antippen oder überfahren: was es bedeutet und wie du das nächste erreichst.')}</small>
          </>
        ) : (
          <small className="milestones__hint">{t('Abzeichen antippen oder überfahren: was es bedeutet und wie du das nächste erreichst.')}</small>
        )}
      </div>

      <details className="disclose milestones__all">
        <summary>{t('Alle Meilensteine')}</summary>
        <ul>
          {details.map((detail) => (
            <li key={detail.kind}>
              <Detail detail={detail} />
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}
