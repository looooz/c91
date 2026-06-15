import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import App from './App.vue'
import router from './router'
import { createPinia } from 'pinia'
import './assets/styles/global.scss'

const app = createApp(App)
const pinia = createPinia()

app.config.errorHandler = (err, instance, info) => {
  console.error('[NetPulse] Vue Error:', err, info)
  console.error('[NetPulse] Component:', instance?.$options?.name || instance?.type?.name || 'unknown')
}

window.addEventListener('error', (event) => {
  console.error('[NetPulse] Global Error:', event.error || event.message)
  event.preventDefault()
})

window.addEventListener('unhandledrejection', (event) => {
  console.error('[NetPulse] Unhandled Rejection:', event.reason)
  event.preventDefault()
})

app.use(pinia)
app.use(router)
app.use(ElementPlus, { size: 'default' })

for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}

app.mount('#app')
