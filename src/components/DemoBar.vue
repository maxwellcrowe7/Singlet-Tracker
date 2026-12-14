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
  background: var(--warn-tint); border-bottom: 1px solid #d9b44a;
  padding: 0.3rem calc(var(--gutter) + env(safe-area-inset-right)) 0.3rem calc(var(--gutter) + env(safe-area-inset-left)); font-size: 0.85rem;
}
.tag { font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; font-size: 0.75rem; }
button { padding: 0.12rem 0.55rem; }
</style>
