<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { signIn, signUp, isConfigured } from '../data/session.js'
import { state } from '../data/store.js'

const router = useRouter()
const mode = ref('in')
const email = ref('')
const password = ref('')
const busy = ref(false)
const message = ref('')
const error = ref('')

async function submit() {
  busy.value = true
  error.value = ''
  message.value = ''
  try {
    if (mode.value === 'in') {
      await signIn(email.value, password.value)
      router.replace('/')
    } else {
      const signedIn = await signUp(email.value, password.value)
      if (signedIn) router.replace('/')
      else message.value = 'Check your email for a confirmation link, then come back and sign in.'
    }
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="stage">
    <div class="card login">
      <div class="eyebrow">Team gear</div>
      <h1>Singlet <span class="mat">Tracker</span></h1>
      <p class="muted">{{ mode === 'in' ? 'Coaches only. Sign in to hand out singlets.' : 'Create an account. A coach then adds your email to the staff list.' }}</p>

      <div v-if="!isConfigured" class="banner warn">Supabase isn't configured. Reload to use demo mode.</div>
      <div v-else-if="state.error" class="banner bad">{{ state.error }}</div>

      <form v-if="isConfigured" @submit.prevent="submit">
        <div class="field">
          <label for="email">Email</label>
          <input id="email" v-model="email" type="email" required autocomplete="email" />
        </div>
        <div class="field">
          <label for="pw">Password</label>
          <input id="pw" v-model="password" type="password" required minlength="6" :autocomplete="mode === 'in' ? 'current-password' : 'new-password'" />
        </div>
        <div v-if="error" class="banner bad">{{ error }}</div>
        <div v-if="message" class="banner good">{{ message }}</div>
        <button class="primary wide" :disabled="busy">{{ mode === 'in' ? 'Sign in' : 'Create account' }}</button>
        <p class="switch">
          <template v-if="mode === 'in'">New coach? <button type="button" class="link" @click="mode = 'up'">Create an account</button></template>
          <template v-else>Already have one? <button type="button" class="link" @click="mode = 'in'">Sign in</button></template>
        </p>
      </form>
    </div>
  </div>
</template>

<style scoped>
.stage { min-height: 100vh; display: grid; place-items: center; padding: 1.5rem 16px; background: var(--ink) radial-gradient(circle at 80% 20%, var(--ink-3), transparent 55%); }
.login { width: 100%; max-width: 400px; margin: 0; padding: 2rem; border-top: 4px solid var(--accent); box-shadow: var(--shadow-2); }
h1 { font-size: 2.6rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.02em; margin: 0.3rem 0 0.4rem; }
.mat { color: var(--accent); }
.field { margin-bottom: 0.75rem; }
.field input { width: 100%; }
.wide { width: 100%; margin-top: 0.25rem; }
.switch { margin-top: 1rem; text-align: center; font-size: 0.9rem; color: var(--muted); }
</style>
