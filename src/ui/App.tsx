import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { getMe } from './api.ts'
import type { Me } from './api.ts'
import { Landing } from './Landing.tsx'
import { PasswordLogin } from './PasswordLogin.tsx'
import { Onboarding } from './Onboarding.tsx'
import { PlanView } from './PlanView.tsx'
import { ProgressView } from './ProgressView.tsx'
import { DashboardView } from './DashboardView.tsx'
import { Imprint } from './legal/Imprint.tsx'
import { Privacy } from './legal/Privacy.tsx'
import { ThemeSwitch } from './components/ThemeSwitch.tsx'
import { LanguageSwitch } from './components/LanguageSwitch.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { DemoBadge } from './components/DemoBadge.tsx'
import { t } from '../coach/lang.ts'

const PLAN_PATH = '/app'
const PROGRESS_PATH = '/verlauf'
const DASHBOARD_PATH = '/dashboard'
const LOGIN_PATH = '/login'
/** Where the confirmation link in the waitlist mail lands. */
const CONFIRMED_PATH = '/warteliste/bestaetigt'

/**
 * Three questions, three pages: what do I do today, am I getting anywhere, and
 * what do my rides say. On a phone the tabs sit under the thumb, on a wide screen
 * beside the name.
 */
const ViewSwitch = ({
  path,
  onGo,
}: {
  readonly path: string
  readonly onGo: (next: string) => void
}) => (
  <div className="tabs" role="group" aria-label={t('Ansicht')}>
    <button
      type="button"
      aria-pressed={path !== PROGRESS_PATH && path !== DASHBOARD_PATH}
      onClick={() => onGo(PLAN_PATH)}
    >
      {t('Plan')}
    </button>
    <button
      type="button"
      aria-pressed={path === PROGRESS_PATH}
      onClick={() => onGo(PROGRESS_PATH)}
    >
      {t('Verlauf')}
    </button>
    <button
      type="button"
      aria-pressed={path === DASHBOARD_PATH}
      onClick={() => onGo(DASHBOARD_PATH)}
    >
      {t('Dashboard')}
    </button>
  </div>
)

/** The day's run as a course: where it started, where it stands now. */
const Brand = () => (
  <a className="brand" href="/" aria-label="Etmal">
    <svg viewBox="0 0 26 26" aria-hidden="true">
      <circle cx="13" cy="13" r="11.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5 17c3-7 9-10 16-9" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="21" cy="8" r="2.2" fill="var(--accent)" />
    </svg>
    <span>Etmal</span>
  </a>
)

/** The name leads every view; language and theme are settings and wait at the foot of the page. */
const Shell = ({
  children,
  nav,
  resetKey,
  demo = false,
  wide = false,
  plan = false,
}: {
  readonly children: ReactNode
  readonly nav?: ReactNode
  /** The dashboard's cockpit wants the whole width of a large screen. */
  readonly wide?: boolean
  /** The plan lays its days and their frame side by side where there is room. */
  readonly plan?: boolean
  /** The demo deployment says so on every view. */
  readonly demo?: boolean
  /** Switching views remounts the boundary, so one broken page is escapable. */
  readonly resetKey?: string
}) => (
  <main className={['app', wide ? 'app--wide' : '', plan ? 'app--plan' : '', nav ? 'app--tabbed' : ''].filter(Boolean).join(' ')}>
    <div className="topbar">
      <Brand />
      {nav}
      {demo && <DemoBadge />}
    </div>
    <ErrorBoundary key={resetKey}>{children}</ErrorBoundary>
    <div className="prefs">
      <LanguageSwitch />
      <ThemeSwitch />
    </div>
  </main>
)

/** The signed-in state decides what is shown; the path only carries the legal pages. */
export const App = () => {
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [path, setPath] = useState(() => window.location.pathname)

  // The browser's own back button has to keep working across the two views.
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const go = (next: string) => {
    window.history.pushState(null, '', next)
    setPath(next)
  }

  const load = useCallback(async () => {
    setError(null)
    try {
      setMe(await getMe())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('Unbekannter Fehler'))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // Opened without a connection, the kept shell lands here; it carries on by itself once there is one.
  useEffect(() => {
    if (!error) return
    const retry = () => void load()
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [error, load])

  if (path === '/datenschutz') return <Shell><Privacy /></Shell>
  if (path === '/impressum') return <Shell><Imprint /></Shell>

  if (error) {
    return (
      <Shell>
        <p className="error error--block" role="alert">
          {error}
          <button type="button" onClick={() => void load()}>
            {t('Erneut versuchen')}
          </button>
        </p>
      </Shell>
    )
  }
  if (!me) return <Shell><p className="loading" role="status">{t('Einen Moment…')}</p></Shell>

  const demo = me.mode === 'demo'

  if (!me.authenticated && demo) {
    return (
      <Shell demo>
        <PasswordLogin
          demo
          onDone={() => {
            go(PLAN_PATH)
            void load()
          }}
        />
      </Shell>
    )
  }

  if (!me.authenticated) {
    // Until intervals.icu opens the app to everyone, visitors meet the waitlist and the
    // owner signs in at /login; afterwards the landing page carries the sign-in itself.
    if (me.mode === 'single' && path === LOGIN_PATH) {
      return (
        <Shell>
          <PasswordLogin
            onDone={() => {
              go(PLAN_PATH)
              void load()
            }}
          />
        </Shell>
      )
    }
    // The landing page is a page of its own width, with its own header and footer.
    return (
      <ErrorBoundary>
        <Landing
          mode={me.mode === 'single' ? 'waitlist' : 'signup'}
          error={new URLSearchParams(window.location.search).get('fehler')}
          confirmed={path === CONFIRMED_PATH}
          search={window.location.search}
        />
      </ErrorBoundary>
    )
  }

  if (!me.onboarded) {
    return (
      <Shell>
        <Onboarding
          onDone={() => {
            window.history.replaceState(null, '', '/app')
            setMe({ ...me, onboarded: true })
          }}
        />
      </Shell>
    )
  }

  const needsOnboarding = () => setMe({ ...me, onboarded: false })

  return (
    <Shell nav={<ViewSwitch path={path} onGo={go} />} resetKey={path} demo={demo} wide={path === DASHBOARD_PATH} plan={path !== DASHBOARD_PATH && path !== PROGRESS_PATH}>
      {path === DASHBOARD_PATH ? (
        <DashboardView onNeedsOnboarding={needsOnboarding} />
      ) : path === PROGRESS_PATH ? (
        <ProgressView onNeedsOnboarding={needsOnboarding} />
      ) : (
        <PlanView me={me} onNeedsOnboarding={needsOnboarding} />
      )}
    </Shell>
  )
}
