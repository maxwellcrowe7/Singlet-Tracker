<script setup>
// One singlet ID as a square tag: color swatch, ID, size. Inverted (black) = handed out.
import { computed } from 'vue'
import { label } from '../domain/singlets.js'

const props = defineProps({
  singlet: { type: Object, required: true },
  showSize: { type: Boolean, default: true },
  big: { type: Boolean, default: false },
  tag: { type: String, default: 'button' },
})
const title = computed(() => `${label(props.singlet)}${props.singlet.size ? ` (size ${props.singlet.size})` : ''}: ${props.singlet.is_out ? 'handed out' : 'on the rack'}`)
</script>

<template>
  <component :is="tag" :type="tag === 'button' ? 'button' : undefined" class="stag" :class="{ out: singlet.is_out, big }" :title="title">
    <span class="sw" :class="singlet.color" aria-hidden="true" />
    <span class="id">{{ singlet.color }}{{ singlet.number }}</span>
    <span v-if="showSize && singlet.size" class="size">{{ singlet.size }}</span>
  </component>
</template>

<style scoped>
.stag {
  display: inline-flex; align-items: center; gap: 0.35rem;
  padding: 0.2rem 0.45rem; border: 1px solid var(--ink); border-radius: var(--radius);
  background: var(--bg); color: var(--ink);
  font-family: var(--font-mono); font-weight: 600; font-size: 0.95rem; line-height: 1.2; white-space: nowrap;
}
.size { font-weight: 500; font-size: 0.8em; color: var(--muted); }
.stag.out { background: var(--ink); color: #fff; }
.stag.out .size { color: #bbb; }
.stag.out .sw.B { box-shadow: inset 0 0 0 1px #fff; }
button.stag.out:hover:not(:disabled) { background: var(--ink-2); }
.big { font-size: 1.3rem; padding: 0.35rem 0.7rem; }
span.stag { cursor: default; }
</style>
