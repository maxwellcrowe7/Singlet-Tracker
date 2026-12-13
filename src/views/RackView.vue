<script setup>
// Every singlet in rack order (Red, Black, White; by number), with who has it.
import { ref, computed, watch } from 'vue'
import Modal from '../components/Modal.vue'
import SingletDialog from '../components/SingletDialog.vue'
import WrestlerDialog from '../components/WrestlerDialog.vue'
import { state, act, toast, wrestlerById, counts } from '../data/store.js'
import { COLORS, SIZES, compareSinglets, rangeToAdd, sizeRank, status } from '../domain/singlets.js'

const saved = JSON.parse(localStorage.getItem('singlet-rack-view') || '{}')
const show = ref(saved.show ?? 'all')
const size = ref(saved.size ?? '')
watch([show, size], () => localStorage.setItem('singlet-rack-view', JSON.stringify({ show: show.value, size: size.value })))

const SHOW = { all: 'All', rack: 'Unassigned', assigned: 'Assigned, on rack', out: 'Handed out' }
const sizesInUse = computed(() => [...new Set(state.singlets.map((s) => s.size).filter(Boolean))].sort((a, b) => sizeRank(a) - sizeRank(b)))

const groups = computed(() =>
  COLORS.map((c) => {
    const all = state.singlets.filter((s) => s.color === c.code).sort(compareSinglets)
    const shown = all.filter((s) => (show.value === 'all' || status(s) === show.value) && (!size.value || s.size === size.value))
    return { ...c, all, shown, out: all.filter((s) => s.is_out).length }
  }),
)

const owner = (s) => (s.wrestler_id ? wrestlerById.value.get(s.wrestler_id)?.name : '')
const short = (name) => {
  const parts = (name ?? '').split(' ')
  return parts.length > 1 ? `${parts[0][0]}. ${parts.slice(1).join(' ')}` : name
}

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
        <div class="eyebrow">{{ counts.total }} singlets · {{ counts.out }} out · {{ counts.rack }} unassigned</div>
        <h1>Rack</h1>
      </div>
      <div class="actions">
        <button class="primary" @click="startAdd()">Add singlets</button>
      </div>
    </div>

    <div class="controls">
      <div class="seg" role="group" aria-label="Show">
        <button v-for="(lbl, key) in SHOW" :key="key" :class="{ on: show === key }" @click="show = key">{{ lbl }}</button>
      </div>
      <select v-model="size" aria-label="Size">
        <option value="">All sizes</option>
        <option v-for="z in sizesInUse" :key="z" :value="z">Size {{ z }}</option>
      </select>
    </div>

    <div v-if="!state.singlets.length" class="card empty">
      <p>No singlets yet. Add them by color and number range, e.g. Red 1 to 20.</p>
      <button class="primary" @click="startAdd()">Add singlets</button>
    </div>

    <section v-for="g in groups" v-show="g.all.length" :key="g.code" class="group" :class="`c-${g.code}`">
      <header class="ghead">
        <span class="dot" />
        <h2>{{ g.name }}</h2>
        <span class="muted">{{ g.all.length }} total · {{ g.out }} out</span>
        <span class="spacer" />
        <button class="ghost small" @click="startAdd(g.code)">+ Add {{ g.name.toLowerCase() }}</button>
      </header>
      <div v-if="g.shown.length" class="tiles">
        <button v-for="s in g.shown" :key="s.id" class="tile" :class="status(s)" :title="owner(s) || 'Unassigned'" @click="openSinglet = s.id">
          <span class="top">
            <span class="id">{{ s.color }}{{ s.number }}</span>
            <span v-if="s.size" class="sz">{{ s.size }}</span>
          </span>
          <span class="who">{{ s.wrestler_id ? short(owner(s)) : 'Free' }}</span>
          <span v-if="s.is_out" class="flag">Out</span>
        </button>
      </div>
      <p v-else class="hint">None match.</p>
    </section>

    <SingletDialog v-if="openSinglet" :singlet-id="openSinglet" @close="openSinglet = null" @open-wrestler="(id) => ((openSinglet = null), (openWrestler = id))" />
    <WrestlerDialog v-if="openWrestler !== undefined" :wrestler-id="openWrestler" @close="openWrestler = undefined" />

    <Modal v-if="adding" title="Add singlets" @close="adding = false">
      <form @submit.prevent="addRange">
        <div class="field">
          <label>Color</label>
          <div class="seg">
            <button v-for="c in COLORS" :key="c.code" type="button" :class="{ on: add.color === c.code }" @click="add.color = c.code">{{ c.name }} ({{ c.code }})</button>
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
          <template v-if="preview.length">Adds {{ preview.length }}: {{ preview[0].color }}{{ preview[0].number }}{{ preview.length > 1 ? ` to ${preview.at(-1).color}${preview.at(-1).number}` : '' }}. Numbers that already exist are skipped. Sizes can be set one at a time later.</template>
          <template v-else>Nothing to add: those numbers already exist or the range isn't valid.</template>
        </p>
        <button class="primary" :disabled="busy || !preview.length">Add {{ preview.length || '' }}</button>
      </form>
    </Modal>
  </div>
</template>

<style scoped>
.controls { display: flex; gap: 0.6rem 1rem; flex-wrap: wrap; align-items: center; margin-bottom: 1.25rem; }
.controls select { padding: 0.35rem 0.5rem; }

.group { --c: var(--red); margin-bottom: 1.75rem; }
.group.c-B { --c: var(--black); }
.group.c-W { --c: var(--white-line); }
.ghead { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.6rem; flex-wrap: wrap; }
.ghead .dot { width: 14px; height: 14px; border-radius: 4px; background: var(--c); }
.c-W .ghead .dot { background: var(--white-fill); border: 2px solid var(--c); }

.tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 0.5rem; }
.tile {
  position: relative;
  display: flex; flex-direction: column; align-items: stretch; gap: 0.1rem;
  padding: 0.45rem 0.6rem; text-align: left;
  border: 1px solid var(--line); border-left: 5px solid var(--c);
  background: var(--surface); border-radius: var(--radius-sm);
  font-weight: 500;
}
.tile:hover:not(:disabled) { border-color: var(--faint); border-left-color: var(--c); }
.top { display: flex; align-items: baseline; gap: 0.4rem; }
.id { font-family: var(--font-display); font-weight: 700; font-size: 1.3rem; line-height: 1; }
.sz { font-family: var(--font-display); font-weight: 600; font-size: 0.85rem; color: var(--muted); }
.who { font-size: 0.82rem; color: var(--text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tile.rack .who { color: var(--good); font-weight: 600; }
.tile.out { background: var(--surface-3); }
.tile.out .id, .tile.out .who { color: var(--muted); }
.flag {
  position: absolute; top: 0.4rem; right: 0.45rem;
  font-family: var(--font-display); font-weight: 700; font-size: 0.7rem; letter-spacing: 0.08em; text-transform: uppercase;
  background: var(--ink); color: var(--ink-text); padding: 0 0.35rem; border-radius: 3px;
}
.empty p { margin-bottom: 1rem; }

@media (max-width: 720px) {
  .tiles { grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 0.4rem; }
  .id { font-size: 1.15rem; }
}
</style>
