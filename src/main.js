import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import LoginView from './views/LoginView.vue'
import HandOutView from './views/HandOutView.vue'
import RackView from './views/RackView.vue'
import RosterView from './views/RosterView.vue'
import ManageView from './views/ManageView.vue'
import { state } from './data/store.js'
import { restoreSession } from './data/session.js'
import './styles.css'

// Hash routing works on a GitHub Pages subpath without server config.
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', component: LoginView },
    { path: '/', component: HandOutView },
    { path: '/rack', component: RackView },
    { path: '/roster', component: RosterView },
    { path: '/manage', component: ManageView },
    { path: '/:rest(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

// Nothing but the login screen until data is loaded (signed in, or demo mode).
router.beforeEach((to) => {
  if (!state.ready && to.path !== '/login') return '/login'
  if (state.ready && to.path === '/login') return '/'
})

restoreSession()
  .catch((error) => {
    console.error(error)
    state.error = `Couldn't load: ${error.message}`
  })
  .finally(() => createApp(App).use(router).mount('#app'))
