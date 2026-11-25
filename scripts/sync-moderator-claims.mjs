import { applicationDefault, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

const projectId = process.env.FIREBASE_PROJECT_ID
if (!projectId) {
  throw new Error('Set FIREBASE_PROJECT_ID before syncing moderator claims.')
}

initializeApp({
  credential: applicationDefault(),
  projectId,
})

const firestore = getFirestore()
const approvedSnapshot = await firestore
  .collection('moderators')
  .where('role', '==', 'moderator')
  .get()
const approvedEmails = new Set(approvedSnapshot.docs.map((document) => document.id.toLowerCase()))

if (approvedEmails.size === 0) {
  throw new Error('No approved moderator records were found in Firestore.')
}

const adminAuth = getAuth()
const users = []
let pageToken
do {
  const page = await adminAuth.listUsers(1000, pageToken)
  users.push(...page.users)
  pageToken = page.pageToken
} while (pageToken)

const usersByEmail = new Map(
  users
    .filter((user) => user.email)
    .map((user) => [user.email.toLowerCase(), user]),
)

const missingUsers = [...approvedEmails].filter((email) => !usersByEmail.has(email))
if (missingUsers.length > 0) {
  throw new Error(
    `${missingUsers.length} approved moderator account(s) must sign in once with Google before claims can be assigned.`,
  )
}

let updatedCount = 0
for (const user of users) {
  const email = user.email?.toLowerCase()
  const existingClaims = user.customClaims ?? {}

  if (email && approvedEmails.has(email)) {
    await adminAuth.setCustomUserClaims(user.uid, {
      ...existingClaims,
      role: 'authenticated',
      moderator: true,
    })
    updatedCount += 1
  } else if (existingClaims.moderator === true) {
    const updatedClaims = { ...existingClaims }
    delete updatedClaims.moderator
    await adminAuth.setCustomUserClaims(
      user.uid,
      Object.keys(updatedClaims).length > 0 ? updatedClaims : null,
    )
  }
}

console.log(`Updated moderator claims for ${updatedCount} approved account(s).`)
console.log('Moderators must sign out and back in to refresh their Firebase ID token.')
