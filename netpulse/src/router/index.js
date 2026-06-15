import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  { path: '/', redirect: '/speed-test' },
  { path: '/speed-test', name: 'SpeedTest', component: () => import('@/views/SpeedTest.vue') },
  { path: '/monitor', name: 'Monitor', component: () => import('@/views/Monitor.vue') },
  { path: '/connection', name: 'Connection', component: () => import('@/views/Connection.vue') },
  { path: '/wifi', name: 'WiFi', component: () => import('@/views/WiFi.vue') },
  { path: '/bandwidth', name: 'Bandwidth', component: () => import('@/views/Bandwidth.vue') },
  { path: '/diagnosis', name: 'Diagnosis', component: () => import('@/views/Diagnosis.vue') },
  { path: '/history', name: 'History', component: () => import('@/views/History.vue') },
  { path: '/settings', name: 'Settings', component: () => import('@/views/Settings.vue') },
  { path: '/floating', name: 'Floating', component: () => import('@/views/FloatingWindow.vue') }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

export default router
