import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore'
import { auth, db } from './config'
import { assertModeratorSupabaseClaims, getSupabaseClient, getSupabaseSettings } from '../supabase/client'

const CHALLENGE_ASSETS_BUCKET = 'challenge-assets'

export interface CompetitionSettings {
  started: boolean
  unlockAt: string | null
  endsAt: string | null
}

export async function getServerTime(): Promise<number> {
  const { data, error } = await getSupabaseClient()
    .functions
    .invoke<{ serverTime: string }>('challenge-api', { body: { action: 'time' } })
  if (error) throw new Error(await getChallengeApiErrorMessage(error))
  if (!data || typeof data.serverTime !== 'string' || !Number.isFinite(Date.parse(data.serverTime))) {
    throw new Error('The challenge service returned invalid server time.')
  }
  return Date.parse(data.serverTime)
}

export async function getCompetitionSettings(): Promise<CompetitionSettings> {
  const snapshot = await getDocFromServer(doc(db, 'competitionSettings', 'current'))
  if (!snapshot.exists()) return { started: false, unlockAt: null, endsAt: null }
  const data = snapshot.data()
  const unlockAt = data.unlockAt
  const endsAt = data.endsAt
  return {
    started: data.started === true,
    unlockAt: unlockAt instanceof Timestamp ? unlockAt.toDate().toISOString() : null,
    endsAt: endsAt instanceof Timestamp ? endsAt.toDate().toISOString() : null,
  }
}

export async function saveCompetitionTimes(unlockAt: string, endsAt: string): Promise<CompetitionSettings> {
  const unlockDate = new Date(unlockAt)
  const endDate = new Date(endsAt)
  if (!Number.isFinite(unlockDate.getTime()) || !Number.isFinite(endDate.getTime())) {
    throw new Error('Choose valid unlock and end dates and times.')
  }
  if (endDate.getTime() <= unlockDate.getTime()) {
    throw new Error('Competition end time must be after the first-challenge unlock time.')
  }
  await setDoc(doc(db, 'competitionSettings', 'current'), {
    unlockAt: Timestamp.fromDate(unlockDate),
    endsAt: Timestamp.fromDate(endDate),
    started: false,
    updatedAt: serverTimestamp(),
  }, { merge: true })
  return { started: false, unlockAt: unlockDate.toISOString(), endsAt: endDate.toISOString() }
}

export async function startCompetition(unlockAt?: string, endsAt?: string): Promise<CompetitionSettings> {
  let settings = await getCompetitionSettings()
  if (unlockAt && endsAt) {
    settings = await saveCompetitionTimes(unlockAt, endsAt)
  }
  if (!settings.unlockAt) throw new Error('Set the first-challenge unlock date and time first.')
  if (!settings.endsAt) throw new Error('Set the competition end date and time first.')
  const { error: resetError } = await getSupabaseClient()
    .functions
    .invoke('challenge-api', { body: { action: 'reset_competition' } })
  if (resetError) {
    const message = await getChallengeApiErrorMessage(resetError)
    throw new Error(`Could not reset previous competition data: ${message}`)
  }
  await setDoc(doc(db, 'competitionSettings', 'current'), {
    started: true,
    startedAt: serverTimestamp(),
  }, { merge: true })
  return { ...settings, started: true }
}

export interface ChallengeAsset {
  id: string
  name: string
  relativePath: string
  contentType: string
  size: number
  storagePath: string
  publicUrl?: string
}

export interface Challenge {
  id: string
  title: string
  instructions: string
  assets: ChallengeAsset[]
  order: number
  published: boolean
}

export interface ChallengeProgress {
  challengeId: string
  attemptCount: number
  solved: boolean
  pointsAwarded: number
}

export interface StudentChallengeProgress {
  byChallengeId: Record<string, ChallengeProgress>
  totalPoints: number
}

export interface ModeratorChallengeProgress {
  studentUid: string
  challengeId: string
  attemptCount: number
  solved: boolean
  pointsAwarded: number
  solvedAt: string | null
  startedAt: string | null
  hintsTaken: number
}

export interface StandingsProgress {
  studentUid: string
  challengeId: string
  solved: boolean
  pointsAwarded: number
}

export interface ChallengeSubmissionResult {
  challengeId: string
  correct: boolean
  alreadySolved: boolean
  attemptNumber: number
  pointsAwarded: number
  totalPoints: number
}

interface ChallengeProgressResponse {
  progress: ChallengeProgress[]
  totalPoints: number
}

interface ModeratorProgressResponse {
  progress: Array<{
    student_uid: string
    challenge_id: string
    attempt_count: number
    solved: boolean
    points_awarded: number
    solved_at: string | null
    started_at: string | null
    hints_taken: number
  }>
}

function readChallenge(challengeId: string, data: DocumentData): Challenge {
  if (
    typeof data.title !== 'string'
    || typeof data.instructions !== 'string'
    || typeof data.order !== 'number'
    || typeof data.published !== 'boolean'
  ) {
    throw new Error(`Challenge ${challengeId} has invalid data.`)
  }

  return {
    id: challengeId,
    title: data.title,
    instructions: data.instructions,
    assets: readAssets(data.assets, challengeId),
    order: data.order,
    published: data.published,
  }
}

interface SaveChallengeInput {
  id: string
  title: string
  instructions: string
  answer: string
  assets: ChallengeAsset[]
  previousAssets: ChallengeAsset[]
  files: File[]
  order: number
  published: boolean
  onProgress?: (stage: 'uploading' | 'saving' | 'cleanup', percentage?: number) => void
}

function readAssets(value: unknown, challengeId: string): ChallengeAsset[] {
  if (!Array.isArray(value)) {
    throw new Error(`Challenge ${challengeId} has invalid attachment data.`)
  }

  return value.map((item, index) => {
    if (
      typeof item !== 'object'
      || item === null
      || !('id' in item) || typeof item.id !== 'string'
      || !('name' in item) || typeof item.name !== 'string'
      || !('relativePath' in item) || typeof item.relativePath !== 'string'
      || !('contentType' in item) || typeof item.contentType !== 'string'
      || !('size' in item) || typeof item.size !== 'number'
      || !('storagePath' in item) || typeof item.storagePath !== 'string'
      || ('publicUrl' in item && typeof item.publicUrl !== 'string')
    ) {
      throw new Error(`Challenge ${challengeId} has invalid attachment ${index + 1}.`)
    }

    return {
      id: item.id,
      name: item.name,
      relativePath: item.relativePath,
      contentType: item.contentType,
      size: item.size,
      storagePath: item.storagePath,
      ...('publicUrl' in item && typeof item.publicUrl === 'string' ? { publicUrl: item.publicUrl } : {}),
    }
  })
}

export async function listChallenges(): Promise<Challenge[]> {
  const challengesQuery = query(collection(db, 'challenges'), orderBy('order', 'asc'))
  const snapshot = await getDocs(challengesQuery)

  return snapshot.docs.map((challengeDoc) => readChallenge(challengeDoc.id, challengeDoc.data()))
}

export async function listPublishedChallenges(): Promise<Challenge[]> {
  const publishedChallengesQuery = query(
    collection(db, 'challenges'),
    where('published', '==', true),
  )
  const snapshot = await getDocs(publishedChallengesQuery)

  return snapshot.docs
    .map((challengeDoc) => readChallenge(challengeDoc.id, challengeDoc.data()))
    .sort((first, second) => first.order - second.order)
}

export async function getChallengeAnswer(challengeId: string): Promise<string> {
  const { data: supabaseAnswer, error: supabaseError } = await getSupabaseClient()
    .from('challenge_answers')
    .select('answer')
    .eq('challenge_id', challengeId)
    .maybeSingle()
  if (supabaseError) {
    throw new Error(`Could not load the saved answer from Supabase: ${supabaseError.message}`)
  }
  if (supabaseAnswer) {
    if (typeof supabaseAnswer.answer !== 'string') {
      throw new Error('The saved answer is missing or invalid.')
    }
    return supabaseAnswer.answer
  }

  const answerSnapshot = await getDoc(doc(db, 'challengeAnswers', challengeId))
  const answer = answerSnapshot.data()?.answer
  if (!answerSnapshot.exists() || typeof answer !== 'string') {
    throw new Error('The saved answer is missing or invalid.')
  }
  return answer
}

async function getChallengeApiErrorMessage(error: Error): Promise<string> {
  const context = 'context' in error ? error.context : null
  if (context instanceof Response) {
    let responseMessage: string | undefined
    try {
      const response: unknown = await context.clone().json()
      if (
        typeof response === 'object'
        && response !== null
        && 'error' in response
        && typeof response.error === 'string'
      ) {
        responseMessage = response.error
      }
    } catch (parseError) {
      if (!(parseError instanceof SyntaxError)) throw parseError
    }
    return responseMessage ?? error.message
  }
  return error.message
}

export async function getStudentChallengeProgress(): Promise<StudentChallengeProgress> {
  const { data, error } = await getSupabaseClient()
    .functions
    .invoke<ChallengeProgressResponse>('challenge-api', { body: { action: 'progress' } })
  if (error) {
    throw new Error(await getChallengeApiErrorMessage(error))
  }
  if (!data || !Array.isArray(data.progress) || typeof data.totalPoints !== 'number') {
    throw new Error('The challenge service returned invalid progress data.')
  }

  const byChallengeId: Record<string, ChallengeProgress> = {}
  for (const progress of data.progress) {
    if (
      typeof progress.challengeId !== 'string'
      || typeof progress.attemptCount !== 'number'
      || typeof progress.solved !== 'boolean'
      || typeof progress.pointsAwarded !== 'number'
    ) {
      throw new Error('The challenge service returned invalid progress data.')
    }
    byChallengeId[progress.challengeId] = progress
  }

  return { byChallengeId, totalPoints: data.totalPoints }
}

export async function submitChallengeAnswer(
  challengeId: string,
  answer: string,
): Promise<ChallengeSubmissionResult> {
  const { data, error } = await getSupabaseClient()
    .functions
    .invoke<ChallengeSubmissionResult>('challenge-api', {
      body: { action: 'submit', challengeId, answer },
    })
  if (error) {
    throw new Error(await getChallengeApiErrorMessage(error))
  }
  if (
    !data
    || data.challengeId !== challengeId
    || typeof data.correct !== 'boolean'
    || typeof data.alreadySolved !== 'boolean'
    || typeof data.attemptNumber !== 'number'
    || typeof data.pointsAwarded !== 'number'
    || typeof data.totalPoints !== 'number'
  ) {
    throw new Error('The challenge service returned an invalid answer result.')
  }
  return data
}

export async function startChallengeTimer(challengeId: string): Promise<void> {
  const { error } = await getSupabaseClient()
    .functions
    .invoke('challenge-api', { body: { action: 'start', challengeId } })
  if (error) {
    throw new Error(await getChallengeApiErrorMessage(error))
  }
}

export async function listModeratorChallengeProgress(): Promise<ModeratorChallengeProgress[]> {
  const { data, error } = await getSupabaseClient()
    .functions
    .invoke<ModeratorProgressResponse>('challenge-api', { body: { action: 'participants' } })
  if (error) {
    throw new Error(await getChallengeApiErrorMessage(error))
  }
  if (!data || !Array.isArray(data.progress)) {
    throw new Error('The challenge service returned invalid participant progress.')
  }
  return data.progress.map((row) => ({
    studentUid: row.student_uid,
    challengeId: row.challenge_id,
    attemptCount: row.attempt_count,
    solved: row.solved,
    pointsAwarded: row.points_awarded,
    solvedAt: row.solved_at,
    startedAt: row.started_at,
    hintsTaken: row.hints_taken ?? 0,
  }))
}

export async function listStandingsProgress(): Promise<StandingsProgress[]> {
  const { data, error } = await getSupabaseClient()
    .functions
    .invoke<{ progress: Array<{ student_uid: string; challenge_id: string; solved: boolean; points_awarded: number }> }>(
      'challenge-api',
      { body: { action: 'standings' } },
    )
  if (error) {
    const message = await getChallengeApiErrorMessage(error)
    throw new Error(`Could not load standings progress: ${message}`)
  }
  if (!data || !Array.isArray(data.progress)) throw new Error('The challenge service returned invalid standings.')
  return data.progress.map((row) => ({
    studentUid: row.student_uid,
    challengeId: row.challenge_id,
    solved: row.solved,
    pointsAwarded: row.points_awarded,
  }))
}

export async function updateParticipantHints(
  studentUid: string,
  challengeId: string,
  hintsTaken: number,
): Promise<void> {
  if (!Number.isInteger(hintsTaken) || hintsTaken < 0) {
    throw new Error('Hint count must be a non-negative whole number.')
  }
  const { error } = await getSupabaseClient()
    .functions
    .invoke('challenge-api', {
      body: { action: 'set_hint', studentUid, challengeId, hintsTaken },
    })
  if (error) {
    throw new Error(await getChallengeApiErrorMessage(error))
  }
}

function safeFileName(fileName: string): string {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'attachment'
}

function getSupabaseErrorMessage(responseText: string): string | undefined {
  try {
    const response: unknown = JSON.parse(responseText)
    if (typeof response !== 'object' || response === null) return undefined
    if ('message' in response && typeof response.message === 'string') return response.message
    if ('error' in response && typeof response.error === 'string') return response.error
    return undefined
  } catch (error) {
    if (error instanceof SyntaxError) return undefined
    throw error
  }
}

function uploadChallengeAsset(
  file: File,
  storagePath: string,
  onProgress: (percentage: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const { url, publishableKey } = getSupabaseSettings()
    const currentUser = auth.currentUser
    if (!currentUser) {
      reject(new Error('Sign in with an approved moderator account before uploading files.'))
      return
    }

    const request = new XMLHttpRequest()
    let stallTimer = 0
    let finished = false

    const clearStallTimer = () => window.clearTimeout(stallTimer)
    const rejectStalledUpload = () => {
      if (finished) return
      finished = true
      clearStallTimer()
      request.abort()
      reject(new Error(
        'The upload made no progress for 30 seconds. Check your Supabase project, bucket, and storage policies.',
      ))
    }
    const resetStallTimer = () => {
      clearStallTimer()
      stallTimer = window.setTimeout(rejectStalledUpload, 30_000)
    }

    resetStallTimer()
    void currentUser.getIdToken().then((token) => {
      const encodedPath = storagePath.split('/').map(encodeURIComponent).join('/')
      request.open('POST', `${url}/storage/v1/object/${CHALLENGE_ASSETS_BUCKET}/${encodedPath}`)
      request.setRequestHeader('apikey', publishableKey)
      request.setRequestHeader('Authorization', `Bearer ${token}`)
      request.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
      request.setRequestHeader('x-upsert', 'false')
      request.upload.addEventListener('progress', (event) => {
        resetStallTimer()
        const percentage = !event.lengthComputable || event.total === 0
          ? 0
          : Math.round((event.loaded / event.total) * 100)
        onProgress(percentage)
      })
      request.addEventListener('load', () => {
        if (finished) return
        finished = true
        clearStallTimer()
        if (request.status >= 200 && request.status < 300) {
          resolve()
          return
        }
        const responseMessage = getSupabaseErrorMessage(request.responseText)
        reject(new Error(responseMessage || `Supabase Storage upload failed (HTTP ${request.status}).`))
      })
      request.addEventListener('error', () => {
        if (finished) return
        finished = true
        clearStallTimer()
        reject(new Error('Network error while uploading to Supabase Storage.'))
      })
      request.addEventListener('abort', () => {
        if (finished) return
        finished = true
        clearStallTimer()
        reject(new Error('Supabase Storage upload was canceled.'))
      })
      request.send(file)
    }).catch((error: unknown) => {
      if (finished) return
      finished = true
      clearStallTimer()
      reject(error)
    })
  })
}

async function removeUploadedAssets(assets: ChallengeAsset[], cause: unknown): Promise<never> {
  const { error } = await getSupabaseClient()
    .storage
    .from(CHALLENGE_ASSETS_BUCKET)
    .remove(assets.map((asset) => asset.storagePath))
  if (error) {
    const originalMessage = cause instanceof Error ? cause.message : 'Unknown upload error.'
    throw new Error(
      `${originalMessage} Cleanup also failed in Supabase Storage: ${error.message}`,
      { cause },
    )
  }
  throw cause
}

export async function saveChallenge(input: SaveChallengeInput): Promise<Challenge> {
  const uploadedAssets: ChallengeAsset[] = []

  await assertModeratorSupabaseClaims()
  const { error: answerTableSetupError } = await getSupabaseClient()
    .from('challenge_answers')
    .select('challenge_id')
    .limit(1)
  if (answerTableSetupError) {
    throw new Error(
      `Supabase challenge-answer setup check failed: ${answerTableSetupError.message}. Confirm Firebase Third-party Auth, the answer-submission SQL, grants, and RLS policy.`,
    )
  }

  await getDocFromServer(doc(db, 'challenges', input.id))

  try {
    if (input.files.length > 0) input.onProgress?.('uploading')
    for (const [index, file] of input.files.entries()) {
      const assetId = crypto.randomUUID()
      const relativePath = file.webkitRelativePath || file.name
      const storagePath = `challenges/${input.id}/${assetId}/${safeFileName(file.name)}`
      await uploadChallengeAsset(file, storagePath, (percentage) => {
        const overallPercentage = Math.round(((index + percentage / 100) / input.files.length) * 100)
        input.onProgress?.('uploading', overallPercentage)
      })
      uploadedAssets.push({
        id: assetId,
        name: file.name,
        relativePath,
        contentType: file.type || 'application/octet-stream',
        size: file.size,
        storagePath,
        publicUrl: getSupabaseClient()
          .storage.from(CHALLENGE_ASSETS_BUCKET)
          .getPublicUrl(storagePath).data.publicUrl,
      })
    }
  } catch (error) {
    if (uploadedAssets.length > 0) await removeUploadedAssets(uploadedAssets, error)
    throw error
  }

  const challenge: Challenge = {
    id: input.id,
    title: input.title,
    instructions: input.instructions,
    assets: [...input.assets, ...uploadedAssets],
    order: input.order,
    published: input.published,
  }
  const challengeRef = doc(db, 'challenges', input.id)
  const answerRef = doc(db, 'challengeAnswers', input.id)
  const batch = writeBatch(db)
  batch.set(challengeRef, {
    title: challenge.title,
    instructions: challenge.instructions,
    assets: challenge.assets,
    order: challenge.order,
    published: challenge.published,
    updatedAt: serverTimestamp(),
  })
  batch.set(answerRef, {
    answer: input.answer,
    updatedAt: serverTimestamp(),
  })

  input.onProgress?.('saving')
  try {
    await batch.commit()
  } catch (error) {
    if (uploadedAssets.length > 0) await removeUploadedAssets(uploadedAssets, error)
    throw error
  }

  const { error: answerSyncError } = await getSupabaseClient()
    .from('challenge_answers')
    .upsert({
      challenge_id: challenge.id,
      answer: input.answer,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'challenge_id' })
  if (answerSyncError) {
    throw new Error(
      `Challenge saved in Firestore, but its answer could not be synchronized to Supabase: ${answerSyncError.message}. Select the saved challenge and save it again after setup is corrected.`,
    )
  }

  const keptAssetIds = new Set(challenge.assets.map((asset) => asset.id))
  const removedAssets = input.previousAssets.filter((asset) => !keptAssetIds.has(asset.id))
  if (removedAssets.length > 0) input.onProgress?.('cleanup')
  const { error: cleanupError } = removedAssets.length > 0
    ? await getSupabaseClient().storage.from(CHALLENGE_ASSETS_BUCKET).remove(
      removedAssets.map((asset) => asset.storagePath),
    )
    : { error: null }
  if (cleanupError) {
    throw new Error(
      `Challenge saved, but removed attachments could not be deleted from Supabase Storage: ${cleanupError.message}`,
    )
  }

  return challenge
}

export async function deleteChallenge(
  challenge: Challenge,
  remainingChallenges: Challenge[],
): Promise<void> {
  const batch = writeBatch(db)
  batch.delete(doc(db, 'challenges', challenge.id))
  batch.delete(doc(db, 'challengeAnswers', challenge.id))
  remainingChallenges.forEach((remainingChallenge, index) => {
    batch.update(doc(db, 'challenges', remainingChallenge.id), {
      order: index + 1,
      updatedAt: serverTimestamp(),
    })
  })
  await batch.commit()

  const { error: answerDeleteError } = await getSupabaseClient()
    .from('challenge_answers')
    .delete()
    .eq('challenge_id', challenge.id)
  if (answerDeleteError) {
    throw new Error(
      `Challenge deleted in Firestore, but its answer could not be removed from Supabase: ${answerDeleteError.message}`,
    )
  }

  const { error } = challenge.assets.length > 0
    ? await getSupabaseClient().storage.from(CHALLENGE_ASSETS_BUCKET).remove(
      challenge.assets.map((asset) => asset.storagePath),
    )
    : { error: null }
  if (error) {
    throw new Error(
      `Challenge deleted, but its attachments could not be deleted from Supabase Storage: ${error.message}`,
    )
  }
}
