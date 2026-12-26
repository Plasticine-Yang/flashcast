import { describe, expect, it } from 'vitest'
import { matchFields } from '@shared/fuzzy'
import {
  buildControlPanelEntries,
  parseClsidMetadata,
  parseControlPanelNameSpace,
  resolveWindowsShortcutMeta
} from './windows-control-panel'

describe('Windows Control Panel helpers', () => {
  it('parses NameSpace CLSIDs and ignores DelegateFolders', () => {
    const stdout = [
      'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer\\ControlPanel\\NameSpace\\DelegateFolders',
      'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer\\ControlPanel\\NameSpace\\{7B81BE6A-CE2B-4676-A29E-EB907A5126C5}',
      'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer\\ControlPanel\\NameSpace\\{4026492F-2F69-46B8-B9BF-5654FC07E423}',
      'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer\\ControlPanel\\NameSpace\\{7b81be6a-ce2b-4676-a29e-eb907a5126c5}'
    ].join('\r\n')

    expect(parseControlPanelNameSpace(stdout)).toEqual([
      '{7b81be6a-ce2b-4676-a29e-eb907a5126c5}',
      '{4026492f-2f69-46b8-b9bf-5654fc07e423}'
    ])
  })

  it('parses CLSID metadata and skips indirect resource strings', () => {
    const stdout = [
      'HKEY_CLASSES_ROOT\\CLSID\\{11111111-2222-3333-4444-555555555555}',
      '    (Default)    REG_SZ    Java Control Panel',
      '    System.ApplicationName    REG_SZ    Oracle.JavaControlPanel'
    ].join('\r\n')
    expect(parseClsidMetadata(stdout)).toEqual({
      displayName: 'Java Control Panel',
      appName: 'Oracle.JavaControlPanel'
    })

    const indirect = [
      'HKEY_CLASSES_ROOT\\CLSID\\{22222222-2222-3333-4444-555555555555}',
      '    (Default)    REG_SZ    @%SystemRoot%\\system32\\foo.dll,-101',
      '    System.ApplicationName    REG_SZ    Vendor.Foo'
    ].join('\r\n')
    expect(parseClsidMetadata(indirect)).toEqual({ appName: 'Vendor.Foo' })
  })

  it('builds deduplicated entries with bilingual keywords and unknown third-party items', () => {
    const entries = buildControlPanelEntries({
      system32Dir: 'C:\\Windows\\System32',
      namespaceClsids: [
        '{7b81be6a-ce2b-4676-a29e-eb907a5126c5}',
        '{4026492f-2f69-46b8-b9bf-5654fc07e423}',
        '{aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee}',
        '{99999999-9999-9999-9999-999999999999}'
      ],
      cplFiles: ['appwiz.cpl', 'ncpa.cpl', 'sysdm.cpl', 'irprops.cpl', 'custom.cpl'],
      extraClsidMeta: new Map([
        [
          '{aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee}',
          { displayName: 'Realtek Audio', appName: 'Realtek.Audio' }
        ]
      ])
    })

    expect(entries.find((entry) => entry.id === 'control-panel')).toMatchObject({
      name: '控制面板',
      subtitle: '控制面板',
      command: 'C:\\Windows\\System32\\control.exe',
      args: []
    })

    const programs = entries.filter((entry) => entry.id === 'programs-and-features')
    expect(programs).toHaveLength(1)
    expect(programs[0].args).toEqual(['/name', 'Microsoft.ProgramsAndFeatures'])

    expect(entries.find((entry) => entry.id === 'network-connections')?.args).toEqual(['ncpa.cpl'])
    expect(entries.find((entry) => entry.id === 'system-properties')?.args).toEqual(['sysdm.cpl'])
    expect(entries.find((entry) => entry.name === 'Realtek Audio')?.args).toEqual([
      '/name',
      'Realtek.Audio'
    ])
    expect(entries.find((entry) => entry.id === 'cpl-custom.cpl')).toBeDefined()
    expect(entries.find((entry) => entry.id === 'cpl-irprops.cpl')).toBeUndefined()
    expect(entries.find((entry) => entry.id.includes('99999999'))).toBeUndefined()

    const queries = [
      '控制面板',
      'kzmb',
      '程序和功能',
      'cxhgn',
      '卸载',
      'appwiz',
      'programs',
      '环境变量',
      '网络连接',
      '防火墙'
    ]
    for (const query of queries) {
      const matched = entries.some((entry) =>
        Boolean(matchFields(query, [entry.name, entry.subtitle, entry.keywords.join(' ')]))
      )
      expect(matched, `expected query "${query}" to match a Control Panel entry`).toBe(true)
    }
  })

  it('localizes known Windows system tool shortcuts and skips Control Panel duplicate', () => {
    expect(resolveWindowsShortcutMeta('Control Panel').skip).toBe(true)
    expect(resolveWindowsShortcutMeta('Command Prompt')).toEqual({
      skip: undefined,
      name: '命令提示符',
      keywords: ['Command Prompt', 'cmd']
    })
    expect(resolveWindowsShortcutMeta('Task Manager')).toEqual({
      skip: undefined,
      name: '任务管理器',
      keywords: ['Task Manager', 'taskmgr']
    })
    expect(resolveWindowsShortcutMeta('My Custom App')).toEqual({
      name: 'My Custom App',
      keywords: []
    })
  })
})
