import { useState, type FormEvent, type MouseEvent } from 'react'
import { ShieldCheck } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { FirebaseError } from 'firebase/app'
import BrandMark from '../../../components/ui/BrandMark'
import GoogleIcon from '../../../components/ui/GoogleIcon'
import { signInWithGoogle, UnauthorizedSchoolAccountError } from '../../../services/firebase/auth'
import { getOrCreateStudentProfile } from '../../../services/firebase/firestore'

function signInErrorMessage(error: unknown): string {
  if (error instanceof UnauthorizedSchoolAccountError) return error.message
  if (error instanceof FirebaseError) {
    if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') {
      return 'Sign-in was canceled. Choose Continue with Google when you are ready.'
    }
    if (error.code === 'auth/popup-blocked') {
      return 'Your browser blocked the Google sign-in window. Allow popups and try again.'
    }
    if (error.code === 'auth/unauthorized-domain') {
      return 'This site is not authorized for Firebase sign-in. Contact the site administrator.'
    }
    if (error.code === 'auth/network-request-failed') {
      return 'A network error interrupted sign-in. Check your connection and try again.'
    }
  }
  return error instanceof Error ? error.message : 'Sign-in failed. Please try again.'
}

function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [pending, setPending] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const landingReveal = (location.state as { landingReveal?: boolean } | null)?.landingReveal === true

  async function handleGoogleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setErrorMessage(null)
    try {
      const user = await signInWithGoogle()
      const profile = await getOrCreateStudentProfile(user)
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname
      navigate(profile.profileComplete ? from ?? '/dashboard' : '/complete-profile', {
        replace: true,
        state: location.state,
      })
    } catch (error) {
      setErrorMessage(signInErrorMessage(error))
    } finally {
      setPending(false)
    }
  }

  function openModeratorLogin(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    navigate('/mod/login', { state: { authReveal: 'student' } })
  }

  return (
    <main className={`auth-page${landingReveal || (location.state as { authReveal?: string } | null)?.authReveal ? ' route-handoff' : ''}`}>
      <div className="auth-topbar"><BrandMark /></div>
      <section className="auth-layout">
        <div className="auth-intro">
          <p className="eyebrow">Think clearly. Look closer.</p>
          <h1>Every clue<br />opens a door.</h1>
          <p className="auth-intro-copy">A school-wide puzzle challenge for curious minds. Follow the clues, solve each level, and see how far your reasoning takes you.</p>
          <div className="auth-note"><ShieldCheck size={18} /><span>For verified @tagoreint.com Google accounts</span></div>
        </div>
        <section className="auth-panel" aria-labelledby="student-login-title">
          <p className="eyebrow">Student access</p>
          <h2 id="student-login-title">Welcome back</h2>
          <p className="auth-panel-copy">Sign in with your school Google account to continue the hunt.</p>
          <form onSubmit={handleGoogleSignIn} className="auth-form">
            <button type="submit" className="button button-primary button-wide" disabled={pending}>
              <GoogleIcon />
              {pending ? 'Connecting to Google…' : 'Continue with Google'}
            </button>
          </form>
          {errorMessage && <p className="auth-error" role="alert">{errorMessage}</p>}
          <p className="auth-footnote">Only verified @tagoreint.com accounts can access student pages.</p>
        </section>
      </section>
      <footer className="auth-footer"><span>Crypt@trix · School Edition</span><a href="/mod/login" onClick={openModeratorLogin}>Moderator sign in</a></footer>
      {(landingReveal || (location.state as { authReveal?: string } | null)?.authReveal) && <div className="login-route-handoff" aria-hidden="true" />}
    </main>
  )
}

export default LoginPage
