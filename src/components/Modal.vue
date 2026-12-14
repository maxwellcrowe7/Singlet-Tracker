<script>
let openCount = 0
function lockScroll(delta) {
  openCount = Math.max(0, openCount + delta)
  document.body.style.overflow = openCount ? 'hidden' : ''
}
</script>

<script setup>
import { onMounted, onBeforeUnmount } from 'vue'

defineProps({ title: { type: String, default: '' }, wide: { type: Boolean, default: false } })
const emit = defineEmits(['close'])
const onKey = (e) => e.key === 'Escape' && emit('close')
// Keep the page behind from scrolling while any window is open.
onMounted(() => {
  document.addEventListener('keydown', onKey)
  lockScroll(1)
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  lockScroll(-1)
})
</script>

<template>
  <Teleport to="body">
    <div class="scrim" @mousedown.self="emit('close')">
      <div class="sheet" :class="{ wide }" role="dialog" aria-modal="true" :aria-label="title">
        <header class="sheet-head">
          <slot name="title"><h2>{{ title }}</h2></slot>
          <button class="ghost close" aria-label="Close" @click="emit('close')">Close</button>
        </header>
        <div class="sheet-body"><slot /></div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.scrim { position: fixed; inset: 0; z-index: 50; background: rgb(20 20 20 / 0.45); display: grid; place-items: start center; padding: 6vh 1rem 1rem; overflow-y: auto; }
.sheet { width: 100%; max-width: 500px; background: var(--bg); border: 1px solid var(--ink); border-radius: var(--radius); }
.sheet.wide { max-width: 660px; }
.sheet-head { display: flex; align-items: center; gap: 0.75rem; padding: 0.7rem 0.7rem 0.7rem 1.1rem; border-bottom: 1px solid var(--rule); background: var(--paper-2); }
.sheet-head :deep(h2) { flex: 1; }
.close { font-size: 0.87rem; }
.sheet-body { padding: 1rem 1.1rem 1.1rem; }
@media (max-width: 720px) {
  .scrim { padding: 0; place-items: end stretch; }
  .sheet { max-width: none; border-width: 1px 0 0; max-height: 92vh; max-height: 92dvh; overflow-y: auto; overscroll-behavior: contain; padding-bottom: env(safe-area-inset-bottom); }
}
</style>
