<script setup>
// Every singlet in rack order (Red, Black, White; by number), with who has it.
import { ref, computed, watch } from 'vue'
import Modal from '../components/Modal.vue'
import SingletDialog from '../components/SingletDialog.vue'
import WrestlerDialog from '../components/WrestlerDialog.vue'
import { state, act, toast, wrestlerById, counts } from '../data/store.js'
import { COLORS, SIZES, compareSinglets, rangeToAdd, sizeRank, status } from '../domain/singlets.js'
import { lastFirst } from '../domain/roster.js'

const saved = JSON.parse(localStorage.getItem('singlet-rack-view') || '{}')
const show = ref(saved.show ?? 'all')
const size = ref(saved.size ?? '')
watch([show, size], () => localStorage.setItem('singlet-rack-view', JSON.stringify({ show: show.value, size: size.value })))

const SHOW = { all: 'All', rack: 'Free', assigned: 'Assigned, on rack', out: 'Out' }
const sizesInUse = computed(() => [...new Set(state.singlets.map((s) => s.size).filter(Boolean))].sort((a, b) => sizeRank(a) - sizeRank(b)))

const groups = computed(() =>
  COLORS.map((c) => {
    const all = state.singlets.filter((s) => s.color === c.code).sort(compareSinglets)
    const shown = all.filter((s) => (show.value === 'all' || status(s) === show.value) && (!size.value || s.size === size.value))
    return { ...c, all, shown, out: all.filter((s) => s.is_out).length }
  }),
)

const owner = (s) => (s.wrestler_id ? wrestlerById.value.get(s.wrestler_id)?.name : '')
const who = (s) => (s.wrestler_id ? lastFirst(owner(s) ?? '') : '')
const showCount = (key) => state.singlets.filter((s) => (key === 'all' || status(s) === key) && (!size.value || s.size === size.value)).length

const openSinglet = ref(null)
const openWrestler = ref(undefined)

// ---------- add singlets ----------
const adding = ref(false)
const add = ref({ color: 'R', from: 1, to: 20, size: '' })
const preview = computed(() => rangeToAdd(state.singlets, add.value.color, Number(add.value.from), Number(add.value.to), add.value.size))
const busy = ref(false)
async function addRange() {
  if (!preview.value.length) return
  busy.value = true
  try {
    await act((api) => api.addSinglets(preview.value))
    toast(`Added ${preview.value.length} singlet${preview.value.length === 1 ? '' : 's'}`)
    adding.value = false
  } finally {
    busy.value = false
  }
}
function startAdd(color = 'R') {
  const max = Math.max(0, ...state.singlets.filter((s) => s.color === color).map((s) => s.number))
  add.value = { color, from: max + 1, to: max + 10, size: '' }
  adding.value = true
}
watch(
  () => add.value.color,
  (color) => {
    if (!adding.value) return
    const max = Math.max(0, ...state.singlets.filter((s) => s.color === color).map((s) => s.number))
    const span = Math.max(0, Number(add.value.to) - Number(add.value.from))
    add.value.from = max + 1
    add.value.to = max + 1 + span
  },
)
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>Rack</h1>
        <div class="meta">{{ counts.total }} singlets · {{ counts.out }} out · {{ counts.rack }} free</div>
      </div>
      <div class="actions">
        <button class="small" @click="startAdd()">Add singlets</button>
      </div>
    </div>

    <div class="toolbar">
      <div class="tabs" role="group" aria-label="Show">
        <button v-for="(lbl, key) in SHOW" :key="key" :class="{ on: show === key }" @click="show = key">{{ lbl }}<span class="n">{{ showCount(key) }}</span></button>
      </div>
      <select v-model="size" aria-label="Size">
        <option value="">All sizes</option>
        <option v-for="z in sizesInUse" :key="z" :value="z">Size {{ z }}</option>
      </select>
    </div>

    <div v-if="!state.singlets.length" class="empty">
      <p>No singlets yet. Add them by color and number range, for example Red 1 to 20.</p>
      <button class="primary" @click="startAdd()">Add singlets</button>
    </div>

    <div v-else class="ledgers">
      <section v-for="g in groups" :key="g.code" class="ledger">
        <header class="lhead">
          <h2><span class="sw" :class="g.code" /> {{ g.name }}</h2>
          <span class="muted">{{ g.all.length }} · {{ g.out }} out</span>
          <span class="spacer" />
          <button class="link small" @click="startAdd(g.code)">Add</button>
        </header>
        <table v-if="g.shown.length">
          <thead><tr><th class="cn">#</th><th class="z">Size</th><th>Assigned to</th><th class="st"></th></tr></thead>
          <tbody>
            <tr v-for="s in g.shown" :key="s.id" :class="status(s)" tabindex="0" @click="openSinglet = s.id" @keydown.enter="openSinglet = s.id">
              <td class="cn mono">{{ s.number }}</td>
              <td class="z mono">{{ s.size }}</td>
              <td class="who">{{ who(s) || 'free' }}</td>
              <td class="st"><span v-if="s.is_out" class="outmark">OUT</span></td>
            </tr>
          </tbody>
        </table>
        <p v-else class="hint none">{{ g.all.length ? 'None match.' : 'None yet.' }}</p>
      </section>
    </div>

    <SingletDialog v-if="openSinglet" :singlet-id="openSinglet" @close="openSinglet = null" @open-wrestler="(id) => ((openSinglet = null), (openWrestler = id))" />
    <WrestlerDialog v-if="openWrestler !== undefined" :wrestler-id="openWrestler" @close="openWrestler = undefined" />

    <Modal v-if="adding" title="Add singlets" @close="adding = false">
      <form @submit.prevent="addRange">
        <div class="field">
          <label>Color</label>
          <div class="tabs">
            <button v-for="c in COLORS" :key="c.code" type="button" :class="{ on: add.color === c.code }" @click="add.color = c.code"><span class="sw" :class="c.code" /> {{ c.name }} ({{ c.code }})</button>
          </div>
        </div>
        <div class="two">
          <div class="field">
            <label for="a-from">From number</label>
            <input id="a-from" v-model.number="add.from" type="number" min="1" max="9999" inputmode="numeric" />
          </div>
          <div class="field">
            <label for="a-to">To number</label>
            <input id="a-to" v-model.number="add.to" type="number" min="1" max="9999" inputmode="numeric" />
          </div>
        </div>
        <div class="field">
          <label for="a-size">Size (optional, for all of these)</label>
          <select id="a-size" v-model="add.size">
            <option value="">Not set</option>
            <option v-for="z in SIZES" :key="z" :value="z">{{ z }}</option>
          </select>
        </div>
        <p class="hint">
          <template v-if="preview.length">Adds {{ preview.length }}: <span class="mono">{{ preview[0].color }}{{ preview[0].number }}</span>{{ preview.length > 1 ? ' to ' : '' }}<span v-if="preview.length > 1" class="mono">{{ preview.at(-1).color }}{{ preview.at(-1).number }}</span>. Numbers that already exist are skipped. Sizes can be set one at a time later.</template>
          <template v-else>Nothing to add: those numbers already exist or the range isn't valid.</template>
        </p>
        <button class="primary" :disabled="busy || !preview.length">Add {{ preview.length || '' }}</button>
      </form>
    </Modal>
  </div>
</template>

<style scoped>
.meta { color: var(--muted); font-size: 0.9rem; margin-top: 0.2rem; }
.toolbar { display: flex; gap: 0.6rem 1.5rem; flex-wrap: wrap; align-items: center; margin-bottom: 1rem; }
.toolbar select { padding: 0.3rem 0.5rem; }
.empty p { margin-bottom: 1rem; }

.ledgers { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.5rem; align-items: start; }
.lhead { display: flex; align-items: baseline; gap: 0.6rem; padding-bottom: 0.35rem; border-bottom: 2px solid var(--ink); }
.lhead h2 { font-size: 1.05rem; }
.lhead .muted { font-size: 0.85rem; }
table { border-left: 1px solid var(--rule); border-right: 1px solid var(--rule); }
th { padding: 0.3rem 0.5rem; }
td { padding: 0.32rem 0.5rem; }
.cn { width: 3rem; text-align: right; }
td.cn { font-weight: 600; font-size: 1rem; }
.z { width: 3.4rem; }
td.z { color: var(--muted); font-size: 0.85rem; }
.st { width: 3rem; text-align: right; }
.who { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 0; }
tbody tr { cursor: pointer; }
tbody tr:nth-child(even) td { background: var(--zebra); }
tbody tr:hover td { background: var(--red-tint); }
tr.rack .who { color: var(--good); font-style: italic; }
tr.out td { background: var(--paper-3) !important; }
.outmark { font-size: 0.72rem; font-weight: 700; letter-spacing: 0.05em; background: var(--ink); color: #fff; padding: 0.05rem 0.3rem; }
.none { padding: 0.6rem 0; }

@media (max-width: 1000px) {
  .ledgers { grid-template-columns: 1fr; }
}
</style>
