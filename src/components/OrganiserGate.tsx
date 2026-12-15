import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { getBackend } from '../lib/api'
import type { Backend, OrganiserSession } from '../lib/backend'

type Gate = 'loading' | 'signed-out' | 'no-access' | 'ok' | 'unconfigured'

/**
 * Organiser-only page shell: header, sign-in form, and the "no access" message.
 * Renders `children` once the signed-in email is on the organisers list.
 */
export function OrganiserGate({
  title,
  docTitle,
  links,
  compact,
  section,
  children,
}: {
  /** shows the RSVPs | Games tab bar, with this one selected */
  section?: 'rsvps' | 'games'
  title: string
  docTitle: string
  /** extra header links, shown once signed in */
  links?: ReactNode
  /** slim sticky header for phone consoles */
  compact?: boolean
  children: (backend: Backend) => ReactNode
}) {
  const [backend, setBackend] = useState<Backend | null>(null)
  const [gate, setGate] = useState<Gate>('loading')
  const [session, setSession] = useState<OrganiserSession | null>(null)

  const check = useCallback(async (b: Backend) => {
    const s = await b.organiserSession()
    setSession(s)
    if (!s || s.anonymous) return setGate('signed-out')
    setGate((await b.isOrganiser()) ? 'ok' : 'no-access')
  }, [])

  useEffect(() => {
    document.title = docTitle
    let off = () => {}
    getBackend().then((b) => {
      if (!b) return setGate('unconfigured')
      setBackend(b)
      check(b)
      off = b.onAuthChange(() => check(b))
    })
    return () => off()
  }, [check, docTitle])

  const signOut =
    gate === 'ok' || gate === 'no-access' ? (
      <button type="button" className="btn btn-light btn-sm" onClick={async () => { await backend?.signOut(); check(backend!) }}>
        Sign out
      </button>
    ) : null

  return (
    <div className="min-h-screen bg-bg">
      {compact ? (
        <header className="hero-sky">
          <div className="mx-auto flex max-w-[900px] items-center justify-between gap-2 px-4 py-2.5">
            <h1 className="text-[24px] text-white">{title}</h1>
            <div className="flex items-center gap-2 text-white">
              {gate === 'ok' && links}
              {signOut}
            </div>
          </div>
        </header>
      ) : (
        <header className="hero-sky">
          <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 px-5 py-6 sm:px-8">
            <div>
              <p className="text-[14px] text-ice">Briz Christmas Get-Together</p>
              <h1 className="text-[30px] text-white sm:text-[36px]">{title}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-white">
              {gate === 'ok' && session?.email && <span className="text-[14px] text-ice">{session.email}</span>}
              {gate === 'ok' && links}
              <Link to="/" className="btn btn-ghost btn-sm text-white">RSVP page</Link>
              {signOut}
            </div>
          </div>
        </header>
      )}

      {gate === 'ok' && section && <AdminTabs section={section} />}
      {gate === 'ok' && backend ? (
        children(backend)
      ) : (
        <main className="mx-auto max-w-[1180px] px-5 py-8 sm:px-8">
          {gate === 'loading' && <p className="text-muted">Checking your sign-in…</p>}
          {gate === 'unconfigured' && <p role="alert">Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.</p>}
          {gate === 'signed-out' && backend && <SignIn backend={backend} />}
          {gate === 'no-access' && (
            <div role="alert" className="card max-w-lg p-6">
              <h2 className="text-[28px]">You don’t have access</h2>
              <p className="mt-2 text-muted">
                {session?.email ? <>You’re signed in as <strong className="text-ink">{session.email}</strong>, which isn’t on the organisers list.</> : 'This account isn’t on the organisers list.'}{' '}
                Ask an organiser to add your email, or sign out and try another address.
              </p>
            </div>
          )}
        </main>
      )}
    </div>
  )
}

function SignIn({ backend }: { backend: Backend }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Please enter your email.')
    if (!password) return setError('Please enter your password.')
    setError('')
    setBusy(true)
    try {
      await backend.signIn(email.trim(), password)
      // onAuthChange re-checks access and opens the page
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="card max-w-lg p-6">
      <h2 className="text-[28px]">Organiser sign-in</h2>
      <p className="mt-2 text-muted">For the organisers only.</p>
      <label htmlFor="org-email" className="mt-5 block">Email</label>
      <input id="org-email" type="email" autoComplete="username" className="field mt-1.5" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby="org-error" />
      <label htmlFor="org-password" className="mt-4 block">Password</label>
      <input id="org-password" type="password" autoComplete="current-password" className="field mt-1.5" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby="org-error" />
      <p id="org-error" role="alert" className="mt-1.5 min-h-[1.25rem] text-[14px] text-berry">{error}</p>
      <button className="btn btn-primary mt-3" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  )
}

/** Organiser area tabs: RSVPs (/masu) and Games (/masu/games). */
function AdminTabs({ section }: { section: 'rsvps' | 'games' }) {
  const tabs = [
    { id: 'rsvps', label: 'RSVPs', to: '/masu' },
    { id: 'games', label: 'Games', to: '/masu/games' },
  ] as const
  return (
    <nav aria-label="Organiser sections" className="border-b border-line bg-card">
      <div className={`mx-auto flex gap-1 px-3 ${section === 'games' ? 'max-w-[900px]' : 'max-w-[1180px] sm:px-6'}`}>
        {tabs.map((t) => (
          <Link
            key={t.id}
            to={t.to}
            aria-current={section === t.id ? 'page' : undefined}
            className={`inline-flex min-h-[48px] items-center border-b-[3px] px-4 text-[16px] ${section === t.id ? 'border-blue font-medium text-ink' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {t.label}
          </Link>
        ))}
        <Link to="/games" target="_blank" className="ml-auto inline-flex min-h-[48px] items-center px-3 text-[14.5px] text-muted hover:text-ink">
          Public view ↗
        </Link>
      </div>
    </nav>
  )
}
