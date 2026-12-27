import type { PowerNeed, PowerProfile } from '../../coach/types.ts'
import { t } from '../../coach/lang.ts'

/**
 * Critical power and W′ from the rider's own bests, how far to trust them, and
 * the one effort that would make them better. Where the efforts do not carry a
 * number, the card says which one is missing rather than showing a guess.
 */

const durationText = (seconds: number): string => (seconds < 60 ? t`${seconds} s` : `${seconds / 60} min`)
const dayMonth = (date: string): string => `${date.slice(8, 10)}.${date.slice(5, 7)}.`

/** A tenth above critical power: hard enough to feel, and within the minutes the line holds for. */
const EXAMPLE_ABOVE = 1.1

const needText = ({ reason, seconds, watts }: PowerNeed): string => {
  const duration = durationText(seconds)
  switch (reason) {
    case 'short':
      return t`Es fehlt eine kurze Belastung, die wirklich voll gefahren ist. Fahr ausgeruht einmal ${duration} so hart du kannst, dann lassen sich Critical Power und W′ berechnen.`
    case 'long':
      return t`Es fehlt eine längere Belastung, die wirklich voll gefahren ist. Fahr ausgeruht einmal ${duration} so hart du kannst, dann lassen sich Critical Power und W′ berechnen.`
    case 'refresh':
      return t`Dein Bestwert über ${duration} ist älter als sechs Wochen. Fahr ihn ausgeruht neu; nach dieser Rechnung wären rund ${watts ?? 0} W drin.`
    case 'confirm':
      return t`Bisher tragen nur zwei Belastungen den Wert. Fahr ausgeruht einmal ${duration} voll: Liegst du nahe ${watts ?? 0} W, stimmt er.`
  }
}

const Numbers = ({ model }: { readonly model: NonNullable<PowerProfile['model']> }) => {
  const example = Math.round(model.cp * EXAMPLE_ABOVE)
  const minutes = Math.round((model.wPrimeKj * 1000) / (example - model.cp) / 60)
  return (
    <dl className="power__numbers">
      <div>
        <dt>{t('Critical Power')}</dt>
        <dd>
          <span className="power__value readout">≈ {model.cp} W</span>
          <span className="power__band readout">± {model.cpError} W</span>
          <span className="power__why">
            {t('Die Grenze, unter der eine Belastung stabil bleibt. Sie liegt meist etwas über der FTP und ersetzt sie nicht.')}
          </span>
        </dd>
      </div>
      <div>
        <dt>{t('W′ (Reserve darüber)')}</dt>
        <dd>
          <span className="power__value readout">≈ {Math.round(model.wPrimeKj)} kJ</span>
          <span className="power__band readout">± {Math.max(1, Math.round(model.wPrimeErrorKj))} kJ</span>
          <span className="power__why">
            {t`Für Anstiege, Attacken und kurze Intervalle. Bei ${example} W wäre sie nach rund ${minutes} min aufgebraucht.`}
          </span>
        </dd>
      </div>
    </dl>
  )
}

export const PowerProfileCard = ({ profile }: { readonly profile: PowerProfile }) => {
  const { points, model, need } = profile
  const trust = model === null ? t('noch kein Wert') : model.solid ? t('gut belegt') : t('grob')
  return (
    <section className="power">
      <div className="totals__head">
        <h2>{t('Leistungsprofil Rad')}</h2>
        <span className="totals__span readout">{trust}</span>
      </div>
      {model && <Numbers model={model} />}
      {need && (
        <p className="power__need">
          {needText(need)} {t('Der Plan schlägt den Test an einem passenden Qualitätstag vor.')}
        </p>
      )}
      <table className="power__table">
        <caption className="sr-only">{t('Bestwerte der letzten 90 Tage')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('Dauer')}</th>
            <th scope="col">{t('Gefahren')}</th>
            {model && <th scope="col">{t('Möglich')}</th>}
            <th scope="col">{t('Datum')}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.seconds} className={point.below ? 'power__below' : undefined}>
              <th scope="row">{durationText(point.seconds)}</th>
              <td className="power__watts readout">{point.watts} W</td>
              {model && <td className="readout">{point.expected === null ? '–' : `≈ ${point.expected} W`}</td>}
              <td className="readout">{dayMonth(point.date)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="standing__note">
        {points.some((point) => point.below)
          ? t('Aus deinen Bestwerten der letzten 90 Tage, ohne Laktatmessung. Graue Werte lagen deutlich unter dem Möglichen und zählen nicht mit.')
          : t('Aus deinen Bestwerten der letzten 90 Tage, ohne Laktatmessung.')}
      </p>
    </section>
  )
}
