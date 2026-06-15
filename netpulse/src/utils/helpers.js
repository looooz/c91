export function formatSpeed(bytesPerSec) {
  if (!bytesPerSec || bytesPerSec < 0) return '0 B/s'
  if (bytesPerSec < 1024) return bytesPerSec.toFixed(0) + ' B/s'
  if (bytesPerSec < 1024 * 1024) return (bytesPerSec / 1024).toFixed(1) + ' KB/s'
  return (bytesPerSec / 1024 / 1024).toFixed(2) + ' MB/s'
}

export function formatSpeedMbps(bytesPerSec) {
  if (!bytesPerSec || bytesPerSec < 0) return '0 Mbps'
  const mbps = bytesPerSec * 8 / 1024 / 1024
  return mbps.toFixed(2) + ' Mbps'
}

export function formatSpeedValue(bytesPerSec) {
  if (!bytesPerSec || bytesPerSec < 0) return 0
  if (bytesPerSec < 1024) return bytesPerSec
  if (bytesPerSec < 1024 * 1024) return (bytesPerSec / 1024).toFixed(1)
  return (bytesPerSec / 1024 / 1024).toFixed(2)
}

export function formatBytes(bytes) {
  if (!bytes || bytes < 0) return '0 B'
  if (bytes < 1024) return bytes.toFixed(0) + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(2) + ' MB'
  return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB'
}

export function formatLatency(ms) {
  if (ms < 0) return 'N/A'
  return ms.toFixed(0) + ' ms'
}

export function getSignalLevel(dbm) {
  if (dbm >= -50) return { level: 4, text: '极好', color: '#67c23a' }
  if (dbm >= -60) return { level: 3, text: '良好', color: '#95d475' }
  if (dbm >= -70) return { level: 2, text: '一般', color: '#e6a23c' }
  if (dbm >= -80) return { level: 1, text: '较弱', color: '#f56c6c' }
  return { level: 0, text: '极弱', color: '#909399' }
}

export function getSpeedRating(speedMbps) {
  if (speedMbps >= 100) return { text: '极速', color: '#67c23a', icon: '🚀' }
  if (speedMbps >= 50) return { text: '快速', color: '#95d475', icon: '⚡' }
  if (speedMbps >= 20) return { text: '良好', color: '#e6a23c', icon: '👍' }
  if (speedMbps >= 5) return { text: '一般', color: '#f89c30', icon: '😐' }
  return { text: '较慢', color: '#f56c6c', icon: '🐢' }
}

export function formatDate(timestamp) {
  const d = new Date(timestamp)
  return d.toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  })
}

export function formatDuration(seconds) {
  if (seconds < 60) return seconds.toFixed(1) + '秒'
  if (seconds < 3600) return (seconds / 60).toFixed(1) + '分钟'
  return (seconds / 3600).toFixed(1) + '小时'
}

export const SPEED_TEST_SERVERS = [
  { id: 'auto', name: '自动选择（最优节点）', location: '自动', provider: '自动' },
  { id: 'tele2-nl', name: 'Tele2 荷兰', location: '荷兰', provider: 'Tele2', host: 'speedtest.tele2.net' },
  { id: 'ovh-fr', name: 'OVH 法国', location: '法国', provider: 'OVH', host: 'proof.ovh.net' },
  { id: 'cloudflare-us', name: 'Cloudflare 美国', location: '美国', provider: 'Cloudflare', host: '1.1.1.1' },
  { id: 'google-us', name: 'Google DNS', location: '全球', provider: 'Google', host: '8.8.8.8' },
  { id: 'aliyun-cn', name: '阿里云 华东', location: '华东', provider: '阿里云', host: '223.5.5.5' },
  { id: 'tencent-cn', name: '腾讯云 华南', location: '华南', provider: '腾讯', host: '119.29.29.29' },
  { id: 'baidu-cn', name: '百度 北京', location: '北京', provider: '百度', host: '180.76.76.76' }
]

export const COMMON_PORTS = [
  { port: 21, service: 'FTP' },
  { port: 22, service: 'SSH' },
  { port: 23, service: 'Telnet' },
  { port: 25, service: 'SMTP' },
  { port: 53, service: 'DNS' },
  { port: 80, service: 'HTTP' },
  { port: 110, service: 'POP3' },
  { port: 143, service: 'IMAP' },
  { port: 443, service: 'HTTPS' },
  { port: 993, service: 'IMAPS' },
  { port: 995, service: 'POP3S' },
  { port: 3306, service: 'MySQL' },
  { port: 5432, service: 'PostgreSQL' },
  { port: 6379, service: 'Redis' },
  { port: 8080, service: 'HTTP-Alt' },
  { port: 8443, service: 'HTTPS-Alt' },
  { port: 27017, service: 'MongoDB' }
]

export const DNS_RECORD_TYPES = ['A', 'AAAA', 'MX', 'TXT', 'NS', 'CNAME']
