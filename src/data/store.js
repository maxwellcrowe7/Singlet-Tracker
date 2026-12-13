// App-wide state. The whole team is small (a few dozen wrestlers, under a hundred singlets),
// so everything loads in one go and every change reloads it.

import { reactive, computed } from 'vue'
import { compareSinglets } from '../domain/singlets.js'

const empty = () => ({ me: null, isCoach: false, coaches: [], wrestlers: [], singlets: [], log: [] })

export const state = reactive({
  ready: false,
  error: '',
  api: null,
  toast: null, // { text, undo? }
  ...empty(),
})

export async function initStore(api) {
  state.api = api
  await refresh()
  state.ready = true
  // Realtime sends one event per changed row: batch them into one reload.
  let timer
  api.subscribe?.(() => {
    clearTimeout(timer)
    timer = setTimeout(() => refresh().catch(() => {}), 300)
  })
  // Catch up after the phone was locked or the tab was in the background.
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && refresh().catch(() => {}))
}

// Only the newest load is applied, so a slow older response can't overwrite newer data.
let loadSeq = 0
export async function refresh() {
  const seq = ++loadSeq
  const data = await state.api.load()
  if (seq === loadSeq) Object.assign(state, empty(), data)
}

const friendly = (e) => {
  if (e?.code === '23505') return 'That singlet ID already exists.'
  if (e?.code === '42P01') return 'The database tables are missing. Run supabase/schema.sql in the Supabase SQL Editor.'
  return e?.message ?? String(e)
}

// Run a change, then reload so every screen (and every coach) agrees with the database.
// `optimistic` patches local state first so taps at the rack feel instant.
// Changes run one at a time, in order (so an Undo can't land before the change it undoes).
let queue = Promise.resolve()
export function act(fn, optimistic) {
  state.error = ''
  optimistic?.()
  const run = queue.then(async () => {
    try {
      const out = await fn(state.api)
      await refresh()
      return out
    } catch (e) {
      state.error = friendly(e)
      await refresh().catch(() => {})
      throw e
    }
  })
  queue = run.catch(() => {})
  return run
}

let toastTimer
export function toast(text, undo) {
  clearTimeout(toastTimer)
  state.toast = { text, undo }
  toastTimer = setTimeout(() => (state.toast = null), undo ? 6000 : 3000)
}

// Hand out / return. Shows an Undo toast.
export function setOut(singlets, isOut, text) {
  const ids = singlets.map((s) => s.id)
  const before = singlets.map((s) => ({ id: s.id, is_out: s.is_out }))
  act(
    (api) => api.updateSinglets(ids, { is_out: isOut }),
    () => state.singlets.forEach((s) => ids.includes(s.id) && (s.is_out = isOut)),
  ).catch(() => {})
  if (text) {
    toast(text, () => {
      const backOut = before.filter((b) => b.is_out).map((b) => b.id)
      const backIn = before.filter((b) => !b.is_out).map((b) => b.id)
      act(async (api) => {
        await api.updateSinglets(backOut, { is_out: true })
        await api.updateSinglets(backIn, { is_out: false })
      }).catch(() => {})
      state.toast = null
    })
  }
}

// ---------- derived ----------
export const wrestlerById = computed(() => new Map(state.wrestlers.map((w) => [w.id, w])))

export const singletsByWrestler = computed(() => {
  const map = new Map()
  for (const s of [...state.singlets].sort(compareSinglets)) {
    if (!s.wrestler_id) continue
    if (!map.has(s.wrestler_id)) map.set(s.wrestler_id, [])
    map.get(s.wrestler_id).push(s)
  }
  return map
})

// One row per wrestler with their singlets in rack order.
export const rows = computed(() => state.wrestlers.map((w) => ({ wrestler: w, singlets: singletsByWrestler.value.get(w.id) ?? [] })))

export const counts = computed(() => {
  const c = { total: state.singlets.length, out: 0, assigned: 0, rack: 0 }
  for (const s of state.singlets) c[s.is_out ? 'out' : s.wrestler_id ? 'assigned' : 'rack']++
  return c
})
