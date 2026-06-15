<template>
  <div class="page-container history-page">
    <div class="filter-bar">
      <div class="filter-left">
        <el-date-picker v-model="dateRange" type="daterange" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" value-format="x" size="default" style="width: 280px" clearable />
        <el-select v-model="serverFilter" placeholder="全部服务器" size="default" style="width: 180px" clearable>
          <el-option v-for="s in serverOptions" :key="s" :label="s" :value="s" />
        </el-select>
        <el-button @click="clearFilters" size="default">重置</el-button>
      </div>
      <div class="filter-right">
        <el-button size="default" @click="exportData('csv')">导出 CSV</el-button>
        <el-button size="default" @click="exportData('json')">导出 JSON</el-button>
        <el-button size="default" type="danger" plain @click="confirmClearAll">清空历史</el-button>
      </div>
    </div>

    <div class="stat-cards" v-if="filteredHistory.length">
      <div class="stat-card"><div class="stat-value">{{ stats.total }}</div><div class="stat-label">测试次数</div></div>
      <div class="stat-card"><div class="stat-value">{{ stats.avgDownload }}</div><div class="stat-label">平均下载 (Mbps)</div></div>
      <div class="stat-card"><div class="stat-value">{{ stats.avgUpload }}</div><div class="stat-label">平均上传 (Mbps)</div></div>
      <div class="stat-card"><div class="stat-value">{{ stats.avgPing }}</div><div class="stat-label">平均延迟 (ms)</div></div>
      <div class="stat-card"><div class="stat-value">{{ stats.maxDownload }}</div><div class="stat-label">最快下载 (Mbps)</div></div>
      <div class="stat-card"><div class="stat-value">{{ stats.minPing }}</div><div class="stat-label">最低延迟 (ms)</div></div>
    </div>

    <div class="chart-section" v-if="filteredHistory.length >= 2">
      <div class="section-title"><el-icon :size="20" class="icon"><TrendCharts /></el-icon>趋势图表</div>
      <el-tabs v-model="chartTab" class="dark-tabs">
        <el-tab-pane label="下载速度趋势" name="download">
          <v-chart class="trend-chart" :option="downloadChartOption" autoresize />
        </el-tab-pane>
        <el-tab-pane label="上传速度趋势" name="upload">
          <v-chart class="trend-chart" :option="uploadChartOption" autoresize />
        </el-tab-pane>
        <el-tab-pane label="延迟趋势" name="latency">
          <v-chart class="trend-chart" :option="latencyChartOption" autoresize />
        </el-tab-pane>
      </el-tabs>
    </div>

    <div class="table-section">
      <div class="section-title"><el-icon :size="20" class="icon"><List /></el-icon>测试记录</div>
      <el-table :data="pagedData" stripe @sort-change="onSortChange" style="width: 100%" empty-text="暂无测试记录" max-height="340">
        <el-table-column prop="timestamp" label="日期/时间" sortable="custom" width="170">
          <template #default="{ row }">{{ formatDate(row.timestamp) }}</template>
        </el-table-column>
        <el-table-column prop="downloadSpeed" label="下载速度" sortable="custom" width="140">
          <template #default="{ row }"><span :style="{ color: getSpeedRating(toMbps(row.downloadSpeed)).color }">{{ formatSpeedMbps(row.downloadSpeed) }}</span></template>
        </el-table-column>
        <el-table-column prop="uploadSpeed" label="上传速度" sortable="custom" width="140">
          <template #default="{ row }"><span :style="{ color: getSpeedRating(toMbps(row.uploadSpeed)).color }">{{ formatSpeedMbps(row.uploadSpeed) }}</span></template>
        </el-table-column>
        <el-table-column prop="ping" label="Ping" sortable="custom" width="100">
          <template #default="{ row }">{{ formatLatency(row.ping) }}</template>
        </el-table-column>
        <el-table-column prop="jitter" label="抖动" sortable="custom" width="90">
          <template #default="{ row }">{{ formatLatency(row.jitter) }}</template>
        </el-table-column>
        <el-table-column prop="lossRate" label="丢包率" sortable="custom" width="90">
          <template #default="{ row }"><span :class="{ 'loss-warn': row.lossRate > 0 }">{{ row.lossRate != null ? row.lossRate.toFixed(1) + '%' : '-' }}</span></template>
        </el-table-column>
        <el-table-column prop="server" label="服务器" width="160" show-overflow-tooltip />
        <el-table-column prop="duration" label="时长" sortable="custom" width="90">
          <template #default="{ row }">{{ row.duration ? row.duration + 's' : '-' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="70" fixed="right">
          <template #default="{ row }"><el-button type="danger" link size="small" @click="deleteRecord(row.id)">删除</el-button></template>
        </el-table-column>
      </el-table>
      <div class="pagination-row" v-if="filteredHistory.length > pageSize">
        <el-pagination small layout="prev, pager, next" :total="filteredHistory.length" :page-size="pageSize" v-model:current-page="currentPage" />
      </div>
    </div>

    <div class="comparison-section" v-if="filteredHistory.length >= 2">
      <div class="section-title"><el-icon :size="20" class="icon"><DataAnalysis /></el-icon>对比分析</div>
      <el-tabs v-model="compareTab" class="dark-tabs">
        <el-tab-pane label="时段对比" name="period">
          <v-chart class="compare-chart" :option="periodCompareOption" autoresize />
        </el-tab-pane>
        <el-tab-pane label="服务器对比" name="server">
          <v-chart class="compare-chart" :option="serverCompareOption" autoresize />
        </el-tab-pane>
        <el-tab-pane label="ISP 对比" name="isp" v-if="hasIspData">
          <v-chart class="compare-chart" :option="ispCompareOption" autoresize />
        </el-tab-pane>
      </el-tabs>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import { LineChart, BarChart } from 'echarts/charts'
import { CanvasRenderer } from 'echarts/renderers'
import {
  TitleComponent, TooltipComponent, GridComponent,
  LegendComponent, MarkPointComponent, DataZoomComponent
} from 'echarts/components'
import { formatSpeedMbps, formatLatency, formatDate, getSpeedRating } from '@/utils/helpers'

use([
  LineChart, BarChart, CanvasRenderer,
  TitleComponent, TooltipComponent, GridComponent,
  LegendComponent, MarkPointComponent, DataZoomComponent
])

const history = ref([])
const dateRange = ref(null)
const serverFilter = ref('')
const sortProp = ref('timestamp')
const sortOrder = ref('descending')
const currentPage = ref(1)
const pageSize = 20
const chartTab = ref('download')
const compareTab = ref('period')

const serverOptions = computed(() => [...new Set(history.value.map(r => r.server).filter(Boolean))])
const hasIspData = computed(() => history.value.some(r => r.isp))

function toMbps(bytesPerSec) {
  if (!bytesPerSec || bytesPerSec < 0) return 0
  return bytesPerSec * 8 / 1024 / 1024
}

const filteredHistory = computed(() => {
  let data = [...history.value]
  if (dateRange.value && dateRange.value.length === 2) {
    const [start, end] = dateRange.value
    data = data.filter(r => r.timestamp >= start && r.timestamp <= end + 86400000)
  }
  if (serverFilter.value) {
    data = data.filter(r => r.server === serverFilter.value)
  }
  if (sortProp.value) {
    const prop = sortProp.value
    const asc = sortOrder.value === 'ascending' ? 1 : -1
    data.sort((a, b) => {
      const va = a[prop] ?? 0
      const vb = b[prop] ?? 0
      return (va - vb) * asc
    })
  }
  return data
})

const pagedData = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredHistory.value.slice(start, start + pageSize)
})

const stats = computed(() => {
  const d = filteredHistory.value
  if (!d.length) return {}
  const dl = d.map(r => toMbps(r.downloadSpeed))
  const ul = d.map(r => toMbps(r.uploadSpeed))
  const pg = d.map(r => r.ping || 0)
  return {
    total: d.length,
    avgDownload: (dl.reduce((a, b) => a + b, 0) / dl.length).toFixed(2),
    avgUpload: (ul.reduce((a, b) => a + b, 0) / ul.length).toFixed(2),
    avgPing: (pg.reduce((a, b) => a + b, 0) / pg.length).toFixed(1),
    maxDownload: Math.max(...dl).toFixed(2),
    minPing: Math.min(...pg).toFixed(1)
  }
})

function onSortChange({ prop, order }) {
  sortProp.value = prop
  sortOrder.value = order
}

function clearFilters() {
  dateRange.value = null
  serverFilter.value = ''
}

function baseChartOption(yName, seriesData, color, markDataType) {
  const dates = filteredHistory.value.map(r => formatDate(r.timestamp))
  const markPoint = markDataType === 'max'
    ? { data: [{ type: 'max', name: '最快' }, { type: 'min', name: '最慢' }], symbolSize: 50 }
    : { data: [{ type: 'min', name: '最低' }, { type: 'max', name: '最高' }], symbolSize: 50 }
  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(22,33,62,0.95)',
      borderColor: '#2a2a4a',
      textStyle: { color: '#e0e0e0', fontSize: 12 }
    },
    grid: { left: 55, right: 20, top: 30, bottom: 50 },
    dataZoom: [{ type: 'inside', start: 0, end: 100 }],
    xAxis: {
      type: 'category',
      data: dates,
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      axisLabel: { color: '#a0a0b0', fontSize: 10, rotate: 30 }
    },
    yAxis: {
      type: 'value',
      name: yName,
      nameTextStyle: { color: '#a0a0b0', fontSize: 11 },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
      axisLabel: { color: '#a0a0b0', fontSize: 11 }
    },
    series: [{
      type: 'line',
      data: seriesData,
      smooth: true,
      symbol: 'circle',
      symbolSize: 4,
      lineStyle: { width: 2, color },
      areaStyle: {
        color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [
          { offset: 0, color: color.replace(')', ',0.35)').replace('rgb', 'rgba') },
          { offset: 1, color: color.replace(')', ',0.02)').replace('rgb', 'rgba') }
        ]}
      },
      markPoint
    }]
  }
}

const downloadChartOption = computed(() => {
  const data = filteredHistory.value.map(r => toMbps(r.downloadSpeed).toFixed(2))
  return baseChartOption('Mbps', data, 'rgb(0,212,255)', 'max')
})

const uploadChartOption = computed(() => {
  const data = filteredHistory.value.map(r => toMbps(r.uploadSpeed).toFixed(2))
  return baseChartOption('Mbps', data, 'rgb(230,162,60)', 'max')
})

const latencyChartOption = computed(() => {
  const data = filteredHistory.value.map(r => (r.ping || 0).toFixed(1))
  return baseChartOption('ms', data, 'rgb(103,194,58)', 'min')
})

function getTimePeriod(hour) {
  if (hour >= 6 && hour < 12) return '上午'
  if (hour >= 12 && hour < 18) return '下午'
  if (hour >= 18 && hour < 22) return '晚上'
  return '深夜'
}

function groupAvg(data, key) {
  if (!data.length) return 0
  return (data.reduce((s, r) => s + (r[key] || 0), 0) / data.length)
}

const periodGroups = computed(() => {
  const groups = { '上午': [], '下午': [], '晚上': [], '深夜': [] }
  filteredHistory.value.forEach(r => {
    const h = new Date(r.timestamp).getHours()
    groups[getTimePeriod(h)].push(r)
  })
  return groups
})

const periodCompareOption = computed(() => {
  const labels = ['上午', '下午', '晚上', '深夜']
  const dlData = labels.map(l => +toMbps(groupAvg(periodGroups.value[l], 'downloadSpeed')).toFixed(2))
  const ulData = labels.map(l => +toMbps(groupAvg(periodGroups.value[l], 'uploadSpeed')).toFixed(2))
  const pgData = labels.map(l => +groupAvg(periodGroups.value[l], 'ping').toFixed(1))
  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: 'rgba(22,33,62,0.95)', borderColor: '#2a2a4a', textStyle: { color: '#e0e0e0', fontSize: 12 } },
    legend: { data: ['下载 Mbps', '上传 Mbps', '延迟 ms'], textStyle: { color: '#a0a0b0', fontSize: 11 }, top: 0 },
    grid: { left: 50, right: 30, top: 40, bottom: 25 },
    xAxis: { type: 'category', data: labels, axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } }, axisLabel: { color: '#a0a0b0' } },
    yAxis: [
      { type: 'value', name: 'Mbps', nameTextStyle: { color: '#a0a0b0', fontSize: 11 }, axisLabel: { color: '#a0a0b0' }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } },
      { type: 'value', name: 'ms', nameTextStyle: { color: '#a0a0b0', fontSize: 11 }, axisLabel: { color: '#a0a0b0' }, splitLine: { show: false } }
    ],
    series: [
      { name: '下载 Mbps', type: 'bar', data: dlData, itemStyle: { color: '#00d4ff' } },
      { name: '上传 Mbps', type: 'bar', data: ulData, itemStyle: { color: '#e6a23c' } },
      { name: '延迟 ms', type: 'line', yAxisIndex: 1, data: pgData, lineStyle: { color: '#67c23a' }, itemStyle: { color: '#67c23a' } }
    ]
  }
})

const serverCompareOption = computed(() => {
  const groups = {}
  filteredHistory.value.forEach(r => {
    const s = r.server || '未知'
    if (!groups[s]) groups[s] = []
    groups[s].push(r)
  })
  const labels = Object.keys(groups)
  const dlData = labels.map(l => +toMbps(groupAvg(groups[l], 'downloadSpeed')).toFixed(2))
  const ulData = labels.map(l => +toMbps(groupAvg(groups[l], 'uploadSpeed')).toFixed(2))
  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: 'rgba(22,33,62,0.95)', borderColor: '#2a2a4a', textStyle: { color: '#e0e0e0', fontSize: 12 } },
    legend: { data: ['下载 Mbps', '上传 Mbps'], textStyle: { color: '#a0a0b0', fontSize: 11 }, top: 0 },
    grid: { left: 50, right: 20, top: 40, bottom: 25 },
    xAxis: { type: 'category', data: labels, axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } }, axisLabel: { color: '#a0a0b0', fontSize: 10, rotate: 20 } },
    yAxis: { type: 'value', name: 'Mbps', nameTextStyle: { color: '#a0a0b0', fontSize: 11 }, axisLabel: { color: '#a0a0b0' }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } },
    series: [
      { name: '下载 Mbps', type: 'bar', data: dlData, itemStyle: { color: '#00d4ff' } },
      { name: '上传 Mbps', type: 'bar', data: ulData, itemStyle: { color: '#e6a23c' } }
    ]
  }
})

const ispCompareOption = computed(() => {
  const groups = {}
  filteredHistory.value.forEach(r => {
    const isp = r.isp || '未知'
    if (!groups[isp]) groups[isp] = []
    groups[isp].push(r)
  })
  const labels = Object.keys(groups)
  const dlData = labels.map(l => +toMbps(groupAvg(groups[l], 'downloadSpeed')).toFixed(2))
  const ulData = labels.map(l => +toMbps(groupAvg(groups[l], 'uploadSpeed')).toFixed(2))
  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: 'rgba(22,33,62,0.95)', borderColor: '#2a2a4a', textStyle: { color: '#e0e0e0', fontSize: 12 } },
    legend: { data: ['下载 Mbps', '上传 Mbps'], textStyle: { color: '#a0a0b0', fontSize: 11 }, top: 0 },
    grid: { left: 50, right: 20, top: 40, bottom: 25 },
    xAxis: { type: 'category', data: labels, axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } }, axisLabel: { color: '#a0a0b0' } },
    yAxis: { type: 'value', name: 'Mbps', nameTextStyle: { color: '#a0a0b0', fontSize: 11 }, axisLabel: { color: '#a0a0b0' }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } } },
    series: [
      { name: '下载 Mbps', type: 'bar', data: dlData, itemStyle: { color: '#00d4ff' } },
      { name: '上传 Mbps', type: 'bar', data: ulData, itemStyle: { color: '#e6a23c' } }
    ]
  }
})

function exportData(format) {
  const data = filteredHistory.value
  if (!data.length) { ElMessage.warning('暂无数据可导出'); return }
  let content, filename, mime
  if (format === 'csv') {
    const headers = ['日期时间', '下载速度(Mbps)', '上传速度(Mbps)', 'Ping(ms)', '抖动(ms)', '丢包率(%)', '服务器', '时长(s)']
    const rows = data.map(r => [
      formatDate(r.timestamp), toMbps(r.downloadSpeed).toFixed(2), toMbps(r.uploadSpeed).toFixed(2),
      r.ping?.toFixed(1) || '', r.jitter?.toFixed(1) || '', r.lossRate?.toFixed(1) || '',
      r.server || '', r.duration || ''
    ])
    content = '\uFEFF' + [headers, ...rows].map(r => r.join(',')).join('\n')
    filename = `netpulse_history_${Date.now()}.csv`
    mime = 'text/csv;charset=utf-8'
  } else {
    content = JSON.stringify(data, null, 2)
    filename = `netpulse_history_${Date.now()}.json`
    mime = 'application/json'
  }
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  URL.revokeObjectURL(url)
  ElMessage.success('导出成功')
}

async function deleteRecord(id) {
  try {
    await ElMessageBox.confirm('确定删除此条记录？', '提示', { type: 'warning' })
    history.value = history.value.filter(r => r.id !== id)
    await window.electronAPI.setStoreValue('history', history.value)
    ElMessage.success('已删除')
  } catch { /* cancel */ }
}

async function confirmClearAll() {
  try {
    await ElMessageBox.confirm('确定清空所有历史记录？此操作不可恢复。', '警告', { type: 'error' })
    history.value = []
    await window.electronAPI.deleteStoreValue('history')
    ElMessage.success('已清空')
  } catch { /* cancel */ }
}

async function loadHistory() {
  try {
    const data = await window.electronAPI.getStoreValue('history')
    if (Array.isArray(data)) history.value = data
  } catch { /* ignore */ }
}

onMounted(loadHistory)
</script>

<style lang="scss" scoped>
.history-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.filter-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.stat-cards {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 12px;
}

.table-section,
.chart-section,
.comparison-section {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
}

.trend-chart,
.compare-chart {
  width: 100%;
  height: 280px;
}

.pagination-row {
  display: flex;
  justify-content: center;
  margin-top: 12px;
}

.loss-warn {
  color: var(--danger);
  font-weight: 600;
}

.dark-tabs {
  :deep(.el-tabs__item) {
    color: var(--text-secondary);
  }

  :deep(.el-tabs__item.is-active) {
    color: var(--accent);
  }

  :deep(.el-tabs__nav-wrap::after) {
    background-color: var(--border);
  }
}
</style>
