import { app, ipcMain } from 'electron'
import { IPC } from '@shared/ipc'
import { SYSTEM_SETTINGS_PANES } from '@shared/types'
import type { AppPrefs, CommandEntry, GlobalHotkeys, WindowRole } from '@shared/types'
import type { FlashcastApplication } from './application'
import { log } from './logger'

let registered = false

function roleOf(application: FlashcastApplication, senderId: number): WindowRole {
  return application.getWindows().getRole(senderId) ?? 'launcher'
}

function requireString(value: unknown, name: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${name} 不能为空`)
  return value
}

function asRecord(value: unknown, name: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${name} 格式错误`)
  return value as Record<string, unknown>
}

export function registerIpcHandlers(application: FlashcastApplication): void {
  if (registered) return
  registered = true

  ipcMain.handle(IPC.bootstrap, async (event) =>
    application.getBootstrap(roleOf(application, event.sender.id))
  )

  ipcMain.handle(IPC.getApps, async () => application.getApps())
  ipcMain.handle(IPC.syncApps, async () => application.syncApps())
  ipcMain.handle(IPC.refreshApps, async () => application.refreshApps())
  ipcMain.handle(IPC.launchApp, async (_event, appId: unknown) =>
    application.launchApp(requireString(appId, '应用 id'))
  )
  ipcMain.handle(IPC.runCommand, async (_event, commandId: unknown) =>
    application.runCommand(requireString(commandId, '命令') as CommandEntry['id'])
  )

  ipcMain.handle(IPC.getPluginPage, async (_event, pluginId: unknown) =>
    application.getPluginPage(requireString(pluginId, '插件 id'))
  )
  ipcMain.handle(IPC.getPluginSettings, async (_event, pluginId: unknown, options: unknown) => {
    const record = options && typeof options === 'object' ? (options as Record<string, unknown>) : {}
    return application.getPluginSettings(
      requireString(pluginId, '插件 id'),
      record.refresh === true
    )
  })
  ipcMain.handle(
    IPC.savePluginSettings,
    async (_event, pluginId: unknown, patch: unknown) =>
      application.savePluginSettings(
        requireString(pluginId, '插件 id'),
        asRecord(patch, '插件配置')
      )
  )
  ipcMain.handle(IPC.searchExternal, async (_event, pluginId: unknown, query: unknown) =>
    application.searchExternal(requireString(pluginId, '插件 id'), String(query ?? ''))
  )
  ipcMain.handle(
    IPC.activateExternal,
    async (_event, pluginId: unknown, itemId: unknown, modifiers: unknown) =>
      application.activateExternal(
        requireString(pluginId, '插件 id'),
        requireString(itemId, '条目 id'),
        asRecord(modifiers ?? {}, '修饰键') as { alt: boolean }
      )
  )

  ipcMain.handle(IPC.activateClipboard, async (_event, itemId: unknown, options: unknown) => {
    const opts = asRecord(options ?? {}, '选项')
    return application.activateClipboard(
      requireString(itemId, '剪切板项 id'),
      { paste: opts.paste === true }
    )
  })
  ipcMain.handle(IPC.deleteClipboard, async (_event, itemId: unknown) =>
    application.deleteClipboard(requireString(itemId, '剪切板项 id'))
  )
  ipcMain.handle(IPC.clearClipboard, async () => application.clearClipboard())

  ipcMain.handle(IPC.getSnippets, async () => application.getSnippets())
  ipcMain.handle(IPC.saveSnippet, async (_event, input: unknown) => {
    const record = asRecord(input, '快速片段')
    return application.saveSnippet({
      id: typeof record.id === 'string' && record.id ? record.id : undefined,
      name: requireString(record.name, '片段名称'),
      keyword: typeof record.keyword === 'string' ? record.keyword : undefined,
      content: requireString(record.content, '片段内容')
    })
  })
  ipcMain.handle(IPC.deleteSnippet, async (_event, snippetId: unknown) =>
    application.deleteSnippet(requireString(snippetId, '片段 id'))
  )
  ipcMain.handle(IPC.activateSnippet, async (_event, snippetId: unknown, options: unknown) => {
    const opts = asRecord(options ?? {}, '选项')
    return application.activateSnippet(
      requireString(snippetId, '片段 id'),
      { paste: opts.paste === true }
    )
  })

  ipcMain.handle(IPC.openChromeBookmark, async (_event, bookmark: unknown) => {
    const record = asRecord(bookmark, '书签')
    return application.openChromeBookmark({
      id: requireString(record.id, '书签 id'),
      url: requireString(record.url, '书签 URL')
    })
  })
  ipcMain.handle(IPC.getFavicons, async (_event, domains: unknown) => {
    if (!Array.isArray(domains)) return {}
    return application.getFavicons(
      domains.filter((domain): domain is string => typeof domain === 'string')
    )
  })

  ipcMain.handle(IPC.openEditorWorkspace, async (_event, workspaceId: unknown, options: unknown) => {
    const record = options && typeof options === 'object' ? (options as Record<string, unknown>) : {}
    return application.openEditorWorkspace(requireString(workspaceId, '工作区 id'), {
      newWindow: record.newWindow === true
    })
  })
  ipcMain.handle(IPC.revealEditorWorkspace, async (_event, workspaceId: unknown) =>
    application.revealEditorWorkspace(requireString(workspaceId, '工作区 id'))
  )
  ipcMain.handle(IPC.editorWorkspaces, async () => application.getEditorWorkspaces())
  ipcMain.handle(
    IPC.deleteEditorWorkspaces,
    async (_event, variantId: unknown, ids: unknown) =>
      application.deleteEditorWorkspaces(
        requireString(variantId, '编辑器 id'),
        Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
      )
  )

  ipcMain.handle(IPC.openSettings, async () => {
    application.openSettings()
  })
  ipcMain.handle(IPC.openSystemSettings, async (_event, pane: unknown) => {
    const match = SYSTEM_SETTINGS_PANES.find((candidate) => candidate === pane)
    if (!match) throw new Error('未知的系统设置面板')
    await application.openSystemSettings(match)
  })
  ipcMain.handle(IPC.permissionStatus, async () => application.getPermissionStatus())
  ipcMain.handle(IPC.permissionReset, async (_event, pane: unknown) => {
    const match = SYSTEM_SETTINGS_PANES.find((candidate) => candidate === pane)
    if (!match) throw new Error('未知的系统设置面板')
    return application.resetPermission(match)
  })
  ipcMain.on(IPC.permissionRestart, () => application.restartApp())
  ipcMain.on(IPC.hideLauncher, (_event, options: unknown) => {
    const record = options && typeof options === 'object' ? (options as Record<string, unknown>) : {}
    application.hideLauncher({
      paste: record.paste === true,
      restoreFocus: record.restoreFocus === true
    })
  })

  ipcMain.handle(IPC.updatePrefs, async (_event, patch: unknown) =>
    application.updatePrefs(
      asRecord(patch, '偏好设置') as Partial<
        Pick<AppPrefs, 'theme' | 'themeId' | 'launchAtLogin' | 'autoCommit'>
      >
    )
  )

  ipcMain.handle(IPC.chooseWorkspace, async () => application.chooseWorkspace())
  ipcMain.handle(IPC.openWorkspaceFolder, async () => application.openWorkspaceFolder())
  ipcMain.handle(IPC.refreshWorkspace, async () => application.refreshWorkspace())
  ipcMain.handle(IPC.gitDiff, async () => application.getGitDiff())

  ipcMain.handle(IPC.themesInspect, async (_event, input: unknown) =>
    application.inspectTheme(requireString(input, '主题来源'))
  )
  ipcMain.handle(IPC.themesInstall, async (_event, token: unknown) =>
    application.installTheme(requireString(token, '安装令牌'))
  )
  ipcMain.handle(IPC.themesUpdate, async (_event, themeId: unknown) =>
    application.updateTheme(requireString(themeId, '主题 id'))
  )
  ipcMain.handle(IPC.themesUninstall, async (_event, themeId: unknown) =>
    application.uninstallTheme(requireString(themeId, '主题 id'))
  )
  ipcMain.handle(IPC.themesOpenDirectory, async (_event, themeId: unknown) =>
    application.openThemeDirectory(requireString(themeId, '主题 id'))
  )
  ipcMain.handle(IPC.themesReload, async () => application.reloadThemes())

  ipcMain.handle(IPC.inspectPlugin, async (_event, input: unknown) =>
    application.inspectPlugin(requireString(input, '插件来源'))
  )
  ipcMain.handle(IPC.installPlugin, async (_event, token: unknown) =>
    application.installPlugin(requireString(token, '安装令牌'))
  )
  ipcMain.handle(IPC.updatePlugin, async (_event, pluginId: unknown) =>
    application.updatePlugin(requireString(pluginId, '插件 id'))
  )
  ipcMain.handle(IPC.uninstallPlugin, async (_event, pluginId: unknown) =>
    application.uninstallPlugin(requireString(pluginId, '插件 id'))
  )
  ipcMain.handle(IPC.setPluginEnabled, async (_event, pluginId: unknown, enabled: unknown) =>
    application.setPluginEnabled(requireString(pluginId, '插件 id'), enabled === true)
  )
  ipcMain.handle(IPC.openPluginDirectory, async (_event, pluginId: unknown) =>
    application.openPluginDirectory(requireString(pluginId, '插件 id'))
  )

  ipcMain.handle(IPC.setShortcuts, async (_event, patch: unknown) =>
    application.setShortcuts(asRecord(patch, '快捷键') as Partial<GlobalHotkeys>)
  )
  ipcMain.handle(IPC.resetShortcuts, async () => application.resetShortcuts())

  ipcMain.handle(IPC.updateState, async () => application.getUpdateState())
  ipcMain.handle(IPC.updateCheck, async () => application.checkForUpdates())
  ipcMain.handle(IPC.updateDownload, async () => application.downloadUpdate())
  ipcMain.handle(IPC.updateCancel, async () => application.cancelUpdate())
  ipcMain.handle(IPC.updateInstall, async () => application.installUpdate())
  ipcMain.handle(IPC.updateOpenRelease, async () => application.openReleasePage())
  ipcMain.handle(IPC.updateShowFile, async () => application.showUpdateFile())
  ipcMain.on(IPC.quit, () => {
    log.info('quit requested from renderer')
    app.quit()
  })
}
