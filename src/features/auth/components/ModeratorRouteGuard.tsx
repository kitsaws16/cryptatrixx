import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../AuthContext'

interface ModeratorRouteGuardProps {
  mode?: 'login' | 'protected'
}

function ModeratorRouteGuard({ mode = 'protected' }: ModeratorRouteGuardProps) {
  const { user, role, loading, error, refreshProfile } = useAuth()

  if (error && user) {
    return (
      <main className="auth-state" role="alert">
        <p>{error}</p>
        <button className="button button-secondary" type="button" onClick={() => void refreshProfile()}>
          Try again
        </button>
      </main>
    )
  }

  if (user && role === 'moderator') {
    if (mode === 'login') return <Navigate to="/mod/dashboard" replace />
    return <Outlet />
  }

  if (loading) {
    return <main className="auth-state" role="status">Checking moderator access…</main>
  }

  if (mode === 'login') {
    return <Outlet />
  }

  if (!user || role !== 'moderator') {
    return <Navigate to="/mod/login" replace />
  }

  return <Outlet />
}

export default ModeratorRouteGuard
