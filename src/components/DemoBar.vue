<script setup>
import { state, refresh } from '../data/store.js'

async function reset() {
  if (!confirm('Reset the demo team? Your demo changes will be lost.')) return
  state.api.reset()
  await refresh()
}
</script>

<template>
  <div class="demo">
    <span class="tag">Demo</span>
    <span>Made-up team, saved in this browser only.</span>
    <span class="spacer" />
    <button class="small" @click="reset">Reset demo</button>
  </div>
</template>

<style scoped>
.demo {
  display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;
  background: var(--gold-tint); color: var(--gold);
  border-bottom: 1px solid color-mix(in srgb, var(--gold) 25%, transparent);
  padding: 0.35rem var(--gutter); font-size: 0.85rem; font-weight: 500;
}
.tag { font-family: var(--font-display); font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; background: var(--gold); color: var(--surface); padding: 0 0.45rem; border-radius: 4px; }
button { background: transparent; border-color: color-mix(in srgb, var(--gold) 40%, transparent); color: var(--gold); padding: 0.18rem 0.6rem; }
</style>
