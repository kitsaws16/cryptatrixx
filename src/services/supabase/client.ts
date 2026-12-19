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

export function getSupabaseClient(): SupabaseClient {
  if (!client) {
    const { url, publishableKey } = getSettings()
    client = createClient(url, publishableKey, {
      accessToken: async () => auth.currentUser?.getIdToken(true) ?? null,
    })
  }
  return client
}
