import { ChevronDown, LayoutDashboard, LogOut, Puzzle, Trophy } from 'lucide-react'
import { useRef, useState } from 'react'
import { NavLink, Outlet, useMatch, useNavigate } from 'react-router-dom'
import BrandMark from '../components/ui/BrandMark'
import { useAuth } from '../features/auth/AuthContext'
import { signOut } from '../services/firebase/auth'

function StudentLayout() {
  const isLevelRoute = Boolean(useMatch('/level/:levelId'))
  const { profile, user } = useAuth()
  const navigate = useNavigate()
  const profileMenuRef = useRef<HTMLDetailsElement>(null)
  const [logoutPending, setLogoutPending] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)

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
              <span className="avatar" aria-hidden="true">{profile?.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span>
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
      <footer className="site-footer"><span>Crypt@trix · School Edition</span><a href="/mod/login">Moderator access</a></footer>
    </div>
  )
}

export default StudentLayout