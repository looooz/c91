const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  getNetworkInterfaces: () => ipcRenderer.invoke('get-network-interfaces'),
  getNetworkStats: () => ipcRenderer.invoke('get-network-stats'),
  getNetworkConnections: () => ipcRenderer.invoke('get-network-connections'),
  getWifiConnections: () => ipcRenderer.invoke('get-wifi-connections'),
  getWifiNetworks: () => ipcRenderer.invoke('get-wifi-networks'),
  getCurrentSpeed: () => ipcRenderer.invoke('get-current-speed'),

  speedTestDownload: (threads, duration) => ipcRenderer.invoke('speed-test-download', { threads, duration }),
  speedTestUpload: (threads, duration) => ipcRenderer.invoke('speed-test-upload', { threads, duration }),
  speedTestPing: (host, count) => ipcRenderer.invoke('speed-test-ping', { host, count }),
  traceroute: (host, maxHops) => ipcRenderer.invoke('traceroute', { host, maxHops }),
  dnsQuery: (domain, type) => ipcRenderer.invoke('dns-query', { domain, type }),
  portScan: (host, ports) => ipcRenderer.invoke('port-scan', { host, ports }),
  getHttpHeaders: (url) => ipcRenderer.invoke('get-http-headers', { url }),
  checkConnectivity: () => ipcRenderer.invoke('check-connectivity'),
  getPublicIp: () => ipcRenderer.invoke('get-public-ip'),
  getIpLocation: (ip) => ipcRenderer.invoke('get-ip-location', { ip }),
  websiteResponseTime: (url) => ipcRenderer.invoke('website-response-time', { url }),
  runOneClickDiagnosis: () => ipcRenderer.invoke('run-one-click-diagnosis'),

  getStoreValue: (key) => ipcRenderer.invoke('get-store-value', key),
  setStoreValue: (key, value) => ipcRenderer.invoke('set-store-value', key, value),
  deleteStoreValue: (key) => ipcRenderer.invoke('delete-store-value', key),
  saveTestRecord: (record) => ipcRenderer.invoke('save-test-record', record),
  getTestHistory: () => ipcRenderer.invoke('get-test-history'),

  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close'),
  windowIsMaximized: () => ipcRenderer.invoke('window-is-maximized'),
  toggleFloatingWindow: () => ipcRenderer.invoke('toggle-floating-window'),
  setFloatingOpacity: (opacity) => ipcRenderer.invoke('set-floating-opacity', opacity),
  setFloatingAlwaysOnTop: (flag) => ipcRenderer.invoke('set-floating-always-on-top', flag),
  triggerQuickTest: () => ipcRenderer.invoke('trigger-quick-test'),
  getProcesses: () => ipcRenderer.invoke('get-processes'),
  showNotification: (title, body) => ipcRenderer.invoke('show-notification', { title, body }),
  getOsInfo: () => ipcRenderer.invoke('get-os-info'),
  focusMainWindow: () => ipcRenderer.invoke('focus-main-window'),

  onNetworkSpeedUpdate: (callback) => {
    const listener = (event, data) => callback(data)
    ipcRenderer.on('network-speed-update', listener)
    return () => ipcRenderer.removeListener('network-speed-update', listener)
  },
  onSpeedTestProgress: (callback) => {
    const listener = (event, data) => callback(data)
    ipcRenderer.on('speed-test-progress', listener)
    return () => ipcRenderer.removeListener('speed-test-progress', listener)
  },
  onPingProgress: (callback) => {
    const listener = (event, data) => callback(data)
    ipcRenderer.on('ping-progress', listener)
    return () => ipcRenderer.removeListener('ping-progress', listener)
  },
  onQuickTest: (callback) => {
    const listener = () => callback()
    ipcRenderer.on('quick-test', listener)
    return () => ipcRenderer.removeListener('quick-test', listener)
  },

  removeNetworkSpeedListener: () => ipcRenderer.removeAllListeners('network-speed-update'),
  removeSpeedTestListener: () => ipcRenderer.removeAllListeners('speed-test-progress'),
  removePingProgressListener: () => ipcRenderer.removeAllListeners('ping-progress'),
  removeQuickTestListener: () => ipcRenderer.removeAllListeners('quick-test'),

  clearAllData: () => ipcRenderer.invoke('clear-all-data')
})
