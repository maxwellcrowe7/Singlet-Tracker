<script setup>
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { state, counts } from './data/store.js'
import { signOut } from './data/session.js'
import DemoBar from './components/DemoBar.vue'
import Toast from './components/Toast.vue'

const route = useRoute()
const router = useRouter()

// Icons for the phone tab bar (24px grid, stroke-based).
const ICONS = {
  handout: 'M8 4h3a1 1 0 0 0 2 0h3l-1 6 2 10H7l2-10z',
  rack: 'M3 5h18M6 5v3M10 5v3M14 5v3M18 5v3M5 8h3v11H5zM9 8h3v11H9zM13 8h3v8h-3zM17 8h3v11h-3z',
  roster: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a6.5 6.5 0 0 1 3.5 6',
  manage: 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
}

const links = [
  { to: '/', label: 'Hand out', icon: 'handout' },
  { to: '/rack', label: 'Rack', icon: 'rack' },
  { to: '/roster', label: 'Roster', icon: 'roster' },
  { to: '/manage', label: 'Manage', icon: 'manage' },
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
    <RouterLink to="/" class="brand" aria-label="Singlet Tracker home">
      <span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 3h2.5a1.5 1.5 0 0 0 3 0H16l-1 7 2 11H7l2-11z" /></svg></span>
      <span class="word">Singlet <b>Tracker</b></span>
    </RouterLink>
    <nav v-if="showApp" class="nav">
      <RouterLink v-for="l in links" :key="l.to" :to="l.to" :class="{ on: active(l.to) }">{{ l.label }}</RouterLink>
    </nav>
    <div class="right">
      <span v-if="showApp" class="status"><b>{{ counts.out }}</b> out · <b>{{ counts.total - counts.out }}</b> on rack</span>
      <button v-if="state.api?.mode === 'supabase'" class="ghost small out" @click="signOut">Sign out</button>
    </div>
  </header>

  <div v-if="state.error" class="page err">
    <div class="banner bad"><span class="grow">{{ state.error }}</span><button class="small" @click="state.error = ''">Dismiss</button></div>
  </div>

  <main>
    <div v-if="state.ready && !state.isCoach" class="page">
      <div class="card gate">
        <div class="eyebrow">Almost there</div>
        <h2>Ask a coach to add you</h2>
        <p class="muted">You're signed in as <span class="mono">{{ state.me?.email }}</span>, but that email isn't on the coaching staff list yet. Once a coach adds it under Manage, reload this page.</p>
        <button class="primary" @click="reload">Reload</button>
      </div>
    </div>
    <RouterView v-else />
  </main>

  <!-- Phone tab bar -->
  <nav v-if="showApp" class="tabbar">
    <RouterLink v-for="l in links" :key="l.to" :to="l.to" :class="{ on: active(l.to) }">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS[l.icon]" /></svg>
      <span>{{ l.label }}</span>
    </RouterLink>
  </nav>

  <Toast />
</template>

<style scoped>
.top {
  position: sticky; top: 0; z-index: 20;
  display: flex; align-items: stretch; gap: 2rem;
  height: 60px;
  padding: 0 var(--gutter);
  background: var(--ink);
  color: var(--ink-text);
  border-bottom: 1px solid #000;
}
.brand { display: flex; align-items: center; gap: 0.6rem; color: var(--ink-text); text-decoration: none; }
.brand:hover { text-decoration: none; }
.mark { width: 30px; height: 30px; border-radius: 8px; background: var(--accent); display: grid; place-items: center; }
.mark svg { width: 20px; height: 20px; fill: #fff; }
.word { font-family: var(--font-display); font-weight: 800; font-size: 1.35rem; letter-spacing: 0.06em; text-transform: uppercase; white-space: nowrap; }
.word b { color: var(--accent); font-weight: 800; }

.nav { display: flex; align-items: stretch; gap: 0.25rem; }
.nav a {
  display: flex; align-items: center;
  padding: 0 0.9rem;
  font-family: var(--font-display); font-weight: 600; font-size: 1.02rem; letter-spacing: 0.06em; text-transform: uppercase;
  color: var(--ink-muted); text-decoration: none;
  border-bottom: 3px solid transparent;
  border-top: 3px solid transparent;
}
.nav a:hover { color: var(--ink-text); }
.nav a.on { color: var(--ink-text); border-bottom-color: var(--accent); }

.right { margin-left: auto; display: flex; align-items: center; gap: 1rem; }
.status { font-size: 0.9rem; color: var(--ink-muted); white-space: nowrap; }
.status b { color: var(--ink-text); font-family: var(--font-display); font-size: 1.1rem; }
.out { color: var(--ink-muted); }
.out:hover:not(:disabled) { background: var(--ink-2); color: var(--ink-text); }

.err { padding-bottom: 0; }
.gate { max-width: 520px; margin: 3rem auto; }
.gate h2 { margin: 0.3rem 0 0.5rem; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.9em; color: var(--text); }

.tabbar { display: none; }

@media (max-width: 720px) {
  .top { height: 52px; gap: 1rem; }
  .nav { display: none; }
  .word { font-size: 1.15rem; }
  .status { font-size: 0.8rem; }
  .tabbar {
    display: grid; grid-auto-flow: column; grid-auto-columns: 1fr;
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 30;
    background: var(--ink); border-top: 1px solid #000;
    padding: 0.35rem 0.25rem calc(0.35rem + env(safe-area-inset-bottom));
  }
  .tabbar a {
    display: flex; flex-direction: column; align-items: center; gap: 0.15rem;
    padding: 0.25rem 0; color: var(--ink-muted); text-decoration: none;
    font-family: var(--font-display); font-weight: 600; font-size: 0.72rem; letter-spacing: 0.06em; text-transform: uppercase;
  }
  .tabbar a.on { color: var(--ink-text); }
  .tabbar a.on svg { stroke: var(--accent); }
  .tabbar svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
}
@media (max-width: 420px) {
  .word { font-size: 1rem; letter-spacing: 0.04em; }
  .mark { width: 26px; height: 26px; }
}
</style>
