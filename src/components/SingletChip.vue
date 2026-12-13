<script setup>
// One singlet, in its color. Outlined = on the rack. Filled with a check = with the wrestler.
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
  <component :is="tag" :type="tag === 'button' ? 'button' : undefined" class="chip" :class="[`c-${singlet.color}`, { out: singlet.is_out, big }]" :title="title" :aria-pressed="tag === 'button' ? singlet.is_out : undefined">
    <svg v-if="singlet.is_out" class="check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
    <span class="id">{{ singlet.color }}{{ singlet.number }}</span>
    <span v-if="showSize && singlet.size" class="size">{{ singlet.size }}</span>
  </component>
</template>

<style scoped>
.chip {
  --c: var(--red);
  --on: #fff;
  display: inline-flex; align-items: center; gap: 0.3rem;
  min-width: 4.4rem; justify-content: center;
  padding: 0.28rem 0.6rem; border-radius: 6px;
  border: 2px solid var(--c); background: var(--surface); color: var(--c-text, var(--c));
  font-family: var(--font-display); font-weight: 700; font-size: 1.05rem; letter-spacing: 0.02em; line-height: 1.1;
  box-shadow: none; white-space: nowrap;
}
.chip.c-R { --c: var(--red); }
.chip.c-B { --c: var(--black); --c-text: var(--text); --on: var(--black-on); }
.chip.c-W { --c: var(--white-line); --c-text: var(--text); --on: #111; }
.chip:hover:not(:disabled) { background: var(--surface-2); border-color: var(--c); }
.chip.out { background: var(--c); color: var(--on); }
.chip.out.c-W { background: var(--white-fill); }
.chip.out:hover:not(:disabled) { background: var(--c); filter: brightness(1.1); }
.chip.out.c-W:hover:not(:disabled) { background: var(--white-fill); }
.size { font-weight: 600; font-size: 0.78em; opacity: 0.75; }
.check { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
.big { font-size: 1.5rem; padding: 0.45rem 0.9rem; min-width: 6rem; border-width: 3px; }
.big .check { width: 18px; height: 18px; }
span.chip, div.chip { cursor: default; }
</style>
