import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { join, resolve } from 'node:path'

const root = process.cwd()
const build = resolve(root, 'build')
const temp = resolve(root, '.agent-tmp/icons')
await mkdir(build, { recursive: true })
await mkdir(temp, { recursive: true })

const appIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect x="64" y="64" width="896" height="896" rx="208" fill="#0a0a0a"/>
  <rect x="65.5" y="65.5" width="893" height="893" rx="206.5" fill="none" stroke="#ffffff" stroke-opacity="0.14" stroke-width="3"/>
  <path d="M566 206 L318 552 H474 L414 818 L706 462 H542 L624 206 Z" fill="#ffffff"/>
</svg>`

/**
 * 闪电外框在 1024 画布内居中，菜单栏模板图（macOS）裁到字形外框并留边距：
 * 18pt 画布里字形与系统状态栏图标等高，避免偏小。
 */
const BOLT_VIEWBOX = '180 140 664 744'

const trayAppSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect x="4" y="4" width="56" height="56" rx="14" fill="#0a0a0a"/>
  <rect x="4.75" y="4.75" width="54.5" height="54.5" rx="13.25" fill="none" stroke="#e5e5e5" stroke-opacity="0.45" stroke-width="1.5"/>
  <path d="M35.5 13 L20 34.5 H29.5 L26 51 L44 29 H34 L39 13 Z" fill="#ffffff"/>
</svg>`

const traySvg = (color, viewBox = '0 0 1024 1024') => `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="${viewBox}">
  <path d="M566 206 L318 552 H474 L414 818 L706 462 H542 L624 206 Z" fill="${color}"/>
</svg>`

const videoCoverSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
  <rect width="1280" height="720" fill="#fafafa"/>
  <rect x="24" y="24" width="1232" height="672" rx="24" fill="none" stroke="#e5e5e5" stroke-width="2"/>
  <circle cx="640" cy="322" r="56" fill="#0a0a0a"/>
  <path d="M626 296 L666 322 L626 348 Z" fill="#ffffff"/>
  <text x="640" y="432" text-anchor="middle" fill="#0a0a0a" font-family="Geist, Inter, system-ui, sans-serif" font-size="28" font-weight="600">视频封面</text>
  <text x="640" y="468" text-anchor="middle" fill="#737373" font-family="Geist, Inter, system-ui, sans-serif" font-size="16" font-weight="500" letter-spacing="2">FLASHCAST · VIDEO PREVIEW</text>
</svg>`

await writeFile(join(build, 'icon.svg'), appIconSvg)
await writeFile(join(build, 'tray.svg'), trayAppSvg)
await writeFile(join(build, 'trayTemplate.svg'), traySvg('#000000', BOLT_VIEWBOX))
await writeFile(join(build, 'video-cover.svg'), videoCoverSvg)

// macOS 上 Chrome 不在 PATH 里，得按 .app 包内的可执行文件查找。
const CHROME_CANDIDATES = [
  'google-chrome',
  'google-chrome-stable',
  'chromium',
  'chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium'
]

function resolveCommand(command) {
  if (command.startsWith('/')) return existsSync(command) ? command : null
  try {
    execFileSync('which', [command], { stdio: 'ignore' })
    return command
  } catch {
    return null
  }
}

const chrome = CHROME_CANDIDATES.map(resolveCommand).find((command) => typeof command === 'string')
const trayOnly = process.argv.includes('--tray-only')

if (!chrome) {
  console.warn('Chrome/Chromium not found; SVG sources were written but PNG icons were not generated.')
  process.exit(0)
}

const delay = (ms) => new Promise((resolveDelay) => setTimeout(resolveDelay, ms))

/**
 * 用 CDP 的 Emulation.setDeviceMetricsOverride + Page.captureScreenshot 精确截取
 * 指定尺寸的画布。
 *
 * 为什么不能用 `--screenshot --window-size=W,H`：headless=new 的 `--window-size`
 * 描述的是浏览器窗口而不是视口，视口高度会比 H 少掉一段（本机 Chrome 153 上稳定
 * 少 87px）。小尺寸图标因此被裁掉底部，只剩顶部一条 —— 96×96 和 128×128 就是
 * 这样被 GNOME 应用网格选中后显示成“半个图标”的。
 */
async function launchChrome() {
  if (typeof WebSocket === 'undefined') {
    throw new Error('Node 缺少全局 WebSocket（需要 >= 22.4），无法精确渲染图标')
  }
  const profile = join(temp, 'chrome-profile')
  const child = spawn(
    chrome,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--hide-scrollbars',
      '--disable-dev-shm-usage',
      '--force-device-scale-factor=1',
      '--remote-debugging-port=0',
      '--remote-allow-origins=*',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--mute-audio',
      'about:blank'
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  )

  let stderr = ''
  child.stderr.on('data', (chunk) => {
    stderr += chunk
  })

  const portFile = join(profile, 'DevToolsActivePort')
  for (let attempt = 0; attempt < 200 && !existsSync(portFile); attempt += 1) {
    if (child.exitCode !== null) break
    await delay(50)
  }
  if (!existsSync(portFile)) {
    child.kill('SIGKILL')
    throw new Error(`Chrome 未能启动（端口文件缺失）${stderr.trim() ? `：${stderr.trim()}` : ''}`)
  }

  const [port] = (await readFile(portFile, 'utf8')).trim().split('\n')
  let targets = []
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`)
      targets = await response.json()
      if (targets.some((target) => target.type === 'page' && target.webSocketDebuggerUrl)) break
    } catch {
      // 调试端口还没就绪，继续等。
    }
    await delay(50)
  }

  const page =
    targets.find((target) => target.type === 'page' && target.webSocketDebuggerUrl) ??
    targets.find((target) => target.type === 'other' && target.webSocketDebuggerUrl)
  if (!page) {
    child.kill('SIGKILL')
    throw new Error('Chrome 调试端口没有可用的页面目标')
  }

  const socket = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolveOpen, rejectOpen) => {
    socket.addEventListener('open', resolveOpen, { once: true })
    socket.addEventListener('error', () => rejectOpen(new Error('无法连接 Chrome 调试端口')), { once: true })
  })

  const pending = new Map()
  const listeners = new Map()
  let nextId = 0

  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    if (typeof message.id === 'number') {
      const request = pending.get(message.id)
      if (!request) return
      pending.delete(message.id)
      if (message.error) request.reject(new Error(`${request.method}: ${message.error.message}`))
      else request.resolve(message.result)
      return
    }
    const callbacks = listeners.get(message.method)
    if (!callbacks) return
    listeners.delete(message.method)
    for (const callback of callbacks) callback(message.params)
  })

  const send = (method, params = {}) =>
    new Promise((resolveSend, rejectSend) => {
      const id = (nextId += 1)
      pending.set(id, { resolve: resolveSend, reject: rejectSend, method })
      socket.send(JSON.stringify({ id, method, params }))
    })

  const once = (method, timeoutMs = 10_000) =>
    new Promise((resolveEvent, rejectEvent) => {
      const timer = setTimeout(() => rejectEvent(new Error(`等待 ${method} 超时`)), timeoutMs)
      const callback = (params) => {
        clearTimeout(timer)
        resolveEvent(params)
      }
      listeners.set(method, [...(listeners.get(method) ?? []), callback])
    })

  await send('Page.enable')
  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })

  return {
    send,
    once,
    async close() {
      socket.close()
      child.kill('SIGKILL')
    }
  }
}

const client = await launchChrome()

try {
  async function render(svg, name, width, height = width, dir = build) {
    const htmlPath = join(temp, `${name}.html`)
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}svg{display:block;width:${width}px;height:${height}px}</style></head><body>${svg}</body></html>`
    await writeFile(htmlPath, html)

    await client.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false
    })
    const loaded = client.once('Page.loadEventFired')
    await client.send('Page.navigate', { url: `file://${htmlPath}` })
    await loaded
    // 等两帧，确保 SVG 的渐变/滤镜绘制完成后再截图。
    await client.send('Runtime.evaluate', {
      expression: 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))',
      awaitPromise: true
    })

    const { data } = await client.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false,
      clip: { x: 0, y: 0, width, height, scale: 1 }
    })
    const output = join(dir, `${name}.png`)
    await writeFile(output, Buffer.from(data, 'base64'))
    console.log(`generated ${output.replace(`${root}/`, '')} (${width}×${height})`)
  }

  if (!trayOnly) {
    await render(appIconSvg, 'icon', 1024)

    // Linux 桌面图标需要一整套标准尺寸：hicolor 的 index.theme 只索引到 512x512，
    // 只装一个 1024x1024 的 PNG 会被 GNOME 当成“没有图标”而回退到通用齿轮图标。
    const ICON_SIZES = [16, 22, 24, 32, 36, 48, 64, 72, 96, 128, 192, 256, 512]
    await mkdir(join(build, 'icons'), { recursive: true })
    for (const size of ICON_SIZES) {
      await render(appIconSvg, `${size}x${size}`, size, size, join(build, 'icons'))
    }
    await render(videoCoverSvg, 'video-cover', 1280, 720)
  }

  // 托盘图：Linux/Windows 的托盘使用单色圆角底块 + 白色闪电，深浅任务栏都清晰。
  await render(trayAppSvg, 'tray', 64)
  // macOS 菜单栏模板图按 point 绘制：18pt（@2x 36px）。之前用 32pt，
  // 状态栏里闪电高度比系统图标高出一截，明显偏大。
  await render(traySvg('#000000', BOLT_VIEWBOX), 'trayTemplate', 18)
  await render(traySvg('#000000', BOLT_VIEWBOX), 'trayTemplate@2x', 36)
} finally {
  await client.close()
}
