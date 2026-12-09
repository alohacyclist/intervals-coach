import type { SeasonWeek } from '../../coach/types.ts'
import { perLang, t } from '../../coach/lang.ts'

/**
 * Where the season stands. Every week here follows from the plan start and the
 * goal date, so this is the one view that does not move when a session does —
 * which is exactly what makes it worth looking at in October.
 */

type Props = {
  readonly season: readonly SeasonWeek[]
  /** One sentence when the plan leaves the base work out. */
  readonly note?: string | null
}

const label = (week: SeasonWeek): string => `${week.start.slice(8, 10)}.${week.start.slice(5, 7)}.`

const BLOCK_LABELS: Readonly<Record<SeasonWeek['block'], string>> = perLang(() => ({
  ENTRY: t('Einstieg'),
  VOLUME: t('Umfang'),
  BUILD: t('Aufbau'),
  RACE: t('Wettkampf'),
}))

const blockLabel = (week: SeasonWeek): string => {
  if (week.focus === 'THRESHOLD') return t('Aufbau · Schwelle')
  if (week.focus === 'VO2') return t('Aufbau · VO₂max')
  return BLOCK_LABELS[week.block]
}

const weekLabel = (week: SeasonWeek): string => {
  if (week.recovery) return t`${blockLabel(week)}, Erholungswoche`
  if (week.phase === 'TAPER') return t`${blockLabel(week)}, Tapering`
  return blockLabel(week)
}

export const SeasonBand = ({ season, note }: Props) => {
  if (season.length === 0) return null

  const goal = season.find((week) => week.goalWeek)
  const current = season.find((week) => week.current)

  return (
    <figure className="chart">
      <figcaption className="chart__head">
        <span className="chart__title">{t('Saison')}</span>
        <span className="chart__span readout">
          {goal ? t`${season.length} Wochen bis zum Ziel` : t`${season.length} Wochen voraus`}
        </span>
      </figcaption>

      <ol className="band" aria-label={t('Blöcke der kommenden Wochen')}>
        {season.map((week) => (
          <li
            key={week.start}
            className={`band__week band__week--${week.recovery ? 'recovery' : week.phase.toLowerCase()} ${
              week.current ? 'band__week--current' : ''
            } ${week.goalWeek ? 'band__week--goal' : ''}`}
            title={t`Woche ab ${label(week)} — ${weekLabel(week)}${week.goalWeek ? t(', Zielwoche') : ''}`}
          >
            <span className="band__label readout">{label(week)}</span>
          </li>
        ))}
      </ol>

      {current && (
        <p className="band__now">
          <strong>{t`Jetzt: ${weekLabel(current)}`}</strong>
          {note ? ` ${note}` : ''}
        </p>
      )}

      <p className="chart__legend">
        <span>
          <i className="chart__key chart__key--current" />{t(' aktuelle Woche')}
        </span>
        <span>
          <i className="chart__key chart__key--recovery" />{t(' Erholungswoche')}
        </span>
        {goal ? (
          <span>{t('Zielwoche ab ')}{label(goal)}</span>
        ) : (
          <span>
            {label(season[0]!)}{t(' bis ')}{label(season[season.length - 1]!)}
          </span>
        )}
      </p>
    </figure>
  )
}
