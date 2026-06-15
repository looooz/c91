<template>
  <div class="floating-window" @click="openMainWindow">
    <div class="speed-row">
      <span class="arrow down">↓</span>
      <span class="speed-value download">{{ formatSpeed(downloadSpeed) }}</span>
    </div>
    <div class="speed-row">
      <span class="arrow up">↑</span>
      <span class="speed-value upload">{{ formatSpeed(uploadSpeed) }}</span>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { formatSpeed } from '@/utils/helpers'

const downloadSpeed = ref(0)
const uploadSpeed = ref(0)

function onSpeedUpdate(data) {
  downloadSpeed.value = data.downloadSpeed || 0
  uploadSpeed.value = data.uploadSpeed || 0
}

function openMainWindow() {
  window.electronAPI?.focusMainWindow?.()
}

onMounted(() => {
  if (window.electronAPI?.onNetworkSpeedUpdate) {
    window.electronAPI.onNetworkSpeedUpdate(onSpeedUpdate)
  }
})

onUnmounted(() => {
  if (window.electronAPI?.removeNetworkSpeedListener) {
    window.electronAPI.removeNetworkSpeedListener()
  }
})
</script>

<style lang="scss" scoped>
.floating-window {
  width: 180px;
  height: 80px;
  background: rgba(15, 15, 35, 0.65);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(0, 212, 255, 0.15);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 8px 14px;
  gap: 4px;
  cursor: pointer;
  user-select: none;
  transition: background 0.2s, border-color 0.2s;

  &:hover {
    background: rgba(15, 15, 35, 0.8);
    border-color: rgba(0, 212, 255, 0.35);
  }
}

.speed-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.arrow {
  font-size: 14px;
  font-weight: 700;
  flex-shrink: 0;
  width: 16px;
  text-align: center;

  &.down {
    color: #00d4ff;
  }

  &.up {
    color: #e6a23c;
  }
}

.speed-value {
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  &.download {
    color: #00d4ff;
  }

  &.upload {
    color: #e6a23c;
  }
}
</style>
