import { app, BrowserWindow, Notification, screen, shell } from 'electron'
import { EventEmitter } from 'node:events'
import { join } from 'node:path'
import { IPC } from '@shared/ipc'
import type { PlatformId, WindowRole } from '@shared/types'
import { assetsDir, isDev } from './paths'
import { log } from './logger'
import { frontmostAppName } from './front-app'
import {
  activatePreviousApp,
  frontmostApplication,
  MAC_SETTINGS_URL,
  type PasteSettingsPane,
  type PasteTarget
} from './native-paste'

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

interface WindowCallbacks {
  onPasteAfterHide: (
    target: PasteTarget
  ) => Promise<{ ok: boolean; error?: string; settings?: PasteSettingsPane }>
}

export class WindowManager extends EventEmitter {
  private launcher: BrowserWindow | null = null
  private settings: BrowserWindow | null = null
  private launcherReady = false
  private pendingShow = false
  private pendingPlugin: string | null = null
  private closing = false
  private closeTimer: NodeJS.Timeout | null = null
  private showGuardUntil = 0
  private permissionHelperMode = false
  private pasteAfterHide = false
  private restoreFocusAfterHide = false
  /** App the launcher was opened from; used to restore focus before pasting. */
  private previousAppName: string | null = null
  private previousAppPid: number | null = null

  constructor(
    private readonly platform: PlatformId,
    private readonly callbacks: WindowCallbacks
  ) {
    super()
  }

  get launcherWindow(): BrowserWindow | null {
    return this.launcher
  }

  get settingsWindow(): BrowserWindow | null {
    return this.settings
  }

  createLauncher(): BrowserWindow {
    if (this.launcher && !this.launcher.isDestroyed()) return this.launcher
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const workArea = display.workArea
    const window = new BrowserWindow({
      x: workArea.x,
      y: workArea.y,
      width: workArea.width,
      height: workArea.height,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      acceptFirstMouse: true,
      title: 'Flashcast',
      icon: join(assetsDir(), 'icon.png'),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        spellcheck: false,
        backgroundThrottling: false,
        webviewTag: false,
        devTools: isDev()
      }
    })

    window.setAlwaysOnTop(true, 'screen-saver')
    if (this.platform === 'darwin') {
      window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
      window.setFullScreenable(false)
    }

    window.webContents.setWindowOpenHandler(({ url }) => {
      void shell.openExternal(url)
      return { action: 'deny' }
    })
    window.webContents.on('will-navigate', (event, url) => {
      const current = window.webContents.getURL()
      if (url !== current) event.preventDefault()
    })

    window.on('blur', () => {
      if (Date.now() < this.showGuardUntil) return
      if (this.permissionHelperMode) return
      if (this.closing || !window.isVisible()) return
      setTimeout(() => {
        if (!this.launcher || this.launcher.isDestroyed()) return
        if (this.permissionHelperMode) return
        if (this.launcher.isFocused() || this.launcher.webContents.isDevToolsFocused()) return
        if (this.launcher.isVisible()) this.requestClose()
      }, 100)
    })

    window.on('closed', () => {
      this.launcher = null
      this.launcherReady = false
    })

    window.webContents.on('did-finish-load', () => {
      this.launcherReady = true
      if (this.pendingShow) {
        this.pendingShow = false
        this.showLauncherNow(this.pendingPlugin)
        this.pendingPlugin = null
      }
    })

    this.loadRenderer(window, 'launcher')
    this.launcher = window
    return window
  }

  createSettings(): BrowserWindow {
    if (this.settings && !this.settings.isDestroyed()) return this.settings
    const window = new BrowserWindow({
      width: 920,
      height: 640,
      minWidth: 760,
      minHeight: 540,
      show: false,
      title: 'Flashcast 设置',
      backgroundColor: '#f5f5f5',
      autoHideMenuBar: true,
      titleBarStyle: this.platform === 'darwin' ? 'hiddenInset' : 'default',
      icon: join(assetsDir(), 'icon.png'),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        spellcheck: false,
        devTools: isDev()
      }
    })
    window.setMenuBarVisibility(false)
    window.webContents.setWindowOpenHandler(({ url }) => {
      void shell.openExternal(url)
      return { action: 'deny' }
    })
    window.once('ready-to-show', () => {
      window.show()
      window.focus()
    })
    window.on('closed', () => {
      this.settings = null
    })
    this.loadRenderer(window, 'settings')
    this.settings = window
    return window
  }

  private loadRenderer(window: BrowserWindow, role: WindowRole): void {
    const devUrl = process.env['ELECTRON_RENDERER_URL']
    if (isDev() && devUrl) {
      const url = new URL(devUrl)
      url.searchParams.set('window', role)
      void window.loadURL(url.toString())
      return
    }
    void window.loadFile(join(__dirname, '../renderer/index.html'), {
      query: { window: role }
    })
  }

  showLauncher(pluginId?: string): void {
    const window = this.launcher && !this.launcher.isDestroyed() ? this.launcher : this.createLauncher()
    if (!this.launcherReady) {
      this.pendingShow = true
      this.pendingPlugin = pluginId ?? this.pendingPlugin
      return
    }
    this.showLauncherNow(pluginId)
  }

  private showLauncherNow(pluginId?: string | null): void {
    const window = this.launcher
    if (!window || window.isDestroyed()) return
    this.closing = false
    this.permissionHelperMode = false
    if (this.closeTimer) {
      clearTimeout(this.closeTimer)
      this.closeTimer = null
    }
    // 必须在 show() 之前采样：等窗口拿到焦点后，前台应用就变成我们自己了。
    this.capturePreviousApp()
    if (this.platform === 'darwin' && app.isHidden()) app.show()
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const workArea = display.workArea
    window.setMovable(false)
    window.setBounds(workArea)
    this.showGuardUntil = Date.now() + 300
    window.setAlwaysOnTop(true, 'screen-saver')
    window.show()
    // macOS 在 show() 时会把铺满工作区的窗口整体平移（实测 x 从 0 变成 218），
    // 而面板是相对窗口视口居中的，窗口一歪面板就跟着歪。show 之后必须再对齐一次，
    // 否则每次呼出都会偏移。
    window.setBounds(workArea)
    window.focus()
    window.webContents.send(IPC.shown)
    if (pluginId) {
      const id = pluginId
      setTimeout(() => {
        if (!this.launcher || this.launcher.isDestroyed()) return
        this.launcher.webContents.send(IPC.openPlugin, { pluginId: id })
      }, 90)
    }
  }

  toggleLauncher(): void {
    if (!this.launcher) {
      this.showLauncher()
      return
    }
    if (this.launcher.isVisible() && !this.closing) {
      this.requestClose(false, true)
    } else {
      this.showLauncher()
    }
  }

  openClipboardPlugin(): void {
    if (this.launcher?.isVisible() && !this.closing) {
      this.launcher.webContents.send(IPC.openPlugin, { pluginId: 'clipboard' })
      return
    }
    this.showLauncher('clipboard')
  }

  requestClose(paste = false, restoreFocus = false): void {
    if (!this.launcher || !this.launcher.isVisible() || this.closing) {
      if (paste) this.hideImmediately(true, restoreFocus)
      return
    }
    this.pasteAfterHide = this.pasteAfterHide || paste
    this.restoreFocusAfterHide = this.restoreFocusAfterHide || restoreFocus
    this.closing = true
    this.launcher.webContents.send(IPC.closeRequest, { restoreFocus: this.restoreFocusAfterHide })
    this.closeTimer = setTimeout(() => {
      this.hideImmediately(this.pasteAfterHide, this.restoreFocusAfterHide)
    }, 420)
  }

  /**
   * Shrinks and docks the launcher to the right edge of the work area and
   * disables blur-to-close so macOS System Settings stays uncovered and can
   * receive a dragged `.app` icon.
   */
  enterPermissionHelperMode(): void {
    const window = this.launcher
    if (!window || window.isDestroyed() || this.permissionHelperMode) return
    this.permissionHelperMode = true
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const workArea = display.workArea
    const width = Math.min(752, workArea.width - 32)
    const height = Math.min(548, workArea.height - 48)
    const x = workArea.x + Math.max(16, workArea.width - width - 24)
    const y = workArea.y + Math.max(24, Math.round((workArea.height - height) / 2))
    window.setMovable(true)
    window.setAlwaysOnTop(true, 'floating')
    window.setBounds({ x, y, width, height })
  }

  exitPermissionHelperMode(): void {
    const window = this.launcher
    if (!this.permissionHelperMode) return
    this.permissionHelperMode = false
    if (!window || window.isDestroyed()) return
    window.setMovable(false)
    window.setAlwaysOnTop(true, 'screen-saver')
    if (window.isVisible()) {
      const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
      window.setBounds(display.workArea)
    }
  }

  hideImmediately(paste = false, restoreFocus = false): void {
    if (this.closeTimer) clearTimeout(this.closeTimer)
    this.closeTimer = null
    this.closing = false
    this.permissionHelperMode = false
    const shouldPaste = paste || this.pasteAfterHide
    const shouldRestore = restoreFocus || this.restoreFocusAfterHide || shouldPaste
    this.pasteAfterHide = false
    this.restoreFocusAfterHide = false
    if (this.launcher && !this.launcher.isDestroyed()) {
      this.launcher.setMovable(false)
      this.launcher.setAlwaysOnTop(true, 'screen-saver')
      this.launcher.hide()
    }
    const target: PasteTarget = { appName: this.previousAppName, pid: this.previousAppPid }
    if (shouldPaste) {
      void this.runPasteAfterHide(target)
      return
    }
    if (shouldRestore) this.restoreFocus(target)
  }

  /**
   * macOS keeps an LSUIElement app frontmost after its only window hides, so a
   * normal close has to hand focus back explicitly. The native backend does it
   * with NSRunningApplication; app.hide() is the fallback for builds without
   * the addon. Windows/Linux restore focus through their window manager.
   */
  private restoreFocus(target: PasteTarget): void {
    if (this.platform !== 'darwin' || !this.previousAppName) return
    if (activatePreviousApp('darwin', target)) return
    app.hide()
  }

  private async runPasteAfterHide(target: PasteTarget): Promise<void> {
    if (this.platform !== 'darwin') {
      // Windows/Linux have no in-process query: give the window manager a beat
      // to hand focus back before the platform helper sends its keystroke.
      await delay(40)
    }
    try {
      const result = await this.callbacks.onPasteAfterHide(target)
      if (!result.ok) {
        this.notifyPasteFailure(result.error ?? '无法触发粘贴', result.settings)
        // Keep the failure usable: hand focus back so the user can press ⌘V.
        this.restoreFocus(target)
      }
    } catch (error) {
      this.notifyPasteFailure((error as Error).message)
      this.restoreFocus(target)
    }
  }

  /**
   * Records which app the launcher was opened from so the paste helper can
   * hand focus back before pressing ⌘V. When we are already frontmost (palette
   * opened from the settings window) the target is unknown and macOS' own
   * focus restoration is the better answer.
   */
  private capturePreviousApp(): void {
    if (this.platform !== 'darwin') return
    const native = frontmostApplication()
    // Keep the process name (what System Events matches) for the AppleScript
    // fallback; the native backend only needs the pid.
    const name = frontmostAppName() ?? native?.name ?? null
    const isSelf = name === app.getName() || native?.name === app.getName()
    this.previousAppName = name && !isSelf ? name : null
    this.previousAppPid = name && !isSelf ? (native?.pid ?? null) : null
  }

  openSettings(): void {
    // 粘贴后应用处于隐藏状态，直接从托盘打开设置窗口会看不见。
    if (this.platform === 'darwin' && app.isHidden()) app.show()
    const existing = this.settings && !this.settings.isDestroyed() ? this.settings : null
    if (existing) {
      existing.show()
      existing.focus()
      return
    }
    this.createSettings()
  }

  broadcast(channel: string, payload: unknown): void {
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()) window.webContents.send(channel, payload)
    }
  }

  getRole(senderId: number): WindowRole | null {
    if (this.launcher?.webContents.id === senderId) return 'launcher'
    if (this.settings?.webContents.id === senderId) return 'settings'
    return null
  }

  notifyPasteFailure(error: string, settings?: PasteSettingsPane): void {
    log.warn('paste after hide failed:', error)
    try {
      const notification = new Notification({
        title: 'Flashcast 无法自动粘贴',
        body: `${error}。内容已复制到剪贴板，可手动粘贴。`,
        // Clicking the banner jumps straight to the pane that needs a toggle.
        ...(settings ? { subtitle: '点击打开系统设置' } : {})
      })
      if (settings) notification.on('click', () => void shell.openExternal(MAC_SETTINGS_URL[settings]))
      notification.show()
    } catch {
      // Notifications are best-effort.
    }
  }

  closeSettings(): void {
    this.settings?.close()
  }

  destroy(): void {
    this.launcher?.destroy()
    this.settings?.destroy()
    this.launcher = null
    this.settings = null
  }
}
