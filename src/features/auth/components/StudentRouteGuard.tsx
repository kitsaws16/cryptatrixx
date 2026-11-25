import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../AuthContext'

interface StudentRouteGuardProps {
  mode?: 'student' | 'profile-completion'
}

function StudentRouteGuard({ mode = 'student' }: StudentRouteGuardProps) {
  const { user, role, profile, loading, error, refreshProfile } = useAuth()
  const location = useLocation()

  if (loading) {
    return <main className="auth-state" role="status">Checking your account…</main>
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (role === 'moderator') {
    return <Navigate to="/mod/dashboard" replace />
  }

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

  if (mode === 'profile-completion' && profile.profileComplete) {
    return <Navigate to="/dashboard" replace />
  }

  if (mode === 'student' && !profile.profileComplete) {
    return <Navigate to="/complete-profile" state={{ from: location }} replace />
  }

  return <Outlet />
}

export default StudentRouteGuard
