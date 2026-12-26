import { DatabaseSync } from 'node:sqlite'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  detectVariants,
  dirsFromWindowsPath,
  parseRegInstallDirs,
  shortcutTargetDirs,
  type VariantRecord
} from './detect'
import { indexVariant } from './indexer'
import { parseWorkspaceUri } from './uri'

let root: string

async function write(path: string, content: string): Promise<void> {
  await mkdir(join(path, '..'), { recursive: true })
  await writeFile(path, content, 'utf8')
}

function variant(dataDir: string): VariantRecord {
  return {
    id: 'foo',
    name: 'Foo Editor',
    version: '1.0.0',
    dataDir,
    installed: true,
    error: null,
    appPath: '/Applications/Foo.app',
    appDir: '/Applications/Foo.app/Contents/Resources/app',
    cliPath: null,
    cliScript: null,
    executable: null,
    launchKind: 'open',
    hasUserData: true
  }
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'flashcast-editor-'))
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('VS Code-like detection', () => {
  it('detects an app from product.json and resolves its data directory', async () => {
    const app = join(root, 'Applications', 'Foo.app', 'Contents', 'Resources', 'app')
    await write(
      join(app, 'product.json'),
      JSON.stringify({
        applicationName: 'foo',
        nameShort: 'Foo Editor',
        nameLong: 'Foo Editor',
        dataFolderName: '.foo',
        urlProtocol: 'foo',
        version: '1.2.3'
      })
    )
    await write(join(app, 'package.json'), JSON.stringify({ name: 'Foo Editor', version: '1.2.3' }))
    await write(join(app, 'out', 'main.js'), '')
    await write(join(app, 'bin', 'foo'), '#!/bin/sh\n')
    await mkdir(join(root, 'Library', 'Application Support', 'Foo Editor', 'User'), {
      recursive: true
    })

    const variants = await detectVariants({
      platform: 'darwin',
      home: root,
      env: {},
      roots: [join(root, 'Applications')]
    })

    expect(variants).toHaveLength(1)
    expect(variants[0]).toMatchObject({
      id: 'foo',
      name: 'Foo Editor',
      version: '1.2.3',
      dataDir: join(root, 'Library', 'Application Support', 'Foo Editor')
    })
    expect(variants[0].cliPath).toBe(join(app, 'bin', 'foo'))
    expect(variants[0].hasUserData).toBe(true)
  })

  it('ignores Electron apps without a VS Code product identity', async () => {
    const app = join(root, 'Applications', 'Other.app', 'Contents', 'Resources', 'app')
    await write(join(app, 'product.json'), JSON.stringify({ nameShort: 'Other' }))
    await write(join(app, 'out', 'main.js'), '')

    const variants = await detectVariants({
      platform: 'darwin',
      home: root,
      env: {},
      roots: [join(root, 'Applications')]
    })
    expect(variants).toEqual([])
  })

  it('prefers the copy that has user data when two installs share an application name', async () => {
    for (const name of ['Foo', 'Bar']) {
      const app = join(root, name, 'Foo.app', 'Contents', 'Resources', 'app')
      await write(
        join(app, 'product.json'),
        JSON.stringify({
          applicationName: 'foo',
          nameShort: name === 'Foo' ? 'Foo Editor' : 'Bar Editor',
          dataFolderName: '.foo',
          urlProtocol: 'foo',
          version: name === 'Foo' ? '1.0.0' : '2.0.0'
        })
      )
      await write(join(app, 'out', 'main.js'), '')
    }
    await mkdir(join(root, 'Library', 'Application Support', 'Foo Editor', 'User'), {
      recursive: true
    })

    const variants = await detectVariants({
      platform: 'darwin',
      home: root,
      env: {},
      roots: [join(root, 'Foo'), join(root, 'Bar')]
    })
    expect(variants).toHaveLength(1)
    expect(variants[0].version).toBe('1.0.0')
    expect(variants[0].hasUserData).toBe(true)
  })

  it('detects Windows editors outside default roots via winHints and falls back to appVersion', async () => {
    const customApp = join(root, 'D_apps', 'Trae CN')
    const appDir = join(customApp, 'resources', 'app')
    await write(
      join(appDir, 'product.json'),
      JSON.stringify({
        applicationName: 'trae-cn',
        nameShort: 'Trae CN',
        nameLong: 'Trae CN',
        dataFolderName: '.trae-cn',
        urlProtocol: 'trae-cn',
        version: '1.107.1',
        appVersion: '3.4.25'
      })
    )
    await write(join(appDir, 'package.json'), JSON.stringify({ name: 'Trae CN', version: '1.107.1' }))
    await write(join(appDir, 'out', 'cli.js'), '')
    await write(join(customApp, 'Trae CN.exe'), '')

    const roaming = join(root, 'Roaming')
    await mkdir(join(roaming, 'Trae CN', 'User'), { recursive: true })

    const variants = await detectVariants({
      platform: 'win32',
      home: root,
      env: { APPDATA: roaming },
      roots: [],
      winHints: async () => [customApp]
    })

    expect(variants).toHaveLength(1)
    expect(variants[0]).toMatchObject({
      id: 'trae-cn',
      name: 'Trae CN',
      version: '3.4.25',
      appPath: customApp,
      executable: join(customApp, 'Trae CN.exe'),
      cliScript: join(appDir, 'out', 'cli.js'),
      launchKind: 'exe',
      hasUserData: true,
      dataDir: join(roaming, 'Trae CN')
    })
  })

  it('parses Windows Uninstall registry output for InstallLocation and DisplayIcon', () => {
    const locationStdout = [
      'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\TraeCN',
      '    InstallLocation    REG_SZ    D:\\apps\\Trae CN\\',
      '    InstallLocation    REG_EXPAND_SZ    "%LOCALAPPDATA%\\Programs\\Code\\"'
    ].join('\r\n')
    expect(
      parseRegInstallDirs(locationStdout, 'dir', { LOCALAPPDATA: 'C:\\Users\\me\\AppData\\Local' })
    ).toEqual(['D:\\apps\\Trae CN', 'C:\\Users\\me\\AppData\\Local\\Programs\\Code'])

    const iconStdout = [
      'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\TraeCN',
      '    DisplayIcon    REG_SZ    "D:\\apps\\Trae CN\\Trae CN.exe",0',
      '    DisplayIcon    REG_SZ    C:\\Windows\\System32\\imageres.dll,-27'
    ].join('\r\n')
    expect(parseRegInstallDirs(iconStdout, 'icon', {})).toEqual(['D:\\apps\\Trae CN'])
  })

  it('extracts parent directories from Windows PATH bin entries', () => {
    const dirs = dirsFromWindowsPath('D:\\apps\\Trae CN\\bin;"C:\\Program Files\\Microsoft VS Code\\bin\\";', {})
    expect(dirs).toEqual([
      'D:\\apps\\Trae CN\\bin',
      'D:\\apps\\Trae CN',
      'C:\\Program Files\\Microsoft VS Code\\bin',
      'C:\\Program Files\\Microsoft VS Code'
    ])
  })

  it('parses Start Menu .lnk files to discover target parent directories', async () => {
    const startMenu = join(root, 'Start Menu')
    await mkdir(startMenu, { recursive: true })
    const target = 'D:\\apps\\Trae CN\\Trae CN.exe'
    const envTarget = Buffer.alloc(260 + 520)
    envTarget.write(target, 0, 'latin1')
    envTarget.write(target, 260, 'utf16le')
    const extraBlock = Buffer.alloc(8 + envTarget.length)
    extraBlock.writeUInt32LE(extraBlock.length, 0)
    extraBlock.writeUInt32LE(0xa0000001, 4)
    envTarget.copy(extraBlock, 8)
    const header = Buffer.alloc(0x4c)
    header.writeUInt32LE(0x4c, 0)
    header.writeUInt32LE(1 << 7, 20)
    const term = Buffer.alloc(4)
    await writeFile(join(startMenu, 'TRAE CN.lnk'), Buffer.concat([header, extraBlock, term]))

    expect(await shortcutTargetDirs([startMenu], {})).toEqual(['D:\\apps\\Trae CN'])
  })
})

describe('VS Code-like workspace URI parsing', () => {
  it('parses local folders and .code-workspace files', () => {
    const folder = parseWorkspaceUri('file:///Users/me/my%20project', 'darwin')
    expect(folder).toMatchObject({
      path: '/Users/me/my project',
      kind: 'folder'
    })
    const workspace = parseWorkspaceUri('file:///Users/me/app.code-workspace', 'darwin')
    expect(workspace).toMatchObject({ kind: 'workspace', path: '/Users/me/app.code-workspace' })
  })

  it('decodes remote authorities and keeps the authority', () => {
    const parsed = parseWorkspaceUri(
      'vscode-remote://ssh-remote%2Bdevbox/cloudide/workspace',
      'darwin'
    )
    expect(parsed?.remote).toMatchObject({
      authority: 'ssh-remote+devbox',
      host: 'devbox'
    })
    expect(parsed?.path).toBe('/cloudide/workspace')
  })

  it('normalises Windows drive letters and UNC paths', () => {
    expect(parseWorkspaceUri('file:///c%3A/Users/me/app', 'win32')?.path).toBe('c:\\Users\\me\\app')
    expect(parseWorkspaceUri('file://server/share/app', 'win32')?.path).toBe(
      '\\\\server\\share\\app'
    )
  })
})

describe('VS Code-like workspace index', () => {
  it('merges recents, open windows and workspace storage without duplicates', async () => {
    const dataDir = join(root, 'User Data')
    const openFolder = join(root, 'projects', 'open')
    const recentFolder = join(root, 'projects', 'recent')
    const assocFolder = join(root, 'projects', 'associated')
    for (const folder of [openFolder, recentFolder, assocFolder]) {
      await mkdir(folder, { recursive: true })
    }
    const workspaceFile = join(root, 'projects', 'app.code-workspace')
    await write(workspaceFile, '{}')

    const globalStorage = join(dataDir, 'User', 'globalStorage')
    await write(
      join(globalStorage, 'storage.json'),
      JSON.stringify({
        windowsState: {
          openedWindows: [{ folder: `file://${openFolder}` }],
          lastActiveWindow: { folder: `file://${openFolder}` }
        },
        profileAssociations: { workspaces: { [`file://${assocFolder}`]: '__default__profile__' } }
      })
    )

    await write(
      join(dataDir, 'User', 'workspaceStorage', 'abc', 'workspace.json'),
      JSON.stringify({ folder: `file://${recentFolder}` })
    )
    await write(
      join(dataDir, 'User', 'workspaceStorage', 'def', 'workspace.json'),
      JSON.stringify({ workspace: `file://${workspaceFile}` })
    )

    await mkdir(globalStorage, { recursive: true })
    const db = new DatabaseSync(join(globalStorage, 'state.vscdb'))
    db.exec('CREATE TABLE ItemTable (key TEXT, value TEXT)')
    db.prepare('INSERT INTO ItemTable (key, value) VALUES (?, ?)').run(
      'history.recentlyOpenedPathsList',
      JSON.stringify({
        entries: [
          { folderUri: `file://${openFolder}` },
          { folderUri: `file://${recentFolder}` },
          { workspace: { configPath: `file://${workspaceFile}` } },
          { fileUri: `file://${join(root, 'projects', 'note.md')}` }
        ]
      })
    )
    db.close()

    const result = await indexVariant(variant(dataDir), {
      platform: 'darwin',
      home: root,
      includeRemote: true,
      hideMissing: false,
      maxItems: 100
    })

    expect(result.error).toBeNull()
    const byName = new Map(result.workspaces.map((workspace) => [workspace.name, workspace]))
    expect(result.workspaces.filter((workspace) => workspace.path === openFolder)).toHaveLength(1)
    expect(byName.get('open')?.isOpen).toBe(true)
    expect(byName.get('recent')?.kind).toBe('folder')
    expect(byName.get('app')?.kind).toBe('workspace')
    expect(byName.get('associated')).toBeDefined()
    expect(result.workspaces.find((workspace) => workspace.name === 'note.md')).toBeUndefined()
    expect(result.workspaces[0].path).toBe(openFolder)
  })

  it('keeps remote workspaces optional and hides missing paths', async () => {
    const dataDir = join(root, 'User Data')
    const missing = join(root, 'projects', 'missing')
    const globalStorage = join(dataDir, 'User', 'globalStorage')
    await write(
      join(globalStorage, 'storage.json'),
      JSON.stringify({
        windowsState: { openedWindows: [] },
        profileAssociations: {
          workspaces: {
            'vscode-remote://ssh-remote%2Bdevbox/cloudide/workspace': '__default__profile__',
            [`file://${missing}`]: '__default__profile__'
          }
        }
      })
    )

    const remote = await indexVariant(variant(dataDir), {
      platform: 'darwin',
      home: root,
      includeRemote: true,
      hideMissing: true,
      maxItems: 100
    })
    expect(remote.workspaces).toHaveLength(1)
    expect(remote.workspaces[0].remote?.host).toBe('devbox')
    expect(remote.workspaces[0].displayPath).toBe('devbox:/cloudide/workspace')

    const hidden = await indexVariant(variant(dataDir), {
      platform: 'darwin',
      home: root,
      includeRemote: false,
      hideMissing: false,
      maxItems: 100
    })
    expect(hidden.workspaces).toHaveLength(1)
    expect(hidden.workspaces[0].name).toBe('missing')
    expect(hidden.workspaces[0].exists).toBe(false)
  })
})
