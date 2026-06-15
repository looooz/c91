<template>
  <div class="page-container speed-test-page">
    <div class="test-header">
      <div class="header-left">
        <el-select v-model="selectedServer" :disabled="isRunning" placeholder="选择服务器" size="default" style="width: 240px">
          <el-option v-for="s in SPEED_TEST_SERVERS" :key="s.id" :label="s.name" :value="s.id" />
        </el-select>
      </div>
      <div class="header-center">
        <div class="phase-indicator" v-if="isRunning || testCompleted">
          <div class="phase-step" :class="{ active: currentPhase === 'ping', done: phases.ping.done }">
            <div class="phase-dot"><el-icon v-if="phases.ping.done" :size="14"><Check /></el-icon><span v-else>1</span></div>
            <span class="phase-label">Ping</span>
          </div>
          <div class="phase-line" :class="{ done: phases.ping.done }"></div>
          <div class="phase-step" :class="{ active: currentPhase === 'download', done: phases.download.done }">
            <div class="phase-dot"><el-icon v-if="phases.download.done" :size="14"><Check /></el-icon><span v-else>2</span></div>
            <span class="phase-label">下载</span>
          </div>
          <div class="phase-line" :class="{ done: phases.download.done }"></div>
          <div class="phase-step" :class="{ active: currentPhase === 'upload', done: phases.upload.done }">
            <div class="phase-dot"><el-icon v-if="phases.upload.done" :size="14"><Check /></el-icon><span v-else>3</span></div>
            <span class="phase-label">上传</span>
          </div>
        </div>
      </div>
      <div class="header-right">
        <el-select v-model="threadCount" :disabled="isRunning" size="default" style="width: 90px">
          <el-option v-for="t in threadOptions" :key="t" :label="t + ' 线程'" :value="t" />
        </el-select>
        <el-select v-model="testDuration" :disabled="isRunning" size="default" style="width: 100px">
          <el-option v-for="d in durationOptions" :key="d" :label="d + ' 秒'" :value="d" />
        </el-select>
      </div>
    </div>

    <div class="gauge-section">
      <div class="gauge-wrapper">
        <v-chart class="gauge-chart" :option="gaugeOption" autoresize />
        <div class="gauge-center-info">
          <div class="gauge-speed-value">{{ displaySpeed }}</div>
          <div class="gauge-speed-unit">Mbps</div>
          <div class="gauge-phase-label" v-if="isRunning">{{ phaseLabel }}</div>
        </div>
      </div>
      <button class="start-btn" :class="{ running: isRunning }" @click="toggleTest" :disabled="isStopping">
        <span v-if="isStopping" class="btn-content">
          <el-icon class="is-loading" :size="20"><Loading /></el-icon>
          <span>停止中...</span>
        </span>
        <span v-else-if="isRunning" class="btn-content">
          <el-icon :size="20"><VideoPause /></el-icon>
          <span>停止测试</span>
        </span>
        <span v-else class="btn-content">
          <el-icon :size="22"><CaretRight /></el-icon>
          <span>开始测试</span>
        </span>
      </button>
    </div>

    <div class="progress-section" v-if="isRunning">
      <el-progress :percentage="overallProgress" :stroke-width="6" :show-text="false" color="#00d4ff" />
      <div class="progress-labels">
        <span>{{ phaseLabel }}</span>
        <span>{{ overallProgress }}%</span>
      </div>
    </div>

    <div class="chart-section" v-if="speedSamples.length > 0">
      <v-chart class="speed-curve-chart" :option="lineChartOption" autoresize />
    </div>

    <div class="results-section" v-if="testCompleted">
      <div class="result-cards">
        <div class="result-card download">
          <div class="result-icon"><el-icon :size="24"><Bottom /></el-icon></div>
          <div class="result-value">{{ results.downloadSpeed }}</div>
          <div class="result-unit">Mbps</div>
          <div class="result-label">下载速度</div>
          <div class="result-compare" v-if="lastResult">
            <span :class="compareClass('download')">{{ compareText('download') }}</span>
          </div>
        </div>
        <div class="result-card upload">
          <div class="result-icon"><el-icon :size="24"><Top /></el-icon></div>
          <div class="result-value">{{ results.uploadSpeed }}</div>
          <div class="result-unit">Mbps</div>
          <div class="result-label">上传速度</div>
          <div class="result-compare" v-if="lastResult">
            <span :class="compareClass('upload')">{{ compareText('upload') }}</span>
          </div>
        </div>
        <div class="result-card ping">
          <div class="result-icon"><el-icon :size="24"><Timer /></el-icon></div>
          <div class="result-value">{{ results.ping }}</div>
          <div class="result-unit">ms</div>
          <div class="result-label">延迟</div>
          <div class="result-compare" v-if="lastResult">
            <span :class="compareClass('ping')">{{ compareText('ping') }}</span>
          </div>
        </div>
        <div class="result-card jitter">
          <div class="result-icon"><el-icon :size="24"><DataLine /></el-icon></div>
          <div class="result-value">{{ results.jitter }}</div>
          <div class="result-unit">ms</div>
          <div class="result-label">抖动</div>
        </div>
        <div class="result-card loss">
          <div class="result-icon"><el-icon :size="24"><Warning /></el-icon></div>
          <div class="result-value">{{ results.packetLoss }}</div>
          <div class="result-unit">%</div>
          <div class="result-label">丢包率</div>
        </div>
      </div>
      <div class="result-actions">
        <el-button type="primary" @click="saveReport" :icon="Document">生成测试报告</el-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, shallowRef, watch, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { Document } from '@element-plus/icons-vue'
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import { GaugeChart } from 'echarts/charts'
import { LineChart } from 'echarts/charts'
import { CanvasRenderer } from 'echarts/renderers'
import {
  TitleComponent,
  TooltipComponent,
  GridComponent,
  MarkLineComponent
} from 'echarts/components'
import { SPEED_TEST_SERVERS, formatDate, getSpeedRating } from '@/utils/helpers'
import { useAppStore } from '@/store'

use([
  GaugeChart,
  LineChart,
  CanvasRenderer,
  TitleComponent,
  TooltipComponent,
  GridComponent,
  MarkLineComponent
])

const appStore = useAppStore()

watch(() => appStore.pendingQuickTest, (val) => {
  if (val && !isRunning.value && appStore.consumeQuickTest()) {
    nextTick(() => startTest())
  }
}, { immediate: true })

const selectedServer = ref('auto')
const threadCount = ref(4)
const testDuration = ref(10)
const threadOptions = [2, 4, 8, 16]
const durationOptions = [5, 10, 15]

const isRunning = ref(false)
const isStopping = ref(false)
const testCompleted = ref(false)
const currentPhase = ref('')
const currentSpeed = ref(0)
const overallProgress = ref(0)
const speedSamples = ref([])

const phases = reactive({
  ping: { done: false },
  download: { done: false },
  upload: { done: false }
})

const results = reactive({
  downloadSpeed: '0.00',
  uploadSpeed: '0.00',
  ping: '0',
  jitter: '0.0',
  packetLoss: '0.0'
})

const lastResult = ref(null)

const rawResults = reactive({
  downloadSpeed: 0,
  uploadSpeed: 0,
  ping: 0,
  jitter: 0,
  packetLoss: 0
})

const phaseLabel = computed(() => {
  const map = { ping: '延迟测试', download: '下载测速', upload: '上传测速' }
  return map[currentPhase.value] || ''
})

const displaySpeed = computed(() => {
  if (!isRunning.value && !testCompleted.value) return '0.00'
  return currentSpeed.value.toFixed(2)
})

const gaugeOption = computed(() => ({
  series: [
    {
      type: 'gauge',
      startAngle: 220,
      endAngle: -40,
      min: 0,
      max: 500,
      splitNumber: 10,
      radius: '95%',
      center: ['50%', '55%'],
      axisLine: {
        lineStyle: {
          width: 18,
          color: [
            [0.2, '#67c23a'],
            [0.4, '#95d475'],
            [0.6, '#00d4ff'],
            [0.8, '#e6a23c'],
            [1, '#f56c6c']
          ]
        }
      },
      pointer: {
        itemStyle: {
          color: 'auto'
        },
        length: '60%',
        width: 6
      },
      axisTick: {
        distance: -18,
        length: 6,
        lineStyle: { color: '#fff', width: 1, opacity: 0.3 }
      },
      splitLine: {
        distance: -18,
        length: 14,
        lineStyle: { color: '#fff', width: 2, opacity: 0.4 }
      },
      axisLabel: {
        color: 'rgba(255,255,255,0.5)',
        distance: 25,
        fontSize: 11
      },
      detail: { show: false },
      data: [{ value: currentSpeed.value }],
      animationDurationUpdate: 300,
      animationEasingUpdate: 'cubicOut'
    }
  ]
}))

const lineChartOption = computed(() => {
  const downloadData = speedSamples.value.filter(s => s.phase === 'download')
  const uploadData = speedSamples.value.filter(s => s.phase === 'upload')
  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(22,33,62,0.95)',
      borderColor: 'var(--border)',
      textStyle: { color: '#e0e0e0', fontSize: 12 },
      formatter(params) {
        let html = ''
        params.forEach(p => {
          html += `<div>${p.marker} ${p.seriesName}: ${p.value[1].toFixed(2)} Mbps</div>`
        })
        return html
      }
    },
    legend: {
      data: ['下载', '上传'],
      textStyle: { color: '#a0a0b0', fontSize: 12 },
      top: 5,
      right: 10
    },
    grid: {
      left: 50,
      right: 20,
      top: 35,
      bottom: 25
    },
    xAxis: {
      type: 'category',
      data: speedSamples.value.map((s, i) => i),
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      axisLabel: { show: false },
      axisTick: { show: false }
    },
    yAxis: {
      type: 'value',
      name: 'Mbps',
      nameTextStyle: { color: '#a0a0b0', fontSize: 11 },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
      axisLabel: { color: '#a0a0b0', fontSize: 11 }
    },
    series: [
      {
        name: '下载',
        type: 'line',
        data: downloadData.map(s => [s.index, s.speed]),
        smooth: true,
        symbol: 'none',
        lineStyle: { width: 2, color: '#00d4ff' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(0,212,255,0.35)' },
              { offset: 1, color: 'rgba(0,212,255,0.02)' }
            ]
          }
        }
      },
      {
        name: '上传',
        type: 'line',
        data: uploadData.map(s => [s.index, s.speed]),
        smooth: true,
        symbol: 'none',
        lineStyle: { width: 2, color: '#e6a23c' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(230,162,60,0.3)' },
              { offset: 1, color: 'rgba(230,162,60,0.02)' }
            ]
          }
        }
      }
    ]
  }
})

function compareText(field) {
  if (!lastResult.value) return ''
  const curr = parseFloat(results[field])
  const prev = parseFloat(lastResult.value[field])
  const diff = curr - prev
  if (Math.abs(diff) < 0.01) return '持平'
  if (field === 'ping' || field === 'jitter' || field === 'packetLoss') {
    return diff > 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1)
  }
  return diff > 0 ? `↑${diff.toFixed(2)}` : `↓${Math.abs(diff).toFixed(2)}`
}

function compareClass(field) {
  if (!lastResult.value) return ''
  const curr = parseFloat(results[field])
  const prev = parseFloat(lastResult.value[field])
  const diff = curr - prev
  if (Math.abs(diff) < 0.01) return 'compare-neutral'
  const isGoodField = field === 'ping' || field === 'jitter' || field === 'packetLoss'
  const isBetter = isGoodField ? diff < 0 : diff > 0
  return isBetter ? 'compare-better' : 'compare-worse'
}

let unsubscribeProgress = null
let unsubscribePing = null

function setupListeners() {
  if (window.electronAPI?.onSpeedTestProgress) {
    unsubscribeProgress = window.electronAPI.onSpeedTestProgress((data) => {
      const mbps = data.speed ? (data.speed * 8 / 1024 / 1024) : 0
      currentSpeed.value = mbps
      overallProgress.value = Math.round(data.progress * 100)
      if (data.samples && data.samples.length) {
        const phase = data.phase
        data.samples.forEach((s, i) => {
          const sampleMbps = s.speed ? (s.speed * 8 / 1024 / 1024) : 0
          speedSamples.value.push({ phase, speed: sampleMbps, index: speedSamples.value.length })
        })
      }
    })
  }
  if (window.electronAPI?.onPingProgress) {
    unsubscribePing = window.electronAPI.onPingProgress((data) => {
      const progress = (data.index / data.total) * 100
      overallProgress.value = Math.round(progress)
    })
  }
}

function cleanupListeners() {
  if (unsubscribeProgress) { unsubscribeProgress(); unsubscribeProgress = null }
  if (unsubscribePing) { unsubscribePing(); unsubscribePing = null }
}

function getServerHost() {
  const server = SPEED_TEST_SERVERS.find(s => s.id === selectedServer.value)
  return server?.host || '8.8.8.8'
}

async function runPingTest() {
  currentPhase.value = 'ping'
  const host = getServerHost()
  const count = 20
  try {
    const result = await window.electronAPI.speedTestPing(host, count)
    rawResults.ping = result.avg || 0
    rawResults.jitter = result.jitter || 0
    rawResults.packetLoss = result.lossRate || 0
    results.ping = rawResults.ping.toFixed(0)
    results.jitter = rawResults.jitter.toFixed(1)
    results.packetLoss = rawResults.packetLoss.toFixed(1)
    phases.ping.done = true
  } catch (e) {
    phases.ping.done = true
  }
}

async function runDownloadTest() {
  currentPhase.value = 'download'
  speedSamples.value = []
  currentSpeed.value = 0
  try {
    const result = await window.electronAPI.speedTestDownload(threadCount.value, testDuration.value)
    rawResults.downloadSpeed = result.speed ? (result.speed * 8 / 1024 / 1024) : 0
    results.downloadSpeed = rawResults.downloadSpeed.toFixed(2)
    phases.download.done = true
  } catch (e) {
    phases.download.done = true
  }
}

async function runUploadTest() {
  currentPhase.value = 'upload'
  currentSpeed.value = 0
  try {
    const result = await window.electronAPI.speedTestUpload(threadCount.value, testDuration.value)
    rawResults.uploadSpeed = result.speed ? (result.speed * 8 / 1024 / 1024) : 0
    results.uploadSpeed = rawResults.uploadSpeed.toFixed(2)
    phases.upload.done = true
  } catch (e) {
    phases.upload.done = true
  }
}

async function startTest() {
  isRunning.value = true
  testCompleted.value = false
  isStopping.value = false
  currentSpeed.value = 0
  overallProgress.value = 0
  speedSamples.value = []
  phases.ping.done = false
  phases.download.done = false
  phases.upload.done = false
  results.downloadSpeed = '0.00'
  results.uploadSpeed = '0.00'
  results.ping = '0'
  results.jitter = '0.0'
  results.packetLoss = '0.0'
  rawResults.downloadSpeed = 0
  rawResults.uploadSpeed = 0
  rawResults.ping = 0
  rawResults.jitter = 0
  rawResults.packetLoss = 0

  appStore.isTesting = true
  setupListeners()

  await runPingTest()
  if (isStopping.value) { finishTest(); return }

  await runDownloadTest()
  if (isStopping.value) { finishTest(); return }

  await runUploadTest()

  finishTest()
}

function finishTest() {
  isRunning.value = false
  isStopping.value = false
  currentPhase.value = ''
  overallProgress.value = 100
  testCompleted.value = true
  appStore.isTesting = false
  cleanupListeners()
  currentSpeed.value = Math.max(rawResults.downloadSpeed, rawResults.uploadSpeed)
}

function stopTest() {
  isStopping.value = true
}

function toggleTest() {
  if (isRunning.value) {
    stopTest()
  } else {
    startTest()
  }
}

async function saveReport() {
  const report = {
    id: Date.now(),
    timestamp: Date.now(),
    date: formatDate(Date.now()),
    server: selectedServer.value,
    serverName: SPEED_TEST_SERVERS.find(s => s.id === selectedServer.value)?.name || '未知',
    threads: threadCount.value,
    duration: testDuration.value,
    downloadSpeed: rawResults.downloadSpeed || 0,
    uploadSpeed: rawResults.uploadSpeed || 0,
    ping: rawResults.ping || 0,
    jitter: rawResults.jitter || 0,
    packetLoss: rawResults.packetLoss || 0,
    samples: speedSamples.value.slice(-60)
  }
  try {
    if (!window.electronAPI?.saveTestRecord) {
      ElMessage.warning('当前环境不支持保存报告')
      return
    }
    const ok = await window.electronAPI.saveTestRecord(report)
    if (ok) {
      ElMessage.success('测试报告已保存')
      await loadLastResult()
    } else {
      ElMessage.error('保存报告失败：写入存储失败')
    }
  } catch (e) {
    console.error('保存报告异常:', e)
    ElMessage.error('保存报告失败：' + (e?.message || '未知错误'))
  }
}

async function loadLastResult() {
  try {
    if (!window.electronAPI?.getTestHistory) return
    const history = await window.electronAPI.getTestHistory()
    if (Array.isArray(history) && history.length > 0) {
      lastResult.value = history[0]
    }
  } catch (e) { /* ignore */ }
}

onMounted(() => {
  loadLastResult()
})

onUnmounted(() => {
  cleanupListeners()
})
</script>

<style lang="scss" scoped>
.speed-test-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.test-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-shrink: 0;
}

.header-right {
  display: flex;
  gap: 8px;
}

.phase-indicator {
  display: flex;
  align-items: center;
  gap: 0;
}

.phase-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  opacity: 0.4;
  transition: all 0.3s;

  &.active {
    opacity: 1;

    .phase-dot {
      background: var(--accent);
      box-shadow: 0 0 12px rgba(0, 212, 255, 0.5);
      color: #fff;
    }
  }

  &.done {
    opacity: 0.9;

    .phase-dot {
      background: var(--success);
      box-shadow: 0 0 8px rgba(103, 194, 58, 0.4);
      color: #fff;
    }
  }
}

.phase-dot {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--bg-card);
  border: 2px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  transition: all 0.3s;
}

.phase-label {
  font-size: 11px;
  color: var(--text-secondary);
}

.phase-line {
  width: 40px;
  height: 2px;
  background: var(--border);
  margin: 0 4px;
  margin-bottom: 22px;
  transition: background 0.3s;

  &.done {
    background: var(--success);
  }
}

.gauge-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
  position: relative;
}

.gauge-wrapper {
  width: 100%;
  max-width: 460px;
  height: 300px;
  position: relative;
}

.gauge-chart {
  width: 100%;
  height: 100%;
}

.gauge-center-info {
  position: absolute;
  top: 58%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  pointer-events: none;
}

.gauge-speed-value {
  font-size: 52px;
  font-weight: 700;
  background: var(--gradient-primary);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.gauge-speed-unit {
  font-size: 14px;
  color: var(--text-secondary);
  margin-top: 4px;
}

.gauge-phase-label {
  font-size: 13px;
  color: var(--accent);
  margin-top: 8px;
  letter-spacing: 2px;
}

.start-btn {
  margin-top: -10px;
  width: 180px;
  height: 52px;
  border: none;
  border-radius: 26px;
  background: var(--gradient-primary);
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 20px rgba(0, 212, 255, 0.3);
  letter-spacing: 1px;

  &:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 6px 28px rgba(0, 212, 255, 0.45);
  }

  &:active:not(:disabled) {
    transform: translateY(0);
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  &.running {
    background: linear-gradient(135deg, #e6a23c 0%, #f56c6c 100%);
    box-shadow: 0 4px 20px rgba(230, 162, 60, 0.3);

    &:hover:not(:disabled) {
      box-shadow: 0 6px 28px rgba(245, 108, 108, 0.45);
    }
  }
}

.btn-content {
  display: flex;
  align-items: center;
  gap: 8px;
}

.progress-section {
  flex-shrink: 0;
}

.progress-labels {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 4px;
}

.chart-section {
  width: 100%;
  height: 220px;
  flex-shrink: 0;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 8px;
}

.speed-curve-chart {
  width: 100%;
  height: 100%;
}

.results-section {
  flex-shrink: 0;
}

.result-cards {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
}

.result-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 18px 12px;
  text-align: center;
  transition: all 0.3s;

  &:hover {
    background: var(--bg-card-hover);
    transform: translateY(-2px);
    box-shadow: var(--shadow);
  }

  &.download .result-icon { color: #00d4ff; }
  &.upload .result-icon { color: #e6a23c; }
  &.ping .result-icon { color: #67c23a; }
  &.jitter .result-icon { color: #7b2ff7; }
  &.loss .result-icon { color: #f56c6c; }
}

.result-icon {
  margin-bottom: 8px;
}

.result-value {
  font-size: 28px;
  font-weight: 700;
  background: var(--gradient-primary);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  font-variant-numeric: tabular-nums;
}

.result-unit {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 2px;
}

.result-label {
  font-size: 13px;
  color: var(--text-secondary);
  margin-top: 6px;
}

.result-compare {
  margin-top: 6px;
  font-size: 11px;
  font-weight: 600;
}

.compare-better {
  color: var(--success);
}

.compare-worse {
  color: var(--danger);
}

.compare-neutral {
  color: var(--text-secondary);
}

.result-actions {
  margin-top: 16px;
  display: flex;
  justify-content: center;

  .el-button--primary {
    background: var(--gradient-primary);
    border: none;
    border-radius: 20px;
    padding: 10px 32px;
    font-weight: 600;
    height: auto;

    &:hover {
      box-shadow: 0 4px 16px rgba(0, 212, 255, 0.4);
    }
  }
}
</style>
