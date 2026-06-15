<template>
  <div class="page-container diagnosis-page">
    <div class="section-title">
      <el-icon :size="20" class="icon"><FirstAidKit /></el-icon>
      网络诊断
    </div>

    <div class="diagnosis-layout">
      <div class="left-panel">
        <el-tabs v-model="activeTab" class="diagnosis-tabs">
          <el-tab-pane label="Ping 测试" name="ping">
            <div class="tool-form">
              <div class="form-row">
                <el-input v-model="pingHost" placeholder="输入主机地址" clearable>
                  <template #prefix><el-icon><Link /></el-icon></template>
                </el-input>
                <el-input-number v-model="pingCount" :min="1" :max="100" :step="1" style="width: 120px" />
                <el-button type="primary" @click="runPing" :loading="pingLoading" :disabled="!pingHost">
                  <el-icon><CaretRight /></el-icon> 开始
                </el-button>
              </div>
              <div class="form-option">
                <el-checkbox v-model="pingContinuous">持续 Ping</el-checkbox>
                <el-button v-if="pingContinuous && pingLoading" type="danger" size="small" @click="stopPing">停止</el-button>
              </div>
            </div>
            <div class="result-card" v-if="pingResult">
              <div class="stat-row">
                <div class="stat-item"><span class="stat-label">最小</span><span class="stat-value">{{ pingResult.min?.toFixed(1) ?? '-' }} ms</span></div>
                <div class="stat-item"><span class="stat-label">平均</span><span class="stat-value accent">{{ pingResult.avg?.toFixed(1) ?? '-' }} ms</span></div>
                <div class="stat-item"><span class="stat-label">最大</span><span class="stat-value">{{ pingResult.max?.toFixed(1) ?? '-' }} ms</span></div>
                <div class="stat-item"><span class="stat-label">抖动</span><span class="stat-value">{{ pingResult.jitter?.toFixed(1) ?? '-' }} ms</span></div>
                <div class="stat-item"><span class="stat-label">丢包率</span><span class="stat-value" :class="pingResult.lossRate > 0 ? 'danger' : 'success'">{{ (pingResult.lossRate ?? 0).toFixed(1) }}%</span></div>
                <div class="stat-item"><span class="stat-label">发送/丢失</span><span class="stat-value">{{ pingResult.sent ?? 0 }} / {{ pingResult.lost ?? 0 }}</span></div>
              </div>
              <el-table :data="pingTableData" stripe size="small" style="margin-top: 12px" max-height="240">
                <el-table-column type="index" label="#" width="50" />
                <el-table-column prop="time" label="延迟 (ms)" />
              </el-table>
            </div>
          </el-tab-pane>

          <el-tab-pane label="路由追踪" name="traceroute">
            <div class="tool-form">
              <div class="form-row">
                <el-input v-model="traceHost" placeholder="输入目标主机" clearable>
                  <template #prefix><el-icon><Position /></el-icon></template>
                </el-input>
                <el-input-number v-model="traceMaxHops" :min="1" :max="64" style="width: 130px" />
                <el-button type="primary" @click="runTraceroute" :loading="traceLoading" :disabled="!traceHost">
                  <el-icon><CaretRight /></el-icon> 追踪
                </el-button>
              </div>
            </div>
            <div class="result-card" v-if="traceResult">
              <el-table :data="traceResult.hops" stripe size="small" max-height="340">
                <el-table-column prop="hop" label="跳数" width="70" align="center" />
                <el-table-column prop="ip" label="IP 地址">
                  <template #default="{ row }">
                    <span class="mono">{{ row.ip || '*' }}</span>
                  </template>
                </el-table-column>
                <el-table-column prop="latency" label="延迟 (ms)" width="120">
                  <template #default="{ row }">
                    <span v-if="row.latency !== null && row.latency !== undefined">{{ row.latency.toFixed(1) }}</span>
                    <span v-else class="text-muted">*</span>
                  </template>
                </el-table-column>
                <el-table-column label="状态" width="100" align="center">
                  <template #default="{ row }">
                    <span class="status-tag" :class="row.ip && row.ip !== '*' ? 'ok' : 'timeout'">
                      {{ row.ip && row.ip !== '*' ? '可达' : '超时' }}
                    </span>
                  </template>
                </el-table-column>
              </el-table>
              <div class="raw-output" v-if="traceResult.raw">
                <div class="raw-toggle" @click="showRawTrace = !showRawTrace">
                  <el-icon :size="12"><ArrowDown v-if="!showRawTrace" /><ArrowUp v-else /></el-icon>
                  {{ showRawTrace ? '收起原始输出' : '查看原始输出' }}
                </div>
                <pre v-if="showRawTrace" class="raw-content">{{ traceResult.raw }}</pre>
              </div>
            </div>
          </el-tab-pane>

          <el-tab-pane label="DNS 查询" name="dns">
            <div class="tool-form">
              <div class="form-row">
                <el-input v-model="dnsDomain" placeholder="输入域名" clearable>
                  <template #prefix><el-icon><Search /></el-icon></template>
                </el-input>
                <el-select v-model="dnsRecordType" style="width: 130px">
                  <el-option v-for="t in DNS_RECORD_TYPES" :key="t" :label="t" :value="t" />
                </el-select>
                <el-button type="primary" @click="runDnsQuery" :loading="dnsLoading" :disabled="!dnsDomain">
                  <el-icon><CaretRight /></el-icon> 查询
                </el-button>
              </div>
            </div>
            <div class="result-card" v-if="dnsResult">
              <div class="dns-info" v-if="!dnsResult.error">
                <div class="info-row"><span class="info-label">域名</span><span class="info-value mono">{{ dnsResult.domain }}</span></div>
                <div class="info-row"><span class="info-label">记录类型</span><span class="info-value accent">{{ dnsResult.recordType }}</span></div>
              </div>
              <el-table :data="dnsResult.records || []" stripe size="small" style="margin-top: 12px" max-height="240" v-if="!dnsResult.error">
                <el-table-column type="index" label="#" width="50" />
                <el-table-column prop="address" label="地址 / 值">
                  <template #default="{ row }">
                    <span class="mono">{{ row.address || row.value || row.data || JSON.stringify(row) }}</span>
                  </template>
                </el-table-column>
                <el-table-column prop="ttl" label="TTL" width="80" align="center" />
              </el-table>
              <div class="error-msg" v-if="dnsResult.error">
                <el-icon :size="16"><WarningFilled /></el-icon>
                {{ dnsResult.error }}
              </div>
            </div>
          </el-tab-pane>

          <el-tab-pane label="端口扫描" name="portscan">
            <div class="tool-form">
              <div class="form-row">
                <el-input v-model="scanHost" placeholder="输入目标主机" clearable>
                  <template #prefix><el-icon><Monitor /></el-icon></template>
                </el-input>
                <el-button type="primary" @click="runPortScan" :loading="scanLoading" :disabled="!scanHost">
                  <el-icon><CaretRight /></el-icon> 扫描
                </el-button>
              </div>
              <div class="port-select">
                <el-checkbox v-model="useCommonPorts">常用端口</el-checkbox>
                <el-input
                  v-if="!useCommonPorts"
                  v-model="customPorts"
                  placeholder="自定义端口，如: 80,443,8080"
                  clearable
                  style="flex: 1; margin-left: 10px"
                />
              </div>
            </div>
            <div class="result-card" v-if="scanResult">
              <el-table :data="scanResult" stripe size="small" max-height="340">
                <el-table-column prop="port" label="端口" width="80" align="center" />
                <el-table-column label="服务" width="100">
                  <template #default="{ row }">
                    {{ getPortService(row.port) }}
                  </template>
                </el-table-column>
                <el-table-column prop="status" label="状态" align="center">
                  <template #default="{ row }">
                    <span class="port-status" :class="row.status">
                      <span class="status-dot"></span>
                      {{ portStatusText(row.status) }}
                    </span>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>

      <div class="right-panel">
        <div class="panel-section">
          <div class="section-subtitle">
            <el-icon :size="16"><Opportunity /></el-icon>
            高级诊断
          </div>

          <div class="advanced-tools">
            <div class="advanced-card" @click="runConnectivity" :class="{ running: connLoading }">
              <div class="advanced-icon"><el-icon :size="22"><Promotion /></el-icon></div>
              <div class="advanced-info">
                <div class="advanced-title">连通性测试</div>
                <div class="advanced-desc">测试常见网站可达性</div>
              </div>
              <el-icon v-if="connLoading" class="is-loading" :size="16"><Loading /></el-icon>
            </div>

            <div class="advanced-card" @click="runIpLookup" :class="{ running: ipLoading }">
              <div class="advanced-icon"><el-icon :size="22"><Location /></el-icon></div>
              <div class="advanced-info">
                <div class="advanced-title">IP 定位</div>
                <div class="advanced-desc">查询 IP 归属地信息</div>
              </div>
              <el-icon v-if="ipLoading" class="is-loading" :size="16"><Loading /></el-icon>
            </div>

            <div class="advanced-card" @click="runResponseTime" :class="{ running: respLoading }">
              <div class="advanced-icon"><el-icon :size="22"><Timer /></el-icon></div>
              <div class="advanced-info">
                <div class="advanced-title">响应时间</div>
                <div class="advanced-desc">测试网站响应速度</div>
              </div>
              <el-icon v-if="respLoading" class="is-loading" :size="16"><Loading /></el-icon>
            </div>

            <div class="advanced-card" @click="runHttpHeaders" :class="{ running: headerLoading }">
              <div class="advanced-icon"><el-icon :size="22"><Document /></el-icon></div>
              <div class="advanced-info">
                <div class="advanced-title">HTTP 头信息</div>
                <div class="advanced-desc">查看响应头信息</div>
              </div>
              <el-icon v-if="headerLoading" class="is-loading" :size="16"><Loading /></el-icon>
            </div>
          </div>
        </div>

        <div class="advanced-results" v-if="connResult || ipResult || respResult || headerResult">
          <div class="result-block" v-if="connResult">
            <div class="result-block-title">连通性测试结果</div>
            <div class="conn-grid">
              <div class="conn-item" v-for="item in connResult" :key="item.name">
                <span class="conn-status-dot" :class="item.reachable ? 'ok' : 'fail'"></span>
                <span class="conn-name">{{ item.name }}</span>
                <span class="conn-latency" v-if="item.reachable">{{ item.latency?.toFixed(0) ?? '-' }} ms</span>
                <span class="conn-error" v-else>{{ item.error || '不可达' }}</span>
              </div>
            </div>
          </div>

          <div class="result-block" v-if="ipResult">
            <div class="result-block-title">IP 定位信息</div>
            <div class="ip-info-grid">
              <div class="info-row" v-for="(val, key) in ipResult" :key="key">
                <span class="info-label">{{ key }}</span>
                <span class="info-value mono">{{ val }}</span>
              </div>
            </div>
          </div>

          <div class="result-block" v-if="respResult">
            <div class="result-block-title">响应时间</div>
            <div class="resp-info">
              <div class="info-row"><span class="info-label">URL</span><span class="info-value mono">{{ respResult.url }}</span></div>
              <div class="info-row"><span class="info-label">响应时间</span><span class="info-value" :class="respResult.success ? 'accent' : 'danger'">{{ respResult.success ? respResult.responseTime + ' ms' : '-' }}</span></div>
              <div class="info-row" v-if="respResult.error"><span class="info-label">错误</span><span class="info-value danger">{{ respResult.error }}</span></div>
            </div>
          </div>

          <div class="result-block" v-if="headerResult">
            <div class="result-block-title">HTTP 头信息</div>
            <div class="header-status" v-if="headerResult.status">
              状态码: <span class="mono" :class="headerResult.status < 400 ? 'success' : 'danger'">{{ headerResult.status }}</span>
            </div>
            <div class="header-list" v-if="headerResult.headers">
              <div class="header-row" v-for="(val, key) in headerResult.headers" :key="key">
                <span class="header-key mono">{{ key }}</span>
                <span class="header-val mono">{{ val }}</span>
              </div>
            </div>
            <div class="error-msg" v-if="headerResult.error">
              <el-icon :size="14"><WarningFilled /></el-icon>
              {{ headerResult.error }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="one-click-section">
      <div class="one-click-header">
        <div class="section-subtitle">
          <el-icon :size="16"><Cpu /></el-icon>
          一键诊断
        </div>
      </div>
      <div class="one-click-body">
        <button class="one-click-btn" :class="{ running: oneClickRunning }" @click="runOneClick" :disabled="oneClickRunning">
          <el-icon v-if="oneClickRunning" class="is-loading" :size="32"><Loading /></el-icon>
          <el-icon v-else :size="32"><Cpu /></el-icon>
          <span>{{ oneClickRunning ? '诊断中...' : '一键诊断' }}</span>
        </button>

        <div class="diagnosis-report" v-if="oneClickResult">
          <div class="report-overall" :class="oneClickResult.overallStatus">
            <div class="overall-icon">
              <el-icon :size="28">
                <CircleCheck v-if="oneClickResult.overallStatus === 'ok'" />
                <Warning v-else-if="oneClickResult.overallStatus === 'warning'" />
                <CircleClose v-else />
              </el-icon>
            </div>
            <div class="overall-text">
              <div class="overall-label">总体状态</div>
              <div class="overall-value">{{ overallStatusText(oneClickResult.overallStatus) }}</div>
            </div>
            <div class="overall-time">{{ formatTime(oneClickResult.timestamp) }}</div>
          </div>

          <div class="report-items">
            <div class="report-item" v-for="item in oneClickResult.items" :key="item.name" :class="item.status">
              <div class="item-icon">
                <el-icon :size="18">
                  <CircleCheck v-if="item.status === 'ok'" />
                  <Warning v-else-if="item.status === 'warning'" />
                  <CircleClose v-else />
                </el-icon>
              </div>
              <div class="item-info">
                <div class="item-name">{{ item.name }}</div>
                <div class="item-detail">{{ item.detail }}</div>
              </div>
              <span class="item-badge" :class="item.status">{{ statusText(item.status) }}</span>
            </div>
          </div>

          <div class="report-suggestions" v-if="oneClickResult.suggestions?.length">
            <div class="suggestions-title">修复建议</div>
            <div class="suggestion-item" v-for="(s, i) in oneClickResult.suggestions" :key="i">
              <span class="suggestion-index">{{ i + 1 }}</span>
              <span class="suggestion-text">{{ s }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <el-dialog v-model="inputDialogVisible" :title="inputDialogTitle" width="420px" @close="onInputDialogClose">
      <el-input v-model="inputDialogValue" :placeholder="inputDialogPlaceholder" @keyup.enter="onInputDialogConfirm" />
      <template #footer>
        <el-button @click="onInputDialogClose">取消</el-button>
        <el-button type="primary" @click="onInputDialogConfirm" :disabled="!inputDialogValue">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import {
  FirstAidKit, Link, Position, Search, Monitor, CaretRight,
  Opportunity, Promotion, Location, Timer, Document, Cpu,
  Loading, CircleCheck, Warning, CircleClose, WarningFilled,
  ArrowDown, ArrowUp
} from '@element-plus/icons-vue'
import { DNS_RECORD_TYPES, COMMON_PORTS } from '@/utils/helpers'

const activeTab = ref('ping')

const pingHost = ref('')
const pingCount = ref(10)
const pingContinuous = ref(false)
const pingLoading = ref(false)
const pingResult = ref(null)
let pingTimer = null

const traceHost = ref('')
const traceMaxHops = ref(30)
const traceLoading = ref(false)
const traceResult = ref(null)
const showRawTrace = ref(false)

const dnsDomain = ref('')
const dnsRecordType = ref('A')
const dnsLoading = ref(false)
const dnsResult = ref(null)

const scanHost = ref('')
const useCommonPorts = ref(true)
const customPorts = ref('')
const scanLoading = ref(false)
const scanResult = ref(null)

const connLoading = ref(false)
const connResult = ref(null)

const ipLoading = ref(false)
const ipResult = ref(null)

const respLoading = ref(false)
const respResult = ref(null)

const headerLoading = ref(false)
const headerResult = ref(null)

const oneClickRunning = ref(false)
const oneClickResult = ref(null)

const inputDialogVisible = ref(false)
const inputDialogTitle = ref('')
const inputDialogPlaceholder = ref('')
const inputDialogValue = ref('')
let inputDialogCallback = null

const pingTableData = computed(() => {
  if (!pingResult.value?.pings) return []
  return pingResult.value.pings.map((time, i) => ({ index: i + 1, time: time?.toFixed(1) ?? '*' }))
})

function getPortService(port) {
  const found = COMMON_PORTS.find(p => p.port === port)
  return found ? found.service : '-'
}

function portStatusText(status) {
  const map = { open: '开放', closed: '关闭', filtered: '过滤' }
  return map[status] || status
}

function overallStatusText(status) {
  const map = { ok: '网络正常', warning: '存在隐患', error: '网络异常' }
  return map[status] || status
}

function statusText(status) {
  const map = { ok: '正常', warning: '警告', error: '异常' }
  return map[status] || status
}

function formatTime(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  return d.toLocaleString('zh-CN', {
    month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  })
}

function openInputDialog(title, placeholder, callback) {
  inputDialogTitle.value = title
  inputDialogPlaceholder.value = placeholder
  inputDialogValue.value = ''
  inputDialogCallback = callback
  inputDialogVisible.value = true
}

function onInputDialogClose() {
  inputDialogVisible.value = false
  inputDialogCallback = null
}

function onInputDialogConfirm() {
  if (inputDialogCallback && inputDialogValue.value) {
    inputDialogCallback(inputDialogValue.value)
  }
  inputDialogVisible.value = false
  inputDialogCallback = null
}

async function runPing() {
  if (!pingHost.value) return
  pingLoading.value = true
  pingResult.value = null
  try {
    const result = await window.electronAPI.speedTestPing(pingHost.value, pingCount.value)
    pingResult.value = result
    if (pingContinuous.value) {
      pingTimer = setTimeout(() => {
        if (pingContinuous.value && pingHost.value) runPing()
      }, 2000)
    }
  } catch (e) {
    ElMessage.error('Ping 测试失败: ' + (e.message || e))
  } finally {
    pingLoading.value = false
  }
}

function stopPing() {
  pingContinuous.value = false
  if (pingTimer) {
    clearTimeout(pingTimer)
    pingTimer = null
  }
}

async function runTraceroute() {
  if (!traceHost.value) return
  traceLoading.value = true
  traceResult.value = null
  showRawTrace.value = false
  try {
    const result = await window.electronAPI.traceroute(traceHost.value, traceMaxHops.value)
    traceResult.value = result
  } catch (e) {
    ElMessage.error('路由追踪失败: ' + (e.message || e))
  } finally {
    traceLoading.value = false
  }
}

async function runDnsQuery() {
  if (!dnsDomain.value) return
  dnsLoading.value = true
  dnsResult.value = null
  try {
    const result = await window.electronAPI.dnsQuery(dnsDomain.value, dnsRecordType.value)
    dnsResult.value = result
  } catch (e) {
    ElMessage.error('DNS 查询失败: ' + (e.message || e))
  } finally {
    dnsLoading.value = false
  }
}

async function runPortScan() {
  if (!scanHost.value) return
  scanLoading.value = true
  scanResult.value = null
  try {
    let ports
    if (useCommonPorts.value) {
      ports = COMMON_PORTS.map(p => p.port)
    } else {
      ports = customPorts.value.split(/[,，\s]+/).map(Number).filter(n => n > 0 && n <= 65535)
    }
    if (!ports.length) {
      ElMessage.warning('请选择或输入端口')
      scanLoading.value = false
      return
    }
    const result = await window.electronAPI.portScan(scanHost.value, ports)
    scanResult.value = result
  } catch (e) {
    ElMessage.error('端口扫描失败: ' + (e.message || e))
  } finally {
    scanLoading.value = false
  }
}

async function runConnectivity() {
  connLoading.value = true
  connResult.value = null
  try {
    const result = await window.electronAPI.checkConnectivity()
    connResult.value = result
  } catch (e) {
    ElMessage.error('连通性测试失败')
  } finally {
    connLoading.value = false
  }
}

async function runIpLookup() {
  ipLoading.value = true
  ipResult.value = null
  try {
    const ipData = await window.electronAPI.getPublicIp()
    const ip = ipData?.ip
    if (!ip) {
      ElMessage.error('无法获取公网 IP')
      return
    }
    const location = await window.electronAPI.getIpLocation(ip)
    ipResult.value = location
  } catch (e) {
    ElMessage.error('IP 定位失败')
  } finally {
    ipLoading.value = false
  }
}

async function runResponseTime() {
  openInputDialog('网站响应时间测试', '请输入 URL，如 https://www.baidu.com', async (url) => {
    respLoading.value = true
    respResult.value = null
    try {
      const result = await window.electronAPI.websiteResponseTime(url)
      respResult.value = result
    } catch (e) {
      ElMessage.error('响应时间测试失败')
    } finally {
      respLoading.value = false
    }
  })
}

async function runHttpHeaders() {
  openInputDialog('HTTP 头信息查看', '请输入 URL，如 https://www.baidu.com', async (url) => {
    headerLoading.value = true
    headerResult.value = null
    try {
      const result = await window.electronAPI.getHttpHeaders(url)
      headerResult.value = result
    } catch (e) {
      ElMessage.error('获取头信息失败')
    } finally {
      headerLoading.value = false
    }
  })
}

async function runOneClick() {
  oneClickRunning.value = true
  oneClickResult.value = null
  try {
    const result = await window.electronAPI.runOneClickDiagnosis()
    oneClickResult.value = result
  } catch (e) {
    ElMessage.error('一键诊断失败: ' + (e.message || e))
  } finally {
    oneClickRunning.value = false
  }
}
</script>

<style lang="scss" scoped>
.diagnosis-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 0;
  display: flex;
  align-items: center;
  gap: 8px;

  .icon {
    color: var(--accent);
  }
}

.section-subtitle {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
}

.diagnosis-layout {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.left-panel,
.right-panel {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  min-height: 0;
  overflow: hidden;
}

.tool-form {
  margin-bottom: 12px;
}

.form-row {
  display: flex;
  gap: 8px;
  align-items: center;

  .el-input {
    flex: 1;
  }
}

.form-option {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 8px;
}

.port-select {
  display: flex;
  align-items: center;
  margin-top: 8px;
}

.result-card {
  margin-top: 8px;
}

.stat-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px 4px;
  background: var(--bg-secondary);
  border-radius: 8px;
}

.stat-label {
  font-size: 11px;
  color: var(--text-secondary);
  margin-bottom: 4px;
}

.stat-value {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;

  &.accent {
    color: var(--accent);
  }

  &.success {
    color: var(--success);
  }

  &.danger {
    color: var(--danger);
  }
}

.status-tag {
  font-size: 12px;
  font-weight: 600;
  padding: 2px 10px;
  border-radius: 10px;

  &.ok {
    background: rgba(103, 194, 58, 0.12);
    color: #67c23a;
  }

  &.timeout {
    background: rgba(245, 108, 108, 0.12);
    color: #f56c6c;
  }
}

.port-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;

  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }

  &.open {
    color: #67c23a;
    .status-dot { background: #67c23a; box-shadow: 0 0 6px rgba(103, 194, 58, 0.5); }
  }

  &.closed {
    color: #f56c6c;
    .status-dot { background: #f56c6c; }
  }

  &.filtered {
    color: #e6a23c;
    .status-dot { background: #e6a23c; }
  }
}

.raw-output {
  margin-top: 10px;
}

.raw-toggle {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--accent);
  cursor: pointer;
  padding: 4px 0;

  &:hover {
    text-decoration: underline;
  }
}

.raw-content {
  margin-top: 6px;
  padding: 10px;
  background: var(--bg-secondary);
  border-radius: 8px;
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
  font-size: 11px;
  color: var(--text-secondary);
  max-height: 160px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-all;
}

.text-muted {
  color: var(--text-secondary);
}

.mono {
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
  font-size: 13px;
  letter-spacing: 0.3px;
}

.error-msg {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--danger);
  font-size: 13px;
  padding: 10px;
  background: rgba(245, 108, 108, 0.08);
  border-radius: 8px;
}

.advanced-tools {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.advanced-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 12px;
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: var(--bg-card-hover);
    border-color: var(--accent);
    transform: translateY(-1px);
    box-shadow: var(--shadow);
  }

  &.running {
    pointer-events: none;
    opacity: 0.7;
  }
}

.advanced-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 212, 255, 0.1);
  color: var(--accent);
  flex-shrink: 0;
}

.advanced-info {
  flex: 1;
  min-width: 0;
}

.advanced-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.advanced-desc {
  font-size: 11px;
  color: var(--text-secondary);
  margin-top: 2px;
}

.advanced-results {
  margin-top: 12px;
  max-height: 300px;
  overflow-y: auto;
}

.result-block {
  margin-bottom: 12px;

  &:last-child {
    margin-bottom: 0;
  }
}

.result-block-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border);
}

.conn-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.conn-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  padding: 6px 10px;
  background: var(--bg-secondary);
  border-radius: 6px;
}

.conn-status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;

  &.ok {
    background: #67c23a;
    box-shadow: 0 0 6px rgba(103, 194, 58, 0.5);
  }

  &.fail {
    background: #f56c6c;
    box-shadow: 0 0 6px rgba(245, 108, 108, 0.4);
  }
}

.conn-name {
  flex: 1;
  color: var(--text-primary);
  font-weight: 500;
}

.conn-latency {
  color: var(--accent);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
  font-size: 12px;
}

.conn-error {
  color: var(--danger);
  font-size: 12px;
}

.ip-info-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  padding: 4px 0;
}

.info-label {
  color: var(--text-secondary);
  flex-shrink: 0;
}

.info-value {
  color: var(--text-primary);
  font-weight: 500;
  text-align: right;

  &.accent {
    color: var(--accent);
  }

  &.danger {
    color: var(--danger);
  }

  &.success {
    color: var(--success);
  }
}

.resp-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.header-status {
  font-size: 13px;
  margin-bottom: 8px;
  color: var(--text-primary);
}

.header-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 200px;
  overflow-y: auto;
}

.header-row {
  display: flex;
  gap: 10px;
  font-size: 12px;
  padding: 4px 8px;
  background: var(--bg-secondary);
  border-radius: 4px;
}

.header-key {
  color: var(--accent);
  font-weight: 600;
  flex-shrink: 0;
  min-width: 120px;
}

.header-val {
  color: var(--text-secondary);
  word-break: break-all;
}

.one-click-section {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
}

.one-click-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.one-click-body {
  display: flex;
  gap: 20px;
  align-items: flex-start;
}

.one-click-btn {
  width: 140px;
  height: 140px;
  border-radius: 50%;
  border: 3px solid var(--accent);
  background: rgba(0, 212, 255, 0.06);
  color: var(--accent);
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.3s;
  flex-shrink: 0;
  letter-spacing: 1px;

  &:hover:not(:disabled) {
    background: rgba(0, 212, 255, 0.12);
    box-shadow: 0 0 30px rgba(0, 212, 255, 0.25);
    transform: scale(1.03);
  }

  &:active:not(:disabled) {
    transform: scale(0.98);
  }

  &:disabled {
    cursor: not-allowed;
  }

  &.running {
    border-color: var(--warning);
    color: var(--warning);
    animation: pulse-ring 1.5s ease-out infinite;
  }
}

@keyframes pulse-ring {
  0% { box-shadow: 0 0 0 0 rgba(230, 162, 60, 0.3); }
  70% { box-shadow: 0 0 0 15px rgba(230, 162, 60, 0); }
  100% { box-shadow: 0 0 0 0 rgba(230, 162, 60, 0); }
}

.diagnosis-report {
  flex: 1;
  min-width: 0;
}

.report-overall {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 18px;
  border-radius: 10px;
  margin-bottom: 14px;

  &.ok {
    background: rgba(103, 194, 58, 0.08);
    border: 1px solid rgba(103, 194, 58, 0.2);
  }

  &.warning {
    background: rgba(230, 162, 60, 0.08);
    border: 1px solid rgba(230, 162, 60, 0.2);
  }

  &.error {
    background: rgba(245, 108, 108, 0.08);
    border: 1px solid rgba(245, 108, 108, 0.2);
  }

  .overall-icon {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &.ok .overall-icon { background: rgba(103, 194, 58, 0.15); color: #67c23a; }
  &.warning .overall-icon { background: rgba(230, 162, 60, 0.15); color: #e6a23c; }
  &.error .overall-icon { background: rgba(245, 108, 108, 0.15); color: #f56c6c; }
}

.overall-text {
  flex: 1;
}

.overall-label {
  font-size: 12px;
  color: var(--text-secondary);
}

.overall-value {
  font-size: 18px;
  font-weight: 700;
}

.report-overall.ok .overall-value { color: #67c23a; }
.report-overall.warning .overall-value { color: #e6a23c; }
.report-overall.error .overall-value { color: #f56c6c; }

.overall-time {
  font-size: 11px;
  color: var(--text-secondary);
}

.report-items {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 14px;
}

.report-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  background: var(--bg-secondary);
  border-radius: 8px;
  border-left: 3px solid transparent;

  &.ok {
    border-left-color: #67c23a;
    .item-icon { color: #67c23a; }
  }

  &.warning {
    border-left-color: #e6a23c;
    .item-icon { color: #e6a23c; }
  }

  &.error {
    border-left-color: #f56c6c;
    .item-icon { color: #f56c6c; }
  }
}

.item-icon {
  flex-shrink: 0;
}

.item-info {
  flex: 1;
  min-width: 0;
}

.item-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.item-detail {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 10px;
  border-radius: 10px;
  flex-shrink: 0;

  &.ok {
    background: rgba(103, 194, 58, 0.12);
    color: #67c23a;
  }

  &.warning {
    background: rgba(230, 162, 60, 0.12);
    color: #e6a23c;
  }

  &.error {
    background: rgba(245, 108, 108, 0.12);
    color: #f56c6c;
  }
}

.report-suggestions {
  background: var(--bg-secondary);
  border-radius: 10px;
  padding: 14px;
}

.suggestions-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--warning);
  margin-bottom: 10px;
}

.suggestion-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12px;
  color: var(--text-primary);
  margin-bottom: 8px;

  &:last-child {
    margin-bottom: 0;
  }
}

.suggestion-index {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgba(230, 162, 60, 0.15);
  color: #e6a23c;
  font-weight: 700;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.suggestion-text {
  line-height: 20px;
}

.dns-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 4px;
}
</style>
