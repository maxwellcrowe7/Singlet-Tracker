<script setup>
// Every singlet by color (Red, Black, White), ordered by size then number (or number only), with who has it.
import { ref, computed, watch } from 'vue'
import Modal from '../components/Modal.vue'
import SingletDialog from '../components/SingletDialog.vue'
import WrestlerDialog from '../components/WrestlerDialog.vue'
import { state, act, toast, wrestlerById, counts } from '../data/store.js'
import { COLORS, SIZES, DASH, label, compareSinglets, compareBySize, rangeToAdd, sizeRank, status } from '../domain/singlets.js'
import { lastFirst } from '../domain/roster.js'

const saved = JSON.parse(localStorage.getItem('singlet-rack-view') || '{}')
const show = ref(saved.show ?? 'all')
const size = ref(saved.size ?? '')
const order = ref(saved.order === 'number' ? 'number' : 'size')
watch([show, size, order], () => localStorage.setItem('singlet-rack-view', JSON.stringify({ show: show.value, size: size.value, order: order.value })))

const SHOW = { all: 'All', rack: 'Unassigned', assigned: 'Assigned, on rack', out: 'Out' }
const sizesInUse = computed(() => [...new Set(state.singlets.map((s) => s.size).filter(Boolean))].sort((a, b) => sizeRank(a) - sizeRank(b)))

const groups = computed(() =>
  COLORS.map((c) => {
    const all = state.singlets.filter((s) => s.color === c.code).sort(order.value === 'size' ? compareBySize : compareSinglets)
    const shown = all.filter((s) => (show.value === 'all' || status(s) === show.value) && (!size.value || s.size === size.value))
    return { ...c, all, shown, out: all.filter((s) => s.is_out).length }
  }),
)

const owner = (s) => (s.wrestler_id ? wrestlerById.value.get(s.wrestler_id)?.name : '')
const who = (s) => (s.wrestler_id ? lastFirst(wrestlerById.value.get(s.wrestler_id)) : '')
const showCount = (key) => state.singlets.filter((s) => (key === 'all' || status(s) === key) && (!size.value || s.size === size.value)).length

const openSinglet = ref(null)
const openWrestler = ref(undefined)

// ---------- add singlets ----------
// Pick a color and number range, then a size for each number (or one size for all).
const adding = ref(false)
const add = ref({ color: 'R', from: 1, to: 20, sizes: {} })
const preview = computed(() =>
  rangeToAdd(state.singlets, add.value.color, Number(add.value.from), Number(add.value.to)).map((r) => ({ ...r, size: add.value.sizes[r.number] || null })),
)
const tooMany = computed(() => Math.abs(Number(add.value.to) - Number(add.value.from)) >= 200)
const unsized = computed(() => preview.value.filter((r) => !r.size).length)
function setAll(size) {
  for (const r of preview.value) add.value.sizes[r.number] = size
}
function setOne(n, size) {
  add.value.sizes[n] = add.value.sizes[n] === size ? '' : size
}
const busy = ref(false)
async function addRange() {
  if (!preview.value.length || tooMany.value) return
  busy.value = true
  const rows = preview.value
  try {
    await act((api) => api.addSinglets(rows))
    toast(`Added ${rows.length} singlet${rows.length === 1 ? '' : 's'}`)
    adding.value = false
  } finally {
    busy.value = false
  }
}
const nextFree = (color) => Math.max(0, ...state.singlets.filter((s) => s.color === color).map((s) => s.number)) + 1
function startAdd(color = 'R') {
  const from = nextFree(color)
  add.value = { color, from, to: from + 9, sizes: {} }
  adding.value = true
}
watch(
  () => add.value.color,
  (color) => {
    if (!adding.value) return
    const span = Math.max(0, Number(add.value.to) - Number(add.value.from))
    add.value.sizes = {}
    add.value.from = nextFree(color)
    add.value.to = add.value.from + span
  },
)

// ---------- select and delete many ----------
const selecting = ref(false)
const picked = ref(new Set())
function startSelect() {
  picked.value = new Set()
  selecting.value = true
  openSinglet.value = null
}
function stopSelect() {
  selecting.value = false
  picked.value = new Set()
}
function togglePick(id) {
  const next = new Set(picked.value)
  next.has(id) ? next.delete(id) : next.add(id)
  picked.value = next
}
// Select (or clear) every singlet showing in one color.
const allPicked = (g) => g.shown.length > 0 && g.shown.every((s) => picked.value.has(s.id))
function pickGroup(g) {
  const next = new Set(picked.value)
  const on = !allPicked(g)
  for (const s of g.shown) on ? next.add(s.id) : next.delete(s.id)
  picked.value = next
}
// Only rows that are on screen (and still exist) count: a filter hides the rest.
const pickedLive = computed(() => groups.value.flatMap((g) => g.shown).filter((s) => picked.value.has(s.id)))

function onRow(s) {
  if (selecting.value) togglePick(s.id)
  else openSinglet.value = s.id
}
async function deletePicked() {
  const list = pickedLive.value
  if (!list.length) return
  const assigned = list.filter((s) => s.wrestler_id).length
  const out = list.filter((s) => s.is_out).length
  const warn = [assigned && `${assigned} assigned to a wrestler`, out && `${out} still out`].filter(Boolean).join(', ')
  if (!confirm(`Delete ${list.length} singlet${list.length === 1 ? '' : 's'}?${warn ? ` (${warn}.)` : ''} This can't be undone.`)) return
  const n = await act((api) => api.deleteSinglets(list.map((s) => s.id)))
  if (n < list.length) state.error = `Only ${n} of ${list.length} were deleted. Reload and try again.`
  toast(`Deleted ${n} singlet${n === 1 ? '' : 's'}`)
  stopSelect()
}

// ---------- dash singlet (e.g. B-): one per color, outside the numbering ----------
const dashSize = ref('')
const hasDash = computed(() => state.singlets.some((s) => s.color === add.value.color && s.number === DASH))
async function addDash() {
  if (busy.value) return
  const row = { color: add.value.color, number: DASH, size: dashSize.value || null }
  busy.value = true
  try {
    await act((api) => api.addSinglets([row]))
    toast(`Added ${label(row)}`)
    dashSize.value = ''
    adding.value = false
  } catch {
    // act() already shows the error
  } finally {
    busy.value = false
  }
}

// Change a size right in the list.
async function setSize(s, select) {
  const size = select.value
  try {
    await act((api) => api.updateSinglets([s.id], { size: size || null }))
    toast(`${label(s)} is now ${size ? `size ${size}` : 'no size'}`)
  } catch {
    select.value = s.size ?? '' // didn't save: show what's really stored
  }
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>Rack</h1>
        <div class="meta">{{ counts.total }} singlets · {{ counts.out }} out · {{ counts.rack }} unassigned</div>
      </div>
      <div class="actions">
        <button v-if="!selecting" class="small" :disabled="!state.singlets.length" @click="startSelect">Select</button>
        <button v-if="!selecting" class="small" @click="startAdd()">Add singlets</button>
      </div>
    </div>

    <div v-if="selecting" class="selbar">
      <span><span class="mono">{{ pickedLive.length }}</span> selected</span>
      <span class="hint">Tap rows to select, or use "Select all" on a color.</span>
      <span class="spacer" />
      <button class="small primary" :disabled="!pickedLive.length" @click="deletePicked">Delete {{ pickedLive.length || '' }}</button>
      <button class="small" @click="stopSelect">Done</button>
    </div>

    <div class="toolbar">
      <div class="tabs" role="group" aria-label="Show">
        <button v-for="(lbl, key) in SHOW" :key="key" :class="{ on: show === key }" @click="show = key">{{ lbl }}<span class="n">{{ showCount(key) }}</span></button>
      </div>
      <div class="tabs order" role="group" aria-label="Order">
        <span class="lbl">Order:</span>
        <button :class="{ on: order === 'size' }" @click="order = 'size'">Size</button>
        <button :class="{ on: order === 'number' }" @click="order = 'number'">Number</button>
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
          <button v-if="selecting" class="link small" :disabled="!g.shown.length" @click="pickGroup(g)">{{ allPicked(g) ? 'Clear' : 'Select all' }}</button>
          <button v-else class="link small" @click="startAdd(g.code)">Add</button>
        </header>
        <table v-if="g.shown.length">
          <thead><tr><th v-if="selecting" class="ck"></th><th class="cn">ID</th><th class="z">Size</th><th>Assigned to</th><th class="st"></th></tr></thead>
          <tbody>
            <tr v-for="s in g.shown" :key="s.id" :class="[status(s), { picked: picked.has(s.id) }]" tabindex="0" @click="onRow(s)" @keydown.enter="onRow(s)" @keydown.space.prevent="selecting && onRow(s)">
              <td v-if="selecting" class="ck"><input type="checkbox" :checked="picked.has(s.id)" :aria-label="`Select ${label(s)}`" tabindex="-1" @click.stop="togglePick(s.id)" /></td>
              <td class="cn mono">{{ label(s) }}</td>
              <td class="z" @click.stop @keydown.stop>
                <select class="zsel" :value="s.size ?? ''" :aria-label="`Size of ${label(s)}`" @change="setSize(s, $event.target)">
                  <option value="">–</option>
                  <option v-if="s.size && !SIZES.includes(s.size)" :value="s.size">{{ s.size }}</option>
                  <option v-for="z in SIZES" :key="z" :value="z">{{ z }}</option>
                </select>
              </td>
              <td class="who">{{ who(s) || '–' }}</td>
              <td class="st"><span v-if="s.is_out" class="outmark">OUT</span></td>
            </tr>
          </tbody>
        </table>
        <p v-else class="hint none">{{ g.all.length ? 'None match.' : 'None yet.' }}</p>
      </section>
    </div>

    <SingletDialog v-if="openSinglet" :singlet-id="openSinglet" @close="openSinglet = null" @open-wrestler="(id) => ((openSinglet = null), (openWrestler = id))" />
    <WrestlerDialog v-if="openWrestler !== undefined" :wrestler-id="openWrestler" @close="openWrestler = undefined" />

    <Modal v-if="adding" title="Add singlets" wide @close="adding = false">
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
        <div v-if="tooMany" class="banner bad">That's a lot. Add up to 200 at a time.</div>
        <template v-else-if="preview.length">
          <div class="sizehead">
            <label>Sizes</label>
            <span class="spacer" />
            <span class="hint">Set all to</span>
            <span class="sizes">
              <button v-for="z in SIZES" :key="z" type="button" class="zb" @click="setAll(z)">{{ z }}</button>
            </span>
          </div>
          <div class="sizelist">
            <div v-for="r in preview" :key="r.number" class="srow">
              <span class="mono sid">{{ label(r) }}</span>
              <span class="sizes">
                <button v-for="z in SIZES" :key="z" type="button" class="zb" :class="{ on: r.size === z }" :aria-pressed="r.size === z" @click="setOne(r.number, z)">{{ z }}</button>
              </span>
            </div>
          </div>
          <p class="hint">
            Adds {{ preview.length }}: <span class="mono">{{ label(preview[0]) }}</span><template v-if="preview.length > 1"> to <span class="mono">{{ label(preview.at(-1)) }}</span></template>.
            <template v-if="unsized"> {{ unsized }} without a size; you can set those later on the Rack.</template>
            Numbers that already exist are skipped.
          </p>
        </template>
        <p v-else class="hint">Nothing to add: those numbers already exist or the range isn't valid.</p>
        <button class="primary" :disabled="busy || !preview.length || tooMany">Add {{ preview.length || '' }} singlet{{ preview.length === 1 ? '' : 's' }}</button>
      </form>

      <div class="dash">
        <h3>A singlet outside the numbering</h3>
        <p class="hint">For one like a worn singlet you'll retire when its wrestler is done. It shows as <span class="mono">{{ add.color }}-</span>, so the numbered ones aren't affected. One per color.</p>
        <p v-if="hasDash" class="hint"><span class="mono">{{ add.color }}-</span> already exists. Find it at the end of the {{ COLORS.find((c) => c.code === add.color).name }} list.</p>
        <div v-else class="row">
          <select v-model="dashSize" aria-label="Size">
            <option value="">No size</option>
            <option v-for="z in SIZES" :key="z" :value="z">{{ z }}</option>
          </select>
          <button type="button" :disabled="busy" @click="addDash">Add <span class="mono">{{ add.color }}-</span></button>
        </div>
      </div>
    </Modal>
  </div>
</template>

<style scoped>
.meta { color: var(--muted); font-size: 0.9rem; margin-top: 0.2rem; }
.toolbar { display: flex; gap: 0.6rem 1.5rem; flex-wrap: wrap; align-items: center; margin-bottom: 1rem; }
.toolbar select { padding: 0.3rem 0.5rem; }
.order { gap: 0.7rem; align-items: center; }
.order .lbl { color: var(--muted); font-size: 0.92rem; }
.empty p { margin-bottom: 1rem; }

.ledgers { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.5rem; align-items: start; }
.lhead { display: flex; align-items: baseline; gap: 0.6rem; padding-bottom: 0.35rem; border-bottom: 2px solid var(--ink); }
.lhead h2 { font-size: 1.05rem; }
.lhead .muted { font-size: 0.85rem; }
table { border-left: 1px solid var(--rule); border-right: 1px solid var(--rule); }
th { padding: 0.3rem 0.5rem; }
td { padding: 0.32rem 0.5rem; }
.cn { width: 3.6rem; }
td.cn { font-weight: 600; font-size: 1rem; }
.z { width: 4.4rem; }
td.z { padding-top: 0.15rem; padding-bottom: 0.15rem; }
.zsel { width: 100%; padding: 0.15rem 0.2rem; font-family: var(--font-mono); font-size: 0.85rem; border-color: transparent; background: transparent; cursor: pointer; }
.zsel:hover { border-color: var(--field); background: var(--bg); }

.dash { margin-top: 1.25rem; padding-top: 0.9rem; border-top: 1px solid var(--rule); }
.dash h3 { margin-bottom: 0.3rem; }
.dash select { padding: 0.35rem 0.5rem; }
.sizehead { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.3rem; }
.sizehead label { margin: 0; }
.sizelist { max-height: 40vh; overflow-y: auto; border: 1px solid var(--rule); margin-bottom: 0.6rem; }
.srow { display: flex; align-items: center; gap: 0.75rem; padding: 0.3rem 0.5rem; border-bottom: 1px solid var(--rule); }
.srow:last-child { border-bottom: 0; }
.srow:nth-child(even) { background: var(--zebra); }
.sid { width: 3.2rem; font-weight: 600; }
.sizes { display: inline-flex; }
.zb { min-width: 2.6rem; padding: 0.25rem 0.3rem; border-radius: 0; margin-left: -1px; font-family: var(--font-mono); font-size: 0.85rem; font-weight: 500; border-color: var(--field); }
.zb:first-child { margin-left: 0; }
.zb.on { background: var(--ink); border-color: var(--ink); color: #fff; position: relative; z-index: 1; }
.zb.on:hover:not(:disabled) { background: var(--ink-2); }
.st { width: 3rem; text-align: right; }
.who { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 0; }
tbody tr { cursor: pointer; }
tbody tr:nth-child(even) td { background: var(--zebra); }
@media (hover: hover) { tbody tr:hover td { background: var(--red-tint); } }
tr.rack .who { color: var(--faint); }
.selbar { position: sticky; top: 48px; z-index: 6; display: flex; align-items: center; gap: 0.5rem 0.9rem; flex-wrap: wrap; padding: 0.5rem 0.7rem; margin-bottom: 1rem; background: var(--ink); color: #fff; }
.selbar .hint { color: #bbb; }
.selbar button:not(.primary) { background: transparent; color: #fff; border-color: #777; }
.selbar button:not(.primary):hover:not(:disabled) { background: var(--ink-2); }
.ck { width: 2rem; text-align: center; padding-left: 0.3rem; padding-right: 0; }
.ck input { width: 1rem; height: 1rem; accent-color: var(--red); cursor: pointer; margin: 0; vertical-align: middle; }
tr.picked td { background: var(--red-tint) !important; }
tr.out td { background: var(--paper-3) !important; }
.outmark { font-size: 0.72rem; font-weight: 700; letter-spacing: 0.05em; background: var(--ink); color: #fff; padding: 0.05rem 0.3rem; }
.none { padding: 0.6rem 0; }

@media (max-width: 1000px) {
  .ledgers { grid-template-columns: 1fr; }
}
/* Touch: taller rows and a full-size size picker. */
@media (pointer: coarse) {
  td { padding-top: 0.55rem; padding-bottom: 0.55rem; }
  td.z { padding-top: 0.2rem; padding-bottom: 0.2rem; }
  .zsel { min-height: 38px; border-color: var(--rule); font-size: 16px; }
  .z { width: 5rem; }
  .ck { width: 2.6rem; }
  .ck input { width: 1.3rem; height: 1.3rem; }
}
@media (max-width: 720px) {
  .srow { gap: 0.4rem; padding: 0.3rem; }
  .sid { width: 2.8rem; }
  .zb { min-width: 0; width: 2.35rem; padding: 0.3rem 0; font-size: 0.8rem; }
}
</style>
