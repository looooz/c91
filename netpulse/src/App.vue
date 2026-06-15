<template>
  <div v-if="isFloatingRoute" class="floating-route-container">
    <router-view v-slot="{ Component }">
      <transition name="fade" mode="out-in">
        <component :is="Component" />
      </transition>
    </router-view>
  </div>

  <div v-else class="app-container" :class="{ 'sidebar-collapsed': sidebarCollapsed }">
    <div class="title-bar">
      <div class="title-bar-left" @click="toggleSidebar">
        <el-icon class="sidebar-toggle" :size="16">
          <Fold v-if="!sidebarCollapsed" />
          <Expand v-else />
        </el-icon>
        <span class="app-title">NetPulse</span>
      </div>
      <div class="title-bar-center">
        <div class="speed-badge download">
          <el-icon :size="12"><Bottom /></el-icon>
          <span>{{ appStore.downloadSpeedFormatted }}</span>
        </div>
        <div class="speed-badge upload">
          <el-icon :size="12"><Top /></el-icon>
          <span>{{ appStore.uploadSpeedFormatted }}</span>
        </div>
      </div>
      <div class="title-bar-controls">
        <button class="control-btn" @click="handleMinimize" title="最小化">
          <el-icon :size="14"><Minus /></el-icon>
        </button>
        <button class="control-btn" @click="handleMaximize" :title="isMaximized ? '还原' : '最大化'">
          <el-icon :size="14">
            <FullScreen v-if="!isMaximized" />
            <CopyDocument v-else />
          </el-icon>
        </button>
        <button class="control-btn close-btn" @click="handleClose" title="关闭">
          <el-icon :size="14"><Close /></el-icon>
        </button>
      </div>
    </div>

    <div class="app-body">
      <aside class="sidebar">
        <nav class="sidebar-nav">
          <router-link
            v-for="item in navItems"
            :key="item.path"
            :to="item.path"
            class="nav-item"
            :class="{ active: currentRoute === item.path }"
          >
            <el-icon :size="20">
              <component :is="item.icon" />
            </el-icon>
            <span class="nav-label">{{ item.label }}</span>
          </router-link>
        </nav>

        <div class="sidebar-footer">
          <div class="realtime-speed">
            <div class="speed-row">
              <el-icon :size="14" color="#67c23a"><Bottom /></el-icon>
              <span class="speed-label">↓ 下载</span>
              <span class="speed-value">{{ appStore.downloadSpeedFormatted }}</span>
            </div>
            <div class="speed-row">
              <el-icon :size="14" color="#e6a23c"><Top /></el-icon>
              <span class="speed-label">↑ 上传</span>
              <span class="speed-value">{{ appStore.uploadSpeedFormatted }}</span>
            </div>
          </div>
        </div>
      </aside>

      <main class="main-content">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAppStore, useSettingsStore } from '@/store'

const router = useRouter()
const route = useRoute()
const appStore = useAppStore()
const settingsStore = useSettingsStore()

const sidebarCollapsed = ref(false)
const isMaximized = ref(false)

const navItems = [
  { path: '/speed-test', icon: 'Odometer', label: '测速' },
  { path: '/monitor', icon: 'DataLine', label: '监控' },
  { path: '/connection', icon: 'Link', label: '连接' },
  { path: '/wifi', icon: 'Connection', label: 'WiFi' },
  { path: '/bandwidth', icon: 'TrendCharts', label: '带宽' },
  { path: '/diagnosis', icon: 'FirstAidKit', label: '诊断' },
  { path: '/history', icon: 'Clock', label: '历史' },
  { path: '/settings', icon: 'Setting', label: '设置' }
]

const currentRoute = computed(() => route.path)
const isFloatingRoute = computed(() => route.path === '/floating')

function toggleSidebar() {
  sidebarCollapsed.value = !sidebarCollapsed.value
}

async function handleMinimize() {
  try {
    await window.electronAPI.windowMinimize()
  } catch (e) { /* ignore */ }
}

async function handleMaximize() {
  try {
    await window.electronAPI.windowMaximize()
    isMaximized.value = !isMaximized.value
  } catch (e) { /* ignore */ }
}

async function handleClose() {
  try {
    await window.electronAPI.windowClose()
  } catch (e) { /* ignore */ }
}

async function checkMaximized() {
  try {
    isMaximized.value = await window.electronAPI.windowIsMaximized()
  } catch (e) { /* ignore */ }
}

function onSpeedUpdate(data) {
  appStore.updateSpeed(data)
}

function onQuickTestReceived() {
  if (appStore.isTesting) return
  appStore.triggerQuickTest()
  if (currentRoute.value !== '/speed-test') {
    router.push('/speed-test')
  }
}

onMounted(async () => {
  appStore.initOnlineListeners()
  checkMaximized()
  if (window.electronAPI?.onNetworkSpeedUpdate) {
    window.electronAPI.onNetworkSpeedUpdate(onSpeedUpdate)
  }
  if (window.electronAPI?.onQuickTest) {
    window.electronAPI.onQuickTest(onQuickTestReceived)
  }
  try {
    await settingsStore.loadSettings()
  } catch (e) {
    document.documentElement.classList.add('dark')
  }
})

onUnmounted(() => {
  if (window.electronAPI?.removeNetworkSpeedListener) {
    window.electronAPI.removeNetworkSpeedListener()
  }
  if (window.electronAPI?.removeQuickTestListener) {
    window.electronAPI.removeQuickTestListener()
  }
})
</script>

<style lang="scss" scoped>
.floating-route-container {
  width: 100%;
  height: 100vh;
  overflow: hidden;
  background: transparent;
  -webkit-app-region: drag;
}

.app-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background: var(--bg-primary);
  color: var(--text-primary);
}

.title-bar {
  display: flex;
  align-items: center;
  height: 40px;
  min-height: 40px;
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border);
  -webkit-app-region: drag;
  user-select: none;
  padding: 0 4px;
}

.title-bar-left {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px 0 80px;
  -webkit-app-region: no-drag;
  cursor: pointer;
  height: 100%;

  &:hover .sidebar-toggle {
    color: var(--accent);
  }
}

.sidebar-toggle {
  color: var(--text-secondary);
  transition: color 0.2s;
}

.app-title {
  font-size: 13px;
  font-weight: 600;
  background: var(--gradient-primary);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  letter-spacing: 0.5px;
}

.title-bar-center {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
}

.speed-badge {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  padding: 2px 10px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.06);

  &.download {
    color: #67c23a;
  }

  &.upload {
    color: #e6a23c;
  }
}

.title-bar-controls {
  display: flex;
  align-items: center;
  -webkit-app-region: no-drag;
}

.control-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 32px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.15s;
  border-radius: 4px;

  &:hover {
    background: rgba(255, 255, 255, 0.1);
    color: var(--text-primary);
  }

  &.close-btn:hover {
    background: #e81123;
    color: #fff;
  }
}

.app-body {
  display: flex;
  flex: 1;
  overflow: hidden;
}

.sidebar {
  width: 180px;
  min-width: 180px;
  display: flex;
  flex-direction: column;
  background: var(--bg-secondary);
  border-right: 1px solid var(--border);
  transition: width 0.25s ease, min-width 0.25s ease;
  overflow: hidden;

  .sidebar-collapsed & {
    width: 64px;
    min-width: 64px;
  }
}

.sidebar-nav {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 8px;
  gap: 2px;
  overflow-y: auto;
  overflow-x: hidden;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 8px;
  color: var(--text-secondary);
  text-decoration: none;
  transition: all 0.2s;
  white-space: nowrap;
  overflow: hidden;

  .sidebar-collapsed & {
    justify-content: center;
    padding: 10px;
    gap: 0;
  }

  &:hover {
    background: rgba(0, 212, 255, 0.08);
    color: var(--text-primary);
  }

  &.active {
    background: rgba(0, 212, 255, 0.12);
    color: var(--accent);

    .nav-label {
      font-weight: 500;
    }

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 50%;
      transform: translateY(-50%);
      width: 3px;
      height: 20px;
      background: var(--accent);
      border-radius: 0 3px 3px 0;
    }
  }

  position: relative;
}

.nav-label {
  font-size: 13px;
  line-height: 1;
  transition: opacity 0.2s;

  .sidebar-collapsed & {
    opacity: 0;
    width: 0;
    overflow: hidden;
  }
}

.sidebar-footer {
  padding: 12px;
  border-top: 1px solid var(--border);
  overflow: hidden;

  .sidebar-collapsed & {
    padding: 8px;
  }
}

.realtime-speed {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.speed-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;

  .sidebar-collapsed & {
    justify-content: center;

    .speed-label,
    .speed-value {
      display: none;
    }
  }
}

.speed-label {
  color: var(--text-secondary);
  min-width: 36px;
}

.speed-value {
  color: var(--text-primary);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  margin-left: auto;
}

.main-content {
  flex: 1;
  overflow: hidden;
  background: var(--bg-primary);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
