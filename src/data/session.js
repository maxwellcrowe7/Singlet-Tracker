import { initStore } from './store.js'
import { createDemoApi } from './demoApi.js'
import { createSupabaseApi } from './supabaseApi.js'
import { supabase, isConfigured } from '../lib/supabase.js'

export { isConfigured }

const startSupabase = () => initStore(createSupabaseApi(supabase))

// On launch: demo mode if Supabase isn't configured, otherwise resume a saved login.
export async function restoreSession() {
  if (!isConfigured) {
    await initStore(createDemoApi())
    return true
  }
  const { data } = await supabase.auth.getSession()
  if (!data.session) return false
  await startSupabase()
  return true
}

export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  await startSupabase()
}

// New account. If the project asks people to confirm their email there's no session yet: returns false.
export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: location.origin + location.pathname },
  })
  if (error) throw error
  if (data.user && !data.user.identities?.length) throw new Error('There’s already an account with this email. Sign in instead.')
  if (!data.session) return false
  await startSupabase()
  return true
}

export async function signOut() {
  if (supabase) await supabase.auth.signOut()
  location.replace(location.pathname + '#/login')
  location.reload()
}
