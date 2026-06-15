<template>
  <div class="floating-window" :class="{ 'is-light': !isDarkMode, 'is-drag': isDragging }" @click="handleClick" @contextmenu.prevent="handleContextMenu">
    <div class="fw-header" ref="dragHandle">
      <div class="fw-logo">
        <span class="logo-dot" :class="{ pulse: appStore.isTesting }"></span>
        <span class="logo-text">NetPulse</span>
      </div>
      <div class="fw-actions" @click.stop>
        <el-tooltip content="快速测速" placement="bottom" :show-after="400">
          <el-icon
            class="fw-btn quick-test"
            :class="{ active: appStore.isTesting }"
            :size="14"
            @click="handleQuickTest"
          >
            <component :is="appStore.isTesting ? VideoPause : Odometer" />
          </el-icon>
        </el-tooltip>
        <el-tooltip content="主窗口" placement="bottom" :show-after="400">
          <el-icon class="fw-btn" :size="14" @click="openMainWindow">
            <Monitor />
          </el-icon>
        </el-tooltip>
        <el-tooltip content="隐藏悬浮窗" placement="bottom" :show-after="400">
          <el-icon class="fw-btn close" :size="14" @click="hideWindow">
            <Close />
          </el-icon>
        </el-tooltip>
      </div>
    </div>

    <div class="fw-speed">
      <div class="speed-item download">
        <div class="speed-label">
          <el-icon :size="11"><Bottom /></el-icon>
          <span>下载</span>
        </div>
        <div class="speed-value" :class="{ idle: !hasDownloadSpeed }">
          <span class="value-num">{{ downloadSpeedDisplay }}</span>
          <span class="value-unit">{{ downloadSpeedUnit }}</span>
        </div>
      </div>
      <div class="speed-item upload">
        <div class="speed-label">
          <el-icon :size="11"><Top /></el-icon>
          <span>上传</span>
        </div>
        <div class="speed-value" :class="{ idle: !hasUploadSpeed }">
          <span class="value-num">{{ uploadSpeedDisplay }}</span>
          <span class="value-unit">{{ uploadSpeedUnit }}</span>
        </div>
      </div>
    </div>

    <div class="fw-chart" :class="{ empty: !hasSpeedData }">
      <div v-if="hasSpeedData" ref="chartRef" class="mini-chart"></div>
      <div v-else class="chart-empty">
        <el-icon :size="16" class="empty-icon"><Connection /></el-icon>
        <span>实时监控中</span>
      </div>
    </div>

    <div class="fw-footer">
      <div class="stat">
        <el-icon :size="10" class="stat-icon"><DataBoard /></el-icon>
        <span class="stat-label">今日</span>
        <span class="stat-value">{{ todayTrafficStr }}</span>
      </div>
      <div class="network-state" :class="{ online: isOnlineMode }">
        <span class="state-dot"></span>
        <span class="state-text">{{ isOnlineMode ? '在线' : '离线' }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch, onBeforeUnmount } from 'vue'
import * as echarts from 'echarts'
import {
  Odometer, Monitor, Close, Bottom, Top,
  Connection, VideoPause, DataBoard
} from '@element-plus/icons-vue'
import { formatBytes } from '@/utils/helpers'
import { useAppStore, useSettingsStore } from '@/store'

const appStore = useAppStore()
const settingsStore = useSettingsStore()

const downloadSpeed = ref(0)
const uploadSpeed = ref(0)
const todayTraffic = ref(0)
const speedHistory = ref([])
const chartRef = ref(null)
const isDragging = ref(false)
const isDarkMode = ref(true)

let chartInstance = null
let speedListenerCleanup = null
let themeObserver = null
let onlineListenerOn = null
let onlineListenerOff = null

function formatSpeedValue(bytesPerSec) {
  if (!bytesPerSec || bytesPerSec < 0) return { value: '0.0', unit: 'KB/s' }
  if (bytesPerSec < 1024) return { value: bytesPerSec.toFixed(0), unit: 'B/s' }
  if (bytesPerSec < 1024 * 1024) return { value: (bytesPerSec / 1024).toFixed(1), unit: 'KB/s' }
  return { value: (bytesPerSec / 1024 / 1024).toFixed(2), unit: 'MB/s' }
}

const downloadSpeedDisplay = computed(() => formatSpeedValue(downloadSpeed.value).value)
const downloadSpeedUnit = computed(() => formatSpeedValue(downloadSpeed.value).unit)
const uploadSpeedDisplay = computed(() => formatSpeedValue(uploadSpeed.value).value)
const uploadSpeedUnit = computed(() => formatSpeedValue(uploadSpeed.value).unit)
const todayTrafficStr = computed(() => formatBytes(todayTraffic.value))
const hasDownloadSpeed = computed(() => (downloadSpeed.value || 0) > 1)
const hasUploadSpeed = computed(() => (uploadSpeed.value || 0) > 1)
const hasSpeedData = computed(() => speedHistory.value.some(s => (s.download || 0) > 1 || (s.upload || 0) > 1))
const isOnlineMode = computed(() => appStore.isOnline)

function detectTheme() {
  try {
    isDarkMode.value = document.documentElement.classList.contains('dark')
  } catch (e) { isDarkMode.value = true }
}

function getThemeColors() {
  if (isDarkMode.value) {
    return {
      line: '#00d4ff',
      line2: '#e6a23c',
      fillStart: 'rgba(0, 212, 255, 0.4)',
      fillEnd: 'rgba(0, 212, 255, 0.02)',
      text: 'rgba(255, 255, 255, 0.45)'
    }
  }
  return {
    line: '#0099cc',
    line2: '#e6a23c',
    fillStart: 'rgba(0, 153, 204, 0.25)',
    fillEnd: 'rgba(0, 153, 204, 0.02)',
    text: 'rgba(60, 60, 60, 0.45)'
  }
}

function onSpeedUpdate(data) {
  const dl = data.downloadSpeed || 0
  const ul = data.uploadSpeed || 0
  downloadSpeed.value = dl
  uploadSpeed.value = ul

  const now = Date.now()
  speedHistory.value.push({ time: now, download: dl, upload: ul })
  if (speedHistory.value.length > 60) {
    speedHistory.value = speedHistory.value.slice(-60)
  }

  todayTraffic.value += dl + ul
  updateChart()
}

function updateChart() {
  if (!chartInstance || !hasSpeedData.value) return
  const data = speedHistory.value
  const c = getThemeColors()
  const maxVal = Math.max(
    ...data.map(d => Math.max(d.download || 0, d.upload || 0)),
    1024
  )
  chartInstance.setOption({
    series: [
      {
        name: '下载',
        data: data.map(d => d.download || 0),
        lineStyle: { width: 1.5, color: c.line },
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: c.fillStart },
              { offset: 1, color: c.fillEnd }
            ]
          }
        }
      },
      {
        name: '上传',
        data: data.map(d => d.upload || 0),
        lineStyle: { width: 1.2, color: c.line2 }
      }
    ],
    yAxis: { max: maxVal * 1.2 }
  })
}

function initChart() {
  if (!chartRef.value) return
  try {
    if (chartInstance) {
      chartInstance.dispose()
      chartInstance = null
    }
    chartInstance = echarts.init(chartRef.value, isDarkMode.value ? 'dark' : undefined)
    const c = getThemeColors()
    chartInstance.setOption({
      grid: { left: 2, right: 2, top: 4, bottom: 2 },
      xAxis: { type: 'category', show: false, data: [] },
      yAxis: { type: 'value', show: false, min: 0 },
      legend: { show: false },
      tooltip: {
        show: false
      },
      series: [
        {
          name: '下载',
          type: 'line',
          data: [],
          smooth: true,
          symbol: 'none',
          lineStyle: { width: 1.5, color: c.line },
          areaStyle: {
            color: {
              type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: c.fillStart },
                { offset: 1, color: c.fillEnd }
              ]
            }
          },
          animation: false
        },
        {
          name: '上传',
          type: 'line',
          data: [],
          smooth: true,
          symbol: 'none',
          lineStyle: { width: 1.2, color: c.line2 },
          animation: false
        }
      ]
    })
  } catch (e) { /* ignore */ }
}

function openMainWindow() {
  window.electronAPI?.focusMainWindow?.()
}

function hideWindow() {
  try {
    if (window.electronAPI?.toggleFloatingWindow) {
      window.electronAPI.toggleFloatingWindow()
    } else if (window.electronAPI?.setStoreValue) {
      window.electronAPI.setStoreValue('settings.floatingWindow', false)
    }
  } catch (e) { /* ignore */ }
}

function handleQuickTest() {
  if (appStore.isTesting) return
  window.electronAPI?.triggerQuickTest?.()
}

function handleClick(e) {
  if (e.target.closest('.fw-actions')) return
  openMainWindow()
}

function handleContextMenu() {
  window.electronAPI?.showFloatingContextMenu?.().catch(() => {})
}

let resizeObserver = null
let originalBodyBackground = null

onMounted(async () => {
  appStore.initOnlineListeners()
  detectTheme()

  originalBodyBackground = document.body.style.background
  document.body.style.background = 'transparent'
  document.documentElement.style.background = 'transparent'

  try {
    await settingsStore.loadSettings()
  } catch (e) { /* ignore */ }

  await nextTick()
  initChart()

  if (window.electronAPI?.onNetworkSpeedUpdate) {
    speedListenerCleanup = window.electronAPI.onNetworkSpeedUpdate(onSpeedUpdate)
  }

  try {
    const saved = await window.electronAPI?.getStoreValue?.('trafficStats')
    if (saved) {
      const today = new Date().toISOString().split('T')[0]
      if (saved[today]) {
        todayTraffic.value = (saved[today].download || 0) + (saved[today].upload || 0)
      } else if (saved.today) {
        todayTraffic.value = saved.today || 0
      }
    }
  } catch (e) { /* ignore */ }

  try {
    const themeObserverTarget = document.documentElement
    themeObserver = new MutationObserver(() => {
      const wasDark = isDarkMode.value
      detectTheme()
      if (wasDark !== isDarkMode.value) {
        initChart()
        updateChart()
      }
    })
    themeObserver.observe(themeObserverTarget, { attributes: true, attributeFilter: ['class'] })
  } catch (e) { /* ignore */ }

  resizeObserver = new ResizeObserver(() => {
    chartInstance?.resize()
  })
  if (chartRef.value) resizeObserver.observe(chartRef.value)
})

onBeforeUnmount(() => {
  if (originalBodyBackground !== null) {
    document.body.style.background = originalBodyBackground
  }
  document.documentElement.style.background = ''
  originalBodyBackground = null
  if (speedListenerCleanup) { try { speedListenerCleanup() } catch (e) {} }
  speedListenerCleanup = null
  if (resizeObserver) { try { resizeObserver.disconnect() } catch (e) {} }
  resizeObserver = null
  if (themeObserver) { try { themeObserver.disconnect() } catch (e) {} }
  themeObserver = null
  if (onlineListenerOn && window) window.removeEventListener('online', onlineListenerOn)
  if (onlineListenerOff && window) window.removeEventListener('offline', onlineListenerOff)
  onlineListenerOn = null
  onlineListenerOff = null
  if (chartInstance) {
    try { chartInstance.dispose() } catch (e) {}
    chartInstance = null
  }
})
</script>

<style lang="scss" scoped>
.floating-window {
  width: 260px;
  height: 160px;
  background: var(--fw-bg, rgba(15, 15, 35, 0.72));
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid var(--fw-border, rgba(0, 212, 255, 0.18));
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  padding: 10px 12px;
  gap: 6px;
  cursor: default;
  user-select: none;
  box-shadow: var(--fw-shadow, 0 8px 32px rgba(0, 0, 0, 0.35));
  -webkit-app-region: drag;
  transition: border-color 0.25s, box-shadow 0.25s, background 0.25s;

  &:hover {
    border-color: var(--fw-border-hover, rgba(0, 212, 255, 0.35));
    box-shadow: var(--fw-shadow-hover, 0 8px 40px rgba(0, 212, 255, 0.15));
  }

  &.is-drag {
    transition: none;
    cursor: grabbing;
  }

  &.is-light {
    --fw-bg: rgba(255, 255, 255, 0.82);
    --fw-border: rgba(0, 153, 204, 0.15);
    --fw-border-hover: rgba(0, 153, 204, 0.3);
    --fw-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
    --fw-shadow-hover: 0 8px 40px rgba(0, 153, 204, 0.15);
    --fw-text: #303133;
    --fw-text-secondary: #606266;
    --fw-text-muted: rgba(60, 60, 60, 0.45);
    --fw-footer-border: rgba(0, 0, 0, 0.06);
    --fw-btn-color: rgba(80, 80, 80, 0.55);
    --fw-btn-hover-bg: rgba(0, 153, 204, 0.08);
    --fw-empty-bg: rgba(0, 0, 0, 0.025);
  }

  &:not(.is-light) {
    --fw-text: rgba(255, 255, 255, 0.9);
    --fw-text-secondary: rgba(255, 255, 255, 0.65);
    --fw-text-muted: rgba(255, 255, 255, 0.4);
    --fw-footer-border: rgba(255, 255, 255, 0.06);
    --fw-btn-color: rgba(255, 255, 255, 0.5);
    --fw-btn-hover-bg: rgba(0, 212, 255, 0.1);
    --fw-empty-bg: rgba(255, 255, 255, 0.025);
  }
}

.fw-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 22px;
  flex-shrink: 0;
}

.fw-logo {
  display: flex;
  align-items: center;
  gap: 6px;

  .logo-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: linear-gradient(135deg, #00d4ff, #7b2ff7);
    box-shadow: 0 0 8px rgba(0, 212, 255, 0.6);
    flex-shrink: 0;

    &.pulse {
      animation: logo-pulse 1.2s ease-in-out infinite;
    }
  }

  .logo-text {
    font-size: 11px;
    font-weight: 600;
    color: var(--fw-text);
    letter-spacing: 0.5px;
  }
}

@keyframes logo-pulse {
  0%, 100% {
    transform: scale(1);
    box-shadow: 0 0 8px rgba(0, 212, 255, 0.6);
  }
  50% {
    transform: scale(1.25);
    box-shadow: 0 0 14px rgba(0, 212, 255, 0.9);
  }
}

.fw-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  -webkit-app-region: no-drag;

  .fw-btn {
    width: 20px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 4px;
    color: var(--fw-btn-color);
    cursor: pointer;
    transition: all 0.2s;

    &:hover {
      color: #00d4ff;
      background: var(--fw-btn-hover-bg);
    }

    &.active {
      color: #f56c6c;
      background: rgba(245, 108, 108, 0.1);
    }

    &.close:hover {
      color: #f56c6c;
      background: rgba(245, 108, 108, 0.12);
    }
  }
}

.floating-window.is-light .fw-actions .fw-btn:hover {
  color: #0099cc;
}

.fw-speed {
  display: flex;
  gap: 12px;
  flex-shrink: 0;
  margin-top: 2px;
}

.speed-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;

  &.download .value-num { color: var(--fw-text-download, #00d4ff); }
  &.upload .value-num { color: var(--fw-text-upload, #e6a23c); }
}

.floating-window.is-light .speed-item.download .value-num { color: #0099cc; }

.speed-label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  color: var(--fw-text-muted);

  .el-icon {
    font-size: 10px;
  }
}

.speed-value {
  display: flex;
  align-items: baseline;
  gap: 3px;
  line-height: 1;
  transition: opacity 0.3s;

  &.idle {
    opacity: 0.55;
  }

  .value-num {
    font-size: 20px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.5px;
  }

  .value-unit {
    font-size: 10px;
    color: var(--fw-text-muted);
    font-weight: 500;
  }
}

.fw-chart {
  flex: 1;
  min-height: 0;
  flex-shrink: 0;
  height: 46px;
  border-radius: 6px;
  background: var(--fw-empty-bg);
  overflow: hidden;
  position: relative;

  &.empty {
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .chart-empty {
    display: flex;
    align-items: center;
    gap: 5px;
    color: var(--fw-text-muted);
    font-size: 10px;

    .empty-icon {
      animation: breathe 2.4s ease-in-out infinite;
    }
  }
}

@keyframes breathe {
  0%, 100% { opacity: 0.4; transform: scale(1); }
  50% { opacity: 0.85; transform: scale(1.1); }
}

.mini-chart {
  width: 100%;
  height: 100%;
}

.fw-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  height: 20px;
  padding-top: 2px;
  border-top: 1px solid var(--fw-footer-border);
}

.stat {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--fw-text-secondary);

  .stat-icon {
    color: var(--fw-text-muted);
    flex-shrink: 0;
  }

  .stat-label {
    font-size: 10px;
    color: var(--fw-text-muted);
  }

  .stat-value {
    font-size: 10px;
    color: var(--fw-text-secondary);
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
}

.network-state {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  color: var(--fw-text-muted);

  .state-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #f56c6c;
    box-shadow: 0 0 6px rgba(245, 108, 108, 0.5);
    flex-shrink: 0;
  }

  &.online {
    color: rgba(103, 194, 58, 0.92);

    .state-dot {
      background: #67c23a;
      box-shadow: 0 0 6px rgba(103, 194, 58, 0.55);
    }
  }
}
</style>
