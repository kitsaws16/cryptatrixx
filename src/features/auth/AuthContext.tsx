import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { auth } from '../../services/firebase/config'
import { hasModeratorAccess, isAuthorizedSchoolAccount, signOut } from '../../services/firebase/auth'
import {
  getOrCreateStudentProfile,
  type StudentAccountProfile,
} from '../../services/firebase/firestore'

interface AuthContextValue {
  user: User | null
  role: 'student' | 'moderator' | null
  profile: StudentAccountProfile | null
  loading: boolean
  error: string | null
  refreshProfile: () => Promise<boolean>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unable to load your account. Please try again.'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [role, setRole] = useState<'student' | 'moderator' | null>(null)
  const [profile, setProfile] = useState<StudentAccountProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const resolvedUserId = useRef<string | null>(null)

  const refreshProfile = useCallback(async () => {
    const currentUser = auth.currentUser
    if (!currentUser) return false

    setLoading(true)
    setError(null)
    try {
      if (await hasModeratorAccess(currentUser)) {
        if (auth.currentUser?.uid === currentUser.uid) {
          resolvedUserId.current = currentUser.uid
          setUser(currentUser)
          setRole('moderator')
          setProfile(null)
        }
        return true
      }
      if (!isAuthorizedSchoolAccount(currentUser)) {
        throw new Error('Use an approved moderator Google account or a verified @tagoreint.com student account.')
      }

      const currentProfile = await getOrCreateStudentProfile(currentUser)
      if (auth.currentUser?.uid === currentUser.uid) {
        resolvedUserId.current = currentUser.uid
        setUser(currentUser)
        setRole('student')
        setProfile(currentProfile)
      }
      return true
    } catch (profileError) {
      resolvedUserId.current = null
      setError(errorMessage(profileError))
      return false
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    let requestId = 0

    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        const currentRequestId = ++requestId
        if (!nextUser) {
          resolvedUserId.current = null
          setUser(null)
          setRole(null)
          setProfile(null)
          setLoading(false)
          return
        }

        const alreadyResolved = resolvedUserId.current === nextUser.uid
        if (!alreadyResolved) {
          setUser(null)
          setRole(null)
          setProfile(null)
          setLoading(true)
        }
        setError(null)
        void (async () => {
          try {
            if (await hasModeratorAccess(nextUser)) {
              if (active && currentRequestId === requestId) {
                resolvedUserId.current = nextUser.uid
                setUser(nextUser)
                setRole('moderator')
                setProfile(null)
                setError(null)
              }
              return
            }

            if (!isAuthorizedSchoolAccount(nextUser)) {
              resolvedUserId.current = null
              await signOut()
              if (active && currentRequestId === requestId) {
                setUser(null)
                setRole(null)
                setProfile(null)
                setError('You were signed out. Use a verified Google account ending in @tagoreint.com.')
              }
              return
            }

            const nextProfile = await getOrCreateStudentProfile(nextUser)
            if (active && currentRequestId === requestId) {
              resolvedUserId.current = nextUser.uid
              setUser(nextUser)
              setRole('student')
              setProfile(nextProfile)
              setError(null)
            }
          } catch (profileError) {
            if (active && currentRequestId === requestId) {
              resolvedUserId.current = null
              setUser(nextUser)
              setRole(null)
              setProfile(null)
              setError(errorMessage(profileError))
            }
          } finally {
            if (active && currentRequestId === requestId) setLoading(false)
          }
        })()
      },
      (authError) => {
        if (active) {
          setError(errorMessage(authError))
          setLoading(false)
        }
      },
    )

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, role, profile, loading, error, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider.')
  return context
}
