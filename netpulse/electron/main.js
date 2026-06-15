const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, Notification } = require('electron')
const path = require('path')
const si = require('systeminformation')
const Store = require('electron-store')
const { exec, execSync } = require('child_process')
const http = require('http')
const https = require('https')
const dgram = require('dgram')
const dns = require('dns')

const store = new Store({
  defaults: {
    settings: {
      testDuration: 10,
      threads: 4,
      autoTestInterval: 0,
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
    },
    history: [],
    trafficStats: {},
    monthlyTraffic: {}
  }
})

let mainWindow = null
let floatingWindow = null
let tray = null
let networkMonitorInterval = null
let lastRxBytes = 0
let lastTxBytes = 0
let lastMonitorTime = Date.now()
let currentDownloadSpeed = 0
let currentUploadSpeed = 0

const isDev = !app.isPackaged

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    titleBarStyle: 'hidden',
    trafficLightPosition: { x: 12, y: 12 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    backgroundColor: '#1a1a2e',
    show: false
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.on('close', (e) => {
    if (app.quitting) {
      mainWindow = null
    } else {
      e.preventDefault()
      mainWindow.hide()
    }
  })
}

function createFloatingWindow() {
  if (floatingWindow) return

  const display = screen.getPrimaryDisplay()
  floatingWindow = new BrowserWindow({
    width: 260,
    height: 160,
    x: display.bounds.width - 290,
    y: display.bounds.height - 200,
    frame: false,
    transparent: true,
    alwaysOnTop: store.get('settings.floatingAlwaysOnTop', true),
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  floatingWindow.setOpacity(store.get('settings.floatingOpacity', 0.8))

  if (isDev) {
    floatingWindow.loadURL('http://localhost:5173/#/floating')
  } else {
    floatingWindow.loadFile(path.join(__dirname, '../dist/index.html'), { hash: '/floating' })
  }

  floatingWindow.on('closed', () => {
    floatingWindow = null
  })
}

function createTray() {
  const icon = nativeImage.createEmpty()
  tray = new Tray(icon.isEmpty() ? nativeImage.createFromBuffer(createTrayIconBuffer()) : icon)

  const contextMenu = Menu.buildFromTemplate([
    { label: '🚀 快速测速', click: () => { if (mainWindow) mainWindow.webContents.send('quick-test') } },
    { type: 'separator' },
    { label: '📊 显示主窗口', click: () => { if (mainWindow) { mainWindow.show(); mainWindow.focus() } } },
    { label: '🔘 悬浮窗', type: 'checkbox', checked: store.get('settings.floatingWindow'), click: (item) => { 
      store.set('settings.floatingWindow', item.checked)
      if (item.checked) createFloatingWindow()
      else if (floatingWindow) floatingWindow.close()
    }},
    { type: 'separator' },
    { label: '⬇️ 下载: 0 KB/s', id: 'dl-speed', enabled: false },
    { label: '⬆️ 上传: 0 KB/s', id: 'ul-speed', enabled: false },
    { type: 'separator' },
    { label: '退出', click: () => { app.quitting = true; app.quit() } }
  ])

  tray.setToolTip('NetPulse - 网速监控')
  tray.setContextMenu(contextMenu)
  tray.on('click', () => {
    if (mainWindow) { mainWindow.show(); mainWindow.focus() }
  })
}

function createTrayIconBuffer() {
  const size = 16
  const canvas = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4
      const cx = x - size / 2
      const cy = y - size / 2
      const dist = Math.sqrt(cx * cx + cy * cy)
      if (dist < 7 && dist > 3) {
        canvas[idx] = 0
        canvas[idx + 1] = 180
        canvas[idx + 2] = 255
        canvas[idx + 3] = 255
      } else {
        canvas[idx + 3] = 0
      }
    }
  }
  return canvas
}

function startNetworkMonitor() {
  if (networkMonitorInterval) return

  si.networkStats().then(stats => {
    if (stats.length > 0) {
      const total = stats.reduce((acc, s) => ({
        rx_bytes: acc.rx_bytes + (s.rx_bytes || 0),
        tx_bytes: acc.tx_bytes + (s.tx_bytes || 0)
      }), { rx_bytes: 0, tx_bytes: 0 })
      lastRxBytes = total.rx_bytes
      lastTxBytes = total.tx_bytes
      lastMonitorTime = Date.now()
    }
  })

  networkMonitorInterval = setInterval(async () => {
    try {
      const stats = await si.networkStats()
      if (stats.length > 0) {
        const total = stats.reduce((acc, s) => ({
          rx_bytes: acc.rx_bytes + (s.rx_bytes || 0),
          tx_bytes: acc.tx_bytes + (s.tx_bytes || 0)
        }), { rx_bytes: 0, tx_bytes: 0 })

        const now = Date.now()
        const elapsed = (now - lastMonitorTime) / 1000
        if (elapsed > 0) {
          currentDownloadSpeed = (total.rx_bytes - lastRxBytes) / elapsed
          currentUploadSpeed = (total.tx_bytes - lastTxBytes) / elapsed
        }

        lastRxBytes = total.rx_bytes
        lastTxBytes = total.tx_bytes
        lastMonitorTime = now

        const speedData = {
          downloadSpeed: currentDownloadSpeed,
          uploadSpeed: currentUploadSpeed,
          timestamp: now
        }

        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('network-speed-update', speedData)
        }
        if (floatingWindow && !floatingWindow.isDestroyed()) {
          floatingWindow.webContents.send('network-speed-update', speedData)
        }

        if (tray) {
          const dlStr = formatSpeed(currentDownloadSpeed)
          const ulStr = formatSpeed(currentUploadSpeed)
          const dlItem = tray.contextMenu.getMenuItemById('dl-speed')
          const ulItem = tray.contextMenu.getMenuItemById('ul-speed')
          if (dlItem) dlItem.label = `⬇️ 下载: ${dlStr}`
          if (ulItem) ulItem.label = `⬆️ 上传: ${ulStr}`
          tray.setToolTip(`NetPulse\n⬇️ ${dlStr} | ⬆️ ${ulStr}`)
        }

        updateTrafficStats(currentDownloadSpeed, currentUploadSpeed)
        checkAlerts(currentDownloadSpeed, currentUploadSpeed)
      }
    } catch (e) {
      // ignore
    }
  }, 1000)
}

function formatSpeed(bytesPerSec) {
  if (bytesPerSec < 1024) return bytesPerSec.toFixed(0) + ' B/s'
  if (bytesPerSec < 1024 * 1024) return (bytesPerSec / 1024).toFixed(1) + ' KB/s'
  return (bytesPerSec / 1024 / 1024).toFixed(2) + ' MB/s'
}

function updateTrafficStats(dlSpeed, ulSpeed) {
  const today = new Date().toISOString().split('T')[0]
  const stats = store.get('trafficStats', {})
  if (!stats[today]) {
    stats[today] = { download: 0, upload: 0 }
  }
  stats[today].download += dlSpeed
  stats[today].upload += ulSpeed
  store.set('trafficStats', stats)

  const month = today.substring(0, 7)
  const monthly = store.get('monthlyTraffic', {})
  if (!monthly[month]) {
    monthly[month] = { download: 0, upload: 0 }
  }
  monthly[month].download += dlSpeed
  monthly[month].upload += ulSpeed
  store.set('monthlyTraffic', monthly)
}

function checkAlerts(dlSpeed, ulSpeed) {
  const settings = store.get('settings')
  const dlMbps = dlSpeed * 8 / 1024 / 1024

  if (settings.speedAlertEnabled && dlMbps < settings.speedAlertThreshold && dlMbps > 0) {
    new Notification({ title: 'NetPulse 速度告警', body: `当前下载速度 ${dlMbps.toFixed(1)} Mbps 低于阈值 ${settings.speedAlertThreshold} Mbps` }).show()
  }

  if (settings.disconnectAlertEnabled && dlSpeed === 0 && ulSpeed === 0) {
    const now = Date.now()
    const lastAlert = store.get('lastDisconnectAlert', 0)
    if (now - lastAlert > 60000) {
      new Notification({ title: 'NetPulse 网络断开', body: '检测到网络可能已断开，请检查网络连接' }).show()
      store.set('lastDisconnectAlert', now)
    }
  }
}

// Speed Test Core
function performDownloadTest(threads = 4, durationSec = 10) {
  return new Promise((resolve) => {
    const testUrls = [
      'http://speedtest.tele2.net/1MB.zip',
      'http://speedtest.tele2.net/10MB.zip',
      'http://proof.ovh.net/files/1Mb.dat',
      'http://proof.ovh.net/files/10Mb.dat'
    ]
    const results = []
    const startTime = Date.now()
    let completed = 0
    const speedSamples = []

    for (let i = 0; i < threads; i++) {
      const url = testUrls[i % testUrls.length]
      const threadStart = Date.now()
      let bytesReceived = 0
      let sampleBytes = 0
      let lastSampleTime = threadStart

      const sampleInterval = setInterval(() => {
        const now = Date.now()
        const elapsed = (now - lastSampleTime) / 1000
        if (elapsed > 0) {
          const speed = sampleBytes / elapsed
          speedSamples.push({ time: now - startTime, speed, thread: i })
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('speed-test-progress', {
              phase: 'download',
              speed,
              progress: Math.min((now - startTime) / (durationSec * 1000), 1),
              samples: speedSamples
            })
          }
        }
        sampleBytes = 0
        lastSampleTime = now
      }, 1000)

      const runThread = () => {
        if (Date.now() - startTime >= durationSec * 1000) {
          clearInterval(sampleInterval)
          completed++
          results.push({ bytes: bytesReceived, time: Date.now() - threadStart })
          if (completed === threads) {
            const totalBytes = results.reduce((s, r) => s + r.bytes, 0)
            const totalTime = Math.max(...results.map(r => r.time)) / 1000
            resolve({
              speed: totalBytes / totalTime,
              bytes: totalBytes,
              duration: totalTime,
              samples: speedSamples
            })
          }
          return
        }

        const mod = url.startsWith('https') ? https : http
        try {
          mod.get(url + '?t=' + Date.now(), (res) => {
            res.on('data', (chunk) => {
              bytesReceived += chunk.length
              sampleBytes += chunk.length
            })
            res.on('end', () => runThread())
          }).on('error', () => runThread())
        } catch (e) {
          runThread()
        }
      }
      runThread()
    }
  })
}

function performUploadTest(threads = 4, durationSec = 10) {
  return new Promise((resolve) => {
    const results = []
    const startTime = Date.now()
    let completed = 0
    const speedSamples = []
    const dataSize = 1024 * 512
    const data = Buffer.alloc(dataSize, 'x')

    for (let i = 0; i < threads; i++) {
      const threadStart = Date.now()
      let bytesSent = 0
      let sampleBytes = 0
      let lastSampleTime = threadStart

      const sampleInterval = setInterval(() => {
        const now = Date.now()
        const elapsed = (now - lastSampleTime) / 1000
        if (elapsed > 0) {
          const speed = sampleBytes / elapsed
          speedSamples.push({ time: now - startTime, speed, thread: i })
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('speed-test-progress', {
              phase: 'upload',
              speed,
              progress: Math.min((now - startTime) / (durationSec * 1000), 1),
              samples: speedSamples
            })
          }
        }
        sampleBytes = 0
        lastSampleTime = now
      }, 1000)

      const runUpload = () => {
        if (Date.now() - startTime >= durationSec * 1000) {
          clearInterval(sampleInterval)
          completed++
          results.push({ bytes: bytesSent, time: Date.now() - threadStart })
          if (completed === threads) {
            const totalBytes = results.reduce((s, r) => s + r.bytes, 0)
            const totalTime = Math.max(...results.map(r => r.time)) / 1000
            resolve({
              speed: totalBytes / totalTime,
              bytes: totalBytes,
              duration: totalTime,
              samples: speedSamples
            })
          }
          return
        }

        const postData = JSON.stringify({ data: data.toString('base64'), t: Date.now() })
        const options = {
          hostname: 'httpbin.org',
          port: 80,
          path: '/post',
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(postData) }
        }

        const req = http.request(options, (res) => {
          let body = ''
          res.on('data', (c) => body += c)
          res.on('end', () => {
            bytesSent += Buffer.byteLength(postData)
            sampleBytes += Buffer.byteLength(postData)
            runUpload()
          })
        })
        req.on('error', () => {
          bytesSent += dataSize
          sampleBytes += dataSize
          runUpload()
        })
        req.write(postData)
        req.end()
      }
      runUpload()
    }
  })
}

function performPingTest(host = '8.8.8.8', count = 20) {
  return new Promise((resolve) => {
    const pings = []
    let sent = 0
    let lost = 0

    const sendPing = (i) => {
      if (i >= count) {
        const received = pings.length
        const lossRate = sent > 0 ? ((lost / sent) * 100) : 0
        const avgPing = pings.length > 0 ? pings.reduce((a, b) => a + b, 0) / pings.length : 0
        const minPing = pings.length > 0 ? Math.min(...pings) : 0
        const maxPing = pings.length > 0 ? Math.max(...pings) : 0
        const jitter = pings.length > 1 ? calculateJitter(pings) : 0

        resolve({
          pings,
          min: minPing,
          avg: avgPing,
          max: maxPing,
          jitter,
          lossRate,
          sent,
          lost
        })
        return
      }

      sent++
      const start = Date.now()
      const socket = dgram.createSocket('udp4')
      const timeout = setTimeout(() => {
        lost++
        socket.close()
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('ping-progress', { index: i, total: count, lost: true })
        }
        setTimeout(() => sendPing(i + 1), 200)
      }, 3000)

      socket.send(Buffer.alloc(1), 53, host, (err) => {
        if (err) {
          lost++
          clearTimeout(timeout)
          socket.close()
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('ping-progress', { index: i, total: count, lost: true })
          }
          setTimeout(() => sendPing(i + 1), 200)
        }
      })

      socket.on('message', () => {
        const latency = Date.now() - start
        pings.push(latency)
        clearTimeout(timeout)
        socket.close()
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('ping-progress', { index: i, total: count, latency, lost: false })
        }
        setTimeout(() => sendPing(i + 1), 200)
      })

      socket.on('error', () => {
        lost++
        clearTimeout(timeout)
        socket.close()
        setTimeout(() => sendPing(i + 1), 200)
      })
    }

    sendPing(0)
  })
}

function calculateJitter(pings) {
  if (pings.length < 2) return 0
  let sum = 0
  for (let i = 1; i < pings.length; i++) {
    sum += Math.abs(pings[i] - pings[i - 1])
  }
  return sum / (pings.length - 1)
}

function performTraceroute(host = '8.8.8.8', maxHops = 30) {
  return new Promise((resolve) => {
    const hops = []
    const isWin = process.platform === 'win32'
    const cmd = isWin ? `tracert -d -h ${maxHops} ${host}` : `traceroute -n -m ${maxHops} ${host}`

    exec(cmd, { timeout: 60000 }, (error, stdout) => {
      const lines = stdout.split('\n')
      for (const line of lines) {
        const match = line.match(/\s*(\d+)\s+([\d.]+)\s+([\d.]+)\s*ms/)
        if (match) {
          hops.push({ hop: parseInt(match[1]), ip: match[2], latency: parseFloat(match[3]) })
        }
      }
      resolve({ hops, raw: stdout })
    })
  })
}

function performDnsQuery(domain, recordType = 'A') {
  return new Promise((resolve) => {
    const resolver = new dns.Resolver()
    resolver.setServers(['8.8.8.8', '1.1.1.1'])

    const callback = (err, records) => {
      if (err) {
        resolve({ domain, recordType, error: err.message, records: [] })
      } else {
        resolve({ domain, recordType, records: records || [] })
      }
    }

    switch (recordType) {
      case 'AAAA': resolver.resolve6(domain, callback); break
      case 'MX': resolver.resolveMx(domain, callback); break
      case 'TXT': resolver.resolveTxt(domain, callback); break
      case 'NS': resolver.resolveNs(domain, callback); break
      case 'CNAME': resolver.resolveCname(domain, callback); break
      default: resolver.resolve4(domain, callback); break
    }
  })
}

function performPortScan(host, ports) {
  return new Promise((resolve) => {
    const results = []
    let completed = 0

    ports.forEach((port) => {
      const socket = new (require('net').Socket)()
      socket.setTimeout(2000)

      socket.on('connect', () => {
        results.push({ port, status: 'open' })
        socket.destroy()
        completed++
        if (completed === ports.length) resolve(results)
      })

      socket.on('timeout', () => {
        results.push({ port, status: 'filtered' })
        socket.destroy()
        completed++
        if (completed === ports.length) resolve(results)
      })

      socket.on('error', () => {
        results.push({ port, status: 'closed' })
        socket.destroy()
        completed++
        if (completed === ports.length) resolve(results)
      })

      socket.connect(port, host)
    })
  })
}

function getHttpHeaders(url) {
  return new Promise((resolve) => {
    const mod = url.startsWith('https') ? https : http
    const req = mod.request(url, { method: 'HEAD' }, (res) => {
      resolve({ status: res.statusCode, headers: res.headers })
    })
    req.on('error', (err) => resolve({ error: err.message }))
    req.setTimeout(5000, () => { req.destroy(); resolve({ error: 'Timeout' }) })
    req.end()
  })
}

// IPC Handlers
ipcMain.handle('get-network-interfaces', async () => {
  try {
    const interfaces = await si.networkInterfaces()
    return interfaces
  } catch (e) {
    return []
  }
})

ipcMain.handle('get-network-stats', async () => {
  try {
    const stats = await si.networkStats()
    return stats
  } catch (e) {
    return []
  }
})

ipcMain.handle('get-network-connections', async () => {
  try {
    const connections = await si.networkConnections()
    return connections
  } catch (e) {
    return []
  }
})

ipcMain.handle('get-wifi-connections', async () => {
  try {
    const connections = await si.wifiConnections()
    return connections
  } catch (e) {
    return []
  }
})

ipcMain.handle('get-wifi-networks', async () => {
  try {
    const networks = await si.wifiInterfaces()
    return networks
  } catch (e) {
    return []
  }
})

ipcMain.handle('get-current-speed', async () => {
  return {
    downloadSpeed: currentDownloadSpeed,
    uploadSpeed: currentUploadSpeed
  }
})

ipcMain.handle('speed-test-download', async (event, { threads, duration }) => {
  return await performDownloadTest(threads || 4, duration || 10)
})

ipcMain.handle('speed-test-upload', async (event, { threads, duration }) => {
  return await performUploadTest(threads || 4, duration || 10)
})

ipcMain.handle('speed-test-ping', async (event, { host, count }) => {
  return await performPingTest(host || '8.8.8.8', count || 20)
})

ipcMain.handle('traceroute', async (event, { host, maxHops }) => {
  return await performTraceroute(host || '8.8.8.8', maxHops || 30)
})

ipcMain.handle('dns-query', async (event, { domain, type }) => {
  return await performDnsQuery(domain, type || 'A')
})

ipcMain.handle('port-scan', async (event, { host, ports }) => {
  return await performPortScan(host, ports || [21, 22, 25, 53, 80, 110, 143, 443, 993, 995, 3306, 5432, 8080, 8443])
})

ipcMain.handle('get-http-headers', async (event, { url }) => {
  return await getHttpHeaders(url)
})

ipcMain.handle('check-connectivity', async () => {
  const sites = [
    { name: 'Baidu', url: 'https://www.baidu.com' },
    { name: 'Google', url: 'https://www.google.com' },
    { name: 'GitHub', url: 'https://github.com' },
    { name: 'Cloudflare', url: 'https://1.1.1.1' }
  ]
  const results = []
  for (const site of sites) {
    const start = Date.now()
    try {
      await new Promise((resolve, reject) => {
        https.get(site.url, { timeout: 5000 }, (res) => {
          res.on('data', () => {})
          res.on('end', resolve)
        }).on('error', reject).on('timeout', reject)
      })
      results.push({ name: site.name, reachable: true, latency: Date.now() - start })
    } catch (e) {
      results.push({ name: site.name, reachable: false, latency: -1, error: e.message })
    }
  }
  return results
})

ipcMain.handle('get-public-ip', async () => {
  try {
    return await new Promise((resolve, reject) => {
      https.get('https://api.ipify.org?format=json', { timeout: 5000 }, (res) => {
        let data = ''
        res.on('data', (c) => data += c)
        res.on('end', () => {
          try { resolve(JSON.parse(data)) } catch (e) { reject(e) }
        })
      }).on('error', reject)
    })
  } catch (e) {
    return { ip: 'N/A' }
  }
})

ipcMain.handle('get-ip-location', async (event, { ip }) => {
  try {
    return await new Promise((resolve, reject) => {
      http.get(`http://ip-api.com/json/${ip}?lang=zh-CN`, { timeout: 5000 }, (res) => {
        let data = ''
        res.on('data', (c) => data += c)
        res.on('end', () => {
          try { resolve(JSON.parse(data)) } catch (e) { reject(e) }
        })
      }).on('error', reject)
    })
  } catch (e) {
    return { error: e.message }
  }
})

ipcMain.handle('website-response-time', async (event, { url }) => {
  const start = Date.now()
  try {
    const mod = url.startsWith('https') ? https : http
    await new Promise((resolve, reject) => {
      mod.get(url, { timeout: 10000 }, (res) => {
        let data = ''
        res.on('data', (c) => data += c)
        res.on('end', resolve)
      }).on('error', reject)
    })
    return { url, responseTime: Date.now() - start, success: true }
  } catch (e) {
    return { url, responseTime: -1, success: false, error: e.message }
  }
})

ipcMain.handle('run-one-click-diagnosis', async () => {
  const report = { timestamp: Date.now(), items: [] }

  const netStats = await si.networkStats()
  const hasActiveInterface = netStats.some(s => s.operstate === 'up' || s.rx_bytes > 0)
  report.items.push({
    name: '网络接口',
    status: hasActiveInterface ? 'ok' : 'error',
    detail: hasActiveInterface ? '网络接口正常' : '未检测到活跃网络接口'
  })

  const connectivity = await new Promise((resolve) => {
    https.get('https://www.baidu.com', { timeout: 5000 }, (res) => {
      resolve({ reachable: true, status: res.statusCode })
    }).on('error', () => resolve({ reachable: false }))
  })
  report.items.push({
    name: '网络连通性',
    status: connectivity.reachable ? 'ok' : 'error',
    detail: connectivity.reachable ? `网络连通 (HTTP ${connectivity.status})` : '无法连接互联网'
  })

  try {
    const dnsResult = await performDnsQuery('www.baidu.com', 'A')
    report.items.push({
      name: 'DNS解析',
      status: dnsResult.records.length > 0 ? 'ok' : 'warning',
      detail: dnsResult.records.length > 0 ? `DNS解析正常 (${dnsResult.records.length}条记录)` : 'DNS解析可能存在问题'
    })
  } catch (e) {
    report.items.push({ name: 'DNS解析', status: 'error', detail: 'DNS解析失败' })
  }

  const pingResult = await performPingTest('8.8.8.8', 5)
  let latencyStatus = 'ok'
  if (pingResult.avg > 100) latencyStatus = 'warning'
  if (pingResult.avg > 500 || pingResult.lossRate > 50) latencyStatus = 'error'
  report.items.push({
    name: '网络延迟',
    status: latencyStatus,
    detail: `平均延迟: ${pingResult.avg.toFixed(0)}ms, 丢包率: ${pingResult.lossRate.toFixed(1)}%`
  })

  const interfaces = await si.networkInterfaces()
  const defaultIface = interfaces.find(i => i.default)
  if (defaultIface) {
    report.items.push({
      name: '网络配置',
      status: defaultIface.ip4 ? 'ok' : 'warning',
      detail: `IP: ${defaultIface.ip4 || '未获取'}, 网关: ${defaultIface.gateway4 || 'N/A'}`
    })
  }

  const suggestions = []
  report.items.filter(i => i.status !== 'ok').forEach(item => {
    if (item.name === '网络连通性') suggestions.push('请检查网络连接是否正常，尝试重启路由器')
    if (item.name === 'DNS解析') suggestions.push('建议更换DNS服务器为 8.8.8.8 或 1.1.1.1')
    if (item.name === '网络延迟' && item.status === 'error') suggestions.push('延迟过高，建议检查网络带宽或更换网络')
    if (item.name === '网络接口') suggestions.push('请检查网卡驱动和网络线缆连接')
  })
  report.suggestions = suggestions
  report.overallStatus = report.items.every(i => i.status === 'ok') ? 'healthy' :
    report.items.some(i => i.status === 'error') ? 'error' : 'warning'

  return report
})

ipcMain.handle('get-store-value', (event, key) => {
  return store.get(key)
})

ipcMain.handle('set-store-value', (event, key, value) => {
  store.set(key, value)
  return true
})

ipcMain.handle('delete-store-value', (event, key) => {
  store.delete(key)
  return true
})

ipcMain.handle('save-test-record', (event, record) => {
  try {
    const safeRecord = JSON.parse(JSON.stringify(record || {}))
    safeRecord.id = safeRecord.id || Date.now()
    safeRecord.timestamp = safeRecord.timestamp || Date.now()
    let history = store.get('history', [])
    if (!Array.isArray(history)) {
      history = []
    }
    history.unshift(safeRecord)
    if (history.length > 500) history.length = 500
    store.set('history', history)
    return true
  } catch (e) {
    console.error('保存测试记录失败:', e)
    return false
  }
})

ipcMain.handle('get-test-history', () => {
  try {
    const history = store.get('history', [])
    return Array.isArray(history) ? history : []
  } catch (e) {
    console.error('获取测试历史失败:', e)
    return []
  }
})

ipcMain.handle('window-minimize', () => {
  if (mainWindow) mainWindow.minimize()
})

ipcMain.handle('window-maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) mainWindow.unmaximize()
    else mainWindow.maximize()
  }
})

ipcMain.handle('window-close', () => {
  if (mainWindow) mainWindow.close()
})

ipcMain.handle('window-is-maximized', () => {
  return mainWindow ? mainWindow.isMaximized() : false
})

ipcMain.handle('toggle-floating-window', () => {
  if (floatingWindow) {
    floatingWindow.close()
    return false
  } else {
    createFloatingWindow()
    return true
  }
})

ipcMain.handle('set-floating-opacity', (event, opacity) => {
  if (floatingWindow) floatingWindow.setOpacity(opacity)
})

ipcMain.handle('set-floating-always-on-top', (event, flag) => {
  if (floatingWindow) floatingWindow.setAlwaysOnTop(flag)
})

ipcMain.handle('trigger-quick-test', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show()
    mainWindow.focus()
    mainWindow.webContents.send('quick-test')
  }
})

ipcMain.handle('get-processes', async () => {
  try {
    const processes = await si.processes()
    return processes.list || []
  } catch (e) {
    return []
  }
})

ipcMain.handle('get-dhcp-lease', async () => {
  try {
    return ''
  } catch (e) {
    return ''
  }
})

ipcMain.handle('show-notification', (event, { title, body }) => {
  new Notification({ title, body }).show()
})

ipcMain.handle('get-os-info', async () => {
  try {
    const osInfo = await si.osInfo()
    return osInfo
  } catch (e) {
    return {}
  }
})

ipcMain.handle('focus-main-window', () => {
  if (mainWindow) {
    mainWindow.show()
    mainWindow.focus()
  }
})

ipcMain.handle('clear-all-data', () => {
  try {
    store.clear()
    return true
  } catch (e) {
    return false
  }
})

ipcMain.handle('save-history-record', (event, record) => {
  try {
    const history = store.get('history', [])
    history.unshift(record)
    if (history.length > 200) history.length = 200
    store.set('history', history)
    return true
  } catch (e) {
    return false
  }
})

app.whenReady().then(() => {
  createMainWindow()
  createTray()
  startNetworkMonitor()

  if (store.get('settings.floatingWindow')) {
    createFloatingWindow()
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow()
    } else if (mainWindow) {
      mainWindow.show()
    }
  })
})

app.on('before-quit', () => {
  app.quitting = true
  if (networkMonitorInterval) clearInterval(networkMonitorInterval)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
