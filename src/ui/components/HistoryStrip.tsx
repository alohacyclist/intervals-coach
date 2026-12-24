import type { AdherenceDay, AdherenceStatus } from '../../coach/types.ts'
import { SPORT_LABELS } from '../../coach/types.ts'
import { ExecutionCard, comparable } from './ExecutionCard.tsx'
import { WeekShare } from './WeekShare.tsx'
import { t } from '../../coach/lang.ts'

const STATUS_LABEL: Readonly<Record<AdherenceStatus, string>> = {
  done: t('geplant und absolviert'),
  race: t('Rennen'),
  switched: t('anders trainiert als geplant'),
  missed: t('geplant, nicht absolviert'),
  open: t('heute, noch offen'),
  unplanned: t('spontan trainiert'),
  rest: t('Ruhetag'),
}

/** The status as a shape, so it reads without colour, on touch and aloud. */
export const STATUS_MARK: Readonly<Record<AdherenceStatus, string>> = {
  done: '✓',
  race: '⚑',
  switched: '↔',
  missed: '✕',
  open: '○',
  unplanned: '+',
  rest: '·',
}

/** Every status a day can carry, so no mark in the strip goes unexplained. */
const LEGEND = Object.keys(STATUS_MARK) as readonly AdherenceStatus[]

const sportOf = (day: AdherenceDay): string =>
  day.completedSport && day.completedSport !== 'Other' ? SPORT_LABELS[day.completedSport] : 'Training'

const detail = (day: AdherenceDay): string => {
  const date = `${day.date.slice(8, 10)}.${day.date.slice(5, 7)}.`
  const planned = day.planned.length > 0 ? t`geplant: ${day.planned.join(t(' oder '))}` : t('nichts geplant')
  const load = day.estimated ? t`~${day.load} TSS, aus Tempo geschätzt` : `${day.load} TSS`
  const done = day.completed ? `${sportOf(day)}: ${day.completed} (${load})` : t('kein Training')
  return `${date} — ${planned} · ${done}`
}

/** The most recent day that carried a proposal and is over, which is what the athlete asks about. */
const lastPlanned = (history: readonly AdherenceDay[]): AdherenceDay | undefined =>
  [...history].reverse().find((day) => day.planned.length > 0 && day.status !== 'open')

export const HistoryStrip = ({ history }: { readonly history: readonly AdherenceDay[] }) => {
  const last = lastPlanned(history)
  const trained = history.filter((day) => day.load > 0).length
  // Today's session already shows its comparison on today's card.
  const today = history[history.length - 1]?.date
  const compare =
    last && last.status === 'done' && last.date !== today && last.activityId && comparable(last.templateId)
      ? { activityId: last.activityId, templateId: last.templateId, date: last.date }
      : null

  return (
    <section className="history">
      <div className="history__head">
        <h2>{t('Letzte 7 Tage')}</h2>
        <span className="history__summary">{trained === 1 ? t('1 Tag trainiert') : t`${trained} Tage trainiert`}</span>
      </div>

      <ol className="history__strip">
        {history.map((day) => (
          <li key={day.date} className={`history__day history__day--${day.status}`} title={detail(day)}>
            <span className="history__weekday">{day.weekday}</span>
            <span className="history__load">{day.load > 0 ? `${day.estimated ? '~' : ''}${day.load}` : '–'}</span>
            <span className="history__mark" aria-hidden="true">
              {STATUS_MARK[day.status]}
            </span>
            <span className="sr-only">
              {STATUS_LABEL[day.status]}, {detail(day)}
            </span>
          </li>
        ))}
      </ol>

      {/* A legend is understood once; after that it is only chrome above the data. */}
      <details className="disclose history__key">
        <summary>{t('Legende')}</summary>
        <p className="history__legend">
          <span>{t('Zahl: Belastung (TSS), ~ geschätzt')}</span>
          {LEGEND.map((status) => (
            <span key={status}>
              <i className={`history__dot history__day--${status}`} aria-hidden="true">
                {STATUS_MARK[status]}
              </i>{' '}
              {STATUS_LABEL[status]}
            </span>
          ))}
        </p>
      </details>

      {last && (
        <p className="history__last">
          {t('Zuletzt geplant: ')}<strong>{last.planned.join(t(' oder '))}</strong>{t(' am')}{' '}
          {last.date.slice(8, 10)}.{last.date.slice(5, 7)}. —{' '}
          {last.status === 'done' ? (
            <span className="history__ok">
              {t('absolviert')}
              {last.compliance !== null && t` (${Math.round(last.compliance)} % Übereinstimmung)`}
            </span>
          ) : last.status === 'switched' || last.status === 'race' ? (
            <span className="history__alt">
              {t('stattdessen ')}{sportOf(last)}: {last.completed}
            </span>
          ) : (
            <span className="history__miss">{t('nicht absolviert')}</span>
          )}
        </p>
      )}

      <WeekShare history={history} />

      {compare && (
        <ExecutionCard activityId={compare.activityId} templateId={compare.templateId} date={compare.date} />
      )}
    </section>
  )
}
