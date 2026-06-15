<template>
  <div class="page-container settings-page">
    <template v-if="!hasError">
      <div class="settings-header">
        <div>
          <h2 class="page-title">系统设置</h2>
          <p class="page-desc">自定义测速、外观、通知等参数，修改后点击保存按钮生效。</p>
        </div>
        <div class="header-actions">
          <el-button :icon="RefreshLeft" size="default" @click="handleReset">重置默认</el-button>
          <el-button
            type="primary"
            :icon="Check"
            size="default"
            :loading="isSaving"
            @click="handleSave"
          >保存设置</el-button>
        </div>
      </div>

      <div class="settings-section">
        <div class="section-title">
          <el-icon :size="20" class="icon"><Odometer /></el-icon>
          测试设置
        </div>
        <div class="settings-card">
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">测试时长</span>
              <span class="label-desc">每次测速的持续时间</span>
            </div>
            <el-radio-group v-model="local.testDuration" size="small">
              <el-radio-button :value="5">5s</el-radio-button>
              <el-radio-button :value="10">10s</el-radio-button>
              <el-radio-button :value="15">15s</el-radio-button>
              <el-radio-button :value="0">Auto</el-radio-button>
            </el-radio-group>
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">并发线程</span>
              <span class="label-desc">测速时使用的线程数量</span>
            </div>
            <el-radio-group v-model="local.threads" size="small">
              <el-radio-button :value="2">2</el-radio-button>
              <el-radio-button :value="4">4</el-radio-button>
              <el-radio-button :value="8">8</el-radio-button>
              <el-radio-button :value="16">16</el-radio-button>
            </el-radio-group>
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">自动测速间隔</span>
              <span class="label-desc">定时执行网络测速</span>
            </div>
            <el-select v-model="local.autoTestInterval" size="small" style="width: 160px">
              <el-option :value="0" label="关闭" />
              <el-option :value="3600" label="每小时" />
              <el-option :value="86400" label="每天" />
            </el-select>
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">测试文件大小</span>
              <span class="label-desc">测速下载的文件大小</span>
            </div>
            <el-select v-model="local.testFileSize" size="small" style="width: 160px">
              <el-option :value="1" label="1 MB" />
              <el-option :value="5" label="5 MB" />
              <el-option :value="10" label="10 MB" />
              <el-option :value="25" label="25 MB" />
              <el-option :value="50" label="50 MB" />
            </el-select>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <div class="section-title">
          <el-icon :size="20" class="icon"><Brush /></el-icon>
          外观设置
        </div>
        <div class="settings-card">
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">主题</span>
              <span class="label-desc">应用界面主题风格</span>
            </div>
            <el-radio-group v-model="local.theme" size="small" @change="handlePreviewTheme">
              <el-radio-button value="dark">深色</el-radio-button>
              <el-radio-button value="light">浅色</el-radio-button>
              <el-radio-button value="system">跟随系统</el-radio-button>
            </el-radio-group>
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">悬浮窗样式</span>
              <span class="label-desc">显示桌面悬浮速度窗口</span>
            </div>
            <el-switch v-model="local.floatingWindow" @change="handleToggleFloating" />
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">悬浮窗透明度</span>
              <span class="label-desc">调整悬浮窗的不透明度</span>
            </div>
            <div class="slider-control">
              <el-slider
                v-model="local.floatingOpacity"
                :min="0.3"
                :max="1"
                :step="0.05"
                :show-tooltip="false"
                style="width: 140px"
                @change="handleChangeOpacity"
              />
              <span class="slider-value">{{ safeFixed(local.floatingOpacity, 2) }}</span>
            </div>
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">图表主题</span>
              <span class="label-desc">数据图表的配色方案</span>
            </div>
            <el-radio-group v-model="local.chartTheme" size="small">
              <el-radio-button value="dark">深色</el-radio-button>
              <el-radio-button value="light">浅色</el-radio-button>
            </el-radio-group>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <div class="section-title">
          <el-icon :size="20" class="icon"><Bell /></el-icon>
          通知设置
        </div>
        <div class="settings-card">
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">测速完成通知</span>
              <span class="label-desc">测速结束后发送通知</span>
            </div>
            <el-switch v-model="local.testCompleteNotify" />
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">速度预警</span>
              <span class="label-desc">网速低于阈值时告警</span>
            </div>
            <div class="toggle-with-input">
              <el-switch v-model="local.speedAlertEnabled" />
              <el-input-number
                v-if="local.speedAlertEnabled"
                v-model="local.speedAlertThreshold"
                :min="1"
                :max="1000"
                size="small"
                style="width: 120px; margin-left: 12px"
              />
              <span v-if="local.speedAlertEnabled" class="input-suffix">Mbps</span>
            </div>
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">延迟预警</span>
              <span class="label-desc">延迟高于阈值时告警</span>
            </div>
            <div class="toggle-with-input">
              <el-switch v-model="local.latencyAlertEnabled" />
              <el-input-number
                v-if="local.latencyAlertEnabled"
                v-model="local.latencyAlertThreshold"
                :min="1"
                :max="5000"
                size="small"
                style="width: 120px; margin-left: 12px"
              />
              <span v-if="local.latencyAlertEnabled" class="input-suffix">ms</span>
            </div>
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">断网告警</span>
              <span class="label-desc">检测到断网时发送告警</span>
            </div>
            <el-switch v-model="local.disconnectAlertEnabled" />
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">月流量限制</span>
              <span class="label-desc">设置每月流量上限</span>
            </div>
            <div class="toggle-with-input">
              <el-input-number
                v-model="local.monthlyTrafficLimit"
                :min="0"
                :max="10000"
                size="small"
                style="width: 120px"
              />
              <span class="input-suffix">GB</span>
              <span class="limit-hint">{{ local.monthlyTrafficLimit === 0 ? '不限制' : '' }}</span>
            </div>
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">日流量告警</span>
              <span class="label-desc">每日流量超过阈值时告警</span>
            </div>
            <div class="toggle-with-input">
              <el-switch v-model="local.dailyTrafficAlertEnabled" />
              <el-input-number
                v-if="local.dailyTrafficAlertEnabled"
                v-model="local.dailyTrafficThreshold"
                :min="0.1"
                :max="1000"
                :step="0.5"
                :precision="1"
                size="small"
                style="width: 120px; margin-left: 12px"
              />
              <span v-if="local.dailyTrafficAlertEnabled" class="input-suffix">GB</span>
            </div>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <div class="section-title">
          <el-icon :size="20" class="icon"><Monitor /></el-icon>
          系统设置
        </div>
        <div class="settings-card">
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">开机自启动</span>
              <span class="label-desc">系统启动时自动运行</span>
            </div>
            <el-switch v-model="local.autoStart" @change="handleToggleAutoStart" />
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">悬浮窗置顶</span>
              <span class="label-desc">悬浮窗始终保持在最前面</span>
            </div>
            <el-switch v-model="local.floatingAlwaysOnTop" @change="handleToggleAlwaysOnTop" />
          </div>
          <div class="setting-row">
            <div class="setting-label">
              <span class="label-text">清除所有数据</span>
              <span class="label-desc">删除全部历史记录和配置</span>
            </div>
            <el-button type="danger" size="small" @click="handleClearData">
              <el-icon :size="14"><Delete /></el-icon>
              清除数据
            </el-button>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <div class="section-title">
          <el-icon :size="20" class="icon"><InfoFilled /></el-icon>
          关于
        </div>
        <div class="settings-card about-card">
          <div class="about-row">
            <span class="about-label">应用名称</span>
            <span class="about-value app-name">NetPulse</span>
          </div>
          <div class="about-row">
            <span class="about-label">版本</span>
            <span class="about-value">1.0.0</span>
          </div>
          <div class="about-row">
            <span class="about-label">技术栈</span>
            <span class="about-value">Electron + Vue 3 + Element Plus</span>
          </div>
        </div>
      </div>
    </template>

    <div v-else class="error-fallback">
      <el-icon :size="48" color="#f56c6c"><Warning /></el-icon>
      <h3>设置模块出现异常</h3>
      <p>请尝试刷新页面或重新启动应用。若问题持续，请清除缓存后重试。</p>
      <el-button type="primary" @click="forceReload">恢复默认并重新加载</el-button>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted, onErrorCaptured, computed, nextTick } from 'vue'
import {
  Odometer, Brush, Bell, Monitor, InfoFilled, Delete, Check, RefreshLeft, Warning
} from '@element-plus/icons-vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import { useSettingsStore } from '@/store'

const DEFAULT_SETTINGS = {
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
}

const settingsStore = useSettingsStore()

const local = reactive({ ...DEFAULT_SETTINGS })
const isSaving = ref(false)
const hasError = ref(false)
const isLoaded = ref(false)
let savedTheme = 'dark'

function safeFixed(val, decimals) {
  const n = Number(val)
  if (!isFinite(n)) return '0.00'
  return n.toFixed(decimals || 0)
}

function mergeDefaults(raw) {
  const out = { ...DEFAULT_SETTINGS }
  if (raw && typeof raw === 'object') {
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      if (k in raw && raw[k] !== undefined && raw[k] !== null) {
        const tDef = typeof DEFAULT_SETTINGS[k]
        const tRaw = typeof raw[k]
        if (tDef === tRaw) out[k] = raw[k]
        else if (tDef === 'number') {
          const n = Number(raw[k])
          if (isFinite(n)) out[k] = n
        } else if (tDef === 'boolean') {
          out[k] = !!raw[k]
        } else if (tDef === 'string') {
          out[k] = String(raw[k])
        }
      }
    }
  }
  return out
}

async function loadFromStore() {
  let saved = null
  try {
    if (window.electronAPI?.getStoreValue) {
      saved = await window.electronAPI.getStoreValue('settings')
    }
  } catch (e) { /* ignore */ }
  const merged = mergeDefaults(saved)
  for (const k of Object.keys(DEFAULT_SETTINGS)) {
    local[k] = merged[k]
  }
  savedTheme = merged.theme
  isLoaded.value = true
}

function handlePreviewTheme(val) {
  try {
    const root = document.documentElement
    if (val === 'dark') {
      root.classList.add('dark')
    } else if (val === 'light') {
      root.classList.remove('dark')
    } else if (val === 'system') {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        root.classList.add('dark')
      } else {
        root.classList.remove('dark')
      }
    }
  } catch (e) { /* ignore */ }
}

function handleToggleFloating(val) {
  try {
    if (!window.electronAPI?.toggleFloatingWindow) return
    window.electronAPI.toggleFloatingWindow(val).catch(() => {})
  } catch (e) { /* ignore */ }
}

function handleChangeOpacity(val) {
  try {
    window.electronAPI?.setFloatingOpacity?.(val)
  } catch (e) { /* ignore */ }
}

function handleToggleAlwaysOnTop(val) {
  try {
    window.electronAPI?.setFloatingAlwaysOnTop?.(val)
  } catch (e) { /* ignore */ }
}

function handleToggleAutoStart(val) {
  try {
    if (!window.electronAPI?.setAutoStart) return
    window.electronAPI.setAutoStart(val).catch(() => {})
  } catch (e) { /* ignore */ }
}

async function handleSave() {
  if (isSaving.value) return
  isSaving.value = true
  const toSave = mergeDefaults(local)
  try {
    if (window.electronAPI?.setStoreValue) {
      await window.electronAPI.setStoreValue('settings', toSave)
    }
    try {
      if (settingsStore?.settings?.value) {
        Object.assign(settingsStore.settings.value, toSave)
      }
    } catch (e) { /* ignore store sync fail */ }
    ElMessage.success('设置已保存')
  } catch (e) {
    ElMessage.error('保存失败，请稍后重试')
  } finally {
    setTimeout(() => { isSaving.value = false }, 300)
  }
}

function handleReset() {
  ElMessageBox.confirm(
    '将把所有设置恢复为默认值，是否继续？',
    '确认重置',
    {
      confirmButtonText: '重置为默认',
      cancelButtonText: '取消',
      type: 'warning'
    }
  ).then(() => {
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      local[k] = DEFAULT_SETTINGS[k]
    }
    handlePreviewTheme(local.theme)
    ElMessage.info('已恢复默认设置，记得点击「保存」以持久化')
  }).catch(() => {})
}

async function handleClearData() {
  try {
    await ElMessageBox.confirm(
      '此操作将永久删除所有历史记录和配置数据，是否继续？',
      '确认清除',
      {
        confirmButtonText: '确认清除',
        cancelButtonText: '取消',
        type: 'warning',
        confirmButtonClass: 'el-button--danger'
      }
    )
    try {
      if (window.electronAPI?.clearAllData) {
        await window.electronAPI.clearAllData()
      }
      ElMessage.success('数据已清除')
    } catch (e) {
      ElMessage.error('清除数据失败')
    }
  } catch {
    // cancelled
  }
}

function forceReload() {
  try {
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      local[k] = DEFAULT_SETTINGS[k]
    }
    hasError.value = false
    handlePreviewTheme('dark')
  } catch (e) {
    location.reload()
  }
}

onErrorCaptured((err, instance, info) => {
  console.error('[Settings] errorCaptured:', err, info)
  hasError.value = true
  return false
})

onMounted(async () => {
  try {
    await loadFromStore()
    handlePreviewTheme(local.theme)
  } catch (e) {
    console.error('[Settings] mount failed:', e)
    hasError.value = true
  }
})
</script>

<style lang="scss" scoped>
.settings-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 880px;
}

.settings-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 4px 4px 8px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 4px;
}

.page-title {
  font-size: 22px;
  font-weight: 700;
  margin: 0;
  color: var(--text-primary);
  letter-spacing: 0.3px;
}

.page-desc {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--text-secondary);
}

.header-actions {
  display: flex;
  gap: 10px;
  flex-shrink: 0;
}

.settings-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);

  .icon {
    color: var(--accent);
  }
}

.settings-card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 4px 0;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 20px;
  gap: 16px;

  & + .setting-row {
    border-top: 1px solid var(--border);
  }
}

.setting-label {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.label-text {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
}

.label-desc {
  font-size: 12px;
  color: var(--text-secondary);
}

.slider-control {
  display: flex;
  align-items: center;
  gap: 10px;
}

.slider-value {
  font-size: 12px;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
  min-width: 32px;
  text-align: right;
}

.toggle-with-input {
  display: flex;
  align-items: center;
  gap: 4px;
}

.input-suffix {
  font-size: 12px;
  color: var(--text-secondary);
  margin-left: 4px;
}

.limit-hint {
  font-size: 11px;
  color: var(--info);
  margin-left: 8px;
}

.about-card {
  padding: 8px 0;
}

.about-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;

  & + .about-row {
    border-top: 1px solid var(--border);
  }
}

.about-label {
  font-size: 14px;
  color: var(--text-secondary);
}

.about-value {
  font-size: 14px;
  color: var(--text-primary);
  font-weight: 500;
}

.app-name {
  background: var(--gradient-primary);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  font-size: 16px;
  font-weight: 700;
}

.error-fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 80px 24px;
  min-height: 400px;
  background: var(--bg-card);
  border: 1px dashed var(--border);
  border-radius: var(--radius);

  h3 {
    margin: 0;
    color: var(--text-primary);
    font-size: 18px;
  }

  p {
    margin: 0;
    color: var(--text-secondary);
    font-size: 13px;
    text-align: center;
    max-width: 420px;
  }
}
</style>
