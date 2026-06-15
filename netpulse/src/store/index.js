import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useAppStore = defineStore('app', () => {
  const isDark = ref(true)
  const currentDownloadSpeed = ref(0)
  const currentUploadSpeed = ref(0)
  const isTesting = ref(false)
  const testPhase = ref('')
  const testProgress = ref(0)
  const speedHistory = ref({ download: [], upload: [] })

  const downloadSpeedFormatted = computed(() => formatSpeed(currentDownloadSpeed.value))
  const uploadSpeedFormatted = computed(() => formatSpeed(currentUploadSpeed.value))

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

  return {
    isDark, currentDownloadSpeed, currentUploadSpeed, isTesting, testPhase,
    testProgress, speedHistory, downloadSpeedFormatted, uploadSpeedFormatted,
    formatSpeed, formatSpeedMbps, updateSpeed, toggleTheme
  }
})

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref({
    testDuration: 10,
    threads: 4,
    autoTestInterval: 0,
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

  async function loadSettings() {
    try {
      const saved = await window.electronAPI.getStoreValue('settings')
      if (saved) Object.assign(settings.value, saved)
    } catch (e) { /* ignore */ }
  }

  async function saveSettings() {
    try {
      await window.electronAPI.setStoreValue('settings', settings.value)
    } catch (e) { /* ignore */ }
  }

  return { settings, loadSettings, saveSettings }
})
