<template>
  <div class="page-container wifi-page">
    <div class="section-title">
      <el-icon :size="20" class="icon"><Connection /></el-icon>
      WiFi 信号检测
      <el-button class="refresh-btn" :icon="Refresh" size="small" @click="loadData" :loading="loading">刷新</el-button>
    </div>

    <div class="dashboard-row">
      <div class="gauge-card">
        <div class="card-title">当前信号强度</div>
        <div class="gauge-wrapper">
          <v-chart class="gauge-chart" :option="gaugeOption" autoresize />
        </div>
        <div class="gauge-info">
          <span class="gauge-db" :style="{ color: currentSignalInfo.color }">{{ currentSignal }} dBm</span>
          <span class="signal-badge" :style="{ background: currentSignalInfo.color + '22', color: currentSignalInfo.color }">{{ currentSignalInfo.text }}</span>
        </div>
      </div>

      <div class="score-card">
        <div class="card-title">WiFi 质量评分</div>
        <div class="score-ring-wrapper">
          <v-chart class="score-ring-chart" :option="scoreRingOption" autoresize />
          <div class="score-center">
            <div class="score-value" :style="{ color: scoreColor }">{{ wifiScore }}</div>
            <div class="score-label">总分</div>
          </div>
        </div>
        <div class="score-breakdown">
          <div class="breakdown-item">
            <span class="breakdown-label">信号强度</span>
            <div class="breakdown-bar-track">
              <div class="breakdown-bar-fill" :style="{ width: signalScore + '%', background: '#00d4ff' }"></div>
            </div>
            <span class="breakdown-val">{{ signalScore }}</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">干扰程度</span>
            <div class="breakdown-bar-track">
              <div class="breakdown-bar-fill" :style="{ width: interferenceScore + '%', background: '#67c23a' }"></div>
            </div>
            <span class="breakdown-val">{{ interferenceScore }}</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">信道拥堵</span>
            <div class="breakdown-bar-track">
              <div class="breakdown-bar-fill" :style="{ width: channelScore + '%', background: '#e6a23c' }"></div>
            </div>
            <span class="breakdown-val">{{ channelScore }}</span>
          </div>
        </div>
        <div class="recommend-row" v-if="bestChannel">
          <el-icon :size="14" color="#67c23a"><CircleCheck /></el-icon>
          <span>推荐最佳信道: <strong>Ch.{{ bestChannel }}</strong></span>
        </div>
      </div>
    </div>

    <div class="interference-section">
      <div class="section-title sub">
        <el-icon :size="18" class="icon"><Warning /></el-icon>
        WiFi 干扰检测
      </div>
      <div class="interference-grid">
        <div class="interference-item" v-for="item in interferenceList" :key="item.label">
          <div class="interference-icon" :style="{ color: item.color }">
            <el-icon :size="18"><component :is="item.icon" /></el-icon>
          </div>
          <div class="interference-info">
            <div class="interference-label">{{ item.label }}</div>
            <div class="interference-value" :style="{ color: item.color }">{{ item.value }}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="history-section">
      <div class="section-title sub">
        <el-icon :size="18" class="icon"><DataLine /></el-icon>
        信号强度历史
        <span class="history-hint">每 5 秒更新</span>
      </div>
      <div class="history-chart-card">
        <v-chart class="history-chart" :option="historyOption" autoresize />
      </div>
    </div>

    <div class="scan-section">
      <div class="section-title sub">
        <el-icon :size="18" class="icon"><Search /></el-icon>
        WiFi 扫描结果
        <span class="network-count">共 {{ sortedNetworks.length }} 个网络</span>
      </div>
      <div class="scan-table-card">
        <el-table :data="sortedNetworks" stripe style="width: 100%" :default-sort="{ prop: 'signal', order: 'ascending' }">
          <el-table-column prop="ssid" label="SSID" min-width="140">
            <template #default="{ row }">
              <div class="ssid-cell">
                <el-icon :size="14" :style="{ color: getSignalLevel(row.signal).color }"><Connection /></el-icon>
                <span class="ssid-name">{{ row.ssid }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="signal" label="信号强度" width="180" sortable>
            <template #default="{ row }">
              <div class="signal-cell">
                <div class="signal-bar-track">
                  <div class="signal-bar-fill" :style="{ width: signalToPercent(row.signal) + '%', background: getSignalLevel(row.signal).color }"></div>
                </div>
                <span class="signal-db" :style="{ color: getSignalLevel(row.signal).color }">{{ row.signal }} dBm</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="channel" label="信道" width="90" align="center" sortable>
            <template #default="{ row }">
              <span class="channel-badge">{{ row.channel }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="frequency" label="频率" width="120" align="center">
            <template #default="{ row }">
              <span class="mono">{{ row.frequency }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="security" label="加密方式" width="150">
            <template #default="{ row }">
              <span class="security-badge" :class="securityClass(row.security)">{{ row.security }}</span>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { Connection, Refresh, Warning, DataLine, Search, CircleCheck } from '@element-plus/icons-vue'
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import { GaugeChart, LineChart } from 'echarts/charts'
import { CanvasRenderer } from 'echarts/renderers'
import {
  TitleComponent,
  TooltipComponent,
  GridComponent
} from 'echarts/components'
import { getSignalLevel } from '@/utils/helpers'

use([
  GaugeChart,
  LineChart,
  CanvasRenderer,
  TitleComponent,
  TooltipComponent,
  GridComponent
])

const loading = ref(false)
const currentSignal = ref(-45)
const networks = ref([])
const historyLabels = ref([])
const historyValues = ref([])

const MAX_HISTORY_POINTS = 60

const SIMULATED_NETWORKS = [
  { ssid: 'ChinaNet-A8F2', signal: -35, channel: 1, frequency: '2.412 GHz', security: 'WPA2-PSK' },
  { ssid: 'TP-LINK_5G_Home', signal: -42, channel: 36, frequency: '5.180 GHz', security: 'WPA3-SAE' },
  { ssid: 'HUAWEI-B2E6', signal: -51, channel: 6, frequency: '2.437 GHz', security: 'WPA2-PSK' },
  { ssid: 'Mi-Router-5G', signal: -55, channel: 149, frequency: '5.745 GHz', security: 'WPA2/WPA3' },
  { ssid: 'CMCC-FREE', signal: -58, channel: 11, frequency: '2.462 GHz', security: 'WPA2-PSK' },
  { ssid: 'Tenda_3F90', signal: -63, channel: 44, frequency: '5.220 GHz', security: 'WPA2-PSK' },
  { ssid: 'Direct-BQ-HP', signal: -67, channel: 3, frequency: '2.422 GHz', security: 'WPA2-PSK' },
  { ssid: 'Xiaomi_D4A8_5G', signal: -72, channel: 157, frequency: '5.785 GHz', security: 'WPA3-SAE' },
  { ssid: 'Guest-WiFi', signal: -75, channel: 9, frequency: '2.452 GHz', security: 'OPEN' },
  { ssid: 'ASUS_5G_Office', signal: -78, channel: 52, frequency: '5.260 GHz', security: 'WPA2-Enterprise' },
  { ssid: 'Ruijie_Edu', signal: -81, channel: 13, frequency: '2.472 GHz', security: 'WPA2-Enterprise' },
  { ssid: 'H3C-Staff', signal: -85, channel: 60, frequency: '5.300 GHz', security: 'WPA2-PSK' }
]

const currentSignalInfo = computed(() => getSignalLevel(currentSignal.value))

const sortedNetworks = computed(() => {
  return [...networks.value].sort((a, b) => b.signal - a.signal)
})

function signalToPercent(dbm) {
  const min = -90
  const max = -30
  const pct = ((dbm - min) / (max - min)) * 100
  return Math.max(0, Math.min(100, pct))
}

function securityClass(security) {
  if (security === 'OPEN') return 'open'
  if (security.startsWith('WPA3')) return 'wpa3'
  if (security.startsWith('WPA2')) return 'wpa2'
  return 'wpa'
}

const signalScore = computed(() => {
  const dbm = currentSignal.value
  if (dbm >= -30) return 40
  if (dbm >= -50) return 35
  if (dbm >= -60) return 28
  if (dbm >= -70) return 18
  if (dbm >= -80) return 10
  return 5
})

const interferenceScore = computed(() => {
  const nearby = networks.value.filter(n => n.signal > -70).length
  if (nearby <= 2) return 30
  if (nearby <= 4) return 24
  if (nearby <= 6) return 18
  if (nearby <= 8) return 12
  return 6
})

const channelScore = computed(() => {
  const channelCounts = {}
  networks.value.forEach(n => {
    channelCounts[n.channel] = (channelCounts[n.channel] || 0) + 1
  })
  const maxOverlap = Math.max(...Object.values(channelCounts), 1)
  if (maxOverlap <= 1) return 30
  if (maxOverlap <= 2) return 24
  if (maxOverlap <= 3) return 16
  return 8
})

const wifiScore = computed(() => signalScore.value + interferenceScore.value + channelScore.value)

const scoreColor = computed(() => {
  const s = wifiScore.value
  if (s >= 80) return '#67c23a'
  if (s >= 60) return '#00d4ff'
  if (s >= 40) return '#e6a23c'
  return '#f56c6c'
})

const bestChannel = computed(() => {
  const channelCounts = {}
  networks.value.forEach(n => {
    channelCounts[n.channel] = (channelCounts[n.channel] || 0) + 1
  })
  const candidates = [1, 6, 11, 36, 40, 44, 48, 149, 153, 157, 161]
  let best = null
  let bestCount = Infinity
  for (const ch of candidates) {
    const count = channelCounts[ch] || 0
    if (count < bestCount) {
      bestCount = count
      best = ch
    }
  }
  return best
})

const interferenceList = computed(() => {
  const nearby = networks.value.filter(n => n.signal > -70).length
  const sameChannel = networks.value.filter(n => {
    const current = networks.value.find(net => net.signal === currentSignal.value)
    return current && n.channel === current.channel && n.signal !== currentSignal.value
  }).length
  const overlap24 = networks.value.filter(n => n.frequency.startsWith('2.4')).length
  const overlap5 = networks.value.filter(n => n.frequency.startsWith('5')).length

  return [
    {
      label: '邻近网络数',
      value: nearby + ' 个',
      color: nearby <= 3 ? '#67c23a' : nearby <= 6 ? '#e6a23c' : '#f56c6c',
      icon: 'Connection'
    },
    {
      label: '同信道干扰',
      value: sameChannel + ' 个',
      color: sameChannel === 0 ? '#67c23a' : sameChannel <= 2 ? '#e6a23c' : '#f56c6c',
      icon: 'Warning'
    },
    {
      label: '2.4 GHz 网络数',
      value: overlap24 + ' 个',
      color: overlap24 <= 3 ? '#67c23a' : overlap24 <= 6 ? '#e6a23c' : '#f56c6c',
      icon: 'Histogram'
    },
    {
      label: '5 GHz 网络数',
      value: overlap5 + ' 个',
      color: overlap5 <= 3 ? '#67c23a' : overlap5 <= 6 ? '#e6a23c' : '#f56c6c',
      icon: 'Histogram'
    }
  ]
})

const gaugeOption = computed(() => ({
  series: [
    {
      type: 'gauge',
      startAngle: 220,
      endAngle: -40,
      min: -100,
      max: 0,
      splitNumber: 5,
      radius: '90%',
      center: ['50%', '55%'],
      axisLine: {
        lineStyle: {
          width: 16,
          color: [
            [0.3, '#f56c6c'],
            [0.5, '#e6a23c'],
            [0.7, '#95d475'],
            [1, '#67c23a']
          ]
        }
      },
      pointer: {
        itemStyle: { color: 'auto' },
        length: '55%',
        width: 5
      },
      axisTick: {
        distance: -16,
        length: 5,
        lineStyle: { color: '#fff', width: 1, opacity: 0.3 }
      },
      splitLine: {
        distance: -16,
        length: 12,
        lineStyle: { color: '#fff', width: 2, opacity: 0.4 }
      },
      axisLabel: {
        color: 'rgba(255,255,255,0.5)',
        distance: 22,
        fontSize: 11,
        formatter: (val) => val + ''
      },
      detail: { show: false },
      data: [{ value: currentSignal.value }],
      animationDurationUpdate: 500,
      animationEasingUpdate: 'cubicOut'
    }
  ]
}))

const scoreRingOption = computed(() => ({
  series: [
    {
      type: 'gauge',
      startAngle: 90,
      endAngle: -270,
      min: 0,
      max: 100,
      radius: '85%',
      center: ['50%', '50%'],
      pointer: { show: false },
      progress: {
        show: true,
        overlap: false,
        roundCap: true,
        clip: false,
        itemStyle: {
          color: scoreColor.value
        }
      },
      axisLine: {
        lineStyle: {
          width: 12,
          color: [[1, 'rgba(255,255,255,0.06)']]
        }
      },
      splitLine: { show: false },
      axisTick: { show: false },
      axisLabel: { show: false },
      detail: { show: false },
      data: [{ value: wifiScore.value }]
    }
  ]
}))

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

const historyOption = computed(() => ({
  backgroundColor: 'transparent',
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(22,33,62,0.95)',
    borderColor: 'var(--border)',
    textStyle: { color: '#e0e0e0', fontSize: 12 },
    formatter(params) {
      const p = params[0]
      if (!p) return ''
      const info = getSignalLevel(p.value)
      return `<div style="margin-bottom:4px;color:#a0a0b0">${p.axisValue}</div>
              <div>${p.marker} ${p.value} dBm <span style="color:${info.color}">${info.text}</span></div>`
    }
  },
  grid: { left: 50, right: 16, top: 20, bottom: 24 },
  xAxis: {
    type: 'category',
    data: historyLabels.value,
    axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
    axisLabel: {
      color: '#a0a0b0',
      fontSize: 10,
      interval: 9,
      formatter(val) { return val.substring(3) }
    },
    axisTick: { show: false }
  },
  yAxis: {
    type: 'value',
    min: -100,
    max: 0,
    name: 'dBm',
    nameTextStyle: { color: '#a0a0b0', fontSize: 11 },
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
    axisLabel: { color: '#a0a0b0', fontSize: 11 }
  },
  series: [
    {
      type: 'line',
      data: historyValues.value,
      smooth: true,
      symbol: 'none',
      lineStyle: { width: 2, color: '#00d4ff' },
      areaStyle: { color: buildAreaColor(0, 212, 255) },
      markLine: {
        silent: true,
        lineStyle: { type: 'dashed', width: 1 },
        label: { fontSize: 10, color: '#a0a0b0' },
        data: [
          { yAxis: -50, lineStyle: { color: '#67c23a' }, label: { formatter: '极好', position: 'insideEndTop' } },
          { yAxis: -70, lineStyle: { color: '#e6a23c' }, label: { formatter: '一般', position: 'insideEndTop' } }
        ]
      }
    }
  ],
  animationDurationUpdate: 300,
  animationEasingUpdate: 'cubicOut'
}))

function getTimeLabel(ts) {
  const d = new Date(ts)
  return String(d.getHours()).padStart(2, '0') + ':' +
    String(d.getMinutes()).padStart(2, '0') + ':' +
    String(d.getSeconds()).padStart(2, '0')
}

function initHistory() {
  const now = Date.now()
  for (let i = MAX_HISTORY_POINTS - 1; i >= 0; i--) {
    const ts = now - i * 5000
    historyLabels.value.push(getTimeLabel(ts))
    historyValues.value.push(-50 + Math.random() * 10)
  }
}

function simulateSignalFluctuation() {
  const delta = (Math.random() - 0.5) * 6
  currentSignal.value = Math.round(Math.max(-90, Math.min(-20, currentSignal.value + delta)))
}

let historyTimer = null

async function loadData() {
  loading.value = true
  try {
    const results = await Promise.allSettled([
      window.electronAPI?.getWifiConnections(),
      window.electronAPI?.getWifiNetworks()
    ])
    const wifiConns = results[0].status === 'fulfilled' ? results[0].value || [] : []
    const wifiIfaces = results[1].status === 'fulfilled' ? results[1].value || [] : []

    if (wifiConns.length > 0 && wifiConns[0].signal_level !== undefined) {
      currentSignal.value = wifiConns[0].signal_level
    }

    if (wifiIfaces.length > 0 && Array.isArray(wifiIfaces)) {
      networks.value = wifiIfaces.map(n => ({
        ssid: n.ssid || '未知网络',
        signal: n.signal_level || -80,
        channel: n.channel || '-',
        frequency: n.frequency ? (n.frequency + ' GHz') : '-',
        security: n.security || '未知'
      }))
    }

    if (networks.value.length === 0) {
      networks.value = SIMULATED_NETWORKS.map(n => ({ ...n }))
    }
  } catch (e) {
    networks.value = SIMULATED_NETWORKS.map(n => ({ ...n }))
  }
  loading.value = false
}

function onHistoryTick() {
  simulateSignalFluctuation()
  const now = Date.now()
  historyLabels.value.push(getTimeLabel(now))
  historyValues.value.push(currentSignal.value)
  if (historyLabels.value.length > MAX_HISTORY_POINTS) {
    historyLabels.value.shift()
    historyValues.value.shift()
  }
}

onMounted(() => {
  loadData()
  initHistory()
  historyTimer = setInterval(onHistoryTick, 5000)
})

onUnmounted(() => {
  if (historyTimer) {
    clearInterval(historyTimer)
    historyTimer = null
  }
})
</script>

<style lang="scss" scoped>
.wifi-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  gap: 8px;

  .icon {
    color: var(--accent);
  }

  &.sub {
    font-size: 15px;
    margin-bottom: 12px;
  }
}

.refresh-btn {
  margin-left: auto;
  border-color: var(--border);
  background: transparent;
  color: var(--text-secondary);

  &:hover {
    border-color: var(--accent);
    color: var(--accent);
  }
}

.dashboard-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.gauge-card,
.score-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px;
  transition: all 0.3s;

  &:hover {
    background: var(--bg-card-hover);
    box-shadow: var(--shadow);
  }
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 12px;
}

.gauge-wrapper {
  width: 100%;
  height: 200px;
}

.gauge-chart {
  width: 100%;
  height: 100%;
}

.gauge-info {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: -8px;
}

.gauge-db {
  font-size: 22px;
  font-weight: 700;
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
}

.signal-badge {
  font-size: 11px;
  padding: 2px 10px;
  border-radius: 10px;
  font-weight: 600;
}

.score-ring-wrapper {
  position: relative;
  width: 100%;
  height: 160px;
}

.score-ring-chart {
  width: 100%;
  height: 100%;
}

.score-center {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  pointer-events: none;
}

.score-value {
  font-size: 36px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.score-label {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 4px;
}

.score-breakdown {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 16px;
}

.breakdown-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}

.breakdown-label {
  color: var(--text-secondary);
  min-width: 64px;
  flex-shrink: 0;
}

.breakdown-bar-track {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.06);
  overflow: hidden;
}

.breakdown-bar-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.6s ease;
}

.breakdown-val {
  color: var(--text-primary);
  font-weight: 600;
  min-width: 24px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.recommend-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 14px;
  font-size: 13px;
  color: var(--text-secondary);
  padding: 8px 12px;
  background: rgba(103, 194, 58, 0.08);
  border-radius: 8px;
  border: 1px solid rgba(103, 194, 58, 0.15);

  strong {
    color: #67c23a;
    font-size: 15px;
  }
}

.interference-section {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px;
}

.interference-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.interference-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 8px;
  border: 1px solid var(--border);
}

.interference-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.05);
  flex-shrink: 0;
}

.interference-info {
  flex: 1;
  min-width: 0;
}

.interference-label {
  font-size: 12px;
  color: var(--text-secondary);
}

.interference-value {
  font-size: 16px;
  font-weight: 700;
  margin-top: 2px;
  font-variant-numeric: tabular-nums;
}

.history-section {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px;
}

.history-hint {
  font-size: 11px;
  color: var(--text-secondary);
  margin-left: 8px;
  font-weight: 400;
}

.history-chart-card {
  height: 200px;
}

.history-chart {
  width: 100%;
  height: 100%;
}

.scan-section {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px;
}

.network-count {
  font-size: 12px;
  color: var(--text-secondary);
  margin-left: auto;
  font-weight: 400;
}

.scan-table-card {
  border-radius: 8px;
  overflow: hidden;
}

.ssid-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ssid-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.signal-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.signal-bar-track {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.06);
  overflow: hidden;
}

.signal-bar-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.4s ease;
}

.signal-db {
  font-size: 12px;
  font-weight: 600;
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
  min-width: 52px;
  text-align: right;
}

.channel-badge {
  font-size: 13px;
  font-weight: 600;
  color: var(--accent);
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
}

.mono {
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
  font-size: 12px;
  letter-spacing: 0.3px;
}

.security-badge {
  font-size: 12px;
  padding: 2px 10px;
  border-radius: 10px;
  font-weight: 600;

  &.wpa3 {
    background: rgba(103, 194, 58, 0.12);
    color: #67c23a;
  }

  &.wpa2 {
    background: rgba(0, 212, 255, 0.12);
    color: #00d4ff;
  }

  &.wpa {
    background: rgba(230, 162, 60, 0.12);
    color: #e6a23c;
  }

  &.open {
    background: rgba(245, 108, 108, 0.12);
    color: #f56c6c;
  }
}
</style>
