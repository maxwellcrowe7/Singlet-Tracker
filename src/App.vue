<script setup>
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { state, counts } from './data/store.js'
import { signOut } from './data/session.js'
import DemoBar from './components/DemoBar.vue'
import Toast from './components/Toast.vue'

const route = useRoute()
const router = useRouter()

const links = [
  { to: '/', label: 'Sign-out sheet', short: 'Sheet' },
  { to: '/rack', label: 'Rack', short: 'Rack' },
  { to: '/manage', label: 'Settings', short: 'Settings' },
]
const active = (to) => (to === '/' ? route.path === '/' : route.path.startsWith(to))
const reload = () => location.reload()
const showApp = computed(() => state.ready && state.isCoach)

watch(
  () => state.ready,
  (ready) => ready && route.path === '/login' && router.replace('/'),
)
</script>

<template>
  <DemoBar v-if="state.ready && state.api?.mode === 'demo'" />
  <header v-if="state.ready" class="top">
    <RouterLink to="/" class="brand">Singlet Tracker</RouterLink>
    <nav v-if="showApp" class="nav">
      <RouterLink v-for="l in links" :key="l.to" :to="l.to" :class="{ on: active(l.to) }">
        <span class="long">{{ l.label }}</span><span class="short">{{ l.short }}</span>
      </RouterLink>
    </nav>
    <div class="right">
      <span v-if="showApp" class="status"><span class="mono">{{ counts.out }}</span> out</span>
      <button v-if="state.api?.mode === 'supabase'" class="signout small" @click="signOut">Sign out</button>
    </div>
  </header>

  <div v-if="state.error" class="page err">
    <div class="banner bad"><span class="grow">{{ state.error }}</span><button class="small" @click="state.error = ''">Dismiss</button></div>
  </div>

  <main>
    <div v-if="state.ready && !state.isCoach" class="page gate">
      <h1>Ask a coach to add you</h1>
      <p>You're signed in as <span class="mono">{{ state.me?.email }}</span>, but that email isn't on the coaching staff list yet. Once a coach adds it under Settings, reload this page.</p>
      <button class="primary" @click="reload">Reload</button>
    </div>
    <RouterView v-else />
  </main>

  <Toast />
</template>

<style scoped>
.top {
  position: sticky; top: 0; z-index: 20;
  display: flex; align-items: stretch; gap: 1.75rem;
  height: 48px; padding: 0 calc(var(--gutter) + env(safe-area-inset-right)) 0 calc(var(--gutter) + env(safe-area-inset-left));
  background: var(--ink); color: #fff;
  border-bottom: 3px solid var(--red);
}
.brand { display: flex; align-items: center; color: #fff; text-decoration: none; font-weight: 700; font-size: 1.05rem; letter-spacing: 0.01em; white-space: nowrap; }
.nav { display: flex; align-items: stretch; }
.nav a { display: flex; align-items: center; padding: 0 0.85rem; color: #bdbdbd; text-decoration: none; font-weight: 600; font-size: 0.95rem; }
.nav a:hover { color: #fff; }
.nav a.on { color: #fff; background: var(--ink-2); }
.short { display: none; }
.right { margin-left: auto; display: flex; align-items: center; gap: 0.9rem; }
.status { color: #bdbdbd; font-size: 0.9rem; white-space: nowrap; }
.status .mono { color: #fff; font-weight: 600; }
.signout { background: transparent; color: #bdbdbd; border-color: #555; }
.signout:hover:not(:disabled) { background: var(--ink-2); color: #fff; }
.err { padding-bottom: 0; }
.gate { max-width: 560px; }
.gate h1 { margin: 1.5rem 0 0.75rem; }

@media (max-width: 720px) {
  .top { gap: 0.6rem; }
  .brand { display: none; }
  .nav a { padding: 0 0.6rem; }
  .long { display: none; }
  .short { display: inline; }
}
</style>
