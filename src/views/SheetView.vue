<script setup>
// The sign-out sheet: one row per wrestler, a column per singlet color.
// Tap a number to check that singlet out or back in. Tap a column head to sort by it.
import { ref, computed, watch } from 'vue'
import Modal from '../components/Modal.vue'
import WrestlerDialog from '../components/WrestlerDialog.vue'
import SingletDialog from '../components/SingletDialog.vue'
import { state, rows, counts, setOut, act, toast } from '../data/store.js'
import { COLORS, label, parseId } from '../domain/singlets.js'
import { SORTS, sortRows, matches, lastFirst, parseRoster, dedupeAgainst } from '../domain/roster.js'

const saved = JSON.parse(localStorage.getItem('singlet-sheet-view') || '{}')
const sort = ref(SORTS.includes(saved.sort) ? saved.sort : 'last')
const filter = ref(saved.filter ?? 'all')
watch([sort, filter], () => localStorage.setItem('singlet-sheet-view', JSON.stringify({ sort: sort.value, filter: filter.value })))
const sortName = () => (sort.value = sort.value === 'last' ? 'first' : 'last')

const FILTERS = {
  all: { label: 'All', test: () => true },
  out: { label: 'Has one out', test: (r) => r.singlets.some((s) => s.is_out) },
  in: { label: 'Nothing out', test: (r) => r.singlets.length && !r.singlets.some((s) => s.is_out) },
  none: { label: 'No singlet', test: (r) => !r.singlets.length },
}
const filterCount = (key) => rows.value.filter(FILTERS[key].test).length

const q = ref('')
const searchBox = ref(null)
const list = computed(() => sortRows(rows.value.filter((r) => FILTERS[filter.value].test(r) && matches(r, q.value)), sort.value))
const ofColor = (r, code) => r.singlets.filter((s) => s.color === code)
const shownName = (w) => (sort.value === 'first' ? w.name : lastFirst(w.name))
const sizeOff = (s, w) => s.size && w.size && s.size !== w.size

// A searched ID that no wrestler has: say where it is.
const idHit = computed(() => {
  const id = parseId(q.value)
  if (!id) return null
  const s = state.singlets.find((x) => x.color === id.color && x.number === id.number)
  if (s?.wrestler_id) return null
  return { id: `${id.color}${id.number}`, singlet: s ?? null }
})

function toggle(s, w) {
  setOut([s], !s.is_out, `${label(s)} ${s.is_out ? `checked in from ${w.name}` : `checked out to ${w.name}`}`)
}
function returnAll() {
  const out = state.singlets.filter((s) => s.is_out)
  if (!out.length || !confirm(`Check in all ${out.length} singlets that are out?`)) return
  setOut(out, false, `${out.length} singlets checked in`)
}
function clear() {
  q.value = ''
  searchBox.value?.focus()
}

const openWrestler = ref(undefined) // undefined = closed, null = new
const openColor = ref(null)
const openSinglet = ref(null)
function editWrestler(id, color = null) {
  openColor.value = color
  openWrestler.value = id
}
function onWrestlerClose(newId) {
  openWrestler.value = typeof newId === 'string' ? newId : undefined
}

// ---------- paste roster ----------
const pasting = ref(false)
const pasted = ref('')
const parsed = computed(() => {
  const { rows: got, skipped } = parseRoster(pasted.value)
  return { ...dedupeAgainst(state.wrestlers, got), skipped }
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
  <div class="page sheet-page">
    <div class="page-head">
      <div>
        <h1>Sign-out sheet</h1>
        <div class="meta">{{ state.wrestlers.length }} wrestlers · {{ counts.out }} of {{ counts.total }} singlets out</div>
      </div>
      <div class="actions">
        <button class="small" @click="editWrestler(null)">Add wrestler</button>
        <button class="small" @click="pasting = true">Paste roster</button>
        <button class="small" :disabled="!counts.out" @click="returnAll">Check in all</button>
      </div>
    </div>

    <div class="toolbar">
      <div class="search">
        <input
          ref="searchBox"
          v-model="q"
          type="search"
          placeholder="Search name or singlet (R12)"
          autocomplete="off"
          autocorrect="off"
          spellcheck="false"
          aria-label="Search"
          @keydown.esc="clear"
        />
        <button v-if="q" class="ghost small" @click="clear">Clear</button>
      </div>
      <div class="tabs" role="group" aria-label="Show">
        <button v-for="(f, key) in FILTERS" :key="key" :class="{ on: filter === key }" @click="filter = key">{{ f.label }}<span class="n">{{ filterCount(key) }}</span></button>
      </div>
    </div>

    <div v-if="idHit" class="banner">
      <template v-if="!idHit.singlet">There's no {{ idHit.id }} on the rack list.</template>
      <template v-else>
        <span class="grow"><span class="mono">{{ idHit.id }}</span>{{ idHit.singlet.size ? ` (${idHit.singlet.size})` : '' }} isn't assigned to anyone. It's on the rack.</span>
        <button class="small" @click="openSinglet = idHit.singlet.id">Assign it</button>
      </template>
    </div>

    <table v-if="list.length" class="sheet">
      <colgroup><col class="c-name" /><col class="c-size" /><col v-for="c in COLORS" :key="c.code" class="c-color" /></colgroup>
      <thead>
        <tr>
          <th :aria-sort="sort === 'last' || sort === 'first' ? 'ascending' : 'none'">
            <button class="th" :class="{ on: sort === 'last' || sort === 'first' }" @click="sortName">Name<span class="by">{{ sort === 'first' ? 'first' : 'last' }}</span></button>
          </th>
          <th :aria-sort="sort === 'size' ? 'ascending' : 'none'"><button class="th" :class="{ on: sort === 'size' }" @click="sort = 'size'">Size</button></th>
          <th v-for="c in COLORS" :key="c.code" :aria-sort="sort === c.code ? 'ascending' : 'none'">
            <button class="th" :class="{ on: sort === c.code }" @click="sort = c.code"><span class="sw" :class="c.code" />{{ c.name }}</button>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in list" :key="r.wrestler.id">
          <td class="name"><button class="nm" @click="editWrestler(r.wrestler.id)">{{ shownName(r.wrestler) }}</button></td>
          <td class="size mono">{{ r.wrestler.size }}</td>
          <td v-for="c in COLORS" :key="c.code" class="cell">
            <button
              v-for="s in ofColor(r, c.code)"
              :key="s.id"
              class="num"
              :class="{ out: s.is_out }"
              :aria-pressed="s.is_out"
              :title="`${label(s)}${s.size ? `, size ${s.size}` : ''}: ${s.is_out ? 'out. Tap to check in' : 'on the rack. Tap to check out'}`"
              @click="toggle(s, r.wrestler)"
            >
              {{ s.number }}<span v-if="sizeOff(s, r.wrestler)" class="off">{{ s.size }}</span><span v-if="s.is_out" class="o">out</span>
            </button>
            <button v-if="!ofColor(r, c.code).length" class="add" :aria-label="`Assign a ${c.name.toLowerCase()} singlet to ${r.wrestler.name}`" @click="editWrestler(r.wrestler.id, c.code)">+</button>
          </td>
        </tr>
      </tbody>
    </table>

    <div v-else class="empty">
      <template v-if="!state.wrestlers.length">
        No wrestlers yet. <button class="link" @click="pasting = true">Paste your roster</button> to get started.
      </template>
      <template v-else-if="!idHit">No wrestlers match{{ q ? ` “${q}”` : '' }}.</template>
    </div>

    <p v-if="list.length" class="foot hint">Tap a number to check it out or in. Black means it's out. Tap a name to edit, or <span class="mono">+</span> to assign. Tap a column head to sort.</p>

    <WrestlerDialog v-if="openWrestler !== undefined" :wrestler-id="openWrestler" :color="openColor" @close="onWrestlerClose" />
    <SingletDialog v-if="openSinglet" :singlet-id="openSinglet" @close="openSinglet = null" @open-wrestler="(id) => ((openSinglet = null), editWrestler(id))" />

    <Modal v-if="pasting" title="Paste roster" wide @close="pasting = false">
      <p class="hint">
        One wrestler per line, straight from Matboss or a spreadsheet. Add a size after the name if you have it:
        <span class="mono">Jake Smith, M</span>. <span class="mono">Last, First</span> works too. Names already on the sheet are skipped.
      </p>
      <textarea v-model="pasted" rows="10" placeholder="Jake Smith, M&#10;Garcia, Owen, L&#10;Ava Nguyen" autofocus />
      <div v-if="pasted.trim()" class="preview">
        <p class="hint">
          {{ parsed.fresh.length }} new<template v-if="parsed.dupes.length"> · {{ parsed.dupes.length }} already on the sheet</template><template v-if="parsed.skipped.length"> · {{ parsed.skipped.length }} couldn't read: {{ parsed.skipped.slice(0, 3).join(' / ') }}</template>
        </p>
        <div v-if="parsed.fresh.length" class="table-wrap prev">
          <table>
            <thead><tr><th>Name</th><th>Size</th></tr></thead>
            <tbody>
              <tr v-for="(r, i) in parsed.fresh.slice(0, 80)" :key="i"><td>{{ r.name }}</td><td class="mono">{{ r.size }}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <button class="primary" :disabled="busy || !parsed.fresh.length" @click="addPasted">Add {{ parsed.fresh.length || '' }} wrestler{{ parsed.fresh.length === 1 ? '' : 's' }}</button>
    </Modal>
  </div>
</template>

<style scoped>
.sheet-page { max-width: 980px; }
.meta { color: var(--muted); font-size: 0.9rem; margin-top: 0.2rem; }

.toolbar { display: flex; align-items: center; gap: 0.6rem 1.5rem; flex-wrap: wrap; margin-bottom: 0.75rem; }
.search { flex: 1 1 320px; display: flex; gap: 0.4rem; }
.search input { flex: 1; min-width: 0; font-size: 1.05rem; padding: 0.55rem 0.7rem; border-color: var(--ink); }
.search input::-webkit-search-cancel-button { display: none; }

.sheet { border: 1px solid var(--rule); table-layout: fixed; }
.c-size { width: 4.2rem; }
.c-color { width: 22%; }
thead th { position: sticky; top: 48px; z-index: 5; padding: 0; border-bottom: 0; box-shadow: inset 0 -1px 0 var(--ink); }
.th {
  width: 100%; justify-content: flex-start; gap: 0.4rem;
  border: 0; border-radius: 0; background: none; padding: 0.5rem 0.6rem;
  font: inherit; letter-spacing: inherit; text-transform: inherit; color: inherit;
}
.th:hover:not(:disabled) { background: var(--paper-3); }
.th.on { color: var(--ink); box-shadow: inset 0 -3px 0 var(--red); }
.th.on::after { content: '▲'; font-size: 0.65em; color: var(--red); }
.by { text-transform: none; letter-spacing: 0; font-weight: 400; color: var(--muted); }

tbody tr:nth-child(even) td { background: var(--zebra); }
tbody tr:hover td { background: var(--red-tint); }
td { padding: 0.25rem 0.6rem; height: 42px; }
td.name { padding-left: 0.3rem; }
.nm { border: 0; background: none; padding: 0.3rem; text-align: left; font-weight: 600; font-size: 1rem; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block; }
.nm:hover:not(:disabled) { background: none; text-decoration: underline; }
td.size { color: var(--text-2); font-size: 0.9rem; }

.cell { white-space: nowrap; }
.num {
  min-width: 3.1rem; padding: 0.28rem 0.45rem; margin-right: 0.3rem;
  border: 1px solid var(--field); background: var(--bg);
  font-family: var(--font-mono); font-weight: 600; font-size: 1rem;
}
.num:hover:not(:disabled) { border-color: var(--ink); background: var(--bg); }
.num.out { background: var(--ink); border-color: var(--ink); color: #fff; }
.num.out:hover:not(:disabled) { background: var(--ink-2); }
.num .o { font-family: var(--font-body); font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #ff8a9b; margin-left: 0.1rem; }
.num .off { font-size: 0.72rem; font-weight: 500; color: var(--red); margin-left: 0.1rem; }
.num.out .off { color: #ff8a9b; }
.add { border: 0; background: none; color: var(--faint); font-family: var(--font-mono); padding: 0.28rem 0.5rem; opacity: 0; }
tr:hover .add, .add:focus-visible { opacity: 1; }
/* Touch screens (iPad) have no hover: always show it. */
@media (hover: none) { .add { opacity: 1; } }
.add:hover:not(:disabled) { color: var(--ink); background: none; }
.foot { margin-top: 0.7rem; }

.prev { max-height: 240px; overflow-y: auto; margin-bottom: 0.8rem; }
.prev td, .prev th { padding: 0.3rem 0.6rem; }
textarea { margin: 0.4rem 0 0.6rem; }

@media (max-width: 720px) {
  .page-head .actions { margin-left: 0; }
  .c-size { width: 2.8rem; }
  .c-color { width: 3.9rem; }
  td { padding: 0.2rem 0.25rem; height: 44px; }
  .th { padding: 0.45rem 0.3rem; font-size: 0.7rem; gap: 0.25rem; }
  .th .by { display: none; }
  .num { min-width: 0; width: 100%; padding: 0.4rem 0.2rem; margin: 0 0 2px; font-size: 0.98rem; }
  .num .o, .num .off { display: none; }
  .cell { white-space: normal; }
  .add { opacity: 1; width: 100%; }
  td.size { font-size: 0.8rem; text-align: center; }
}
</style>
