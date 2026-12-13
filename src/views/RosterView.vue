<script setup>
// The team list: compact table, sortable, searchable. Paste a whole roster at once.
import { ref, computed } from 'vue'
import Modal from '../components/Modal.vue'
import SingletChip from '../components/SingletChip.vue'
import WrestlerDialog from '../components/WrestlerDialog.vue'
import { state, rows, act, toast } from '../data/store.js'
import { sortRows, matches, parseRoster, dedupeAgainst } from '../domain/roster.js'

const sort = ref(localStorage.getItem('singlet-roster-sort') || 'last')
const setSort = (key) => {
  sort.value = key
  localStorage.setItem('singlet-roster-sort', key)
}
const q = ref('')
const list = computed(() => sortRows(rows.value.filter((r) => matches(r, q.value)), sort.value))
const unassigned = computed(() => rows.value.filter((r) => !r.singlets.length).length)

const openWrestler = ref(undefined) // undefined = closed, null = new

// ---------- paste ----------
const pasting = ref(false)
const pasted = ref('')
const parsed = computed(() => {
  const { rows: got, skipped } = parseRoster(pasted.value)
  const { fresh, dupes } = dedupeAgainst(state.wrestlers, got)
  return { fresh, dupes, skipped }
})
const busy = ref(false)
async function addPasted() {
  const add = parsed.value.fresh
  if (!add.length) return
  busy.value = true
  try {
    await act((api) => api.addWrestlers(add))
    toast(`Added ${add.length} wrestler${add.length === 1 ? '' : 's'}`)
    pasting.value = false
    pasted.value = ''
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <div class="eyebrow">{{ state.wrestlers.length }} wrestlers{{ unassigned ? ` · ${unassigned} without a singlet` : '' }}</div>
        <h1>Roster</h1>
      </div>
      <div class="actions">
        <button @click="pasting = true">Paste roster</button>
        <button class="primary" @click="openWrestler = null">Add wrestler</button>
      </div>
    </div>

    <input v-model="q" type="search" class="find" placeholder="Search name, weight, or singlet" autocomplete="off" aria-label="Search roster" />

    <div v-if="state.wrestlers.length" class="card flush table-wrap">
      <table>
        <thead>
          <tr>
            <th><button class="th" :class="{ on: sort === 'last' || sort === 'first' }" @click="setSort(sort === 'last' ? 'first' : 'last')">Name <span class="by">by {{ sort === 'first' ? 'first' : 'last' }}</span></button></th>
            <th><button class="th" :class="{ on: sort === 'weight' }" @click="setSort('weight')">Weight</button></th>
            <th class="hide-sm">Grade</th>
            <th><button class="th" :class="{ on: sort === 'singlet' }" @click="setSort('singlet')">Singlets</button></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in list" :key="r.wrestler.id" @click="openWrestler = r.wrestler.id">
            <td class="nm">{{ r.wrestler.name }}<span v-if="r.wrestler.notes" class="note" :title="r.wrestler.notes">•</span></td>
            <td class="wt">{{ r.wrestler.weight }}</td>
            <td class="hide-sm muted">{{ r.wrestler.grade }}</td>
            <td>
              <span class="chips">
                <SingletChip v-for="s in r.singlets" :key="s.id" :singlet="s" tag="span" />
                <span v-if="!r.singlets.length" class="none">None</span>
              </span>
            </td>
          </tr>
          <tr v-if="!list.length"><td colspan="4" class="muted">No match.</td></tr>
        </tbody>
      </table>
    </div>
    <div v-else class="card empty">
      <p>No wrestlers yet. Paste your roster from Matboss or a spreadsheet, or add them one at a time.</p>
      <button class="primary" @click="pasting = true">Paste roster</button>
    </div>

    <WrestlerDialog v-if="openWrestler !== undefined" :wrestler-id="openWrestler" @close="(id) => (openWrestler = typeof id === 'string' ? id : undefined)" />

    <Modal v-if="pasting" title="Paste roster" wide @close="pasting = false">
      <p class="hint">
        One wrestler per line. Copy columns straight from a spreadsheet, or type <span class="mono">Name, Weight, Grade</span>.
        Weight and grade are optional, and <span class="mono">Last, First</span> works too. Names already on the roster are skipped.
      </p>
      <textarea v-model="pasted" rows="10" placeholder="Jake Smith, 126, 11&#10;Garcia, Owen, 132&#10;Ava Nguyen" autofocus />
      <div v-if="pasted.trim()" class="preview">
        <p>
          <span class="pill good">{{ parsed.fresh.length }} new</span>
          <span v-if="parsed.dupes.length" class="pill">{{ parsed.dupes.length }} already on roster</span>
          <span v-if="parsed.skipped.length" class="pill bad">{{ parsed.skipped.length }} couldn't read</span>
        </p>
        <div v-if="parsed.fresh.length" class="table-wrap prev-table">
          <table>
            <thead><tr><th>Name</th><th>Weight</th><th>Grade</th></tr></thead>
            <tbody>
              <tr v-for="(r, i) in parsed.fresh.slice(0, 60)" :key="i"><td>{{ r.name }}</td><td>{{ r.weight }}</td><td>{{ r.grade }}</td></tr>
            </tbody>
          </table>
        </div>
        <p v-if="parsed.skipped.length" class="hint">Couldn't read: {{ parsed.skipped.slice(0, 5).join(' · ') }}{{ parsed.skipped.length > 5 ? ' …' : '' }}</p>
      </div>
      <div class="row">
        <button class="primary" :disabled="busy || !parsed.fresh.length" @click="addPasted">Add {{ parsed.fresh.length || '' }} wrestler{{ parsed.fresh.length === 1 ? '' : 's' }}</button>
      </div>
    </Modal>
  </div>
</template>

<style scoped>
.find { width: 100%; max-width: 420px; margin-bottom: 1rem; font-size: 1.05rem; }
.th { border: 0; background: none; padding: 0; font: inherit; color: inherit; letter-spacing: inherit; text-transform: inherit; gap: 0.3rem; }
.th:hover:not(:disabled) { background: none; color: var(--text); }
.th.on { color: var(--accent); }
.th.on::after { content: '▾'; font-size: 0.9em; }
.by { text-transform: none; letter-spacing: 0; font-family: var(--font-body); font-weight: 500; opacity: 0.8; }
tbody tr { cursor: pointer; }
tbody tr:hover td { background: var(--surface-2); }
td { padding-top: 0.4rem; padding-bottom: 0.4rem; }
.nm { font-weight: 600; }
.note { color: var(--accent); margin-left: 0.35rem; }
.wt { font-family: var(--font-display); font-weight: 600; font-size: 1.02rem; }
.chips { display: flex; gap: 0.35rem; flex-wrap: wrap; }
.chips :deep(.chip) { min-width: 0; font-size: 0.95rem; padding: 0.12rem 0.45rem; }
.none { color: var(--faint); font-style: italic; font-size: 0.9rem; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.9em; color: var(--text); }
textarea { margin: 0.5rem 0 0.75rem; }
.preview p { display: flex; gap: 0.4rem; flex-wrap: wrap; }
.prev-table { max-height: 220px; overflow-y: auto; border: 1px solid var(--line); border-radius: var(--radius-sm); margin-bottom: 0.75rem; }
.prev-table td, .prev-table th { padding: 0.3rem 0.6rem; }
.empty p { margin-bottom: 1rem; }
@media (max-width: 720px) {
  .hide-sm { display: none; }
  .find { max-width: none; }
}
</style>
