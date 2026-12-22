
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore'
import type { User } from 'firebase/auth'
import { db } from './config'
import { isAuthorizedSchoolAccount } from './auth'

export interface StudentAccountProfile {
  name: string
  email: string
  className: string
  section: string
  role: 'student'
  profileComplete: boolean
  photoURL?: string
  uploadedByUid?: string
}

export interface ParticipantProfile extends StudentAccountProfile {
  uid: string
}

export interface LeaderboardProfile {
  uid: string
  name: string
  className: string
  section: string
  photoURL?: string
}

function readStudentProfile(data: Record<string, unknown>): StudentAccountProfile {
  if (
    typeof data.name !== 'string' ||
    typeof data.email !== 'string' ||
    typeof data.className !== 'string' ||
    typeof data.section !== 'string' ||
    data.role !== 'student' ||
    typeof data.profileComplete !== 'boolean'
  ) {
    throw new Error('Your saved student profile is invalid. Please contact a moderator.')
  }

  return {
    name: data.name,
    email: data.email,
    className: data.className,
    section: data.section,
    role: 'student',
    profileComplete: data.profileComplete,
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
    uploadedByUid: typeof data.uploadedByUid === 'string' ? data.uploadedByUid : undefined,
  }
}

async function syncPublicProfile(
  uid: string,
  profile: StudentAccountProfile,
): Promise<void> {
  if (!profile.profileComplete) return
  await setDoc(doc(db, 'publicProfiles', uid), {
    name: profile.name,
    className: profile.className,
    section: profile.section,
    ...(profile.photoURL ? { photoURL: profile.photoURL } : {}),
  })
}

export async function getOrCreateStudentProfile(user: User): Promise<StudentAccountProfile> {
  if (!isAuthorizedSchoolAccount(user) || !user.email) {
    throw new Error('A verified @tagoreint.com Google account is required.')
  }

  const profileRef = doc(db, 'users', user.uid)
  const profileSnapshot = await getDoc(profileRef)

  if (profileSnapshot.exists()) {
    const profile = readStudentProfile(profileSnapshot.data())
    await syncPublicProfile(user.uid, profile)
    return profile
  }

  const profile: StudentAccountProfile = {
    name: user.displayName?.trim() || user.email.split('@')[0],
    email: user.email,
    className: '',
    section: '',
    role: 'student',
    profileComplete: false,
    photoURL: '',
    uploadedByUid: user.uid,
  }
  await setDoc(profileRef, profile)
  return profile
}

export async function completeStudentProfile(
  uid: string,
  className: string,
  section: string,
  photoURL?: string,
): Promise<void> {
  const normalizedClassName = className.trim()
  const normalizedSection = section.trim()
  if (!normalizedClassName || !normalizedSection) {
    throw new Error('Enter both your class and section to continue.')
  }
  if (normalizedClassName.length > 20 || normalizedSection.length > 10) {
    throw new Error('Class must be 20 characters or fewer and section must be 10 characters or fewer.')
  }

  await updateDoc(doc(db, 'users', uid), {
    className: normalizedClassName,
    section: normalizedSection,
    profileComplete: true,
    ...(photoURL ? { photoURL } : {}),
    uploadedByUid: uid,
  })
  const savedProfile = await getDoc(doc(db, 'users', uid))
  if (!savedProfile.exists()) {
    throw new Error('Your profile was saved, but it could not be reloaded.')
  }
  await syncPublicProfile(uid, readStudentProfile(savedProfile.data()))
}

export async function listParticipants(): Promise<ParticipantProfile[]> {
  const snapshot = await getDocs(
    query(collection(db, 'users'), where('profileComplete', '==', true)),
  )
  return snapshot.docs.map((participantDoc) => ({
    uid: participantDoc.id,
    ...readStudentProfile(participantDoc.data()),
  }))
}

export async function listLeaderboardProfiles(): Promise<LeaderboardProfile[]> {
  const snapshot = await getDocs(collection(db, 'publicProfiles'))
  return snapshot.docs.map((profileDoc) => {
    const data = profileDoc.data()
    if (
      typeof data.name !== 'string'
      || typeof data.className !== 'string'
      || typeof data.section !== 'string'
    ) {
      throw new Error('A leaderboard profile is invalid.')
    }
    return {
      uid: profileDoc.id,
      name: data.name,
      className: data.className,
      section: data.section,
      photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
    }
  })
}
