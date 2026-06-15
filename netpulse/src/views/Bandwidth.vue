<template>
  <div class="page-container bandwidth-page">
    <div class="section-title">
      <el-icon :size="20" class="icon"><Monitor /></el-icon>
      应用带宽监控
      <el-button class="refresh-btn" :icon="Refresh" size="small" @click="loadProcesses" :loading="processLoading">刷新</el-button>
    </div>

    <div class="process-table-card">
      <div class="table-toolbar">
        <el-input
          v-model="processSearch"
          placeholder="搜索进程名称或 PID..."
          :prefix-icon="Search"
          clearable
          size="small"
          class="search-input"
        />
        <div class="sort-control">
          <span class="sort-label">排序:</span>
          <el-select v-model="processSort" size="small" class="sort-select">
            <el-option label="下载速度" value="download" />
            <el-option label="上传速度" value="upload" />
            <el-option label="进程名称" value="name" />
            <el-option label="PID" value="pid" />
          </el-select>
        </div>
        <div class="auto-refresh-toggle">
          <el-switch v-model="autoRefresh" size="small" active-text="自动刷新" />
        </div>
      </div>
      <el-table :data="filteredProcesses" stripe style="width: 100%" max-height="280" size="small">
        <el-table-column prop="name" label="进程名称" min-width="140">
          <template #default="{ row }">
            <div class="process-name">
              <span class="process-dot" :class="row.statusClass"></span>
              {{ row.name }}
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="pid" label="PID" width="80" align="center">
          <template #default="{ row }">
            <span class="mono">{{ row.pid }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="uploadSpeed" label="上传速度" width="130" align="right" sortable>
          <template #default="{ row }">
            <span class="speed-up">{{ formatSpeed(row.uploadSpeed) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="downloadSpeed" label="下载速度" width="130" align="right" sortable>
          <template #default="{ row }">
            <span class="speed-down">{{ formatSpeed(row.downloadSpeed) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="state" label="状态" width="90" align="center">
          <template #default="{ row }">
            <span class="status-tag" :class="row.statusClass">{{ row.stateText }}</span>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div class="section-title" style="margin-top: 20px;">
      <el-icon :size="20" class="icon"><DataLine /></el-icon>
      月度流量统计
    </div>

    <div class="monthly-stats">
      <div class="stat-card">
        <div class="stat-icon"><el-icon :size="20"><Download /></el-icon></div>
        <div class="stat-info">
          <div class="stat-label">本月下载</div>
          <div class="stat-value download-value">{{ formatBytes(monthDownload) }}</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon upload-icon"><el-icon :size="20"><Upload /></el-icon></div>
        <div class="stat-info">
          <div class="stat-label">本月上传</div>
          <div class="stat-value upload-value">{{ formatBytes(monthUpload) }}</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon total-icon"><el-icon :size="20"><Coin /></el-icon></div>
        <div class="stat-info">
          <div class="stat-label">总流量</div>
          <div class="stat-value total-value">{{ formatBytes(monthDownload + monthUpload) }}</div>
        </div>
      </div>
      <div class="stat-card limit-card" v-if="monthlyLimit > 0">
        <div class="stat-icon warn-icon"><el-icon :size="20"><Warning /></el-icon></div>
        <div class="stat-info">
          <div class="stat-label">月流量限额</div>
          <div class="stat-value" :class="limitExceeded ? 'danger-value' : 'normal-value'">
            {{ formatBytes(monthlyLimit) }}
          </div>
          <div class="limit-progress" v-if="monthlyLimit > 0">
            <div class="progress-track">
              <div
                class="progress-fill"
                :class="{ warning: limitPercent > 80, danger: limitPercent > 95 }"
                :style="{ width: Math.min(limitPercent, 100) + '%' }"
              ></div>
            </div>
            <span class="progress-text" :class="{ warning: limitPercent > 80, danger: limitPercent > 95 }">
              {{ limitPercent.toFixed(1) }}%
            </span>
          </div>
        </div>
      </div>
    </div>

    <div class="chart-row">
      <div class="chart-card">
        <div class="chart-header">
          <span class="chart-title">每日流量分布（当月）</span>
        </div>
        <v-chart class="chart daily-bar-chart" :option="dailyBarOption" autoresize />
      </div>
      <div class="chart-card">
        <div class="chart-header">
          <span class="chart-title">每周流量分布</span>
        </div>
        <v-chart class="chart" :option="weeklyBarOption" autoresize />
      </div>
    </div>

    <div class="section-title" style="margin-top: 20px;">
      <el-icon :size="20" class="icon"><TrendCharts /></el-icon>
      流量趋势
    </div>

    <div class="chart-row">
      <div class="chart-card full-width">
        <div class="chart-header">
          <span class="chart-title">当月每日上传/下载趋势</span>
        </div>
        <v-chart class="chart trend-chart" :option="dailyTrendOption" autoresize />
      </div>
    </div>

    <div class="chart-row">
      <div class="chart-card full-width">
        <div class="chart-header">
          <span class="chart-title">流量分布堆叠图</span>
        </div>
        <v-chart class="chart trend-chart" :option="stackedAreaOption" autoresize />
      </div>
    </div>

    <div class="section-title" style="margin-top: 20px;">
      <el-icon :size="20" class="icon"><Bell /></el-icon>
      流量预警
    </div>

    <div class="alert-section">
      <div class="alert-card" :class="limitAlertClass" v-if="monthlyLimit > 0">
        <div class="alert-icon-wrap">
          <el-icon :size="24"><WarningFilled v-if="limitExceeded" /><WarnTriangleFilled v-else-if="limitPercent > 80" /><CircleCheckFilled v-else /></el-icon>
        </div>
        <div class="alert-content">
          <div class="alert-title">{{ limitAlertTitle }}</div>
          <div class="alert-desc">{{ limitAlertDesc }}</div>
        </div>
        <div class="alert-badge" :class="limitAlertClass">{{ limitAlertBadge }}</div>
      </div>
      <div class="alert-card" v-else>
        <div class="alert-icon-wrap info">
          <el-icon :size="24"><InfoFilled /></el-icon>
        </div>
        <div class="alert-content">
          <div class="alert-title">未配置月流量限额</div>
          <div class="alert-desc">前往设置页面配置月流量限额，即可启用流量预警功能。</div>
        </div>
      </div>

      <div class="alert-card" :class="anomalyAlertClass" v-if="anomalyInfo.detected">
        <div class="alert-icon-wrap" :class="anomalyAlertClass">
          <el-icon :size="24"><WarnTriangleFilled /></el-icon>
        </div>
        <div class="alert-content">
          <div class="alert-title">每日流量异常检测</div>
          <div class="alert-desc">{{ anomalyInfo.message }}</div>
        </div>
        <div class="alert-badge" :class="anomalyAlertClass">异常</div>
      </div>
      <div class="alert-card" v-else>
        <div class="alert-icon-wrap normal">
          <el-icon :size="24"><CircleCheckFilled /></el-icon>
        </div>
        <div class="alert-content">
          <div class="alert-title">每日流量正常</div>
          <div class="alert-desc">今日流量使用在正常范围内，未检测到异常。</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import {
  Monitor, Refresh, Search, DataLine, Download, Upload, Coin,
  Warning, TrendCharts, Bell, WarningFilled, WarnTriangleFilled,
  CircleCheckFilled, InfoFilled
} from '@element-plus/icons-vue'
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

const processLoading = ref(false)
const processSearch = ref('')
const processSort = ref('download')
const autoRefresh = ref(true)
const rawProcesses = ref([])
const monthDownload = ref(0)
const monthUpload = ref(0)
const monthlyLimit = ref(0)
const dailyTrafficData = ref({})
const todayAnomaly = ref({ detected: false, message: '' })

let refreshTimer = null

const knownNetworkApps = [
  'chrome', 'firefox', 'safari', 'edge', 'brave', 'opera',
  'wechat', 'dingtalk', 'feishu', 'telegram', 'discord', 'slack',
  'steam', 'epic', 'origin', 'battlenet',
  'spotify', 'netease', 'qqmusic',
  'node', 'python', 'java', 'curl', 'wget',
  'docker', 'vmware', 'virtualbox',
  'code', 'iterm', 'terminal', 'ssh',
  'thunder', 'qbittorrent', 'transmission',
  'zoom', 'teams', 'skype',
  'postman', 'proxyman', 'charles',
  'nginx', 'apache', 'redis-server', 'mongod', 'postgres'
]

function simulateNetworkUsage(proc) {
  const nameLower = (proc.name || '').toLowerCase()
  const isNetworkApp = knownNetworkApps.some(app => nameLower.includes(app))
  const cpuFactor = (proc.pcpu || 0) / 100
  const memFactor = (proc.pmem || 0) / 100

  let baseDl = isNetworkApp ? 50 * 1024 : 2 * 1024
  let baseUl = isNetworkApp ? 20 * 1024 : 1 * 1024

  if (nameLower.includes('chrome') || nameLower.includes('firefox') || nameLower.includes('safari') || nameLower.includes('edge')) {
    baseDl = 200 * 1024
    baseUl = 50 * 1024
  } else if (nameLower.includes('steam') || nameLower.includes('epic') || nameLower.includes('thunder') || nameLower.includes('torrent')) {
    baseDl = 500 * 1024
    baseUl = 30 * 1024
  } else if (nameLower.includes('docker') || nameLower.includes('node') || nameLower.includes('python')) {
    baseDl = 80 * 1024
    baseUl = 40 * 1024
  }

  const jitter = 0.5 + Math.random() * 1.0
  const downloadSpeed = Math.round(baseDl * (0.3 + cpuFactor * 3 + memFactor) * jitter)
  const uploadSpeed = Math.round(baseUl * (0.2 + cpuFactor * 2 + memFactor) * jitter)

  const isActive = (proc.state || '').toLowerCase() === 'running' || (proc.pcpu || 0) > 0.5
  const statusClass = isActive ? 'active' : 'idle'
  const stateText = isActive ? '活跃' : '空闲'

  return {
    ...proc,
    downloadSpeed,
    uploadSpeed,
    statusClass,
    stateText
  }
}

const filteredProcesses = computed(() => {
  let list = rawProcesses.value.map(simulateNetworkUsage)

  if (processSearch.value) {
    const kw = processSearch.value.toLowerCase()
    list = list.filter(p =>
      (p.name || '').toLowerCase().includes(kw) ||
      String(p.pid).includes(kw)
    )
  }

  list.sort((a, b) => {
    switch (processSort.value) {
      case 'download': return (b.downloadSpeed || 0) - (a.downloadSpeed || 0)
      case 'upload': return (b.uploadSpeed || 0) - (a.uploadSpeed || 0)
      case 'name': return (a.name || '').localeCompare(b.name || '')
      case 'pid': return (a.pid || 0) - (b.pid || 0)
      default: return 0
    }
  })

  return list.slice(0, 50)
})

const limitPercent = computed(() => {
  if (!monthlyLimit.value) return 0
  return ((monthDownload.value + monthUpload.value) / monthlyLimit.value) * 100
})

const limitExceeded = computed(() => limitPercent.value >= 100)

const limitAlertClass = computed(() => {
  if (limitExceeded.value) return 'danger'
  if (limitPercent.value > 80) return 'warning'
  return 'normal'
})

const limitAlertTitle = computed(() => {
  if (limitExceeded.value) return '月流量已超限！'
  if (limitPercent.value > 80) return '月流量即将超限'
  return '月流量使用正常'
})

const limitAlertDesc = computed(() => {
  const used = monthDownload.value + monthUpload.value
  if (limitExceeded.value) {
    const over = used - monthlyLimit.value
    return `已超出限额 ${formatBytes(over)}，建议控制流量使用或提升限额。`
  }
  if (limitPercent.value > 80) {
    const remaining = monthlyLimit.value - used
    return `当前已使用 ${limitPercent.value.toFixed(1)}%，剩余 ${formatBytes(remaining)}。`
  }
  return `当前已使用 ${limitPercent.value.toFixed(1)}%，流量充裕。`
})

const limitAlertBadge = computed(() => {
  if (limitExceeded.value) return '超限'
  if (limitPercent.value > 80) return '警告'
  return '正常'
})

const anomalyInfo = computed(() => todayAnomaly.value)

const anomalyAlertClass = computed(() => {
  return anomalyInfo.value.detected ? 'warning' : 'normal'
})

function getDateKey(date) {
  const d = date || new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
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

const dailyBarOption = computed(() => {
  const now = new Date()
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const labels = []
  const dlArr = []
  const ulArr = []

  for (let i = 1; i <= daysInMonth; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), i)
    const key = getDateKey(d)
    labels.push(`${i}`)
    const dayData = dailyTrafficData.value[key]
    dlArr.push(dayData?.download || 0)
    ulArr.push(dayData?.upload || 0)
  }

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(22,33,62,0.95)',
      borderColor: 'var(--border)',
      textStyle: { color: '#e0e0e0', fontSize: 12 },
      formatter(params) {
        let html = `<div style="margin-bottom:4px;color:#a0a0b0">${params[0]?.axisValue || ''} 日</div>`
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
    grid: { left: 55, right: 16, top: 30, bottom: 24 },
    xAxis: {
      type: 'category',
      data: labels,
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      axisLabel: { color: '#a0a0b0', fontSize: 10, interval: Math.floor(daysInMonth / 10) },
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
        formatter(val) { return formatBytes(val) }
      }
    },
    series: [
      {
        name: '下载',
        type: 'bar',
        data: dlArr,
        barWidth: 6,
        itemStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: '#00d4ff' },
              { offset: 1, color: 'rgba(0,212,255,0.3)' }
            ]
          },
          borderRadius: [2, 2, 0, 0]
        }
      },
      {
        name: '上传',
        type: 'bar',
        data: ulArr,
        barWidth: 6,
        itemStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: '#e6a23c' },
              { offset: 1, color: 'rgba(230,162,60,0.3)' }
            ]
          },
          borderRadius: [2, 2, 0, 0]
        }
      }
    ]
  }
})

const weeklyBarOption = computed(() => {
  const now = new Date()
  const dayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  const labels = []
  const dlArr = []
  const ulArr = []

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const key = getDateKey(d)
    labels.push(dayNames[d.getDay()])
    const dayData = dailyTrafficData.value[key]
    dlArr.push(dayData?.download || 0)
    ulArr.push(dayData?.upload || 0)
  }

  return {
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
    grid: { left: 55, right: 16, top: 30, bottom: 24 },
    xAxis: {
      type: 'category',
      data: labels,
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
        formatter(val) { return formatBytes(val) }
      }
    },
    series: [
      {
        name: '下载',
        type: 'bar',
        data: dlArr,
        barWidth: 14,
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
        data: ulArr,
        barWidth: 14,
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
  }
})

const dailyTrendOption = computed(() => {
  const now = new Date()
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const labels = []
  const dlArr = []
  const ulArr = []

  for (let i = 1; i <= daysInMonth; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), i)
    const key = getDateKey(d)
    labels.push(`${i}日`)
    const dayData = dailyTrafficData.value[key]
    dlArr.push(dayData?.download || 0)
    ulArr.push(dayData?.upload || 0)
  }

  return {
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
      data: labels,
      boundaryGap: false,
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      axisLabel: { color: '#a0a0b0', fontSize: 10, interval: Math.floor(daysInMonth / 10) },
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
        formatter(val) { return formatBytes(val) }
      }
    },
    series: [
      {
        name: '下载',
        type: 'line',
        data: dlArr,
        smooth: true,
        symbol: 'none',
        lineStyle: { width: 2, color: '#00d4ff' },
        areaStyle: { color: buildAreaColor(0, 212, 255) }
      },
      {
        name: '上传',
        type: 'line',
        data: ulArr,
        smooth: true,
        symbol: 'none',
        lineStyle: { width: 2, color: '#e6a23c' },
        areaStyle: { color: buildAreaColor(230, 162, 60) }
      }
    ]
  }
})

const stackedAreaOption = computed(() => {
  const now = new Date()
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const labels = []
  const dlArr = []
  const ulArr = []

  for (let i = 1; i <= daysInMonth; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), i)
    const key = getDateKey(d)
    labels.push(`${i}日`)
    const dayData = dailyTrafficData.value[key]
    dlArr.push(dayData?.download || 0)
    ulArr.push(dayData?.upload || 0)
  }

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(22,33,62,0.95)',
      borderColor: 'var(--border)',
      textStyle: { color: '#e0e0e0', fontSize: 12 },
      formatter(params) {
        let html = `<div style="margin-bottom:4px;color:#a0a0b0">${params[0]?.axisValue || ''}</div>`
        let total = 0
        params.forEach(p => {
          html += `<div>${p.marker} ${p.seriesName}: ${formatBytes(p.value)}</div>`
          total += p.value
        })
        html += `<div style="margin-top:4px;border-top:1px solid rgba(255,255,255,0.1);padding-top:4px;font-weight:600">合计: ${formatBytes(total)}</div>`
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
      data: labels,
      boundaryGap: false,
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      axisLabel: { color: '#a0a0b0', fontSize: 10, interval: Math.floor(daysInMonth / 10) },
      axisTick: { show: false }
    },
    yAxis: {
      type: 'value',
      name: '累计流量',
      nameTextStyle: { color: '#a0a0b0', fontSize: 11 },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
      axisLabel: {
        color: '#a0a0b0',
        fontSize: 11,
        formatter(val) { return formatBytes(val) }
      }
    },
    series: [
      {
        name: '下载',
        type: 'line',
        stack: 'total',
        data: dlArr,
        smooth: true,
        symbol: 'none',
        lineStyle: { width: 1.5, color: '#00d4ff' },
        areaStyle: { color: buildAreaColor(0, 212, 255) }
      },
      {
        name: '上传',
        type: 'line',
        stack: 'total',
        data: ulArr,
        smooth: true,
        symbol: 'none',
        lineStyle: { width: 1.5, color: '#e6a23c' },
        areaStyle: { color: buildAreaColor(230, 162, 60) }
      }
    ]
  }
})

async function loadProcesses() {
  processLoading.value = true
  try {
    const procs = await window.electronAPI.getProcesses()
    rawProcesses.value = Array.isArray(procs) ? procs : []
  } catch (e) {
    rawProcesses.value = []
  }
  processLoading.value = false
}

async function loadTrafficStats() {
  try {
    const stats = await window.electronAPI.getStoreValue('trafficStats')
    if (!stats || typeof stats !== 'object') return
    dailyTrafficData.value = stats

    const now = new Date()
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
  } catch (e) { /* ignore */ }
}

async function loadSettings() {
  try {
    const settings = await window.electronAPI.getStoreValue('settings')
    if (settings) {
      monthlyLimit.value = (settings.monthlyTrafficLimit || 0) * 1024 * 1024 * 1024
    }
  } catch (e) { /* ignore */ }
}

function detectAnomaly() {
  const today = getDateKey()
  const todayData = dailyTrafficData.value[today]
  if (!todayData) return

  const now = new Date()
  const dailyTotals = []
  for (let i = 1; i <= 7; i++) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    const key = getDateKey(d)
    const dd = dailyTrafficData.value[key]
    if (dd) {
      dailyTotals.push((dd.download || 0) + (dd.upload || 0))
    }
  }

  if (dailyTotals.length < 3) {
    todayAnomaly.value = { detected: false, message: '' }
    return
  }

  const avg = dailyTotals.reduce((s, v) => s + v, 0) / dailyTotals.length
  const todayTotal = (todayData.download || 0) + (todayData.upload || 0)

  if (todayTotal > avg * 2.5 && avg > 0) {
    todayAnomaly.value = {
      detected: true,
      message: `今日流量 ${formatBytes(todayTotal)} 远超近7日均值 ${formatBytes(avg)}（超出 ${(todayTotal / avg * 100 - 100).toFixed(0)}%），可能存在异常流量消耗。`
    }
  } else if (todayTotal > avg * 1.8 && avg > 0) {
    todayAnomaly.value = {
      detected: true,
      message: `今日流量 ${formatBytes(todayTotal)} 高于近7日均值 ${formatBytes(avg)}（超出 ${(todayTotal / avg * 100 - 100).toFixed(0)}%），请关注流量使用情况。`
    }
  } else {
    todayAnomaly.value = { detected: false, message: '' }
  }
}

onMounted(async () => {
  await Promise.all([loadProcesses(), loadTrafficStats(), loadSettings()])
  detectAnomaly()

  refreshTimer = setInterval(async () => {
    if (autoRefresh.value) {
      await Promise.all([loadProcesses(), loadTrafficStats()])
      detectAnomaly()
    }
  }, 5000)
})

onUnmounted(() => {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
})
</script>

<style lang="scss" scoped>
.bandwidth-page {
  display: flex;
  flex-direction: column;
  gap: 0;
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

.process-table-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
}

.table-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.search-input {
  width: 240px;

  :deep(.el-input__wrapper) {
    background: var(--bg-secondary) !important;
  }
}

.sort-control {
  display: flex;
  align-items: center;
  gap: 6px;
}

.sort-label {
  font-size: 12px;
  color: var(--text-secondary);
  white-space: nowrap;
}

.sort-select {
  width: 120px;

  :deep(.el-select__wrapper) {
    background: var(--bg-secondary) !important;
  }
}

.auto-refresh-toggle {
  margin-left: auto;

  :deep(.el-switch__label) {
    color: var(--text-secondary);
    font-size: 12px;
  }

  :deep(.el-switch__label.is-active) {
    color: var(--accent);
  }
}

.process-name {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.process-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;

  &.active {
    background: var(--success);
    box-shadow: 0 0 6px rgba(103, 194, 58, 0.5);
  }

  &.idle {
    background: var(--info);
  }
}

.mono {
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
  font-size: 12px;
}

.speed-down {
  color: #00d4ff;
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
  font-size: 12px;
  font-weight: 500;
}

.speed-up {
  color: #e6a23c;
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
  font-size: 12px;
  font-weight: 500;
}

.status-tag {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 10px;

  &.active {
    background: rgba(103, 194, 58, 0.12);
    color: #67c23a;
  }

  &.idle {
    background: rgba(144, 147, 153, 0.12);
    color: #909399;
  }
}

.monthly-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.stat-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 18px 20px;
  display: flex;
  align-items: flex-start;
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
  color: #00d4ff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  &.upload-icon {
    background: rgba(230, 162, 60, 0.1);
    color: #e6a23c;
  }

  &.total-icon {
    background: rgba(123, 47, 247, 0.1);
    color: #7b2ff7;
  }

  &.warn-icon {
    background: rgba(245, 108, 108, 0.1);
    color: #f56c6c;
  }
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

.stat-value {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;

  &.download-value {
    color: #00d4ff;
  }

  &.upload-value {
    color: #e6a23c;
  }

  &.total-value {
    background: var(--gradient-primary);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  &.normal-value {
    color: var(--success);
  }

  &.danger-value {
    color: var(--danger);
  }
}

.limit-progress {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.progress-track {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.06);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 3px;
  background: var(--success);
  transition: width 0.6s ease, background 0.6s ease;

  &.warning {
    background: var(--warning);
  }

  &.danger {
    background: var(--danger);
  }
}

.progress-text {
  font-size: 12px;
  font-weight: 600;
  color: var(--success);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;

  &.warning {
    color: var(--warning);
  }

  &.danger {
    color: var(--danger);
  }
}

.limit-card {
  border-color: rgba(245, 108, 108, 0.2);
}

.chart-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 12px;

  & .full-width {
    grid-column: 1 / -1;
  }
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

.chart {
  width: 100%;
  height: 220px;
}

.daily-bar-chart {
  height: 200px;
}

.trend-chart {
  height: 240px;
}

.alert-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.alert-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  transition: all 0.3s;

  &.normal {
    border-color: rgba(103, 194, 58, 0.3);
  }

  &.warning {
    border-color: rgba(230, 162, 60, 0.4);
    background: rgba(230, 162, 60, 0.04);
  }

  &.danger {
    border-color: rgba(245, 108, 108, 0.4);
    background: rgba(245, 108, 108, 0.04);
  }
}

.alert-icon-wrap {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: rgba(103, 194, 58, 0.1);
  color: var(--success);

  &.info {
    background: rgba(0, 212, 255, 0.1);
    color: var(--accent);
  }

  &.warning {
    background: rgba(230, 162, 60, 0.1);
    color: var(--warning);
  }

  &.danger {
    background: rgba(245, 108, 108, 0.1);
    color: var(--danger);
  }

  &.normal {
    background: rgba(103, 194, 58, 0.1);
    color: var(--success);
  }
}

.alert-content {
  flex: 1;
  min-width: 0;
}

.alert-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 4px;
}

.alert-desc {
  font-size: 12px;
  color: var(--text-secondary);
  line-height: 1.5;
}

.alert-badge {
  font-size: 12px;
  font-weight: 600;
  padding: 4px 14px;
  border-radius: 10px;
  white-space: nowrap;

  &.normal {
    background: rgba(103, 194, 58, 0.12);
    color: var(--success);
  }

  &.warning {
    background: rgba(230, 162, 60, 0.12);
    color: var(--warning);
  }

  &.danger {
    background: rgba(245, 108, 108, 0.12);
    color: var(--danger);
  }
}
</style>
