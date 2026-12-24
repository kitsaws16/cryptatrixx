import { ChevronDown, LayoutDashboard, LogOut, Puzzle, Trophy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useMatch, useNavigate } from 'react-router-dom'
import BrandMark from '../components/ui/BrandMark'
import { useAuth } from '../features/auth/useAuth'
import { signOut } from '../services/firebase/auth'
import { getCompetitionSettings, getServerTime } from '../services/firebase/challenges'

function StudentLayout() {
  const isLevelRoute = Boolean(useMatch('/level/:levelId'))
  const { profile, user } = useAuth()
  const navigate = useNavigate()
  const profileMenuRef = useRef<HTMLDetailsElement>(null)
  const [logoutPending, setLogoutPending] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const [remainingTime, setRemainingTime] = useState('00:00:00')

  useEffect(() => {
    let active = true
    let timer = 0
    void (async () => {
      try {
        const settings = await getCompetitionSettings()
        let serverNow = Date.now()
        try {
          serverNow = await getServerTime()
        } catch {
          // Device time is a safe fallback if the server-time endpoint is unavailable.
        }
        if (!active) return
        if (!settings.started || !settings.endsAt) {
          setRemainingTime('NOT STARTED')
          return
        }
        const clockOffset = serverNow - Date.now()
        const update = () => {
          const remaining = Math.max(0, Date.parse(settings.endsAt!) - (Date.now() + clockOffset))
          const hours = Math.floor(remaining / 3_600_000)
          const minutes = Math.floor((remaining % 3_600_000) / 60_000)
          const seconds = Math.floor((remaining % 60_000) / 1000)
          setRemainingTime([hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':'))
        }
        update()
        timer = window.setInterval(update, 1000)
      } catch {
        if (active) setRemainingTime('UNAVAILABLE')
      }
    })()
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  async function handleSignOut() {
    setLogoutPending(true)
    setLogoutError(null)
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Could not sign out. Please try again.')
    } finally {
      setLogoutPending(false)
    }
  }

  return (
    <div className="site-shell">
      <header className="site-header">
        <BrandMark />
        <nav className="primary-nav" aria-label="Student navigation">
          <NavLink to="/dashboard" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            <LayoutDashboard size={17} /> <span>Overview</span>
          </NavLink>
          <NavLink to="/level/1" className={({ isActive }) => isActive || isLevelRoute ? 'nav-link active' : 'nav-link'}>
            <Puzzle size={17} /> <span>Challenges</span>
          </NavLink>
          <NavLink to="/leaderboard" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            <Trophy size={17} /> <span>Leaderboard</span>
          </NavLink>
        </nav>
        <div className="header-profile">
          <details className="profile-menu" ref={profileMenuRef}>
            <summary className="profile-trigger" aria-label="Open profile menu">
              {profile?.photoURL ? (
                <img className="avatar avatar-image" src={profile.photoURL} alt="" />
              ) : (
                <span className="avatar" aria-hidden="true">{profile?.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span>
              )}
              <span className="header-profile-copy"><strong>{profile?.name}</strong><span>Class {profile?.className}{profile?.section}</span></span>
              <ChevronDown className="profile-chevron" size={16} aria-hidden="true" />
            </summary>
            <div className="profile-dropdown">
              <div className="profile-dropdown-identity">
                <strong>{profile?.name}</strong>
                <span>{user?.email}</span>
              </div>
              <button className="profile-logout" type="button" onClick={() => void handleSignOut()} disabled={logoutPending}>
                <LogOut size={16} />
                {logoutPending ? 'Signing out…' : 'Log out'}
              </button>
              {logoutError && <p className="profile-menu-error" role="alert">{logoutError}</p>}
            </div>
          </details>
        </div>
      </header>
      <main className="page-content"><Outlet /></main>
      <footer className="site-footer">
        <span className="footer-side-text">Cryptix · School Edition</span>
        <span className="footer-clock" aria-label={`Competition time remaining, UTC+5:30: ${remainingTime}`}>
          {remainingTime}<small>UTC+5:30</small>
        </span>
        <a className="footer-side-text" href="/mod/login">Moderator access</a>
      </footer>
    </div>
  )
}

export default StudentLayout