import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import BrandMark from '../../../components/ui/BrandMark'
import { useAuth } from '../useAuth'
import { completeStudentProfile } from '../../../services/firebase/firestore'
import ProfilePicturePicker, { type ProfilePictureShape } from '../components/ProfilePicturePicker'

function CompleteStudentProfilePage() {
  const { user, profile, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [className, setClassName] = useState('')
  const [section, setSection] = useState('')
  const [pending, setPending] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [photoURL, setPhotoURL] = useState('')
  const [photoShape, setPhotoShape] = useState<ProfilePictureShape>('circle')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return

    setPending(true)
    setErrorMessage(null)
    try {
      if (!photoURL) {
        setErrorMessage('Choose and apply a profile picture before continuing.')
        return
      }
      await completeStudentProfile(user.uid, className, section, photoURL, photoShape)
      if (!await refreshProfile()) {
        setErrorMessage('Your profile was saved, but could not be reloaded. Please try again.')
        return
      }
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname
      navigate(from ?? '/dashboard', { replace: true })
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not save your profile. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-topbar"><BrandMark /></div>
      <section className="auth-layout profile-completion-layout">
        <div className="auth-intro">
          <p className="eyebrow">One last step</p>
          <h1>Complete your<br />student profile.</h1>
          <p className="auth-intro-copy">Your Google account details are ready. Add your class and section to continue.</p>
        </div>
        <section className="auth-panel" aria-labelledby="profile-completion-title">
          <p className="eyebrow">Student profile</p>
          <h2 id="profile-completion-title">Welcome, {profile?.name}</h2>
          <p className="auth-panel-copy">{user?.email}</p>
          <form onSubmit={handleSubmit} className="auth-form">
            <ProfilePicturePicker
              value={photoURL}
              shape={photoShape}
              onChange={(value, shape) => {
                setPhotoURL(value)
                setPhotoShape(shape)
              }}
            />
            <p className="profile-picture-disclaimer">
              Do not upload personal pictures. Uploading inappropriate pictures will result in immediate disqualification and may be reported to the authorities.
            </p>
            <label htmlFor="student-class">Class</label>
            <input
              id="student-class"
              type="text"
              value={className}
              onChange={(event) => setClassName(event.target.value)}
              placeholder="e.g. 9"
              maxLength={20}
              autoComplete="off"
              required
            />
            <label htmlFor="student-section">Section</label>
            <input
              id="student-section"
              type="text"
              value={section}
              onChange={(event) => setSection(event.target.value)}
              placeholder="e.g. B"
              maxLength={10}
              autoComplete="off"
              required
            />
            <button type="submit" className="button button-primary button-wide" disabled={pending}>
              {pending ? 'Saving profile…' : 'Continue to the hunt'}
            </button>
          </form>
          {errorMessage && <p className="auth-error" role="alert">{errorMessage}</p>}
        </section>
      </section>
      <footer className="auth-footer"><span>Cryptix · School Edition</span><span>Profile details are private to your account</span></footer>
    </main>
  )
}

export default CompleteStudentProfilePage
