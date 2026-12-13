<script setup>
// Coaching staff, recent activity, and end-of-season reset.
import { ref, computed } from 'vue'
import { state, act, toast, counts } from '../data/store.js'
import { when, ACTION_TEXT } from '../lib/format.js'

const email = ref('')
async function addCoach() {
  const e = email.value.trim().toLowerCase()
  if (!e) return
  await act((api) => api.addCoach(e))
  toast(`${e} can now sign in`)
  email.value = ''
}
async function removeCoach(e) {
  if (!confirm(`Remove ${e} from the coaching staff? They won't be able to see the tracker.`)) return
  await act((api) => api.removeCoach(e))
  toast(`${e} removed`)
}

const logLimit = ref(40)
const log = computed(() => state.log.slice(0, logLimit.value))

async function unassignAll() {
  const ids = state.singlets.filter((s) => s.wrestler_id).map((s) => s.id)
  if (!ids.length) return
  const out = counts.value.out
  if (!confirm(`Unassign all ${ids.length} singlets${out ? ` (${out} still marked out will be marked returned)` : ''}? Wrestlers stay on the roster. This can't be undone in one step.`)) return
  await act((api) => api.updateSinglets(ids, { wrestler_id: null }))
  toast('All singlets unassigned')
}

async function deleteRoster() {
  const n = state.wrestlers.length
  if (!n) return
  if (prompt(`Delete all ${n} wrestlers? Their singlets go back on the rack as unassigned. Type DELETE to confirm.`) !== 'DELETE') return
  await act(async (api) => {
    for (const w of state.wrestlers) await api.deleteWrestler(w.id)
  })
  toast('Roster cleared')
}
</script>

<template>
  <div class="page narrow">
    <div class="page-head">
      <div>
        <div class="eyebrow">Settings</div>
        <h1>Manage</h1>
      </div>
    </div>

    <section class="card">
      <div class="card-head"><h2>Coaching staff</h2></div>
      <p class="hint">Everyone here sees and edits the same team. To add a coach, add their email, then have them create an account on the sign-in page with that email.</p>
      <ul class="coaches">
        <li v-for="c in state.coaches" :key="c.email">
          <span class="grow">{{ c.email }}</span>
          <span v-if="c.email === state.me?.email" class="pill">You</span>
          <button v-else class="ghost danger small" @click="removeCoach(c.email)">Remove</button>
        </li>
      </ul>
      <form class="row" @submit.prevent="addCoach">
        <input v-model="email" type="email" placeholder="coach@school.org" class="grow" required />
        <button class="primary">Add coach</button>
      </form>
    </section>

    <section class="card">
      <div class="card-head"><h2>Recent activity</h2></div>
      <p v-if="!log.length" class="hint">Nothing yet. Assigning, handing out and returning singlets shows up here.</p>
      <ul v-else class="log">
        <li v-for="h in log" :key="h.id">
          <span class="when">{{ when(h.at) }}</span>
          <span class="what"><b>{{ h.singlet_label }}</b> {{ ACTION_TEXT[h.action].toLowerCase() }} {{ h.wrestler_name ?? 'a deleted wrestler' }}</span>
          <span v-if="h.by_email && state.coaches.length > 1" class="by">{{ h.by_email.split('@')[0] }}</span>
        </li>
      </ul>
      <button v-if="state.log.length > logLimit" class="link more" @click="logLimit += 100">Show more</button>
    </section>

    <section class="card">
      <div class="card-head"><h2>End of season</h2></div>
      <p class="hint">Start fresh for next season. Singlets stay on the rack list either way.</p>
      <div class="row">
        <button :disabled="!counts.total || counts.rack === counts.total" @click="unassignAll">Unassign all singlets</button>
        <button class="ghost danger" :disabled="!state.wrestlers.length" @click="deleteRoster">Delete whole roster</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.narrow { max-width: 760px; }
.grow { flex: 1; min-width: 0; }
.coaches { list-style: none; margin: 0.5rem 0 1rem; padding: 0; }
.coaches li { display: flex; align-items: center; gap: 0.6rem; padding: 0.45rem 0; border-bottom: 1px solid var(--line); }
.log { list-style: none; margin: 0; padding: 0; font-size: 0.92rem; }
.log li { display: flex; gap: 0.75rem; padding: 0.3rem 0; border-bottom: 1px solid var(--line); }
.log li:last-child { border-bottom: 0; }
.when { color: var(--muted); min-width: 8rem; font-variant-numeric: tabular-nums; }
.what { flex: 1; }
.what b { font-family: var(--font-display); font-size: 1.05em; }
.by { color: var(--faint); font-size: 0.85rem; }
.more { margin-top: 0.6rem; }
@media (max-width: 720px) {
  .when { min-width: 6.5rem; font-size: 0.85rem; }
}
</style>
