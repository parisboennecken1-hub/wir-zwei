import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { StoreContext, useStore } from './lib/context'
import { CoupleStore } from './lib/store'
import { configured, supabase } from './lib/supabase'
import { ExerciseScreen } from './screens/ExerciseScreen'
import { Login } from './screens/Login'
import { Outfits } from './screens/Outfits'
import { ProfileForm } from './screens/ProfileForm'
import { Settings } from './screens/Settings'
import { Today } from './screens/Today'
import { Songs } from './screens/Songs'
import { Us } from './screens/Us'
import { HeartIcon, SunIcon } from './ui/icons'
import { Cat } from './ui/Cat'

export function App() {
  const [userId, setUserId] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    if (!configured) return
    const { data } = supabase.auth.onAuthStateChange((_event, session) =>
      setUserId(session?.user.id ?? null),
    )
    return () => data.subscription.unsubscribe()
  }, [])

  if (!configured)
    return (
      <Message title="Fast fertig eingerichtet">
        Es fehlen noch die Zugangsdaten zu Supabase. Wie du sie einträgst, steht in der README
        unter „Veröffentlichen“.
      </Message>
    )
  if (userId === undefined) return <Loading />
  return (
    <>
      {userId ? <SignedIn key={userId} userId={userId} /> : <Login />}
      <UpdateHint />
    </>
  )
}

function SignedIn({ userId }: { userId: string }) {
  const store = useMemo(() => new CoupleStore(userId), [userId])
  useEffect(() => store.start(), [store])
  return (
    <StoreContext value={store}>
      <Shell />
    </StoreContext>
  )
}

const areas = [
  { to: '/', label: 'Heute', icon: <SunIcon /> },
  { to: '/wir', label: 'Wir', icon: <HeartIcon /> },
]

function Shell() {
  const { store, phase, offline, pending, notice } = useStore()
  const { pathname } = useLocation()
  useEffect(() => {
    // Geschweifte Klammern nötig: Neue Browser geben hier ein Promise zurück.
    window.scrollTo(0, 0)
  }, [pathname])

  if (phase === 'loading') return <Loading />
  if (phase === 'unreachable')
    return (
      <Message title="Keine Verbindung" action={<button type="button" className="btn-main" onClick={store.sync}>Noch einmal versuchen</button>}>
        Zum ersten Laden braucht die App Internet. Danach klappt das Abhaken auch ohne.
      </Message>
    )
  if (phase === 'needs_profile')
    return (
      <main className="mx-auto max-w-md px-5 py-[max(2.5rem,env(safe-area-inset-top))]">
        <h1 className="text-3xl">Schön, dass du da bist</h1>
        <p className="mt-2 mb-7 text-soft">Wie heißt du, und welche Katze möchtest du sein?</p>
        <ProfileForm submit="Los geht’s" />
      </main>
    )

  return (
    <>
      <div role="status" className="sticky top-0 z-10">
        {(offline || pending > 0) && (
          <p className="bg-ink px-5 pt-[max(0.4rem,env(safe-area-inset-top))] pb-1.5 text-center text-sm font-bold text-page">
            {offline
              ? pending > 0
                ? 'Ohne Netz. Deine Haken sind gespeichert und werden später gesendet.'
                : 'Ohne Netz. Du siehst den letzten Stand.'
              : 'Wird gesendet …'}
          </p>
        )}
      </div>
      <main className="mx-auto max-w-md px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[calc(7.5rem+env(safe-area-inset-bottom))]">
        {notice && (
          <div role="alert" className="card mb-4 flex items-start gap-3">
            <p className="flex-1">{notice}</p>
            <button type="button" className="min-h-11 px-2 font-extrabold text-accent" onClick={store.dismissNotice}>Okay</button>
          </div>
        )}
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/uebung/:day/:slot" element={<ExerciseScreen />} />
          <Route path="/wir" element={<Us />} />
          <Route path="/wir/lieder" element={<Songs />} />
          <Route path="/wir/outfits" element={<Outfits />} />
          {/* Hierhin schickt Spotify nach dem Verbinden zurück. */}
          <Route path="/spotify" element={<Songs />} />
          <Route path="/einstellungen" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <nav aria-label="Bereiche" className="fixed inset-x-0 bottom-0 z-10 px-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-xs gap-1 rounded-full bg-ink p-1.5">
          {areas.map((a) => (
            <NavLink key={a.to} to={a.to} end={a.to === '/'}
              className={({ isActive }) =>
                `flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full font-extrabold ${isActive ? 'bg-card text-ink' : 'text-page'}`}>
              {a.icon}{a.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  )
}

function UpdateHint() {
  const { needRefresh: [show, setShow], updateServiceWorker } = useRegisterSW()
  if (!show) return null
  return (
    <div role="status" className="fixed inset-x-4 bottom-28 z-20 mx-auto max-w-sm rounded-3xl bg-ink p-4 text-page">
      <p className="font-bold">Es gibt eine neue Version der App.</p>
      <div className="mt-3 flex gap-2">
        <button type="button" className="min-h-11 flex-1 rounded-full bg-page font-extrabold text-ink" onClick={() => void updateServiceWorker(true)}>Jetzt laden</button>
        <button type="button" className="min-h-11 px-4 font-extrabold" onClick={() => setShow(false)}>Später</button>
      </div>
    </div>
  )
}

function Loading() {
  return (
    <div role="status" className="grid min-h-dvh place-content-center justify-items-center gap-3 text-soft">
      <Cat fur="rot" className="wippen w-24" />
      <p className="font-bold">Einen Moment …</p>
    </div>
  )
}

function Message({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-4 px-6 text-center">
      <Cat fur="grau" className="mx-auto w-28" />
      <h1 className="text-2xl">{title}</h1>
      <p className="text-soft">{children}</p>
      {action}
    </main>
  )
}
