import { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { supabase } from './lib/supabaseClient'
import NavBar from './components/NavBar'
import SideRail from './components/SideRail'
import Login from './pages/Login'
import WeeklyPicks from './pages/WeeklyPicks'
import Leaderboard from './pages/Leaderboard'
import MyHistory from './pages/MyHistory'
import Profile from './pages/Profile'
import Admin from './pages/Admin'

// Kept in sync with the same check in pages/Login.jsx. This is the
// backstop: it blocks access for ANY session with a non-matching email,
// not just ones created through the Login form here, which matters
// because this Supabase project is shared with several other apps, so an
// account could technically already exist from somewhere else.
const ALLOWED_DOMAIN = 'metro-logics.com'

export default function App() {
  const [session, setSession] = useState(undefined) // undefined = loading, null = signed out
  const [profile, setProfile] = useState(null)
  const [accessDenied, setAccessDenied] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) {
      setProfile(null)
      return
    }

    const email = session.user.email ?? ''
    if (!email.toLowerCase().endsWith(`@${ALLOWED_DOMAIN}`)) {
      setAccessDenied(true)
      supabase.auth.signOut()
      return
    }

    supabase
      .from('pickem_profiles')
      .select('*')
      .eq('id', session.user.id)
      .single()
      .then(({ data }) => setProfile(data))
  }, [session])

  if (session === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center text-chalkDim font-mono text-sm">
        LOADING…
      </div>
    )
  }

  if (accessDenied) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 text-center">
        <div className="max-w-sm">
          <p className="font-display font-bold text-2xl text-chalk mb-2">ACCESS RESTRICTED</p>
          <p className="text-chalkDim text-sm mb-6">
            This app is only available to Metro Logics employees using their @{ALLOWED_DOMAIN} email
            address.
          </p>
          <button
            onClick={() => setAccessDenied(false)}
            className="text-xs font-mono uppercase text-chalkDim hover:text-amber transition-colors"
          >
            ← Back to sign in
          </button>
        </div>
      </div>
    )
  }

  if (!session) {
    return <Login />
  }

  return (
    <div className="min-h-screen flex flex-col">
      <NavBar userEmail={session.user.email} profile={profile} />
      <SideRail side="left" />
      <SideRail side="right" />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
        <Routes>
          <Route path="/" element={<WeeklyPicks session={session} profile={profile} />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/history" element={<MyHistory session={session} />} />
          <Route
            path="/profile"
            element={profile ? <Profile profile={profile} onProfileChange={setProfile} /> : null}
          />
          <Route
            path="/admin"
            element={profile?.is_admin ? <Admin /> : <Navigate to="/" replace />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="text-center text-xs text-chalkDim/60 font-mono py-6">
        METRO LOGICS PICK&apos;EM · SEC
      </footer>
    </div>
  )
}
