import {
  browserLocalPersistence,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db } from './config'

const SCHOOL_EMAIL_SUFFIX = '@tagoreint.com'

export class UnauthorizedSchoolAccountError extends Error {
  constructor() {
    super('Use a verified Google account ending in @tagoreint.com.')
    this.name = 'UnauthorizedSchoolAccountError'
  }
}

export class UnauthorizedModeratorAccountError extends Error {
  constructor() {
    super('This account is not assigned moderator access.')
    this.name = 'UnauthorizedModeratorAccountError'
  }
}

export function isAuthorizedSchoolAccount(user: User): boolean {
  return user.emailVerified
    && Boolean(user.email?.endsWith(SCHOOL_EMAIL_SUFFIX))
    && user.providerData.some((provider) => provider.providerId === 'google.com')
}

function isVerifiedGoogleAccount(user: User): boolean {
  return user.emailVerified
    && Boolean(user.email)
    && user.providerData.some((provider) => provider.providerId === 'google.com')
}

export async function hasModeratorAccess(user: User): Promise<boolean> {
  if (!isVerifiedGoogleAccount(user) || !user.email) return false

  const approval = await getDoc(doc(db, 'moderators', user.email.toLowerCase()))
  return approval.exists() && approval.data().role === 'moderator'
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })

  await setPersistence(auth, browserLocalPersistence)
  const result = await signInWithPopup(auth, provider)
  if (!isAuthorizedSchoolAccount(result.user)) {
    await firebaseSignOut(auth)
    throw new UnauthorizedSchoolAccountError()
  }

  return result.user
}

export async function signInWithModeratorGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })

  await setPersistence(auth, browserLocalPersistence)
  if (auth.currentUser) {
    await firebaseSignOut(auth)
  }

  const result = await signInWithPopup(auth, provider)

  try {
    if (!await hasModeratorAccess(result.user)) {
      throw new UnauthorizedModeratorAccountError()
    }
    return result.user
  } catch (error) {
    await firebaseSignOut(auth)
    throw error
  }
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(auth)
}