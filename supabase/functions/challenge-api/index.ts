import { createClient } from 'npm:@supabase/supabase-js@2'
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5.9.6'

const firebaseProjectId = Deno.env.get('FIREBASE_PROJECT_ID')
const supabaseUrl = Deno.env.get('SUPABASE_URL')
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

if (!firebaseProjectId || !supabaseUrl || !serviceRoleKey) {
  throw new Error('Challenge API environment is incomplete.')
}

const firebaseKeys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
)
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface PublishedChallenge {
  id: string
  order: number
}

class AuthenticationError extends Error {}

function respond(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

async function verifyFirebaseRequest(request: Request): Promise<{ uid: string; token: string; payload: Record<string, unknown> }> {
  const authorization = request.headers.get('Authorization')
  const match = authorization?.match(/^Bearer\s+(.+)$/i)
  if (!match) throw new AuthenticationError('Sign in with an approved Google account.')

  try {
    const { payload } = await jwtVerify(match[1], firebaseKeys, {
      issuer: `https://securetoken.google.com/${firebaseProjectId}`,
      audience: firebaseProjectId,
    })
    if (typeof payload.sub !== 'string') throw new AuthenticationError('Your sign-in session is invalid.')
    return { uid: payload.sub, token: match[1], payload: payload as Record<string, unknown> }
  } catch (error) {
    if (error instanceof AuthenticationError) throw error
    throw new AuthenticationError('Your sign-in has expired. Sign out and sign in again.')
  }
}

async function getStudentUid(request: Request): Promise<{ uid: string; token: string }> {
  const { uid, token, payload } = await verifyFirebaseRequest(request)
  try {
    const firebaseClaims = payload.firebase as { sign_in_provider?: unknown } | undefined
    if (
      typeof uid !== 'string'
      || payload.email_verified !== true
      || typeof payload.email !== 'string'
      || !/^[^@]+@tagoreint\.com$/i.test(payload.email)
      || firebaseClaims?.sign_in_provider !== 'google.com'
    ) {
      throw new AuthenticationError('Sign in with a verified @tagoreint.com Google account.')
    }

    return { uid, token }
  } catch (error) {
    if (error instanceof AuthenticationError) throw error
    throw new AuthenticationError('Your sign-in has expired. Sign out and sign in again.')
  }
}

async function getModeratorUid(request: Request): Promise<string> {
  const { uid, token, payload } = await verifyFirebaseRequest(request)
  if (payload.moderator === true) return uid

  const email = payload.email
  const firebaseClaims = payload.firebase as { sign_in_provider?: unknown } | undefined
  if (
    payload.email_verified !== true
    || typeof email !== 'string'
    || firebaseClaims?.sign_in_provider !== 'google.com'
  ) {
    throw new AuthenticationError('Moderator access is required.')
  }

  const documentName = encodeURIComponent(email.toLowerCase())
  const response = await fetch(
    `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/moderators/${documentName}`,
    { headers: { Authorization: `Bearer ${token}` } },
  )
  if (!response.ok) throw new AuthenticationError('Moderator access is required.')

  const document = await response.json() as {
    fields?: { role?: { stringValue?: unknown } }
  }
  if (document.fields?.role?.stringValue !== 'moderator') {
    throw new AuthenticationError('Moderator access is required.')
  }
  return uid
}

async function getPublishedChallenges(token: string): Promise<PublishedChallenge[]> {
  const response = await fetch(
    `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents:runQuery`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'challenges' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'published' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
        },
      }),
    },
  )

  if (!response.ok) {
    throw new Error('Could not verify the published challenge list in Firestore.')
  }

  const results: Array<{
    document?: {
      name?: string
      fields?: { order?: { integerValue?: string; doubleValue?: number } }
    }
  }> = await response.json()

  return results
    .flatMap(({ document }) => {
      if (!document?.name) return []
      const orderValue = document.fields?.order
      const order = orderValue?.integerValue !== undefined
        ? Number(orderValue.integerValue)
        : orderValue?.doubleValue
      const id = document.name.split('/').at(-1)
      return id && typeof order === 'number' && Number.isFinite(order) ? [{ id, order }] : []
    })
    .sort((first, second) => first.order - second.order)
}

async function getCompetitionSettings(token: string): Promise<{ started: boolean; unlockAt: string | null; endsAt: string | null }> {
  const response = await fetch(
    `https://firestore.googleapis.com/v1/projects/${firebaseProjectId}/databases/(default)/documents/competitionSettings/current`,
    { headers: { Authorization: `Bearer ${token}` } },
  )
  if (response.status === 404) return { started: false, unlockAt: null, endsAt: null }
  if (!response.ok) throw new Error('Could not load competition settings.')
  const document = await response.json() as {
    fields?: {
      started?: { booleanValue?: boolean }
      unlockAt?: { timestampValue?: string }
      endsAt?: { timestampValue?: string }
    }
  }
  return {
    started: document.fields?.started?.booleanValue === true,
    unlockAt: document.fields?.unlockAt?.timestampValue ?? null,
    endsAt: document.fields?.endsAt?.timestampValue ?? null,
  }
}

function ensureCompetitionActive(settings: { started: boolean; unlockAt: string | null; endsAt: string | null }): void {
  if (!settings.started) throw new Error('The competition has not started.')
  if (!settings.unlockAt) throw new Error('The first-challenge unlock time has not been set.')
  if (!settings.endsAt) throw new Error('The competition end time has not been set.')
  if (Date.parse(settings.endsAt) <= Date.now()) throw new Error('The competition has ended.')
  if (Date.parse(settings.unlockAt) > Date.now()) {
    throw new Error('The first challenge is still locked.')
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond({ error: 'Method not allowed.' }, 405)

  try {
    const body: unknown = await request.json()
    if (typeof body !== 'object' || body === null || !('action' in body)) {
      return respond({ error: 'Invalid challenge request.' }, 400)
    }

    if (body.action === 'time') {
      return respond({ serverTime: new Date().toISOString() })
    }

    if (body.action === 'standings') {
      await getStudentUid(request)
      const { data, error } = await supabase
        .from('challenge_progress')
        .select('student_uid, challenge_id, solved, points_awarded')
      if (error) throw new Error('Could not load standings.')
      return respond({ progress: data ?? [] })
    }

    if (body.action === 'participants') {
      await getModeratorUid(request)
      const { data, error } = await supabase
        .from('challenge_progress')
        .select('student_uid, challenge_id, attempt_count, solved, points_awarded, solved_at, started_at, hints_taken')
      if (error) throw new Error('Could not load participant progress.')
      return respond({ progress: data ?? [] })
    }

    if (body.action === 'reset_competition') {
      await getModeratorUid(request)
      const { error: attemptsError } = await supabase
        .from('challenge_attempts')
        .delete()
        .not('id', 'is', null)
      if (attemptsError) throw new Error('Could not reset challenge attempts.')

      const { error: progressError } = await supabase
        .from('challenge_progress')
        .delete()
        .neq('student_uid', '')
      if (progressError) throw new Error('Could not reset challenge progress.')

      return respond({ reset: true })
    }

    if (body.action === 'set_hint') {
      await getModeratorUid(request)
      if (
        !('studentUid' in body)
        || typeof body.studentUid !== 'string'
        || !('challengeId' in body)
        || typeof body.challengeId !== 'string'
        || !('hintsTaken' in body)
        || typeof body.hintsTaken !== 'number'
        || !Number.isInteger(body.hintsTaken)
        || body.hintsTaken < 0
      ) {
        return respond({ error: 'Invalid hint update.' }, 400)
      }
      const { error } = await supabase
        .from('challenge_progress')
        .upsert({
          student_uid: body.studentUid,
          challenge_id: body.challengeId,
          hints_taken: body.hintsTaken,
        }, { onConflict: 'student_uid,challenge_id' })
      if (error) throw new Error('Could not update hint count.')
      return respond({ updated: true })
    }

    const { uid, token } = await getStudentUid(request)

    if (body.action === 'start') {
      if (!('challengeId' in body) || typeof body.challengeId !== 'string') {
        return respond({ error: 'Invalid challenge.' }, 400)
      }
      const challenges = await getPublishedChallenges(token)
      const challengeIndex = challenges.findIndex((challenge) => challenge.id === body.challengeId)
      if (challengeIndex < 0) return respond({ error: 'This challenge is not published.' }, 404)
      try {
        ensureCompetitionActive(await getCompetitionSettings(token))
      } catch (error) {
        return respond({ error: error instanceof Error ? error.message : 'Competition is unavailable.' }, 409)
      }
      for (const previousChallenge of challenges.slice(0, challengeIndex)) {
        const { data: previousProgress } = await supabase
          .from('challenge_progress')
          .select('solved')
          .eq('student_uid', uid)
          .eq('challenge_id', previousChallenge.id)
          .maybeSingle()
        if (!previousProgress?.solved) return respond({ error: 'This challenge is locked.' }, 409)
      }
      const { data: existing, error: existingError } = await supabase
        .from('challenge_progress')
        .select('started_at')
        .eq('student_uid', uid)
        .eq('challenge_id', body.challengeId)
        .maybeSingle()
      if (existingError) {
        console.error('Challenge timer lookup failed.', existingError)
        throw new Error('Could not start challenge timer.')
      }
      if (!existing?.started_at) {
        const { error: timerError } = await supabase
          .from('challenge_progress')
          .upsert({
            student_uid: uid,
            challenge_id: body.challengeId,
            started_at: new Date().toISOString(),
          }, {
            onConflict: 'student_uid,challenge_id',
            ignoreDuplicates: false,
          })
        if (timerError) {
          console.error('Challenge timer upsert failed.', {
            code: timerError.code,
            message: timerError.message,
            details: timerError.details,
            hint: timerError.hint,
          })
          throw new Error('Could not start challenge timer.')
        }
      }
      return respond({ started: true })
    }

    if (body.action === 'progress') {
      const { data, error } = await supabase
        .from('challenge_progress')
        .select('challenge_id, attempt_count, solved, points_awarded')
        .eq('student_uid', uid)
      if (error) throw new Error('Could not load student challenge progress.')

      const progress = (data ?? []).map((row) => ({
        challengeId: row.challenge_id,
        attemptCount: row.attempt_count,
        solved: row.solved,
        pointsAwarded: row.points_awarded,
      }))
      const totalPoints = progress.reduce((total, item) => total + item.pointsAwarded, 0)
      return respond({ progress, totalPoints })
    }

    if (body.action === 'submit') {
      if (
        !('challengeId' in body)
        || typeof body.challengeId !== 'string'
        || body.challengeId.length === 0
        || body.challengeId.length > 200
        || !('answer' in body)
        || typeof body.answer !== 'string'
        || body.answer.length === 0
        || body.answer.length > 5000
      ) {
        return respond({ error: 'Enter an answer and try again.' }, 400)
      }

      const challenges = await getPublishedChallenges(token)
      const challengeIndex = challenges.findIndex((challenge) => challenge.id === body.challengeId)
      if (challengeIndex < 0) return respond({ error: 'This challenge is not published.' }, 404)
      try {
        ensureCompetitionActive(await getCompetitionSettings(token))
      } catch (error) {
        return respond({ error: error instanceof Error ? error.message : 'Competition is unavailable.' }, 409)
      }

      const { data, error } = await supabase.rpc('submit_challenge_answer', {
        p_student_uid: uid,
        p_challenge_id: body.challengeId,
        p_answer: body.answer,
        p_previous_challenge_ids: challenges.slice(0, challengeIndex).map((challenge) => challenge.id),
      })
      if (error) throw new Error('Could not record this answer. Please try again.')
      if (typeof data !== 'object' || data === null || Array.isArray(data)) {
        throw new Error('The answer service returned an invalid result.')
      }
      if (data?.error === 'challenge_locked') {
        return respond({ error: 'Complete the previous challenge before submitting this one.' }, 409)
      }
      if (data?.error === 'answer_not_configured') {
        return respond({ error: 'This challenge is not ready for answer submissions yet.' }, 409)
      }
      if (data?.error === 'invalid_submission') {
        return respond({ error: 'Enter an answer and try again.' }, 400)
      }
      if (
        !('challengeId' in data)
        || typeof data.challengeId !== 'string'
        || typeof data.correct !== 'boolean'
        || typeof data.alreadySolved !== 'boolean'
        || typeof data.attemptNumber !== 'number'
        || typeof data.pointsAwarded !== 'number'
        || typeof data.totalPoints !== 'number'
      ) {
        throw new Error('The answer service returned an invalid result.')
      }

      return respond({
        challengeId: data.challengeId,
        correct: data.correct,
        alreadySolved: data.alreadySolved,
        attemptNumber: data.attemptNumber,
        pointsAwarded: data.pointsAwarded,
        totalPoints: data.totalPoints,
      })
    }

    return respond({ error: 'Unknown challenge action.' }, 400)
  } catch (error) {
    if (error instanceof AuthenticationError) return respond({ error: error.message }, 401)
    console.error('Challenge API request failed.', error instanceof Error ? error.stack ?? error.message : error)
    return respond({
      error: error instanceof Error ? error.message : 'Could not process the challenge request.',
    }, 500)
  }
})
