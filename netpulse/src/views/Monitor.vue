<template>
  <div class="page-container monitor-page">
    <div class="speed-cards">
      <div class="speed-card download">
        <div class="speed-card-icon">
          <el-icon :size="28"><Bottom /></el-icon>
        </div>
        <div class="speed-card-info">
          <div class="speed-card-label">下载速度</div>
          <div class="speed-card-value">{{ formatSpeed(currentDownload) }}</div>
        </div>
        <div class="speed-card-glow download-glow"></div>
      </div>
      <div class="speed-card upload">
        <div class="speed-card-icon">
          <el-icon :size="28"><Top /></el-icon>
        </div>
        <div class="speed-card-info">
          <div class="speed-card-label">上传速度</div>
          <div class="speed-card-value">{{ formatSpeed(currentUpload) }}</div>
        </div>
        <div class="speed-card-glow upload-glow"></div>
      </div>
      <div class="speed-card today-dl">
        <div class="speed-card-icon small">
          <el-icon :size="20"><Download /></el-icon>
        </div>
        <div class="speed-card-info">
          <div class="speed-card-label">今日下载</div>
          <div class="speed-card-value small">{{ formatBytes(todayDownload) }}</div>
        </div>
      </div>
      <div class="speed-card today-ul">
        <div class="speed-card-icon small">
          <el-icon :size="20"><Upload /></el-icon>
        </div>
        <div class="speed-card-info">
          <div class="speed-card-label">今日上传</div>
          <div class="speed-card-value small">{{ formatBytes(todayUpload) }}</div>
        </div>
      </div>
    </div>

    <div class="chart-row">
      <div class="chart-card realtime-card">
        <div class="chart-header">
          <span class="chart-title">实时速度曲线</span>
          <span class="chart-subtitle">最近 60 秒</span>
        </div>
        <v-chart class="chart" :option="realtimeOption" autoresize />
      </div>
    </div>

    <div class="chart-row">
      <div class="chart-card weekly-card">
        <div class="chart-header">
          <span class="chart-title">近 7 天流量趋势</span>
        </div>
        <v-chart class="chart" :option="weeklyOption" autoresize />
      </div>
    </div>

    <div class="chart-row">
      <div class="chart-card history-card">
        <div class="chart-header">
          <span class="chart-title">历史速度曲线</span>
          <div class="range-selector">
            <button
              v-for="r in historyRanges"
              :key="r.value"
              class="range-btn"
              :class="{ active: historyRange === r.value }"
              @click="historyRange = r.value"
            >{{ r.label }}</button>
          </div>
        </div>
        <v-chart class="chart" :option="historyOption" autoresize />
      </div>
    </div>

    <div class="stats-section">
      <div class="stat-card">
        <div class="stat-icon"><el-icon :size="20"><Calendar /></el-icon></div>
        <div class="stat-info">
          <div class="stat-label">今日流量</div>
          <div class="stat-row">
            <span class="stat-dl">↓ {{ formatBytes(todayDownload) }}</span>
            <span class="stat-ul">↑ {{ formatBytes(todayUpload) }}</span>
          </div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon"><el-icon :size="20"><DataLine /></el-icon></div>
        <div class="stat-info">
          <div class="stat-label">本周流量</div>
          <div class="stat-row">
            <span class="stat-dl">↓ {{ formatBytes(weekDownload) }}</span>
            <span class="stat-ul">↑ {{ formatBytes(weekUpload) }}</span>
          </div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon"><el-icon :size="20"><Timer /></el-icon></div>
        <div class="stat-info">
          <div class="stat-label">本月流量</div>
          <div class="stat-row">
            <span class="stat-dl">↓ {{ formatBytes(monthDownload) }}</span>
            <span class="stat-ul">↑ {{ formatBytes(monthUpload) }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, shallowRef } from 'vue'
import { Bottom, Top, Download, Upload, Calendar, DataLine, Timer } from '@element-plus/icons-vue'
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import { LineChart, BarChart } from 'echarts/charts'
import { CanvasRenderer } from 'echarts/renderers'
import {
  TitleComponent,
  TooltipComponent,
  GridComponent,
  LegendComponent
} from 'echarts/components'
import { formatSpeed, formatBytes } from '@/utils/helpers'

use([
  LineChart,
  BarChart,
  CanvasRenderer,
  TitleComponent,
  TooltipComponent,
  GridComponent,
  LegendComponent
])

const currentDownload = ref(0)
const currentUpload = ref(0)

const MAX_REALTIME_POINTS = 60
const realtimeDownload = ref([])
const realtimeUpload = ref([])
const realtimeLabels = ref([])

const todayDownload = ref(0)
const todayUpload = ref(0)
const weekDownload = ref(0)
const weekUpload = ref(0)
const monthDownload = ref(0)
const monthUpload = ref(0)

const weeklyData = ref({ labels: [], download: [], upload: [] })

const historyRange = ref('24h')
const historyRanges = [
  { label: '24 小时', value: '24h' },
  { label: '7 天', value: '7d' },
  { label: '30 天', value: '30d' }
]

const historyData = ref({ labels: [], download: [], upload: [] })

let unsubscribeSpeed = null
let realtimeTimer = null

function getDateKey(date) {
  const d = date || new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function getTimeLabel(ts) {
  const d = new Date(ts)
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0')
}

function onSpeedUpdate(data) {
  currentDownload.value = data.downloadSpeed || 0
  currentUpload.value = data.uploadSpeed || 0
  const now = Date.now()
  realtimeDownload.value.push(data.downloadSpeed || 0)
  realtimeUpload.value.push(data.uploadSpeed || 0)
  realtimeLabels.value.push(getTimeLabel(now))
  if (realtimeDownload.value.length > MAX_REALTIME_POINTS) {
    realtimeDownload.value.shift()
    realtimeUpload.value.shift()
    realtimeLabels.value.shift()
  }
  todayDownload.value += (data.downloadSpeed || 0)
  todayUpload.value += (data.uploadSpeed || 0)
}

function initRealtimeChart() {
  const now = Date.now()
  for (let i = MAX_REALTIME_POINTS - 1; i >= 0; i--) {
    const ts = now - i * 1000
    realtimeLabels.value.push(getTimeLabel(ts))
    realtimeDownload.value.push(0)
    realtimeUpload.value.push(0)
  }
}

function buildAreaColor(r, g, b) {
  return {
    type: 'linear',
    x: 0, y: 0, x2: 0, y2: 1,
    colorStops: [
      { offset: 0, color: `rgba(${r},${g},${b},0.35)` },
      { offset: 1, color: `rgba(${r},${g},${b},0.02)` }
    ]
  }
}

const realtimeOption = computed(() => ({
  backgroundColor: 'transparent',
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(22,33,62,0.95)',
    borderColor: 'var(--border)',
    textStyle: { color: '#e0e0e0', fontSize: 12 },
    formatter(params) {
      let html = `<div style="margin-bottom:4px;color:#a0a0b0">${params[0]?.axisValue || ''}</div>`
      params.forEach(p => {
        html += `<div>${p.marker} ${p.seriesName}: ${formatSpeed(p.value)}</div>`
      })
      return html
    }
  },
  legend: {
    data: ['下载', '上传'],
    textStyle: { color: '#a0a0b0', fontSize: 12 },
    top: 0,
    right: 0
  },
  grid: { left: 55, right: 16, top: 30, bottom: 24 },
  xAxis: {
    type: 'category',
    data: realtimeLabels.value,
    axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
    axisLabel: {
      color: '#a0a0b0',
      fontSize: 10,
      interval: 9,
      formatter(val) {
        return val.substring(3)
      }
    },
    axisTick: { show: false }
  },
  yAxis: {
    type: 'value',
    name: '速度',
    nameTextStyle: { color: '#a0a0b0', fontSize: 11 },
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
    axisLabel: {
      color: '#a0a0b0',
      fontSize: 11,
      formatter(val) {
        return formatSpeed(val)
      }
    }
  },
  series: [
    {
      name: '下载',
      type: 'line',
      data: realtimeDownload.value,
      smooth: true,
      symbol: 'none',
      lineStyle: { width: 2, color: '#00d4ff' },
      areaStyle: { color: buildAreaColor(0, 212, 255) }
    },
    {
      name: '上传',
      type: 'line',
      data: realtimeUpload.value,
      smooth: true,
      symbol: 'none',
      lineStyle: { width: 2, color: '#e6a23c' },
      areaStyle: { color: buildAreaColor(230, 162, 60) }
    }
  ],
  animationDurationUpdate: 300,
  animationEasingUpdate: 'cubicOut'
}))

const weeklyOption = computed(() => ({
  backgroundColor: 'transparent',
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(22,33,62,0.95)',
    borderColor: 'var(--border)',
    textStyle: { color: '#e0e0e0', fontSize: 12 },
    formatter(params) {
      let html = `<div style="margin-bottom:4px;color:#a0a0b0">${params[0]?.axisValue || ''}</div>`
      params.forEach(p => {
        html += `<div>${p.marker} ${p.seriesName}: ${formatBytes(p.value)}</div>`
      })
      return html
    }
  },
  legend: {
    data: ['下载', '上传'],
    textStyle: { color: '#a0a0b0', fontSize: 12 },
    top: 0,
    right: 0
  },
  grid: { left: 60, right: 16, top: 30, bottom: 24 },
  xAxis: {
    type: 'category',
    data: weeklyData.value.labels,
    axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
    axisLabel: { color: '#a0a0b0', fontSize: 11 },
    axisTick: { show: false }
  },
  yAxis: {
    type: 'value',
    name: '流量',
    nameTextStyle: { color: '#a0a0b0', fontSize: 11 },
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
    axisLabel: {
      color: '#a0a0b0',
      fontSize: 11,
      formatter(val) {
        return formatBytes(val)
      }
    }
  },
  series: [
    {
      name: '下载',
      type: 'bar',
      data: weeklyData.value.download,
      barWidth: 12,
      itemStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: '#00d4ff' },
            { offset: 1, color: 'rgba(0,212,255,0.3)' }
          ]
        },
        borderRadius: [4, 4, 0, 0]
      }
    },
    {
      name: '上传',
      type: 'bar',
      data: weeklyData.value.upload,
      barWidth: 12,
      itemStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: '#e6a23c' },
            { offset: 1, color: 'rgba(230,162,60,0.3)' }
          ]
        },
        borderRadius: [4, 4, 0, 0]
      }
    }
  ]
}))

const historyOption = computed(() => ({
  backgroundColor: 'transparent',
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(22,33,62,0.95)',
    borderColor: 'var(--border)',
    textStyle: { color: '#e0e0e0', fontSize: 12 },
    formatter(params) {
      let html = `<div style="margin-bottom:4px;color:#a0a0b0">${params[0]?.axisValue || ''}</div>`
      params.forEach(p => {
        html += `<div>${p.marker} ${p.seriesName}: ${formatSpeed(p.value)}</div>`
      })
      return html
    }
  },
  legend: {
    data: ['下载', '上传'],
    textStyle: { color: '#a0a0b0', fontSize: 12 },
    top: 0,
    right: 0
  },
  grid: { left: 55, right: 16, top: 30, bottom: 24 },
  xAxis: {
    type: 'category',
    data: historyData.value.labels,
    axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
    axisLabel: { color: '#a0a0b0', fontSize: 10, rotate: 0 },
    axisTick: { show: false }
  },
  yAxis: {
    type: 'value',
    name: '速度',
    nameTextStyle: { color: '#a0a0b0', fontSize: 11 },
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
    axisLabel: {
      color: '#a0a0b0',
      fontSize: 11,
      formatter(val) {
        return formatSpeed(val)
      }
    }
  },
  series: [
    {
      name: '下载',
      type: 'line',
      data: historyData.value.download,
      smooth: true,
      symbol: 'none',
      lineStyle: { width: 2, color: '#00d4ff' },
      areaStyle: { color: buildAreaColor(0, 212, 255) }
    },
    {
      name: '上传',
      type: 'line',
      data: historyData.value.upload,
      smooth: true,
      symbol: 'none',
      lineStyle: { width: 2, color: '#e6a23c' },
      areaStyle: { color: buildAreaColor(230, 162, 60) }
    }
  ]
}))

async function loadTrafficStats() {
  try {
    const stats = await window.electronAPI.getStoreValue('trafficStats')
    if (!stats || typeof stats !== 'object') return
    const today = getDateKey()
    todayDownload.value = stats[today]?.download || 0
    todayUpload.value = stats[today]?.upload || 0

    const now = new Date()
    const dayOfWeek = now.getDay() || 7
    let wDl = 0, wUl = 0
    for (let i = 0; i < dayOfWeek; i++) {
      const d = new Date(now)
      d.setDate(d.getDate() - i)
      const key = getDateKey(d)
      wDl += stats[key]?.download || 0
      wUl += stats[key]?.upload || 0
    }
    weekDownload.value = wDl
    weekUpload.value = wUl

    const month = now.getMonth()
    let mDl = 0, mUl = 0
    for (let i = 0; i < 31; i++) {
      const d = new Date(now)
      d.setDate(d.getDate() - i)
      if (d.getMonth() !== month && i > 0) break
      const key = getDateKey(d)
      mDl += stats[key]?.download || 0
      mUl += stats[key]?.upload || 0
    }
    monthDownload.value = mDl
    monthUpload.value = mUl

    const labels = []
    const dlArr = []
    const ulArr = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(d.getDate() - i)
      const key = getDateKey(d)
      const m = d.getMonth() + 1
      const day = d.getDate()
      labels.push(`${m}/${day}`)
      dlArr.push(stats[key]?.download || 0)
      ulArr.push(stats[key]?.upload || 0)
    }
    weeklyData.value = { labels, download: dlArr, upload: ulArr }
  } catch (e) { /* ignore */ }
}

async function loadHistoryData() {
  try {
    const stats = await window.electronAPI.getStoreValue('trafficStats')
    if (!stats || typeof stats !== 'object') {
      historyData.value = { labels: [], download: [], upload: [] }
      return
    }
    const now = new Date()
    let count = 0
    if (historyRange.value === '24h') count = 1
    else if (historyRange.value === '7d') count = 7
    else count = 30

    const labels = []
    const dlArr = []
    const ulArr = []
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(d.getDate() - i)
      const key = getDateKey(d)
      const m = d.getMonth() + 1
      const day = d.getDate()
      labels.push(count <= 1 ? `${m}/${day}` : `${m}/${day}`)
      dlArr.push(stats[key]?.download || 0)
      ulArr.push(stats[key]?.upload || 0)
    }
    historyData.value = { labels, download: dlArr, upload: ulArr }
  } catch (e) { /* ignore */ }
}

async function loadMonthlyTraffic() {
  try {
    const data = await window.electronAPI.getStoreValue('monthlyTraffic')
    if (data && typeof data === 'object') {
      const now = new Date()
      const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
      if (data[key]) {
        monthDownload.value = data[key].download || 0
        monthUpload.value = data[key].upload || 0
      }
    }
  } catch (e) { /* ignore */ }
}

onMounted(async () => {
  initRealtimeChart()

  if (window.electronAPI?.onNetworkSpeedUpdate) {
    unsubscribeSpeed = window.electronAPI.onNetworkSpeedUpdate(onSpeedUpdate)
  }

  await Promise.all([loadTrafficStats(), loadMonthlyTraffic()])
  await loadHistoryData()

  realtimeTimer = setInterval(() => {
    loadTrafficStats()
  }, 30000)
})

onUnmounted(() => {
  if (unsubscribeSpeed) {
    unsubscribeSpeed()
    unsubscribeSpeed = null
  }
  if (realtimeTimer) {
    clearInterval(realtimeTimer)
    realtimeTimer = null
  }
})
</script>

<style lang="scss" scoped>
.monitor-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.speed-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.speed-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  position: relative;
  overflow: hidden;
  transition: all 0.3s;

  &:hover {
    background: var(--bg-card-hover);
    transform: translateY(-2px);
    box-shadow: var(--shadow);
  }
}

.speed-card-glow {
  position: absolute;
  top: -20px;
  right: -20px;
  width: 80px;
  height: 80px;
  border-radius: 50%;
  filter: blur(30px);
  opacity: 0.4;
  pointer-events: none;
}

.download-glow {
  background: #00d4ff;
}

.upload-glow {
  background: #e6a23c;
}

.speed-card-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  .download & {
    background: rgba(0, 212, 255, 0.12);
    color: #00d4ff;
  }

  .upload & {
    background: rgba(230, 162, 60, 0.12);
    color: #e6a23c;
  }

  .today-dl & {
    background: rgba(0, 212, 255, 0.08);
    color: #00d4ff;
    width: 40px;
    height: 40px;
    border-radius: 10px;
  }

  .today-ul & {
    background: rgba(230, 162, 60, 0.08);
    color: #e6a23c;
    width: 40px;
    height: 40px;
    border-radius: 10px;
  }

  &.small {
    width: 40px;
    height: 40px;
    border-radius: 10px;
  }
}

.speed-card-info {
  flex: 1;
  min-width: 0;
}

.speed-card-label {
  font-size: 12px;
  color: var(--text-secondary);
  margin-bottom: 4px;
}

.speed-card-value {
  font-size: 24px;
  font-weight: 700;
  background: var(--gradient-primary);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;

  &.small {
    font-size: 18px;
  }
}

.chart-row {
  flex-shrink: 0;
}

.chart-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
}

.chart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.chart-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.chart-subtitle {
  font-size: 12px;
  color: var(--text-secondary);
  margin-left: 8px;
}

.chart {
  width: 100%;
  height: 220px;
}

.realtime-card .chart {
  height: 200px;
}

.range-selector {
  display: flex;
  gap: 4px;
}

.range-btn {
  padding: 4px 14px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    border-color: var(--accent);
    color: var(--accent);
  }

  &.active {
    background: rgba(0, 212, 255, 0.12);
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 500;
  }
}

.stats-section {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.stat-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 18px 20px;
  display: flex;
  align-items: center;
  gap: 14px;
  transition: all 0.3s;

  &:hover {
    background: var(--bg-card-hover);
    transform: translateY(-2px);
    box-shadow: var(--shadow);
  }
}

.stat-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: rgba(0, 212, 255, 0.1);
  color: var(--accent);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-info {
  flex: 1;
  min-width: 0;
}

.stat-label {
  font-size: 12px;
  color: var(--text-secondary);
  margin-bottom: 6px;
}

.stat-row {
  display: flex;
  gap: 16px;
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.stat-dl {
  color: #00d4ff;
}

.stat-ul {
  color: #e6a23c;
}
</style>
