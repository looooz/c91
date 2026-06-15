import { defineStore } from 'pinia'
import { ref, computed, watch, onMounted } from 'vue'

export const useAppStore = defineStore('app', () => {
  const isDark = ref(true)
  const currentDownloadSpeed = ref(0)
  const currentUploadSpeed = ref(0)
  const isTesting = ref(false)
  const testPhase = ref('')
  const testProgress = ref(0)
  const speedHistory = ref({ download: [], upload: [] })
  const pendingQuickTest = ref(false)
  const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true)

  const downloadSpeedFormatted = computed(() => formatSpeed(currentDownloadSpeed.value))
  const uploadSpeedFormatted = computed(() => formatSpeed(currentUploadSpeed.value))
  const effectiveChartTheme = computed(() => {
    try {
      const root = document.documentElement
      return root.classList.contains('dark') ? 'dark' : undefined
    } catch (e) { return 'dark' }
  })

  function formatSpeed(bytesPerSec) {
    if (!bytesPerSec || bytesPerSec < 0) return '0 B/s'
    if (bytesPerSec < 1024) return bytesPerSec.toFixed(0) + ' B/s'
    if (bytesPerSec < 1024 * 1024) return (bytesPerSec / 1024).toFixed(1) + ' KB/s'
    return (bytesPerSec / 1024 / 1024).toFixed(2) + ' MB/s'
  }

  function formatSpeedMbps(bytesPerSec) {
    if (!bytesPerSec || bytesPerSec < 0) return '0'
    return (bytesPerSec * 8 / 1024 / 1024).toFixed(2)
  }

  function updateSpeed(data) {
    currentDownloadSpeed.value = data.downloadSpeed || 0
    currentUploadSpeed.value = data.uploadSpeed || 0
    speedHistory.value.download.push({ time: Date.now(), value: data.downloadSpeed || 0 })
    speedHistory.value.upload.push({ time: Date.now(), value: data.uploadSpeed || 0 })
    if (speedHistory.value.download.length > 3600) {
      speedHistory.value.download = speedHistory.value.download.slice(-3600)
      speedHistory.value.upload = speedHistory.value.upload.slice(-3600)
    }
  }

  function toggleTheme() {
    isDark.value = !isDark.value
    if (isDark.value) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }

  function triggerQuickTest() {
    pendingQuickTest.value = true
  }

  function consumeQuickTest() {
    const v = pendingQuickTest.value
    pendingQuickTest.value = false
    return v
  }

  function initOnlineListeners() {
    if (typeof window === 'undefined') return
    window.addEventListener('online', () => { isOnline.value = true })
    window.addEventListener('offline', () => { isOnline.value = false })
  }

  return {
    isDark, currentDownloadSpeed, currentUploadSpeed, isTesting, testPhase,
    testProgress, speedHistory, downloadSpeedFormatted, uploadSpeedFormatted,
    pendingQuickTest, isOnline, effectiveChartTheme,
    formatSpeed, formatSpeedMbps, updateSpeed, toggleTheme,
    triggerQuickTest, consumeQuickTest, initOnlineListeners
  }
})

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref({
    testDuration: 10,
    threads: 4,
    autoTestInterval: 0,
    testFileSize: 5,
    theme: 'dark',
    floatingWindow: true,
    floatingOpacity: 0.8,
    floatingAlwaysOnTop: true,
    speedAlertEnabled: false,
    speedAlertThreshold: 10,
    latencyAlertEnabled: false,
    latencyAlertThreshold: 100,
    disconnectAlertEnabled: true,
    monthlyTrafficLimit: 0,
    dailyTrafficAlertEnabled: false,
    dailyTrafficThreshold: 5,
    testCompleteNotify: true,
    autoStart: false,
    chartTheme: 'dark'
  })

  const isLoading = ref(false)
  const isSaving = ref(false)
  let systemMediaQuery = null
  let systemThemeHandler = null

  function applyTheme() {
    const root = document.documentElement
    const theme = settings.value.theme

    if (systemMediaQuery && systemThemeHandler) {
      systemMediaQuery.removeEventListener('change', systemThemeHandler)
      systemThemeHandler = null
    }

    if (theme === 'dark') {
      root.classList.add('dark')
    } else if (theme === 'light') {
      root.classList.remove('dark')
    } else if (theme === 'system') {
      if (window.matchMedia) {
        systemMediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
        const update = () => {
          if (systemMediaQuery.matches) {
            root.classList.add('dark')
          } else {
            root.classList.remove('dark')
          }
        }
        systemThemeHandler = update
        update()
        systemMediaQuery.addEventListener('change', update)
      } else {
        root.classList.add('dark')
      }
    }
  }

  async function loadSettings() {
    if (isLoading.value || isSaving.value) return
    isLoading.value = true
    try {
      const saved = await window.electronAPI?.getStoreValue?.('settings')
      if (saved && typeof saved === 'object') {
        Object.assign(settings.value, saved)
      }
    } catch (e) { /* ignore */ } finally {
      isLoading.value = false
    }
    applyTheme()
  }

  async function saveSettings() {
    if (isLoading.value || isSaving.value) return
    isSaving.value = true
    try {
      const payload = JSON.parse(JSON.stringify(settings.value))
      await window.electronAPI?.setStoreValue?.('settings', payload)
    } catch (e) { /* ignore */ } finally {
      setTimeout(() => { isSaving.value = false }, 100)
    }
  }

  watch(() => settings.value.theme, () => {
    if (!isLoading.value) applyTheme()
  })

  return { settings, loadSettings, saveSettings, applyTheme, isLoading, isSaving }
})
