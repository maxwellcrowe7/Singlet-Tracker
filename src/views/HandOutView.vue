<script setup>
// Meet day: find a wrestler (or a singlet ID), see their singlets, tap to hand out or take back.
import { ref, computed, watch } from 'vue'
import SingletChip from '../components/SingletChip.vue'
import WrestlerDialog from '../components/WrestlerDialog.vue'
import SingletDialog from '../components/SingletDialog.vue'
import { state, rows, counts, setOut, wrestlerById } from '../data/store.js'
import { label, parseId } from '../domain/singlets.js'
import { SORTS, sortRows, matches } from '../domain/roster.js'

const saved = JSON.parse(localStorage.getItem('singlet-handout-view') || '{}')
const sort = ref(SORTS[saved.sort] ? saved.sort : 'last')
const filter = ref(saved.filter ?? 'all')
watch([sort, filter], () => localStorage.setItem('singlet-handout-view', JSON.stringify({ sort: sort.value, filter: filter.value })))

const FILTERS = {
  all: { label: 'All', test: () => true },
  out: { label: 'Has one out', test: (r) => r.singlets.some((s) => s.is_out) },
  rack: { label: 'Nothing out', test: (r) => r.singlets.length && !r.singlets.some((s) => s.is_out) },
  none: { label: 'No singlet', test: (r) => !r.singlets.length },
}
const filterCount = (key) => rows.value.filter(FILTERS[key].test).length

const q = ref('')
const searchBox = ref(null)
const list = computed(() => sortRows(rows.value.filter((r) => FILTERS[filter.value].test(r) && matches(r, q.value)), sort.value))

// When the search is a singlet ID, say where that singlet is even if no wrestler has it.
const idHit = computed(() => {
  const id = parseId(q.value)
  if (!id) return null
  const s = state.singlets.find((x) => x.color === id.color && x.number === id.number)
  return { id: `${id.color}${id.number}`, singlet: s ?? null }
})

// One match: show it big, with hand-out-all.
const spotlight = computed(() => (q.value.trim() && list.value.length === 1 ? list.value[0] : null))

function toggle(s, w) {
  setOut([s], !s.is_out, `${label(s)} ${s.is_out ? `returned by ${w.name}` : `handed out to ${w.name}`}`)
}
function allOut(r, out) {
  const which = r.singlets.filter((s) => s.is_out !== out)
  if (!which.length) return
  setOut(which, out, `${which.map(label).join(', ')} ${out ? `handed out to ${r.wrestler.name}` : `returned by ${r.wrestler.name}`}`)
}

function returnAll() {
  const out = state.singlets.filter((s) => s.is_out)
  if (!out.length || !confirm(`Mark all ${out.length} handed-out singlets as returned?`)) return
  setOut(out, false, `${out.length} singlets marked returned`)
}

function clear() {
  q.value = ''
  searchBox.value?.focus()
}

const openWrestler = ref(undefined) // undefined = closed, null = new
const openSinglet = ref(null)
function onWrestlerClose(newId) {
  openWrestler.value = typeof newId === 'string' ? newId : undefined
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <div class="eyebrow">Meet day</div>
        <h1>Hand out</h1>
      </div>
      <div class="actions">
        <button class="small" :disabled="!counts.out" @click="returnAll">Mark all returned</button>
      </div>
    </div>

    <div class="searchbar">
      <div class="search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input
          ref="searchBox"
          v-model="q"
          type="search"
          placeholder="Name, weight, or singlet (R12)"
          autocomplete="off"
          autocorrect="off"
          spellcheck="false"
          aria-label="Search"
          @keydown.esc="clear"
        />
        <button v-if="q" class="ghost small" aria-label="Clear search" @click="clear">Clear</button>
      </div>
      <div class="controls">
        <div class="seg" role="group" aria-label="Sort by">
          <button v-for="(s, key) in SORTS" :key="key" :class="{ on: sort === key }" @click="sort = key">{{ s.label }}</button>
        </div>
        <div class="seg" role="group" aria-label="Show">
          <button v-for="(f, key) in FILTERS" :key="key" :class="{ on: filter === key }" @click="filter = key">{{ f.label }} <span class="n">{{ filterCount(key) }}</span></button>
        </div>
      </div>
    </div>

    <p class="legend">
      <span class="key"><span class="sw" /> On the rack</span>
      <span class="key"><span class="sw on" /> Handed out</span>
      <span>Tap a singlet to switch. Tap a name for details.</span>
    </p>

    <div v-if="idHit && (!idHit.singlet || !idHit.singlet.wrestler_id)" class="banner info">
      <template v-if="!idHit.singlet">There's no {{ idHit.id }} on the rack list.</template>
      <template v-else>
        <span class="grow">{{ idHit.id }}{{ idHit.singlet.size ? ` (${idHit.singlet.size})` : '' }} isn't assigned to anyone. It's on the rack.</span>
        <button class="small" @click="openSinglet = idHit.singlet.id">Assign it</button>
      </template>
    </div>

    <div v-if="spotlight" class="card spotlight">
      <div class="spot-head">
        <button class="link name" @click="openWrestler = spotlight.wrestler.id">{{ spotlight.wrestler.name }}</button>
        <span v-if="spotlight.wrestler.weight" class="pill">{{ spotlight.wrestler.weight }}</span>
      </div>
      <div v-if="spotlight.singlets.length" class="spot-chips">
        <SingletChip v-for="s in spotlight.singlets" :key="s.id" :singlet="s" big @click="toggle(s, spotlight.wrestler)" />
      </div>
      <p v-else class="muted">No singlet assigned. <button class="link" @click="openWrestler = spotlight.wrestler.id">Assign one</button></p>
      <div v-if="spotlight.singlets.length > 1" class="row">
        <button class="primary" :disabled="spotlight.singlets.every((s) => s.is_out)" @click="allOut(spotlight, true)">Hand out all</button>
        <button :disabled="!spotlight.singlets.some((s) => s.is_out)" @click="allOut(spotlight, false)">Return all</button>
      </div>
    </div>

    <div v-else-if="list.length" class="list">
      <div v-for="r in list" :key="r.wrestler.id" class="wr">
        <button class="nm" @click="openWrestler = r.wrestler.id">
          <span class="name">{{ r.wrestler.name }}</span>
          <span v-if="r.wrestler.weight" class="wt">{{ r.wrestler.weight }}</span>
        </button>
        <span class="chips">
          <SingletChip v-for="s in r.singlets" :key="s.id" :singlet="s" @click="toggle(s, r.wrestler)" />
          <span v-if="!r.singlets.length" class="nochip">No singlet</span>
        </span>
      </div>
    </div>

    <div v-else class="empty">
      <template v-if="!state.wrestlers.length">
        No wrestlers yet. <RouterLink to="/roster">Add your roster</RouterLink> to get started.
      </template>
      <template v-else-if="!idHit">No wrestlers match{{ q ? ` “${q}”` : '' }}.</template>
    </div>

    <WrestlerDialog v-if="openWrestler !== undefined" :wrestler-id="openWrestler" @close="onWrestlerClose" />
    <SingletDialog v-if="openSinglet" :singlet-id="openSinglet" @close="openSinglet = null" @open-wrestler="(id) => ((openSinglet = null), (openWrestler = id))" />
  </div>
</template>

<style scoped>
.searchbar {
  position: sticky; top: 60px; z-index: 10;
  background: var(--bg);
  padding: 0.5rem 0 0.6rem;
  margin: -0.5rem 0 0;
}
.search {
  display: flex; align-items: center; gap: 0.5rem;
  background: var(--surface); border: 2px solid var(--line-strong); border-radius: var(--radius);
  padding: 0 0.5rem 0 0.85rem;
}
.search:focus-within { border-color: var(--accent); }
.search svg { width: 22px; height: 22px; flex: none; fill: none; stroke: var(--muted); stroke-width: 2; stroke-linecap: round; }
.search input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; font-size: 1.2rem; padding: 0.75rem 0; }
.search input:focus { outline: 0; }
.search input::-webkit-search-cancel-button { display: none; }
.controls { display: flex; gap: 0.5rem 1rem; flex-wrap: wrap; margin-top: 0.6rem; }
.n { font-size: 0.8em; opacity: 0.65; margin-left: 0.15rem; }

.legend { display: flex; flex-wrap: wrap; gap: 0.3rem 1.1rem; align-items: center; font-size: 0.85rem; color: var(--muted); margin: 0.3rem 0 0.8rem; }
.key { display: inline-flex; align-items: center; gap: 0.35rem; }
.sw { width: 16px; height: 12px; border-radius: 3px; border: 2px solid var(--red); }
.sw.on { background: var(--red); }

/* Compact rows; two columns on wide screens so a whole team fits without scrolling. */
.list {
  background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: var(--shadow-1);
  padding: 0 0.9rem;
}
.wr {
  display: flex; align-items: center; gap: 0.75rem;
  min-height: 52px; padding: 0.35rem 0;
  border-bottom: 1px solid var(--line);
  break-inside: avoid;
}
.nm { flex: 1; min-width: 0; justify-content: flex-start; gap: 0.55rem; border: 0; background: none; padding: 0.35rem 0.2rem; text-align: left; }
.nm:hover:not(:disabled) { background: none; }
.nm:hover .name { text-decoration: underline; }
.name { font-weight: 600; font-size: 1.05rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wt { font-family: var(--font-display); font-weight: 600; color: var(--muted); font-size: 0.95rem; flex: none; }
.chips { display: flex; gap: 0.4rem; flex-wrap: wrap; justify-content: flex-end; }
.nochip { font-size: 0.85rem; color: var(--faint); font-style: italic; }

@media (min-width: 1100px) {
  .list { columns: 2; column-gap: 2.5rem; column-rule: 1px solid var(--line); }
}
@media (min-width: 1700px) {
  .list { columns: 3; }
}

.spotlight { border-top: 4px solid var(--accent); }
.spot-head { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 1rem; }
.spot-head .name { font-family: var(--font-display); font-size: 1.8rem; font-weight: 700; color: var(--text); }
.spot-chips { display: flex; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 1rem; }

@media (max-width: 720px) {
  .searchbar { top: 52px; }
  .search input { font-size: 1.1rem; padding: 0.65rem 0; }
  .controls { flex-wrap: nowrap; overflow-x: auto; margin-right: calc(-1 * var(--gutter)); padding-right: var(--gutter); }
  .controls .seg { flex: none; }
  .list { padding: 0 0.6rem; }
  .wr { gap: 0.4rem; }
  .chips :deep(.chip) { min-width: 3.8rem; padding: 0.3rem 0.45rem; }
  .chips :deep(.chip .size) { display: none; }
}
</style>
