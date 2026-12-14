<script setup>
// Edit one wrestler and their singlets. With no wrestler, adds a new one.
import { ref, computed, watch } from 'vue'
import Modal from './Modal.vue'
import SingletChip from './SingletChip.vue'
import { state, act, setOut, toast, singletsByWrestler, wrestlerById } from '../data/store.js'
import { COLORS, SIZES, label, parseId, compareSinglets, sizeRank } from '../domain/singlets.js'
import { nameParts, fullName } from '../domain/roster.js'

const props = defineProps({ wrestlerId: { type: String, default: null }, color: { type: String, default: null } })
const emit = defineEmits(['close'])

const wrestler = computed(() => (props.wrestlerId ? wrestlerById.value.get(props.wrestlerId) : null))
const isNew = computed(() => !props.wrestlerId)
// Another coach deleted them: close.
watch(wrestler, (w) => !isNew.value && !w && emit('close'))
const form = ref({ first: '', last: '', size: '', notes: '' })
watch(
  () => props.wrestlerId,
  () => {
    const w = wrestler.value
    const { first, last } = w ? nameParts(w) : { first: '', last: '' }
    form.value = { first, last, size: w?.size ?? '', notes: w?.notes ?? '' }
  },
  { immediate: true },
)
const dirty = computed(() => {
  const w = wrestler.value
  const f = form.value
  if (!w) return Boolean(f.first.trim() || f.last.trim())
  const { first, last } = nameParts(w)
  return f.first.trim() !== first || f.last.trim() !== last || (f.size || null) !== (w.size ?? null) || f.notes.trim() !== (w.notes ?? '')
})

const busy = ref(false)
async function save() {
  const patch = {
    first_name: form.value.first.trim(),
    last_name: form.value.last.trim(),
    name: fullName(form.value.first, form.value.last),
    size: form.value.size || null,
    notes: form.value.notes.trim() || null,
  }
  if (!patch.name) return
  busy.value = true
  try {
    if (isNew.value) {
      const [added] = await act((api) => api.addWrestlers([patch]))
      toast(`Added ${patch.name}`)
      emit('close', added?.id)
    } else {
      await act((api) => api.updateWrestler(props.wrestlerId, patch))
      toast('Saved')
    }
  } finally {
    busy.value = false
  }
}

async function remove() {
  const has = mine.value.length
  const msg = `Delete ${wrestler.value.name}?` + (has ? ` Their ${has === 1 ? 'singlet goes' : `${has} singlets go`} back on the rack as unassigned.` : '')
  if (!confirm(msg)) return
  const name = wrestler.value.name
  await act((api) => api.deleteWrestler(props.wrestlerId))
  toast(`Deleted ${name}`)
  emit('close')
}

// ---------- singlets ----------
const mine = computed(() => singletsByWrestler.value.get(props.wrestlerId) ?? [])

function toggle(s) {
  setOut([s], !s.is_out, `${label(s)} ${s.is_out ? 'checked in' : 'checked out'}`)
}

async function unassign(s) {
  if (s.is_out && !confirm(`${label(s)} is still out with ${wrestler.value.name}. Check it in and unassign it?`)) return
  await act((api) => api.updateSinglets([s.id], { wrestler_id: null }))
  toast(`${label(s)} unassigned`)
}

async function assign(s) {
  if (s.wrestler_id && s.wrestler_id !== props.wrestlerId) {
    const other = wrestlerById.value.get(s.wrestler_id)?.name ?? 'someone else'
    if (!confirm(`${label(s)} belongs to ${other}${s.is_out ? ' and is out with them' : ''}. Move it to ${wrestler.value.name}?`)) return
  }
  await act((api) => api.updateSinglets([s.id], { wrestler_id: props.wrestlerId }))
  toast(`${label(s)} assigned to ${wrestler.value.name}`)
  typed.value = ''
}

// Type an ID…
const typed = ref('')
const typedSinglet = computed(() => {
  const id = parseId(typed.value)
  return id && state.singlets.find((s) => s.color === id.color && s.number === id.number)
})
const typedNote = computed(() => {
  if (!typed.value.trim()) return ''
  if (!parseId(typed.value)) return 'Use a color letter and number, like R12.'
  const s = typedSinglet.value
  if (!s) return `There's no ${typed.value.trim().toUpperCase().replace(/\s|-/g, '')} on the rack list. Add it under Rack first.`
  if (s.wrestler_id === props.wrestlerId) return 'Already theirs.'
  if (s.wrestler_id) return `Currently assigned to ${wrestlerById.value.get(s.wrestler_id)?.name}.`
  return ''
})

// …or pick from what's free.
const pickColor = ref('R')
const pickSize = ref('')
watch(
  () => props.wrestlerId,
  () => {
    pickSize.value = wrestler.value?.size ?? mine.value.find((s) => s.size)?.size ?? ''
    // Start on a color they don't have yet that still has free singlets.
    const has = new Set(mine.value.map((s) => s.color))
    const free = (c) => state.singlets.some((s) => !s.wrestler_id && s.color === c)
    pickColor.value = props.color ?? COLORS.map((c) => c.code).find((c) => !has.has(c) && free(c)) ?? COLORS.map((c) => c.code).find(free) ?? 'R'
  },
  { immediate: true },
)
const free = computed(() =>
  state.singlets
    .filter((s) => !s.wrestler_id && s.color === pickColor.value && (!pickSize.value || s.size === pickSize.value))
    .sort(compareSinglets),
)
const sizesInUse = computed(() => [...new Set(state.singlets.map((s) => s.size).filter(Boolean))].sort((a, b) => sizeRank(a) - sizeRank(b)))
const freeCount = (code) => state.singlets.filter((s) => !s.wrestler_id && s.color === code && (!pickSize.value || s.size === pickSize.value)).length
</script>

<template>
  <Modal :title="isNew ? 'Add wrestler' : wrestler?.name ?? 'Wrestler'" @close="emit('close')">
    <form @submit.prevent="save">
      <div class="two">
        <div class="field">
          <label for="w-first">First name</label>
          <input id="w-first" v-model="form.first" maxlength="40" :autofocus="isNew" autocomplete="off" autocapitalize="words" />
        </div>
        <div class="field">
          <label for="w-last">Last name</label>
          <input id="w-last" v-model="form.last" maxlength="39" autocomplete="off" autocapitalize="words" />
        </div>
      </div>
      <div class="field">
        <label for="w-size">Size</label>
        <select id="w-size" v-model="form.size">
          <option value="">Not set</option>
          <option v-if="form.size && !SIZES.includes(form.size)" :value="form.size">{{ form.size }}</option>
          <option v-for="z in SIZES" :key="z" :value="z">{{ z }}</option>
        </select>
      </div>
      <div class="field">
        <label for="w-notes">Notes</label>
        <input id="w-notes" v-model="form.notes" maxlength="200" placeholder="Optional" />
      </div>
      <div class="row">
        <button class="primary" :disabled="busy || !dirty">{{ isNew ? 'Add wrestler' : 'Save' }}</button>
        <span class="spacer" />
        <button v-if="!isNew" type="button" class="ghost danger small" @click="remove">Delete wrestler</button>
      </div>
    </form>

    <section v-if="!isNew" class="singlets">
      <h3>Singlets</h3>
      <p v-if="!mine.length" class="hint">None assigned yet.</p>
      <ul v-else class="mine">
        <li v-for="s in mine" :key="s.id">
          <SingletChip :singlet="s" @click="toggle(s)" />
          <span class="state">{{ s.is_out ? 'Out' : 'On the rack' }}</span>
          <span class="spacer" />
          <button class="small" @click="toggle(s)">{{ s.is_out ? 'Check in' : 'Check out' }}</button>
          <button class="ghost small" @click="unassign(s)">Unassign</button>
        </li>
      </ul>

      <h3 class="sub">Assign a singlet</h3>
      <form class="row typed" @submit.prevent="typedSinglet && typedSinglet.wrestler_id !== wrestlerId && assign(typedSinglet)">
        <input v-model="typed" placeholder="Type an ID, e.g. R12" autocapitalize="characters" autocomplete="off" />
        <button class="dark" :disabled="!typedSinglet || typedSinglet.wrestler_id === wrestlerId">Assign</button>
      </form>
      <p v-if="typedNote" class="hint">{{ typedNote }}</p>

      <div class="pickbar">
        <div class="tabs">
          <button v-for="c in COLORS" :key="c.code" type="button" :class="{ on: pickColor === c.code }" @click="pickColor = c.code"><span class="sw" :class="c.code" /> {{ c.name }}<span class="n">{{ freeCount(c.code) }}</span></button>
        </div>
        <select v-model="pickSize" aria-label="Size">
          <option value="">Any size</option>
          <option v-for="z in sizesInUse.length ? sizesInUse : SIZES" :key="z" :value="z">Size {{ z }}</option>
        </select>
      </div>
      <p class="hint">Free on the rack{{ pickSize ? ` in size ${pickSize}` : '' }}. Tap one to assign it.</p>
      <div v-if="free.length" class="free">
        <SingletChip v-for="s in free" :key="s.id" :singlet="s" @click="assign(s)" />
      </div>
      <p v-else class="hint none">None free in this color{{ pickSize ? ` and size ${pickSize}` : '' }}.</p>
    </section>
  </Modal>
</template>

<style scoped>
.singlets { margin-top: 1.2rem; padding-top: 1rem; border-top: 1px solid var(--ink); }
h3 { margin-bottom: 0.6rem; }
h3.sub { margin-top: 1.25rem; }
.mine { list-style: none; margin: 0; padding: 0; }
.mine li { display: flex; align-items: center; gap: 0.6rem; padding: 0.4rem 0; border-bottom: 1px solid var(--rule); }
.mine li:last-child { border-bottom: 0; }
.state { font-size: 0.88rem; color: var(--muted); }
.typed input { flex: 1; min-width: 0; text-transform: uppercase; }
.typed input::placeholder { text-transform: none; }
.pickbar { display: flex; gap: 0.6rem; align-items: center; flex-wrap: wrap; margin-top: 0.9rem; }
.pickbar select { padding: 0.35rem 0.5rem; }
.free { display: flex; flex-wrap: wrap; gap: 0.35rem; max-height: 200px; overflow-y: auto; padding: 2px; }
.none { font-style: italic; }
</style>
