/** All IPC channel names live here so main, preload and tests cannot drift. */
export const IPC = {
  bootstrap: 'app:bootstrap',
  getApps: 'apps:list',
  syncApps: 'apps:sync',
  refreshApps: 'apps:refresh',
  appsChanged: 'apps:changed',
  launchApp: 'apps:launch',

  getPluginPage: 'plugins:page',
  getPluginSettings: 'plugins:settings',
  savePluginSettings: 'plugins:save-settings',
  searchExternal: 'plugins:external-search',
  activateExternal: 'plugins:external-activate',
  pluginChanged: 'plugins:changed',

  activateClipboard: 'clipboard:activate',
  deleteClipboard: 'clipboard:delete',
  clearClipboard: 'clipboard:clear',
  clipboardChanged: 'clipboard:changed',

  getSnippets: 'snippets:list',
  saveSnippet: 'snippets:save',
  deleteSnippet: 'snippets:delete',
  activateSnippet: 'snippets:activate',
  snippetsChanged: 'snippets:changed',

  openChromeBookmark: 'chrome:open-bookmark',
  getFavicons: 'chrome:favicons',

  openEditorWorkspace: 'editor:open-workspace',
  revealEditorWorkspace: 'editor:reveal-workspace',
  editorWorkspaces: 'editor:workspaces',
  deleteEditorWorkspaces: 'editor:delete-workspaces',

  openSettings: 'launcher:open-settings',
  openSystemSettings: 'app:open-system-settings',
  permissionStatus: 'permissions:status',
  permissionReset: 'permissions:reset',
  permissionRestart: 'permissions:restart',
  hideLauncher: 'launcher:hide',
  shown: 'launcher:shown',
  closeRequest: 'launcher:close-request',
  openPlugin: 'launcher:open-plugin',

  runCommand: 'commands:run',
  updatePrefs: 'prefs:update',
  prefsChanged: 'prefs:changed',
  themeChanged: 'theme:changed',
  toast: 'app:toast',

  chooseWorkspace: 'workspace:choose',
  openWorkspaceFolder: 'workspace:open-folder',
  refreshWorkspace: 'workspace:refresh',
  workspaceChanged: 'workspace:changed',
  gitDiff: 'workspace:git-diff',

  inspectPlugin: 'extensions:inspect',
  installPlugin: 'extensions:install',
  updatePlugin: 'extensions:update',
  uninstallPlugin: 'extensions:uninstall',
  setPluginEnabled: 'extensions:set-enabled',
  openPluginDirectory: 'extensions:open-directory',

  themesInspect: 'themes:inspect',
  themesInstall: 'themes:install',
  themesUpdate: 'themes:update',
  themesUninstall: 'themes:uninstall',
  themesOpenDirectory: 'themes:open-directory',
  themesReload: 'themes:reload',
  themesChanged: 'themes:changed',

  setShortcuts: 'shortcuts:set',
  resetShortcuts: 'shortcuts:reset',
  shortcutsChanged: 'shortcuts:changed',

  updateState: 'updates:get-state',
  updateCheck: 'updates:check',
  updateDownload: 'updates:download',
  updateCancel: 'updates:cancel',
  updateInstall: 'updates:install',
  updateOpenRelease: 'updates:open-release',
  updateShowFile: 'updates:show-file',
  updateChanged: 'updates:changed',

  quit: 'app:quit'
} as const
