<script setup>
import { onMounted, onBeforeUnmount } from 'vue'

defineProps({ title: { type: String, default: '' }, wide: { type: Boolean, default: false } })
const emit = defineEmits(['close'])
const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <div class="scrim" @mousedown.self="emit('close')">
      <div class="sheet" :class="{ wide }" role="dialog" aria-modal="true" :aria-label="title">
        <header class="sheet-head">
          <slot name="title"><h2>{{ title }}</h2></slot>
          <button class="ghost close" aria-label="Close" @click="emit('close')">×</button>
        </header>
        <div class="sheet-body"><slot /></div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.scrim { position: fixed; inset: 0; z-index: 50; background: rgb(7 11 20 / 0.5); display: grid; place-items: start center; padding: 6vh 1rem 1rem; overflow-y: auto; }
.sheet { width: 100%; max-width: 480px; background: var(--surface); border-radius: var(--radius); box-shadow: var(--shadow-2); border-top: 4px solid var(--accent); }
.sheet.wide { max-width: 640px; }
.sheet-head { display: flex; align-items: center; gap: 0.75rem; padding: 1rem 1rem 0 1.25rem; }
.sheet-head :deep(h2) { flex: 1; }
.close { font-size: 1.5rem; padding: 0.1rem 0.55rem; line-height: 1; }
.sheet-body { padding: 0.9rem 1.25rem 1.25rem; }
@media (max-width: 720px) {
  .scrim { padding: 0; place-items: end stretch; }
  .sheet { max-width: none; border-radius: var(--radius) var(--radius) 0 0; max-height: 92vh; overflow-y: auto; padding-bottom: env(safe-area-inset-bottom); }
}
</style>
