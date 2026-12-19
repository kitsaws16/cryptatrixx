import { createContext } from 'react'
import type { User } from 'firebase/auth'
import type { StudentAccountProfile } from '../../services/firebase/firestore'

export interface AuthContextValue {
  user: User | null
  role: 'student' | 'moderator' | null
  profile: StudentAccountProfile | null
  loading: boolean
  error: string | null
  refreshProfile: () => Promise<boolean>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
