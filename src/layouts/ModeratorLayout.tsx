import { ChevronDown, LayoutDashboard, LogOut, Puzzle, Trophy, Users } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import BrandMark from '../components/ui/BrandMark'
import { useAuth } from '../features/auth/useAuth'
import { signOut } from '../services/firebase/auth'

function ModeratorLayout() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [logoutError, setLogoutError] = useState<string | null>(null)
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
      <footer className="site-footer"><span>Crypt@trix · Moderator workspace</span><span>Preview data</span></footer>
    </div>
  )
}

export default ModeratorLayout