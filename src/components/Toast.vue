<script setup>
import { state } from '../data/store.js'
</script>

<template>
  <Transition name="toast">
    <div v-if="state.toast" class="toast" role="status">
      <span>{{ state.toast.text }}</span>
      <button v-if="state.toast.undo" class="link" @click="state.toast.undo()">Undo</button>
      <button class="x" aria-label="Dismiss" @click="state.toast = null">×</button>
    </div>
  </Transition>
</template>

<style scoped>
.toast {
  position: fixed; left: 50%; bottom: 1.5rem; transform: translateX(-50%); z-index: 60;
  display: flex; align-items: center; gap: 0.9rem;
  background: var(--ink); color: #fff;
  padding: 0.55rem 0.55rem 0.55rem 0.9rem; border-radius: var(--radius); border-left: 4px solid var(--red);
  font-weight: 500; width: max-content; max-width: calc(100vw - 2rem);
}
.link { color: #ff8a9b; }
.link:hover:not(:disabled) { background: none; }
.x { border: 0; background: none; color: #aaa; padding: 0.1rem 0.4rem; font-size: 1.2rem; }
.x:hover:not(:disabled) { background: var(--ink-2); }
.toast-enter-active, .toast-leave-active { transition: opacity 0.15s, transform 0.15s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translate(-50%, 8px); }
@media (max-width: 720px) { .toast { bottom: calc(1rem + env(safe-area-inset-bottom)); } }
</style>
