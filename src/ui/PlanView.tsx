import { useCallback, useEffect, useRef, useState } from 'react'
import type { CoachConfig, Goal, Plan, PlannedDay } from '../coach/types.ts'
import { ApiError, EXPIRED_SESSION_URL, getConfig, getPlan } from './api.ts'
import type { Me } from './api.ts'
import { DataIssueBanner } from './components/DataIssueBanner.tsx'
import { HistoryStrip } from './components/HistoryStrip.tsx'
import { ThresholdCard } from './components/ThresholdCard.tsx'
import { DestinationBar } from './components/DestinationBar.tsx'
import { StateHeader } from './components/StateHeader.tsx'
import { MetricsPanel } from './components/MetricsPanel.tsx'
import { todaySummary } from '../coach/wording.ts'
import { StillOpen } from './components/StillOpen.tsx'
import { WeekHead } from './components/WeekHead.tsx'
import { WeekLine } from './components/WeekLine.tsx'
import { DayCard } from './components/DayCard.tsx'
import { SettingsPanel } from './components/SettingsPanel.tsx'
import { stravaResult } from './components/StravaPanel.tsx'
import { BreakBar } from './components/BreakBar.tsx'
import { ZrlPanel } from './components/ZrlPanel.tsx'
import { zrlRelevant } from './zrl-relevance.ts'
import { GarminAttribution } from './components/GarminAttribution.tsx'
import { ReplanCard } from './components/ReplanCard.tsx'
import { ReplanFlow } from './ReplanFlow.tsx'
import { CoreStartSlider, MoreTimeSlider, coreStartStops } from './components/MoreTimeSlider.tsx'

import { SHORT_HORIZON, keepHorizon, readHorizon } from './plan-horizon.ts'
import type { PlanHorizon } from './plan-horizon.ts'
import { locale, t } from '../coach/lang.ts'

type Wish = {
  readonly intent?: 'hard' | 'easy' | 'rest'
  readonly minutes?: number
  readonly coreAt?: number
}

const sameWish = (left: Wish, right: Wish): boolean =>
  left.intent === right.intent && left.minutes === right.minutes && left.coreAt === right.coreAt

type Props = {
  readonly me: Me
  readonly onNeedsOnboarding: () => void
}

const STAND_FORMAT: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
}

/** The latest minute the work of a lengthened session on this day could begin; 0 where none has work to move. */
const latestCore = (day: PlannedDay): number =>
  Math.max(0, ...day.options.flatMap((option) => option.variants.flatMap((variant) => (variant.core ? [variant.core.latest] : []))))

const INTENTS = [
  { key: undefined, label: t('Wie geplant') },
  { key: 'hard', label: t('Hart') },
  { key: 'easy', label: t('Locker') },
  { key: 'rest', label: t('Pause') },
] as const

export const PlanView = ({ me, onNeedsOnboarding }: Props) => {
  const [intent, setIntent] = useState<'hard' | 'easy' | 'rest' | undefined>(undefined)
  const [minutesToday, setMinutesToday] = useState<number | undefined>(undefined)
  const [coreAt, setCoreAt] = useState<number | undefined>(undefined)
  const [horizon, setHorizon] = useState<PlanHorizon>(readHorizon)
  const [plan, setPlan] = useState<Plan | null>(null)
  // The wish the plan on screen was built for. While a new one loads, a workout sent is the one shown.
  const [shownWish, setShownWish] = useState<Wish>({})
  const [selected, setSelected] = useState<string | null>(null)
  const [config, setConfig] = useState<CoachConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Back from Strava's consent page, the athlete expects to see how it went.
  const [showSettings, setShowSettings] = useState(() => stravaResult() !== null)
  const settingsRef = useRef<HTMLDivElement | null>(null)
  // Set while the planning questions are open; holds how the finished goal ended.
  const [replanning, setReplanning] = useState<{ readonly result: Goal['outcome'] | null } | null>(null)

  // On a phone the panel opens below the fold, which looks like nothing happened.
  useEffect(() => {
    if (showSettings) settingsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [showSettings])

  // Per sport, because that is how the workout is forwarded when it is sent.
  const destinationLabels = Object.fromEntries(
    (config?.profile.sports ?? []).map((setting) => [
      setting.sport,
      (plan?.destinations ?? [])
        .filter((state) =>
          (
            config?.destinations[setting.sport] ?? (state.enabled ? [state.destination] : [])
          ).includes(state.destination),
        )
        .map((state) => state.label),
    ]),
  )

  // Where the work begins is asked of a given length; a new length asks it afresh.
  const onMinutesToday = useCallback((minutes: number | undefined) => {
    setMinutesToday(minutes)
    setCoreAt(undefined)
  }, [])

  const currentWish: Wish = { intent, minutes: minutesToday, coreAt: minutesToday === undefined ? undefined : coreAt }

  // Dragging the time slider asks for several plans in a row, and they need not come back in
  // order: only the latest request may change the screen, or it shows 2 h under a slider at 1 h 45.
  const latestLoad = useRef(0)

  const load = useCallback(async (fresh = false) => {
    const ticket = ++latestLoad.current
    setBusy(true)
    setError(null)
    try {
      const [nextPlan, nextConfig] = await Promise.all([getPlan(horizon, intent, fresh, minutesToday, coreAt), getConfig()])
      if (ticket !== latestLoad.current) return
      setPlan(nextPlan)
      setShownWish({ intent, minutes: minutesToday, coreAt: minutesToday === undefined ? undefined : coreAt })
      setConfig(nextConfig)
    } catch (caught) {
      if (ticket !== latestLoad.current) return
      if (caught instanceof ApiError && caught.needsOnboarding) {
        onNeedsOnboarding()
        return
      }
      if (caught instanceof ApiError && caught.needsLogin) {
        window.location.href = EXPIRED_SESSION_URL
        return
      }
      setError(caught instanceof Error ? caught.message : t('Unbekannter Fehler'))
    } finally {
      if (ticket === latestLoad.current) setBusy(false)
    }
  }, [onNeedsOnboarding, horizon, intent, minutesToday, coreAt])

  useEffect(() => {
    void load()
  }, [load])

  if (replanning && plan?.replan && config) {
    return (
      <ReplanFlow
        config={config}
        replan={plan.replan}
        result={replanning.result ?? null}
        today={plan.state.today}
        onCancel={() => setReplanning(null)}
        onSaved={(saved) => {
          setConfig(saved)
          setPlan(null)
          setReplanning(null)
          void load()
        }}
      />
    )
  }

  return (
    <>
      {plan && (
        <StateHeader
          summary={todaySummary({
            readiness: plan.state.readiness.score,
            tsb: plan.state.overall.tsb,
            dayType: plan.days[0]?.dayType ?? 'EASY',
            trained: (plan.days[0]?.completed.length ?? 0) > 0,
          })}
          readiness={plan.state.readiness.score}
          busy={busy}
          onRefresh={() => void load(true)}
          onSettings={() => setShowSettings((open) => !open)}
        >
          <WeekHead week={plan.week} today={plan.days[0]?.date ?? plan.state.today} />
        </StateHeader>
      )}
      {plan && <GarminAttribution attribution={plan.garmin} />}
      {plan?.replan && config && (
        <ReplanCard
          key={plan.replan.goalId}
          replan={plan.replan}
          goal={config.goals.find((goal) => goal.id === plan.replan?.goalId)}
          today={plan.state.today}
          onStart={(result) => setReplanning({ result })}
        />
      )}

      {showSettings && config && (
        <div ref={settingsRef}>
          <SettingsPanel
            config={config}
            canDelete={me.mode === 'multi'}
            onClose={() => setShowSettings(false)}
            onSaved={(saved) => {
              setConfig(saved)
              setShowSettings(false)
              void load()
            }}
          />
          {plan && zrlRelevant(config, plan.state, plan.destinations) && (
            <ZrlPanel
              config={config}
              today={plan.days[0]?.date ?? plan.state.today}
              onSaved={(saved) => {
                setConfig(saved)
                void load()
              }}
            />
          )}
        </div>
      )}

      {error && (
        <p className="error error--block" role="alert">
          {error}
          <button type="button" onClick={() => void load()}>
            {t('Erneut versuchen')}
          </button>
        </p>
      )}

      {!plan && !error && (
        <p className="loading" role="status">
          {t('Lade Daten von intervals.icu…')}
        </p>
      )}

      {plan && (
        <WeekLine
          history={plan.history}
          days={plan.days}
          selected={plan.days.some((day) => day.date === selected) ? (selected ?? '') : (plan.days[0]?.date ?? '')}
          onSelect={setSelected}
          horizon={horizon}
          busy={busy}
          onHorizon={(next) => {
            keepHorizon(next)
            setHorizon(next)
          }}
          panel={(day, index) => (
            <DayCard
              day={day}
              index={index}
              outlook={index >= SHORT_HORIZON}
              strengthDone={config?.strengthLog.includes(day.date) ?? false}
              onStrengthLogged={() => void load()}
              onPlanChanged={() => void load()}
              destinations={destinationLabels}
              scheduled={plan.scheduled.filter((entry) => entry.date === day.date)}
              intent={shownWish.intent}
              minutesToday={shownWish.minutes}
              coreAt={shownWish.coreAt}
              updating={index === 0 && busy && !sameWish(shownWish, currentWish)}
            >
              {index === 0 && (
                <>
                  <div className="intent" role="group" aria-label={t('Wie soll heute werden?')}>
                    {INTENTS.map((option) => (
                      <button
                        key={option.label}
                        type="button"
                        aria-pressed={intent === option.key}
                        onClick={() => setIntent(option.key)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  {config && (
                    <MoreTimeSlider usual={config.profile.sessionMinutes.max} current={minutesToday} onSettled={onMinutesToday} />
                  )}
                  {minutesToday !== undefined && coreStartStops(latestCore(day)).length > 1 && (
                    // A new length starts the choice over: the latest start moves with it.
                    <CoreStartSlider key={minutesToday} latest={latestCore(day)} current={coreAt} onSettled={setCoreAt} />
                  )}
                </>
              )}
            </DayCard>
          )}
        />
      )}

      {/* Today leads; what needs fixing, how the week is going and the numbers behind it follow. */}
      {plan?.state.dataIssue && <DataIssueBanner issue={plan.state.dataIssue} />}

      {plan && plan.thresholdSuggestions.length > 0 && (
        <ThresholdCard
          suggestions={plan.thresholdSuggestions}
          date={plan.days[0]?.date ?? ''}
          onAdopted={() => void load()}
        />
      )}

      {plan && <StillOpen week={plan.week} />}

      {plan && <MetricsPanel state={plan.state} sports={(config?.profile.sports ?? []).map((setting) => setting.sport)} />}

      {plan && plan.history.length > 0 && <HistoryStrip history={plan.history} />}

      {plan && config && (
        <BreakBar config={config} today={plan.days[0]?.date ?? ''} onChanged={() => void load()} />
      )}

      {plan && config && (
        <DestinationBar
          config={config}
          destinations={plan.destinations}
          onSaved={(saved) => {
            setConfig(saved)
            void load()
          }}
        />
      )}

      {plan && (
        <footer className="footer">
          <span>{t('Stand: ')}{new Date(plan.generatedAt).toLocaleString(locale(), STAND_FORMAT)}</span>
          {me.mode === 'multi' && <span className="footer__account">{t('Angemeldet als ')}{me.name}</span>}
          {me.mode === 'multi' && me.consentAt && (
            <span className="footer__account">
              {t('Einwilligung ')}{new Date(me.consentAt).toLocaleDateString(locale())}
            </span>
          )}
          <nav className="footer__links" aria-label={t('Rechtliches und Konto')}>
            <a href="/datenschutz">{t('Datenschutz')}</a>
            <a href="/impressum">{t('Impressum')}</a>
            <a href="/auth/logout">{t('Abmelden')}</a>
          </nav>
        </footer>
      )}
    </>
  )
}
