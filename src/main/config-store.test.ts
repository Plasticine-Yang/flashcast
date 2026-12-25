import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ConfigStore } from './config-store'

/** Minimal WorkspaceLayout used by ConfigStore tests. */
function layoutFor(root: string) {
  return {
    root,
    configFile: join(root, 'config.json'),
    pluginsDir: join(root, 'plugins'),
    pluginDir: (id: string) => join(root, 'plugins', id),
    pluginConfigFile: (id: string) => join(root, 'plugins', id, 'config.json'),
    extensionsDir: join(root, 'extensions'),
    extensionDir: (id: string) => join(root, 'extensions', id),
    stateDir: join(root, 'state'),
    clipboardDir: join(root, 'state', 'clipboard'),
    clipboardMediaDir: join(root, 'state', 'clipboard', 'media'),
    clipboardHistoryFile: join(root, 'state', 'clipboard', 'history.json'),
    faviconDir: join(root, 'state', 'favicons'),
    installTempDir: join(root, 'state', 'install-temp')
  }
}

describe('ConfigStore preferences', () => {
  let root: string

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'flashcast-config-'))
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('starts from defaults and persists preference changes', async () => {
    const store = new ConfigStore(layoutFor(root), 'darwin')
    await store.init()
    expect(store.getPrefs().launchAtLogin).toBe(false)
    expect(store.getPrefs().autoCommit).toBe(false)
    expect(store.getPrefs().language).toBe('zh-CN')

    await store.updatePrefs({ launchAtLogin: true, autoCommit: true })
    const raw = JSON.parse(await readFile(join(root, 'config.json'), 'utf8')) as {
      launchAtLogin?: boolean
      autoCommit?: boolean
    }
    expect(raw.launchAtLogin).toBe(true)
    expect(raw.autoCommit).toBe(true)

    const reopened = new ConfigStore(layoutFor(root), 'darwin')
    await reopened.init()
    expect(reopened.getPrefs().launchAtLogin).toBe(true)
    expect(reopened.getPrefs().autoCommit).toBe(true)
  })

  it('drops unknown legacy theme and style keys on the next write', async () => {
    await writeFile(
      join(root, 'config.json'),
      JSON.stringify({ version: 1, theme: 'light', themeId: 'blue-glass', glassIntensity: 80 })
    )
    const store = new ConfigStore(layoutFor(root), 'linux')
    await store.init()
    await store.updatePrefs({ launchAtLogin: true })

    const raw = JSON.parse(await readFile(join(root, 'config.json'), 'utf8')) as Record<
      string,
      unknown
    >
    expect(raw.theme).toBeUndefined()
    expect(raw.themeId).toBeUndefined()
    expect(raw.glassIntensity).toBeUndefined()
    expect(raw.launchAtLogin).toBe(true)
  })
})
