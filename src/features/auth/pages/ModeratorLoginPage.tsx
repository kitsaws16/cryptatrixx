import { useState } from 'react'
import { LockKeyhole } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { FirebaseError } from 'firebase/app'
import BrandMark from '../../../components/ui/BrandMark'
import GoogleIcon from '../../../components/ui/GoogleIcon'
import { useAuth } from '../useAuth'
import {
  signInWithModeratorGoogle,
  UnauthorizedModeratorAccountError,
} from '../../../services/firebase/auth'

function moderatorSignInError(error: unknown): string {
  if (error instanceof UnauthorizedModeratorAccountError) {
    return 'This Google account is not on the moderator allowlist.'
  }
  if (error instanceof FirebaseError) {
    if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') {
      return 'Sign-in was canceled. Your previous account was signed out; choose Continue with Google to try again.'
    }
    if (error.code === 'auth/popup-blocked') {
      return 'Your browser blocked the Google sign-in window. Allow popups and try again.'
    }
    if (error.code === 'auth/unauthorized-domain') {
      return 'This site is not authorized for Firebase sign-in. Contact the site administrator.'
    }
    if (error.code === 'auth/account-exists-with-different-credential') {
      return 'This email already has a password-only Firebase account. Ask the administrator to link it to Google or migrate the account.'
    }
    if (error.code === 'auth/too-many-requests') {
      return 'Too many sign-in attempts. Wait a little while, then try again.'
    }
    if (error.code === 'unavailable') {
      return 'Could not reach Firestore to verify moderator access. Check your connection and try again.'
    }
    if (error.code === 'permission-denied') {
      return 'Could not read the moderator allowlist. Confirm that the Firestore rules have been published.'
    }
  }
  return error instanceof Error ? error.message : 'Sign-in failed. Please try again.'
}

function ModeratorLoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const [pending, setPending] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleSignIn() {
    setPending(true)
    setErrorMessage(null)
    try {
      await signInWithModeratorGoogle()
      navigate('/mod/dashboard', { replace: true })
    } catch (error) {
      setErrorMessage(moderatorSignInError(error))
    } finally {
      setPending(false)
    }
  }

  const authReveal = (location.state as { authReveal?: string } | null)?.authReveal

  return (
    <main className={`auth-page moderator-auth-page${authReveal ? ' route-handoff moderator-route-handoff' : ''}`}>
      <div className="auth-topbar"><BrandMark subtitle="Moderator workspace" /></div>
      <section className="auth-layout moderator-auth-layout">
        <div className="auth-intro">
          <p className="eyebrow">Competition operations</p>
          <h1>Keep the hunt<br />in motion.</h1>
          <p className="auth-intro-copy">A clear view of participation, progress, and the competition schedule.</p>
        </div>
        <section className="auth-panel" aria-labelledby="moderator-login-title">
          <span className="auth-panel-icon"><LockKeyhole size={20} /></span>
          <p className="eyebrow">Moderator access</p>
          <h2 id="moderator-login-title">Continue with Google</h2>
          <p className="auth-panel-copy">Sign in with a Google account approved by the competition administrator.</p>
          <button type="button" className="button button-primary button-wide" onClick={() => void handleSignIn()} disabled={pending}>
            <GoogleIcon />
            {pending ? 'Verifying moderator access…' : 'Continue with Google'}
          </button>
          {errorMessage && <p className="auth-error" role="alert">{errorMessage}</p>}
          {user && <p className="auth-footnote">Continuing will sign out the current session and open Google sign-in for your moderator account.</p>}
          <p className="auth-footnote">Only explicitly allowlisted Google accounts can access the moderator workspace.</p>
        </section>
      </section>
      <footer className="auth-footer"><a href="/login" onClick={(event) => { event.preventDefault(); navigate('/login', { state: { authReveal: 'moderator' } }) }}>Return to student sign in</a><span>Crypt@trix · School Edition</span></footer>
      {authReveal && <div className="login-route-handoff" aria-hidden="true" />}
    </main>
  )
}

export default ModeratorLoginPage