import { applicationDefault, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

const projectId = process.env.FIREBASE_PROJECT_ID
if (!projectId) {
  throw new Error('Set FIREBASE_PROJECT_ID before backfilling public profiles.')
}

initializeApp({
  credential: applicationDefault(),
  projectId,
})

const firestore = getFirestore()
const usersSnapshot = await firestore
  .collection('users')
  .where('profileComplete', '==', true)
  .get()

let batch = firestore.batch()
let pendingWrites = 0
let backfilled = 0

for (const userDocument of usersSnapshot.docs) {
  const profile = userDocument.data()
  if (
    typeof profile.name !== 'string'
    || typeof profile.className !== 'string'
    || typeof profile.section !== 'string'
  ) {
    console.warn(`Skipping ${userDocument.id}: invalid completed profile.`)
    continue
  }

  batch.set(firestore.collection('publicProfiles').doc(userDocument.id), {
    name: profile.name,
    className: profile.className,
    section: profile.section,
    ...(typeof profile.photoURL === 'string' ? { photoURL: profile.photoURL } : {}),
  }, { merge: true })
  pendingWrites += 1
  backfilled += 1

  if (pendingWrites === 500) {
    await batch.commit()
    batch = firestore.batch()
    pendingWrites = 0
  }
}

if (pendingWrites > 0) {
  await batch.commit()
}

console.log(`Backfilled ${backfilled} public profiles.`)
