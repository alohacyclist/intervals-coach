import { useState } from 'react'
import type { ExpectedFtp, PlannedSession, RaceDetails, SessionTier } from '../../coach/types.ts'
import { TIER_LABELS } from '../../coach/types.ts'
import { pushWorkout } from '../api.ts'
import { WorkoutProfile } from './WorkoutProfile.tsx'
import { Term } from './Term.tsx'
import { SportIcon } from './SportIcon.tsx'
import { RaceTarget } from './RaceTarget.tsx'
import { locale, t } from '../../coach/lang.ts'
import { bandText, proofText, sinceText } from '../expected-ftp-text.ts'

type Props = {
  readonly session: PlannedSession
  readonly date: string
  readonly recommended: boolean
  /** Trained today from this very proposal. */
  readonly done: boolean
  /** Durations of the versions already on the calendar. */
  readonly scheduledMinutes: readonly number[]
  /** Named so the button says where the workout actually ends up. */
  readonly destinations: readonly string[]
  /** Today's wish, sent along so the push rebuilds the plan that was on screen. */
  readonly intent?: string
  /** Today's time, sent along for the same reason. */
  readonly minutesToday?: number
  /** Where today's lengthened work begins, for the same reason. */
  readonly coreAt?: number
  /** False when the surrounding day already carries this session's name as its heading. */
  readonly titled?: boolean
  /** Lets the surrounding day show the version chosen here. */
  readonly onTier?: (tier: SessionTier) => void
  /** A changed race-day target rebuilds the plan around it. */
  readonly onPlanChanged?: () => void
}

type PushState = { readonly status: 'idle' | 'busy' | 'error'; readonly message?: string }

const decimal = (value: number): string =>
  value.toLocaleString(locale(), { maximumFractionDigits: 1 })

/** A test ridden towards a number is paced; one ridden blind is burnt in the first five minutes. */
const TestTarget = ({ target }: { readonly target: ExpectedFtp }) => (
  <div className="session__target">
    <p className="readout">
      {t`Richtwert: rund ${target.testWatts} W über die 20 Minuten. Das ergäbe eine FTP von ≈ ${target.value} W (${bandText(target)}).`}
    </p>
    <p>{[proofText(target), sinceText(target)].filter(Boolean).join(' ')}</p>
  </div>
)

/** A race has no push button: it happens on Zwift, not from the calendar. */
const raceFacts = (race: RaceDetails): string =>
  [
    race.distanceKm === null ? t('Route noch offen') : `${decimal(race.distanceKm)} km`,
    race.elevationM === null ? null : `${race.elevationM} hm`,
    race.race.route ? `${race.race.laps} ${race.race.laps === 1 ? t('Runde') : t('Runden')}` : null,
    race.rough ? t('grobe Schätzung') : t`geschätzt aus ${race.basedOn} Rennen`,
  ]
    .filter(Boolean)
    .join(' · ')

/** The usual day is what the athlete sees first — unless they said they have more time. */
const preferredTier = (session: PlannedSession): SessionTier => {
  const variants = session.variants
  if (variants.some((variant) => variant.tier === 'extra')) return 'extra'
  const normal = variants.find((variant) => variant.tier === 'normal')
  return normal?.tier ?? variants[variants.length - 1]?.tier ?? 'max'
}

export const SessionCard = ({
  session,
  date,
  recommended,
  done,
  scheduledMinutes,
  destinations,
  intent,
  minutesToday,
  coreAt,
  titled = true,
  onTier,
  onPlanChanged,
}: Props) => {
  const [push, setPush] = useState<PushState>({ status: 'idle' })
  const [sent, setSent] = useState<readonly number[]>([])
  const [tier, setTier] = useState<SessionTier>(() => preferredTier(session))

  const variants = session.variants
  const active = variants.find((variant) => variant.tier === tier) ?? variants[variants.length - 1]
  const steps = active?.humanSteps ?? session.humanSteps
  const profile = active?.profile ?? []
  const trimmed = active !== undefined && active.cuts.length > 0
  const minutes = active?.minutes ?? session.template.minutes
  // Per version: sending all of them is how an athlete keeps the day open.
  const onCalendar = (length: number) => [...scheduledMinutes, ...sent].includes(length)

  const choose = (next: SessionTier) => {
    setTier(next)
    onTier?.(next)
    setPush({ status: 'idle' })
  }

  const onPush = async () => {
    setPush({ status: 'busy' })
    try {
      await pushWorkout(date, session.template.id, tier, intent, minutesToday, coreAt)
      setSent((previous) => [...previous, minutes])
      setPush({ status: 'idle' })
    } catch (error) {
      setPush({ status: 'error', message: error instanceof Error ? error.message : t('Fehler') })
    }
  }

  const stepList = (
    <ol className="steps">
      {steps.map((step, index) => {
        // "12min @ 276-291 W" reads as a table, so the duration keeps its own column.
        const [duration, ...target] = step.split(' @ ')
        return (
          <li key={`${session.template.id}-${tier}-${index}`}>
            <span>{duration}</span>
            {target.length > 0 && <em>{target.join(' @ ')}</em>}
          </li>
        )
      })}
    </ol>
  )

  return (
    <article
      className={`session ${recommended ? 'session--recommended' : ''} ${done ? 'session--done' : ''}`}
    >
      <div className="session__head">
        {/* Without a title the day's pick tile above already shows sport and star. */}
        {titled && <SportIcon sport={session.sport} />}
        {titled && recommended && <span className="badge badge--pick">{t('★ empfohlen')}</span>}
        {done && <span className="badge badge--done">{t('✓ Erledigt')}</span>}
        <span className="session__meta">
          <Term term="tss">{active?.load ?? session.template.load}{t(' TSS')}</Term>
        </span>
      </div>

      {titled && <h3>{active?.name ?? session.template.name}</h3>}
      {/* The pick says why in one line; an alternative keeps it with the rest of the why. */}
      {recommended && <p className="session__reason">{session.reason}</p>}
      {session.race && <p className="session__race readout">{raceFacts(session.race)}</p>}
      {session.testTarget && !done && <TestTarget target={session.testTarget} />}
      {session.racePlan && onPlanChanged && <RaceTarget details={session.racePlan} onChanged={onPlanChanged} />}

      {variants.length > 1 ? (
        <div className="variants" role="group" aria-label={t('Dauer wählen')}>
          {variants.map((variant) => (
            <button
              key={variant.tier}
              type="button"
              className={
                variant.tier === tier ? 'variants__pick variants__pick--on' : 'variants__pick'
              }
              aria-pressed={variant.tier === tier}
              onClick={() => choose(variant.tier)}
            >
              {variant.minutes}{t(' min')}{' '}
              <span>
                {TIER_LABELS[variant.tier]}
                {onCalendar(variant.minutes) && ' ✓'}
              </span>
            </button>
          ))}
        </div>
      ) : titled ? (
        <p className="session__duration readout">
          {active?.minutes ?? session.template.minutes}{t(' min')}
        </p>
      ) : null}

      {profile.length > 0 && <WorkoutProfile profile={profile} minutes={minutes} />}

      {/* The shape answers "how hard is this"; the table answers "what exactly",
          which is only asked once the session is chosen. Without a profile to
          stand in for it, the table is the only reading and stays open. */}
      {profile.length > 0 ? (
        <details className="disclose session__steps">
          <summary>{t('Schritte im Detail')}</summary>
          {stepList}
        </details>
      ) : (
        stepList
      )}

      {/* The one sentence why stays above; the coaching prose is a tap away. */}
      <details className="disclose session__why">
        <summary>{t('Warum diese Einheit')}</summary>
        {!recommended && <p className="session__note">{session.reason}</p>}
        {active?.added && active.added.length > 0 && (
          <p className="session__note">
            {active.added.join(' · ')}{t('. Intervalle und Zielwerte bleiben unverändert — die zusätzliche Zeit ist lockere Grundlage, kein zweiter Reiz.')}
          </p>
        )}
        {trimmed && (
          <p className="session__note">
            {active?.cuts.join(' · ')}{t('. Intervalllänge und Zielwerte bleiben unverändert — nur das Volumen sinkt. Fehlen dabei Intervalle, zählt sie nicht für die nächste Stufe.')}
          </p>
        )}
        <p className="session__note">{session.template.coachNote}</p>
      </details>

      {done || session.race ? null : onCalendar(minutes) ? (
        <p className="session__sent readout">{t('✓ Diese Fassung ist im Kalender')}</p>
      ) : (
        <button type="button" className="session__push" onClick={onPush} disabled={push.status === 'busy'}>
          {push.status === 'busy'
            ? t('Sende…')
            : destinations.length > 0
              ? t`→ Kalender + ${destinations.join(', ')}`
              : t('→ Kalender')}
        </button>
      )}
      {push.status === 'error' && <p className="error" role="alert">{push.message}</p>}
      <p className="sr-only" role="status">
        {push.status === 'busy' ? t('Wird an den Kalender gesendet…') : sent.includes(minutes) ? t('Diese Fassung ist jetzt im Kalender.') : ''}
      </p>
    </article>
  )
}
