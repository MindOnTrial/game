import { localStore } from './local.js'
import { makeSupabaseStore } from './supabase.js'

// If the Supabase address and key are set, use the live database.
// If not, use Test mode, which works on one computer only.
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const store = url && key ? makeSupabaseStore(url, key) : localStore
