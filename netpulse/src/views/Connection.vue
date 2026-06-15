<template>
  <div class="page-container connection-page">
    <div class="section-title">
      <el-icon :size="20" class="icon"><Connection /></el-icon>
      当前网络连接
    </div>

    <div class="connection-info">
      <div class="info-grid">
        <div class="info-card main-card">
          <div class="info-card-header">
            <div class="network-icon" :class="networkType">
              <el-icon :size="28"><Monitor v-if="networkType === 'ethernet'" /><Iphone v-else /></el-icon>
            </div>
            <div class="network-name-section">
              <div class="network-name">{{ wifiInfo.ssid || '未知网络' }}</div>
              <div class="network-type-badge">{{ networkType === 'ethernet' ? '以太网' : 'WiFi' }}</div>
            </div>
          </div>
          <div class="info-rows">
            <div class="info-row">
              <span class="info-label">信号强度</span>
              <span class="info-value signal-value">
                <el-icon :size="16" :style="{ color: signalInfo.color }">
                  <component :is="signalIcon" />
                </el-icon>
                {{ wifiInfo.signal_level || 'N/A' }} dBm
                <span class="signal-badge" :style="{ background: signalInfo.color + '22', color: signalInfo.color }">{{ signalInfo.text }}</span>
              </span>
            </div>
            <div class="info-row">
              <span class="info-label">连接速度</span>
              <span class="info-value">{{ connectionSpeed }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">频道 / 频段</span>
              <span class="info-value">{{ channelInfo }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">安全协议</span>
              <span class="info-value">{{ wifiInfo.security || 'N/A' }}</span>
            </div>
          </div>
        </div>

        <div class="info-card ip-card">
          <div class="info-card-title">IP 地址</div>
          <div class="info-rows">
            <div class="info-row">
              <span class="info-label">内网 IP</span>
              <span class="info-value mono">{{ defaultInterface.ip4 || 'N/A' }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">外网 IP</span>
              <span class="info-value mono">{{ publicIp || '获取中...' }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">网关</span>
              <span class="info-value mono">{{ defaultInterface.gateway4 || 'N/A' }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">DNS</span>
              <span class="info-value mono">{{ dnsServers }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="signal-meter-section" v-if="networkType === 'wifi'">
        <div class="signal-meter">
          <div class="meter-title">信号强度</div>
          <div class="meter-gauge">
            <div class="meter-track">
              <div class="meter-fill" :style="{ width: signalPercent + '%', background: signalInfo.color }"></div>
            </div>
            <div class="meter-scale">
              <span>-30</span>
              <span>-50</span>
              <span>-70</span>
              <span>-90</span>
            </div>
          </div>
          <div class="meter-value">
            <span class="meter-db" :style="{ color: signalInfo.color }">{{ wifiInfo.signal_level || 'N/A' }} dBm</span>
            <span class="meter-quality" :style="{ color: signalInfo.color }">{{ signalInfo.text }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="section-title" style="margin-top: 24px;">
      <el-icon :size="20" class="icon"><Grid /></el-icon>
      网络适配器
      <el-button class="refresh-btn" :icon="Refresh" size="small" @click="loadData" :loading="loading">刷新</el-button>
    </div>

    <div class="adapter-table-card">
      <el-table :data="adapterList" stripe style="width: 100%" :row-class-name="tableRowClass">
        <el-table-column prop="ifaceName" label="名称" min-width="120">
          <template #default="{ row }">
            <div class="adapter-name">
              <span class="status-dot" :class="row.operstate === 'up' ? 'up' : 'down'"></span>
              {{ row.ifaceName || row.iface }}
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="type" label="类型" width="100">
          <template #default="{ row }">
            <span class="type-badge">{{ getTypeLabel(row.type) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="operstate" label="状态" width="90" align="center">
          <template #default="{ row }">
            <span class="status-tag" :class="row.operstate === 'up' ? 'up' : 'down'">
              {{ row.operstate === 'up' ? '已连接' : '已断开' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="mac" label="MAC 地址" width="160">
          <template #default="{ row }">
            <span class="mono">{{ row.mac || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="ip4" label="IP 地址" width="140">
          <template #default="{ row }">
            <span class="mono">{{ row.ip4 || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="speed" label="速度" width="100" align="center">
          <template #default="{ row }">
            {{ row.speed ? row.speed + ' Mbps' : '-' }}
          </template>
        </el-table-column>
        <el-table-column label="接收 / 发送" min-width="160">
          <template #default="{ row }">
            <div class="traffic-info" v-if="getStats(row.iface)">
              <span class="rx">↓ {{ formatBytes(getStats(row.iface).rx_bytes) }}</span>
              <span class="tx">↑ {{ formatBytes(getStats(row.iface).tx_bytes) }}</span>
            </div>
            <span v-else>-</span>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { Connection, Monitor, Grid, Refresh, Iphone } from '@element-plus/icons-vue'
import { getSignalLevel, formatBytes } from '@/utils/helpers'

const loading = ref(false)
const interfaces = ref([])
const wifiConnections = ref([])
const publicIp = ref('')
const networkStats = ref([])

const defaultInterface = computed(() => {
  return interfaces.value.find(i => i.default) || interfaces.value[0] || {}
})

const networkType = computed(() => {
  if (wifiConnections.value.length > 0) return 'wifi'
  const def = defaultInterface.value
  if (def?.type === 'wired' || def?.type === 'ethernet') return 'ethernet'
  return 'wifi'
})

const wifiInfo = computed(() => {
  return wifiConnections.value[0] || {}
})

const signalInfo = computed(() => {
  const dbm = wifiInfo.value.signal_level
  if (dbm === undefined || dbm === null) return { level: 0, text: '未知', color: '#909399' }
  return getSignalLevel(dbm)
})

const signalIcon = computed(() => {
  const level = signalInfo.value.level
  if (level >= 4) return 'Connection'
  if (level >= 3) return 'Connection'
  if (level >= 2) return 'Connection'
  if (level >= 1) return 'Connection'
  return 'Connection'
})

const signalPercent = computed(() => {
  const dbm = wifiInfo.value.signal_level
  if (dbm === undefined || dbm === null) return 0
  const min = -90
  const max = -30
  const pct = ((dbm - min) / (max - min)) * 100
  return Math.max(0, Math.min(100, pct))
})

const connectionSpeed = computed(() => {
  const wifi = wifiInfo.value
  if (wifi.txRate) return wifi.txRate + ' Mbps'
  const def = defaultInterface.value
  if (def?.speed) return def.speed + ' Mbps'
  return 'N/A'
})

const channelInfo = computed(() => {
  const wifi = wifiInfo.value
  if (!wifi.channel && !wifi.frequency) return 'N/A'
  const ch = wifi.channel || '-'
  const freq = wifi.frequency || '-'
  let band = ''
  if (wifi.frequency) {
    if (wifi.frequency < 3000) band = '2.4 GHz'
    else if (wifi.frequency < 6000) band = '5 GHz'
    else band = '6 GHz'
  }
  return `Ch.${ch}` + (band ? ` / ${band}` : '')
})

const dnsServers = computed(() => {
  const def = defaultInterface.value
  if (def?.dnsSuffix) return def.dnsSuffix
  return 'N/A'
})

const adapterList = computed(() => {
  return interfaces.value.map(iface => {
    const wifi = wifiConnections.value.find(w => w.bssid || w.ssid)
    return {
      ...iface,
      ifaceName: iface.ifaceName || iface.iface
    }
  })
})

function getStats(iface) {
  return networkStats.value.find(s => s.iface === iface)
}

function getTypeLabel(type) {
  const map = {
    wired: '以太网',
    ethernet: '以太网',
    wireless: 'WiFi',
    wifi: 'WiFi',
    virtual: '虚拟',
    loopback: '回环',
    other: '其他'
  }
  return map[type] || type || '其他'
}

function tableRowClass({ row }) {
  return row.operstate === 'up' ? 'row-up' : 'row-down'
}

let refreshTimer = null

async function loadData() {
  loading.value = true
  try {
    const results = await Promise.allSettled([
      window.electronAPI.getNetworkInterfaces(),
      window.electronAPI.getWifiConnections(),
      window.electronAPI.getPublicIp(),
      window.electronAPI.getNetworkStats()
    ])
    if (results[0].status === 'fulfilled') interfaces.value = results[0].value || []
    if (results[1].status === 'fulfilled') wifiConnections.value = results[1].value || []
    if (results[2].status === 'fulfilled') publicIp.value = results[2].value?.ip || ''
    if (results[3].status === 'fulfilled') networkStats.value = results[3].value || []
  } catch (e) { /* ignore */ }
  loading.value = false
}

onMounted(() => {
  loadData()
  refreshTimer = setInterval(loadData, 15000)
})

onUnmounted(() => {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
})
</script>

<style lang="scss" scoped>
.connection-page {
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

.info-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.info-card {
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

.info-card-header {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 16px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border);
}

.network-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;

  &.wifi {
    background: rgba(0, 212, 255, 0.12);
    color: #00d4ff;
  }

  &.ethernet {
    background: rgba(103, 194, 58, 0.12);
    color: #67c23a;
  }
}

.network-name-section {
  flex: 1;
  min-width: 0;
}

.network-name {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.network-type-badge {
  font-size: 12px;
  color: var(--accent);
  margin-top: 2px;
}

.info-card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border);
}

.info-rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
}

.info-label {
  color: var(--text-secondary);
  flex-shrink: 0;
}

.info-value {
  color: var(--text-primary);
  font-weight: 500;
  text-align: right;

  &.mono {
    font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
    font-size: 13px;
    letter-spacing: 0.3px;
  }
}

.signal-value {
  display: flex;
  align-items: center;
  gap: 6px;
}

.signal-badge {
  font-size: 11px;
  padding: 1px 8px;
  border-radius: 10px;
  font-weight: 600;
}

.signal-meter-section {
  margin-top: 12px;
}

.signal-meter {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px;
}

.meter-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 14px;
}

.meter-gauge {
  margin-bottom: 10px;
}

.meter-track {
  height: 12px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
  overflow: hidden;
  position: relative;
}

.meter-fill {
  height: 100%;
  border-radius: 6px;
  transition: width 0.6s ease, background 0.6s ease;
  position: relative;

  &::after {
    content: '';
    position: absolute;
    top: 0;
    right: 0;
    width: 30px;
    height: 100%;
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.3));
    border-radius: 0 6px 6px 0;
  }
}

.meter-scale {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
  font-size: 10px;
  color: var(--text-secondary);
}

.meter-value {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 8px;
}

.meter-db {
  font-size: 20px;
  font-weight: 700;
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
}

.meter-quality {
  font-size: 14px;
  font-weight: 600;
}

.adapter-table-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 4px;
  overflow: hidden;
}

.adapter-name {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;

  &.up {
    background: var(--success);
    box-shadow: 0 0 6px rgba(103, 194, 58, 0.5);
  }

  &.down {
    background: var(--danger);
    box-shadow: 0 0 6px rgba(245, 108, 108, 0.4);
  }
}

.type-badge {
  font-size: 12px;
  color: var(--accent);
}

.status-tag {
  font-size: 12px;
  font-weight: 600;
  padding: 2px 10px;
  border-radius: 10px;

  &.up {
    background: rgba(103, 194, 58, 0.12);
    color: #67c23a;
  }

  &.down {
    background: rgba(245, 108, 108, 0.12);
    color: #f56c6c;
  }
}

.mono {
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
  font-size: 12px;
  letter-spacing: 0.3px;
}

.traffic-info {
  display: flex;
  gap: 12px;
  font-size: 12px;
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;

  .rx {
    color: #00d4ff;
  }

  .tx {
    color: #e6a23c;
  }
}
</style>
