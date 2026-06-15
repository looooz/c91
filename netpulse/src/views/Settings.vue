<template>
  <div class="page-container settings-page">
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
          <el-radio-group v-model="settingsStore.settingsStore.settings.value.value.testDuration" size="small">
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
          <el-radio-group v-model="settingsStore.settings.value.threads" size="small">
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
          <el-select v-model="settingsStore.settings.value.autoTestInterval" size="small" style="width: 160px">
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
          <el-select v-model="settingsStore.settings.value.testFileSize" size="small" style="width: 160px">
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
          <el-radio-group v-model="settingsStore.settings.value.theme" size="small">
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
          <el-switch v-model="settingsStore.settings.value.floatingWindow" />
        </div>
        <div class="setting-row">
          <div class="setting-label">
            <span class="label-text">悬浮窗透明度</span>
            <span class="label-desc">调整悬浮窗的不透明度</span>
          </div>
          <div class="slider-control">
            <el-slider
              v-model="settingsStore.settings.value.floatingOpacity"
              :min="0.3"
              :max="1"
              :step="0.05"
              :show-tooltip="false"
              style="width: 140px"
            />
            <span class="slider-value">{{ (settingsStore.settings.value?.floatingOpacity ?? 0).toFixed(2) }}</span>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-label">
            <span class="label-text">图表主题</span>
            <span class="label-desc">数据图表的配色方案</span>
          </div>
          <el-radio-group v-model="settingsStore.settings.value.chartTheme" size="small">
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
          <el-switch v-model="settingsStore.settings.value.testCompleteNotify" />
        </div>
        <div class="setting-row">
          <div class="setting-label">
            <span class="label-text">速度预警</span>
            <span class="label-desc">网速低于阈值时告警</span>
          </div>
          <div class="toggle-with-input">
            <el-switch v-model="settingsStore.settings.value.speedAlertEnabled" />
            <el-input-number
              v-if="settingsStore.settings.value.speedAlertEnabled"
              v-model="settingsStore.settings.value.speedAlertThreshold"
              :min="1"
              :max="1000"
              size="small"
              style="width: 120px; margin-left: 12px"
            />
            <span v-if="settingsStore.settings.value.speedAlertEnabled" class="input-suffix">Mbps</span>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-label">
            <span class="label-text">延迟预警</span>
            <span class="label-desc">延迟高于阈值时告警</span>
          </div>
          <div class="toggle-with-input">
            <el-switch v-model="settingsStore.settings.value.latencyAlertEnabled" />
            <el-input-number
              v-if="settingsStore.settings.value.latencyAlertEnabled"
              v-model="settingsStore.settings.value.latencyAlertThreshold"
              :min="1"
              :max="5000"
              size="small"
              style="width: 120px; margin-left: 12px"
            />
            <span v-if="settingsStore.settings.value.latencyAlertEnabled" class="input-suffix">ms</span>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-label">
            <span class="label-text">断网告警</span>
            <span class="label-desc">检测到断网时发送告警</span>
          </div>
          <el-switch v-model="settingsStore.settings.value.disconnectAlertEnabled" />
        </div>
        <div class="setting-row">
          <div class="setting-label">
            <span class="label-text">月流量限制</span>
            <span class="label-desc">设置每月流量上限</span>
          </div>
          <div class="toggle-with-input">
            <el-input-number
              v-model="settingsStore.settings.value.monthlyTrafficLimit"
              :min="0"
              :max="10000"
              size="small"
              style="width: 120px"
            />
            <span class="input-suffix">GB</span>
            <span class="limit-hint">{{ (settingsStore.settings.value?.monthlyTrafficLimit ?? 0) === 0 ? '不限制' : '' }}</span>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-label">
            <span class="label-text">日流量告警</span>
            <span class="label-desc">每日流量超过阈值时告警</span>
          </div>
          <div class="toggle-with-input">
            <el-switch v-model="settingsStore.settings.value.dailyTrafficAlertEnabled" />
            <el-input-number
              v-if="settingsStore.settings.value.dailyTrafficAlertEnabled"
              v-model="settingsStore.settings.value.dailyTrafficThreshold"
              :min="0.1"
              :max="1000"
              :step="0.5"
              :precision="1"
              size="small"
              style="width: 120px; margin-left: 12px"
            />
            <span v-if="settingsStore.settings.value.dailyTrafficAlertEnabled" class="input-suffix">GB</span>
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
          <el-switch v-model="settingsStore.settings.value.autoStart" />
        </div>
        <div class="setting-row">
          <div class="setting-label">
            <span class="label-text">悬浮窗置顶</span>
            <span class="label-desc">悬浮窗始终保持在最前面</span>
          </div>
          <el-switch v-model="settingsStore.settings.value.floatingAlwaysOnTop" />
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
  </div>
</template>

<script setup>
import { onMounted, watch, ref } from 'vue'
import { Odometer, Brush, Bell, Monitor, InfoFilled, Delete } from '@element-plus/icons-vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import { useSettingsStore } from '@/store'

const settingsStore = useSettingsStore()
const saveTimer = ref(null)

onMounted(() => {
  try {
    if (settingsStore.isLoading) return
    settingsStore.loadSettings()
  } catch (e) { /* ignore */ }
})

watch(() => settingsStore.settingsStore.settings.value.value, () => {
  if (settingsStore.isLoading || settingsStore.isSaving) return
  if (saveTimer.value) clearTimeout(saveTimer.value)
  saveTimer.value = setTimeout(() => {
    settingsStore.saveSettings()
    saveTimer.value = null
  }, 400)
}, { deep: true })

watch(() => settingsStore.settingsStore.settings.value.value.floatingWindow, (val) => {
  if (!window.electronAPI?.toggleFloatingWindow) return
  window.electronAPI.toggleFloatingWindow().then((opened) => {
    if (opened !== val) {
      settingsStore.settingsStore.settings.value.value.floatingWindow = opened
    }
  }).catch(() => {})
})

watch(() => settingsStore.settingsStore.settings.value.value.floatingOpacity, (val) => {
  try {
    window.electronAPI?.setFloatingOpacity?.(val)
  } catch (e) { /* ignore */ }
})

watch(() => settingsStore.settingsStore.settings.value.value.floatingAlwaysOnTop, (val) => {
  try {
    window.electronAPI?.setFloatingAlwaysOnTop?.(val)
  } catch (e) { /* ignore */ }
})

watch(() => settingsStore.settingsStore.settings.value.value.autoStart, (val) => {
  if (!window.electronAPI?.setAutoStart) return
  window.electronAPI.setAutoStart(val).catch(() => {})
})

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
      await window.electronAPI?.clearAllData?.()
      ElMessage.success('数据已清除')
    } catch (e) {
      ElMessage.error('清除数据失败')
    }
  } catch {
    // cancelled
  }
}
</script>

<style lang="scss" scoped>
.settings-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 800px;
}

.settings-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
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
</style>
