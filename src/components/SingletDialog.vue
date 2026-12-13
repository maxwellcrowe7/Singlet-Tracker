<script setup>
// One singlet: who has it, hand out / return, reassign, size, notes, history.
import { ref, computed, watch } from 'vue'
import Modal from './Modal.vue'
import SingletChip from './SingletChip.vue'
import { state, act, setOut, toast, wrestlerById, rows } from '../data/store.js'
import { SIZES, label, colorName } from '../domain/singlets.js'
import { matches, sortRows } from '../domain/roster.js'
import { when, ACTION_TEXT } from '../lib/format.js'

const props = defineProps({ singletId: { type: String, required: true } })
const emit = defineEmits(['close', 'open-wrestler'])

const singlet = computed(() => state.singlets.find((s) => s.id === props.singletId))
const owner = computed(() => (singlet.value?.wrestler_id ? wrestlerById.value.get(singlet.value.wrestler_id) : null))
watch(singlet, (s) => !s && emit('close'))

const size = ref('')
const notes = ref('')
watch(
  () => props.singletId,
  () => {
    size.value = singlet.value?.size ?? ''
    notes.value = singlet.value?.notes ?? ''
  },
  { immediate: true },
)
const sizeOptions = computed(() => [...new Set([...SIZES, ...(singlet.value?.size ? [singlet.value.size] : [])])])

async function saveDetails() {
  await act((api) => api.updateSinglets([props.singletId], { size: size.value || null, notes: notes.value.trim() || null }))
  toast('Saved')
}
const detailsDirty = computed(() => (size.value || null) !== (singlet.value?.size ?? null) || (notes.value.trim() || null) !== (singlet.value?.notes ?? null))

function toggle() {
  const s = singlet.value
  setOut([s], !s.is_out, `${label(s)} ${s.is_out ? 'returned' : `handed out to ${owner.value?.name}`}`)
}

async function unassign() {
  const s = singlet.value
  if (s.is_out && !confirm(`${label(s)} is still out with ${owner.value?.name}. Mark it returned and unassign it?`)) return
  await act((api) => api.updateSinglets([s.id], { wrestler_id: null }))
  toast(`${label(s)} unassigned`)
}

// Assign to a wrestler: search the roster.
const picking = ref(false)
const q = ref('')
const found = computed(() => sortRows(rows.value.filter((r) => matches(r, q.value)), 'last').slice(0, 30))
async function assignTo(w) {
  const s = singlet.value
  if (s.is_out && !confirm(`${label(s)} is out with ${owner.value?.name}. Mark it returned and move it to ${w.name}?`)) return
  await act((api) => api.updateSinglets([s.id], { wrestler_id: w.id }))
  toast(`${label(s)} assigned to ${w.name}`)
  picking.value = false
  q.value = ''
}

async function remove() {
  const s = singlet.value
  if (!confirm(`Delete ${label(s)} from the rack list? Its history stays.`)) return
  await act((api) => api.deleteSinglet(s.id))
  toast(`${label(s)} deleted`)
  emit('close')
}

const history = computed(() => state.log.filter((l) => l.singlet_id === props.singletId).slice(0, 12))
</script>

<template>
  <Modal v-if="singlet" :title="label(singlet)" @close="emit('close')">
    <template #title>
      <div class="head">
        <SingletChip :singlet="singlet" big tag="span" />
        <div>
          <div class="eyebrow">{{ colorName(singlet.color) }}{{ singlet.size ? ` · size ${singlet.size}` : '' }}</div>
          <div class="where">
            <template v-if="owner">
              <button class="link" @click="emit('open-wrestler', owner.id)">{{ owner.name }}</button>
              <span class="muted"> · {{ singlet.is_out ? `out since ${when(singlet.out_at)}` : 'on the rack' }}</span>
            </template>
            <span v-else class="muted">Unassigned, on the rack</span>
          </div>
        </div>
      </div>
    </template>

    <div class="row actions">
      <button v-if="owner" class="primary" @click="toggle">{{ singlet.is_out ? 'Mark returned' : `Hand out to ${owner.name.split(' ')[0]}` }}</button>
      <button :class="owner ? '' : 'primary'" @click="picking = !picking">{{ owner ? 'Reassign' : 'Assign to a wrestler' }}</button>
      <button v-if="owner" class="ghost" @click="unassign">Unassign</button>
    </div>

    <div v-if="picking" class="picker">
      <input v-model="q" placeholder="Search wrestlers" autofocus autocomplete="off" />
      <ul>
        <li v-for="r in found" :key="r.wrestler.id">
          <button class="pick" :disabled="r.wrestler.id === singlet.wrestler_id" @click="assignTo(r.wrestler)">
            <span class="nm">{{ r.wrestler.name }}</span>
            <span class="muted wt">{{ r.wrestler.weight }}</span>
            <span class="has">
              <SingletChip v-for="s in r.singlets" :key="s.id" :singlet="s" tag="span" :show-size="false" />
            </span>
          </button>
        </li>
        <li v-if="!found.length" class="hint">No match.</li>
      </ul>
    </div>

    <form class="details" @submit.prevent="saveDetails">
      <div class="two">
        <div class="field">
          <label for="s-size">Size</label>
          <select id="s-size" v-model="size">
            <option value="">Not set</option>
            <option v-for="z in sizeOptions" :key="z" :value="z">{{ z }}</option>
          </select>
        </div>
        <div class="field">
          <label for="s-notes">Notes</label>
          <input id="s-notes" v-model="notes" maxlength="200" placeholder="e.g. torn strap" />
        </div>
      </div>
      <div class="row">
        <button class="small" :disabled="!detailsDirty">Save details</button>
        <span class="spacer" />
        <button type="button" class="ghost danger small" @click="remove">Delete singlet</button>
      </div>
    </form>

    <section v-if="history.length" class="history">
      <h3>History</h3>
      <ul>
        <li v-for="h in history" :key="h.id">
          <span class="when">{{ when(h.at) }}</span>
          <span>{{ ACTION_TEXT[h.action] }} {{ h.wrestler_name ?? 'a deleted wrestler' }}</span>
        </li>
      </ul>
    </section>
  </Modal>
</template>

<style scoped>
.head { flex: 1; display: flex; align-items: center; gap: 0.9rem; }
.where { font-weight: 600; margin-top: 0.15rem; }
.where .link { font-size: 1rem; }
.actions { margin-bottom: 1rem; }
.picker { border: 1px solid var(--line); border-radius: var(--radius-sm); padding: 0.6rem; margin-bottom: 1rem; background: var(--surface-2); }
.picker input { width: 100%; margin-bottom: 0.4rem; }
.picker ul { list-style: none; margin: 0; padding: 0; max-height: 260px; overflow-y: auto; }
.pick { width: 100%; justify-content: flex-start; border: 0; background: none; padding: 0.4rem 0.4rem; border-radius: 5px; font-weight: 500; }
.pick:hover:not(:disabled) { background: var(--surface); }
.pick .nm { font-weight: 600; }
.pick .wt { font-size: 0.85rem; }
.has { margin-left: auto; display: flex; gap: 0.25rem; }
.has :deep(.chip) { min-width: 0; font-size: 0.85rem; padding: 0.05rem 0.35rem; border-width: 1.5px; }
.details { padding-top: 1rem; border-top: 1px solid var(--line); }
.history { margin-top: 1.2rem; padding-top: 1rem; border-top: 1px solid var(--line); }
.history h3 { margin-bottom: 0.5rem; }
.history ul { list-style: none; margin: 0; padding: 0; font-size: 0.9rem; }
.history li { display: flex; gap: 0.75rem; padding: 0.2rem 0; }
.when { color: var(--muted); min-width: 7.5rem; font-variant-numeric: tabular-nums; }
</style>
