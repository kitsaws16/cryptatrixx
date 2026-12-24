import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { auth } from '../firebase/config'

interface SupabaseSettings {
  url: string
  publishableKey: string
}

let client: SupabaseClient | null = null

function getSettings(): SupabaseSettings {
  const url = import.meta.env.VITE_SUPABASE_URL
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  const missing: string[] = []
  if (!url) missing.push('VITE_SUPABASE_URL')
  if (!publishableKey) missing.push('VITE_SUPABASE_PUBLISHABLE_KEY')

  if (missing.length > 0) {
    throw new Error(`Missing Supabase configuration: ${missing.join(', ')}`)
  }

  return { url: url.replace(/\/+$/, ''), publishableKey }
}

export function getSupabaseSettings(): SupabaseSettings {
  return getSettings()
}

export async function assertModeratorSupabaseClaims(): Promise<void> {
  const user = auth.currentUser
  if (!user) {
    throw new Error('Sign in with an approved moderator account before synchronizing challenge answers.')
  }

  const result = await user.getIdTokenResult(true)
  const role = result.claims.role
  const moderator = result.claims.moderator

  if (import.meta.env.DEV) {
    console.info('[Supabase/Firebase] Moderator token claims:', { role, moderator })
  }

  if (role !== 'authenticated' || moderator !== true) {
    throw new Error(
      'The Firebase moderator token is missing Supabase claims. Run the moderator claims sync, then sign out and back in.',
    )
  }
}

export function getSupabaseClient(): SupabaseClient {
  if (!client) {
    const { url, publishableKey } = getSettings()
    client = createClient(url, publishableKey, {
      accessToken: async () => auth.currentUser?.getIdToken(true) ?? null,
    })
  }
  return client
}
