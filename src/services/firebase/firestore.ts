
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
  photoShape?: 'circle' | 'square' | 'rectangle'
  uploadedByUid?: string
}

export interface ParticipantProfile extends StudentAccountProfile {
  uid: string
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
    photoShape: data.photoShape === 'circle' || data.photoShape === 'square' || data.photoShape === 'rectangle'
      ? data.photoShape
      : undefined,
    uploadedByUid: typeof data.uploadedByUid === 'string' ? data.uploadedByUid : undefined,
  }
}

export async function getOrCreateStudentProfile(user: User): Promise<StudentAccountProfile> {
  if (!isAuthorizedSchoolAccount(user) || !user.email) {
    throw new Error('A verified @tagoreint.com Google account is required.')
  }

  const profileRef = doc(db, 'users', user.uid)
  const profileSnapshot = await getDoc(profileRef)

  if (profileSnapshot.exists()) {
    return readStudentProfile(profileSnapshot.data())
  }

  const profile: StudentAccountProfile = {
    name: user.displayName?.trim() || user.email.split('@')[0],
    email: user.email,
    className: '',
    section: '',
    role: 'student',
    profileComplete: false,
    photoURL: '',
    photoShape: 'circle',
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
  photoShape?: 'circle' | 'square' | 'rectangle',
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
    ...(photoShape ? { photoShape } : {}),
    uploadedByUid: uid,
  })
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
