import { useCallback, useEffect, useRef, useState } from 'react'
import type { CoachConfig, Goal, Plan } from '../coach/types.ts'
import { ApiError, EXPIRED_SESSION_URL, getConfig, getPlan } from './api.ts'
import type { Me } from './api.ts'
import { DataIssueBanner } from './components/DataIssueBanner.tsx'
import { HistoryStrip } from './components/HistoryStrip.tsx'
import { ThresholdCard } from './components/ThresholdCard.tsx'
import { DestinationBar } from './components/DestinationBar.tsx'
import { StateHeader } from './components/StateHeader.tsx'
import { MetricsPanel } from './components/MetricsPanel.tsx'
import { todaySummary } from '../coach/wording.ts'
import { WeekOutlookCard } from './components/WeekOutlookCard.tsx'
import { DayCard } from './components/DayCard.tsx'
import { SettingsPanel } from './components/SettingsPanel.tsx'
import { stravaResult } from './components/StravaPanel.tsx'
import { BreakBar } from './components/BreakBar.tsx'
import { ZrlPanel } from './components/ZrlPanel.tsx'
import { zrlRelevant } from './zrl-relevance.ts'
import { GarminAttribution } from './components/GarminAttribution.tsx'
import { ReplanCard } from './components/ReplanCard.tsx'
import { ReplanFlow } from './ReplanFlow.tsx'

const PLAN_DAYS = 3

type Props = {
  readonly me: Me
  readonly onNeedsOnboarding: () => void
}

const INTENTS = [
  { key: undefined, label: 'Wie geplant' },
  { key: 'hard', label: 'Heute hart' },
  { key: 'easy', label: 'Heute locker' },
  { key: 'rest', label: 'Heute Pause' },
] as const

export const PlanView = ({ me, onNeedsOnboarding }: Props) => {
  const [intent, setIntent] = useState<'hard' | 'easy' | 'rest' | undefined>(undefined)
  const [plan, setPlan] = useState<Plan | null>(null)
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

  const load = useCallback(async (fresh = false) => {
    setBusy(true)
    setError(null)
    try {
      const [nextPlan, nextConfig] = await Promise.all([getPlan(PLAN_DAYS, intent, fresh), getConfig()])
      setPlan(nextPlan)
      setConfig(nextConfig)
    } catch (caught) {
      if (caught instanceof ApiError && caught.needsOnboarding) {
        onNeedsOnboarding()
        return
      }
      if (caught instanceof ApiError && caught.needsLogin) {
        window.location.href = EXPIRED_SESSION_URL
        return
      }
      setError(caught instanceof Error ? caught.message : 'Unbekannter Fehler')
    } finally {
      setBusy(false)
    }
  }, [onNeedsOnboarding, intent])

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
        />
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

      {plan && (
        <div className="intent" role="group" aria-label="Wie soll heute werden?">
          <span className="intent__label" aria-hidden="true">
            Heute
          </span>
          {INTENTS.map((option) => (
            <button
              key={option.label}
              type="button"
              className={intent === option.key ? 'intent__on' : ''}
              aria-pressed={intent === option.key}
              onClick={() => setIntent(option.key)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p className="error error--block" role="alert">
          {error}
          <button type="button" onClick={() => void load()}>
            Erneut versuchen
          </button>
        </p>
      )}

      {!plan && !error && (
        <p className="loading" role="status">
          Lade Daten von intervals.icu…
        </p>
      )}

      {plan?.days.map((day, index) => (
        <DayCard
          key={day.date}
          day={day}
          index={index}
          strengthDone={config?.strengthLog.includes(day.date) ?? false}
          onStrengthLogged={() => void load()}
          onPlanChanged={() => void load()}
          destinations={destinationLabels}
          scheduled={(plan?.scheduled ?? []).filter((entry) => entry.date === day.date)}
          intent={intent}
        />
      ))}

      {/* Today leads; what needs fixing, how the week is going and the numbers behind it follow. */}
      {plan?.state.dataIssue && <DataIssueBanner issue={plan.state.dataIssue} />}

      {plan && plan.thresholdSuggestions.length > 0 && (
        <ThresholdCard
          suggestions={plan.thresholdSuggestions}
          date={plan.days[0]?.date ?? ''}
          onAdopted={() => void load()}
        />
      )}

      {plan && <WeekOutlookCard week={plan.week} />}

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
          Stand: {new Date(plan.generatedAt).toLocaleString('de-DE')} ·{' '}
          <a href="/datenschutz">Datenschutz</a> · <a href="/impressum">Impressum</a> ·{' '}
          <a href="/auth/logout">Abmelden</a>
          {me.mode === 'multi' && (
            <span className="footer__account">
              Angemeldet als {me.name}
              {me.consentAt && ` · Einwilligung ${new Date(me.consentAt).toLocaleDateString('de-DE')}`}
            </span>
          )}
        </footer>
      )}
    </>
  )
}
