import { ChevronDown, LayoutDashboard, LogOut, Puzzle, Trophy, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import BrandMark from '../components/ui/BrandMark'
import { useAuth } from '../features/auth/useAuth'
import { signOut } from '../services/firebase/auth'
import { getCompetitionSettings, getServerTime } from '../services/firebase/challenges'

function ModeratorLayout() {
  const navigate = useNavigate()
  const { user } = useAuth()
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
  const displayName = user?.displayName?.trim() || user?.email?.split('@')[0] || 'Moderator'
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  async function handleSignOut() {
    setLogoutError(null)
    try {
      await signOut()
      navigate('/mod/login', { replace: true })
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Could not sign out. Please try again.')
    }
  }

  return (
    <div className="site-shell moderator-shell">
      <header className="site-header">
        <BrandMark subtitle="Moderator workspace" />
        <nav className="primary-nav" aria-label="Moderator navigation">
          <NavLink to="/mod/dashboard" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            <LayoutDashboard size={17} /> <span>Overview</span>
          </NavLink>
          <NavLink to="/mod/participants" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            <Users size={17} /> <span>Participants</span>
          </NavLink>
          <NavLink to="/mod/challenges" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            <Puzzle size={17} /> <span>Challenges</span>
          </NavLink>
          <NavLink to="/mod/leaderboard" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            <Trophy size={17} /> <span>Leaderboard</span>
          </NavLink>
        </nav>
        <div className="header-profile">
          <details className="profile-menu">
            <summary className="profile-trigger" aria-label="Open moderator profile menu">
              <span className="avatar" aria-hidden="true">{initials}</span>
              <span className="header-profile-copy"><strong>{displayName}</strong><span>Moderator</span></span>
              <ChevronDown className="profile-chevron" size={16} aria-hidden="true" />
            </summary>
            <div className="profile-dropdown">
              <div className="profile-dropdown-identity">
                <strong>{displayName}</strong>
                <span>{user?.email}</span>
              </div>
              <button className="profile-logout" type="button" onClick={() => void handleSignOut()}>
                <LogOut size={16} />Log out
              </button>
              {logoutError && <p className="profile-menu-error" role="alert">{logoutError}</p>}
            </div>
          </details>
        </div>
      </header>
      <main className="page-content"><Outlet /></main>
      <footer className="site-footer">
        <span className="footer-side-text">Cryptix · Moderator workspace</span>
        <span className="footer-clock" aria-label={`Competition time remaining, UTC+5:30: ${remainingTime}`}>
          {remainingTime}<small>UTC+5:30</small>
        </span>
        <span className="footer-side-text">Moderator workspace</span>
      </footer>
    </div>
  )
}

export default ModeratorLayout