import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../AuthContext'

function GuestRouteGuard() {
  const { user, role, profile, loading, error, refreshProfile } = useAuth()

  if (loading) {
    return <main className="auth-state" role="status">Checking your account…</main>
  }

  if (!user) return <Outlet />

  if (role === 'moderator') return <Navigate to="/mod/dashboard" replace />

  if (error || !profile) {
    return (
      <main className="auth-state" role="alert">
        <p>{error ?? 'Your student profile could not be loaded.'}</p>
        <button className="button button-secondary" type="button" onClick={() => void refreshProfile()}>
          Try again
        </button>
      </main>
    )
  }

  return (
    <Navigate
      to={profile.profileComplete ? '/dashboard' : '/complete-profile'}
      replace
    />
  )
}

export default GuestRouteGuard
