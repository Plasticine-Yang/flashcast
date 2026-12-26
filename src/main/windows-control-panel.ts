import { execFile } from 'node:child_process'
import { readdir } from 'node:fs/promises'
import { win32 as win32Path } from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const CP_NAMESPACE_KEY = 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer\\ControlPanel\\NameSpace'
const CP_FOLDER_CLSID = '{21EC2020-3AEA-1069-A2DD-08002B30309D}'
const WIN_CP_TIMEOUT_MS = 3000
const MAX_UNKNOWN_CLSIDS = 20

const IGNORED_CPL_FILES = new Set(['irprops.cpl'])

export interface ControlPanelEntry {
  id: string
  name: string
  subtitle: string
  keywords: string[]
  iconKey: 'app' | 'settings'
  iconSource?: string
  command: string
  args: string[]
}

export interface ClsidMetadata {
  displayName?: string
  appName?: string
}

interface CatalogEntry {
  id: string
  name: string
  englishName: string
  clsid?: string
  canonicalName?: string
  cpl?: string
  keywords: string[]
  iconKey?: 'app' | 'settings'
}

const CONTROL_PANEL_CATALOG: readonly CatalogEntry[] = [
  {
    id: 'programs-and-features',
    name: '程序和功能',
    englishName: 'Programs and Features',
    clsid: '{7b81be6a-ce2b-4676-a29e-eb907a5126c5}',
    canonicalName: 'Microsoft.ProgramsAndFeatures',
    cpl: 'appwiz.cpl',
    keywords: ['卸载程序', '卸载软件', '添加或删除程序', 'uninstall', 'appwiz']
  },
  {
    id: 'power-options',
    name: '电源选项',
    englishName: 'Power Options',
    clsid: '{025a5937-a6be-4686-a844-36fe4bec8b6d}',
    canonicalName: 'Microsoft.PowerOptions',
    cpl: 'powercfg.cpl',
    keywords: ['电源计划', '睡眠', '休眠', '合盖', 'battery']
  },
  {
    id: 'network-and-sharing-center',
    name: '网络和共享中心',
    englishName: 'Network and Sharing Center',
    clsid: '{8e908fc9-becc-40f6-915b-f4ca0e70d03d}',
    canonicalName: 'Microsoft.NetworkAndSharingCenter',
    keywords: ['网络设置', '共享', 'network']
  },
  {
    id: 'network-connections',
    name: '网络连接',
    englishName: 'Network Connections',
    cpl: 'ncpa.cpl',
    keywords: ['网络适配器', '以太网', 'Wi-Fi', '网卡', 'DNS', 'IP', 'ncpa']
  },
  {
    id: 'device-manager',
    name: '设备管理器',
    englishName: 'Device Manager',
    clsid: '{74246bfc-4c96-11d0-abef-0020af6b0b7a}',
    canonicalName: 'Microsoft.DeviceManager',
    keywords: ['驱动', '硬件', 'devmgmt.msc']
  },
  {
    id: 'windows-firewall',
    name: 'Windows Defender 防火墙',
    englishName: 'Windows Defender Firewall',
    clsid: '{4026492f-2f69-46b8-b9bf-5654fc07e423}',
    canonicalName: 'Microsoft.WindowsFirewall',
    cpl: 'firewall.cpl',
    keywords: ['防火墙', '安全', '入站', '出站', 'firewall']
  },
  {
    id: 'system-properties',
    name: '系统属性',
    englishName: 'System Properties',
    cpl: 'sysdm.cpl',
    keywords: ['高级系统设置', '环境变量', '计算机名', '远程桌面', '系统保护', 'sysdm']
  },
  {
    id: 'system',
    name: '系统',
    englishName: 'System',
    clsid: '{bb06c0e4-d293-4f75-8a90-cb05b6477eee}',
    canonicalName: 'Microsoft.System',
    keywords: ['关于电脑', '系统信息', '版本']
  },
  {
    id: 'user-accounts',
    name: '用户账户',
    englishName: 'User Accounts',
    clsid: '{60632754-c523-4b62-b45c-4172da012619}',
    canonicalName: 'Microsoft.UserAccounts',
    keywords: ['账户', '密码', '权限', 'UAC']
  },
  {
    id: 'credential-manager',
    name: '凭据管理器',
    englishName: 'Credential Manager',
    clsid: '{1206f5f1-0569-412c-8fec-3204630dfb70}',
    canonicalName: 'Microsoft.CredentialManager',
    keywords: ['密码', 'Windows 凭据', 'Web 凭据']
  },
  {
    id: 'sound',
    name: '声音',
    englishName: 'Sound',
    clsid: '{f2ddfc82-8f12-4cdd-b7dc-d4fe1425aa4d}',
    canonicalName: 'Microsoft.Sound',
    cpl: 'mmsys.cpl',
    keywords: ['音频', '扬声器', '麦克风', '音量', 'mmsys']
  },
  {
    id: 'mouse',
    name: '鼠标',
    englishName: 'Mouse',
    clsid: '{6c8eec18-8d75-41b2-a177-8831d59d2d50}',
    canonicalName: 'Microsoft.Mouse',
    cpl: 'main.cpl',
    keywords: ['指针', '滚轮', '双击速度', 'main.cpl']
  },
  {
    id: 'keyboard',
    name: '键盘',
    englishName: 'Keyboard',
    clsid: '{725be8f7-668e-4c7b-8f90-46bdb0936430}',
    canonicalName: 'Microsoft.Keyboard',
    keywords: ['重复延迟', '重复速度']
  },
  {
    id: 'date-and-time',
    name: '日期和时间',
    englishName: 'Date and Time',
    clsid: '{e2e7934b-dce5-43c4-9576-7fe4f75e7480}',
    canonicalName: 'Microsoft.DateAndTime',
    cpl: 'timedate.cpl',
    keywords: ['时区', '时钟', '时间同步', 'timedate']
  },
  {
    id: 'region',
    name: '区域',
    englishName: 'Region',
    clsid: '{62d8ed13-c9d0-4ce8-a914-47dd628fb1b0}',
    canonicalName: 'Microsoft.RegionAndLanguage',
    cpl: 'intl.cpl',
    keywords: ['语言', '区域格式', 'UTF-8', 'intl']
  },
  {
    id: 'internet-options',
    name: 'Internet 选项',
    englishName: 'Internet Options',
    clsid: '{a3dd4f92-658a-410f-84fd-6fbbbef2fffe}',
    canonicalName: 'Microsoft.InternetOptions',
    cpl: 'inetcpl.cpl',
    keywords: ['代理', '局域网设置', 'SSL', 'TLS', 'inetcpl']
  },
  {
    id: 'folder-options',
    name: '文件和文件夹选项',
    englishName: 'File Explorer Options',
    clsid: '{6dfd7c5c-2451-11d3-a299-00c04f8ef6af}',
    canonicalName: 'Microsoft.FolderOptions',
    keywords: ['资源管理器选项', '隐藏文件', '扩展名']
  },
  {
    id: 'devices-and-printers',
    name: '设备和打印机',
    englishName: 'Devices and Printers',
    clsid: '{a8a91a66-3a7d-4424-8d24-04e180695c7a}',
    canonicalName: 'Microsoft.DevicesAndPrinters',
    keywords: ['打印机', '蓝牙', '外设']
  },
  {
    id: 'default-programs',
    name: '默认程序',
    englishName: 'Default Programs',
    clsid: '{17cd9488-1228-4b2f-88ce-4298e93e0966}',
    canonicalName: 'Microsoft.DefaultPrograms',
    keywords: ['默认应用', '文件关联']
  },
  {
    id: 'fonts',
    name: '字体',
    englishName: 'Fonts',
    clsid: '{bd84b380-8ca2-1069-ab1d-08000948f534}',
    canonicalName: 'Microsoft.Fonts',
    keywords: ['字库', 'fonts']
  },
  {
    id: 'windows-tools',
    name: 'Windows 工具',
    englishName: 'Windows Tools',
    clsid: '{d20ea4e1-3957-11d2-a40b-0c5020524153}',
    canonicalName: 'Microsoft.AdministrativeTools',
    keywords: ['管理工具', 'Administrative Tools']
  },
  {
    id: 'security-and-maintenance',
    name: '安全和维护',
    englishName: 'Security and Maintenance',
    clsid: '{bb64f8a7-bee7-4e1a-ab8d-7d8273f7fdb6}',
    canonicalName: 'Microsoft.ActionCenter',
    cpl: 'wscui.cpl',
    keywords: ['操作中心', '安全中心', 'wscui']
  },
  {
    id: 'indexing-options',
    name: '索引选项',
    englishName: 'Indexing Options',
    clsid: '{87d66a43-7b11-4a28-9811-c86ee395acf7}',
    canonicalName: 'Microsoft.IndexingOptions',
    keywords: ['搜索索引', 'Windows Search']
  },
  {
    id: 'color-management',
    name: '颜色管理',
    englishName: 'Color Management',
    clsid: '{b2c761c6-29bc-4f19-9251-e6195265baf1}',
    canonicalName: 'Microsoft.ColorManagement',
    keywords: ['ICC', '色域', '校色']
  },
  {
    id: 'autoplay',
    name: '自动播放',
    englishName: 'AutoPlay',
    clsid: '{9c60de1e-e5fc-40f4-a487-460851a8d915}',
    canonicalName: 'Microsoft.AutoPlay',
    keywords: ['U盘', '移动设备']
  },
  {
    id: 'recovery',
    name: '恢复',
    englishName: 'Recovery',
    clsid: '{9fe63afd-59cf-4419-9775-abcc3849f861}',
    canonicalName: 'Microsoft.Recovery',
    keywords: ['系统还原', '恢复驱动器']
  },
  {
    id: 'backup-and-restore',
    name: '备份和还原 (Windows 7)',
    englishName: 'Backup and Restore (Windows 7)',
    clsid: '{b98a2bea-7d42-4558-8bd1-832f41bac6fd}',
    canonicalName: 'Microsoft.BackupAndRestore',
    keywords: ['系统映像', '备份']
  },
  {
    id: 'file-history',
    name: '文件历史记录',
    englishName: 'File History',
    clsid: '{f6b6e965-e9b2-444b-9286-10c9152edbc5}',
    canonicalName: 'Microsoft.FileHistory',
    keywords: ['备份', '历史版本']
  },
  {
    id: 'storage-spaces',
    name: '存储空间',
    englishName: 'Storage Spaces',
    clsid: '{f942c606-0914-47ab-be56-1321b8035096}',
    canonicalName: 'Microsoft.StorageSpaces',
    keywords: ['磁盘池', 'RAID']
  },
  {
    id: 'bitlocker',
    name: 'BitLocker 驱动器加密',
    englishName: 'BitLocker Drive Encryption',
    clsid: '{d9ef8727-cac2-4e60-809e-86f80a666c91}',
    canonicalName: 'Microsoft.BitLockerDriveEncryption',
    keywords: ['加密', '恢复密钥']
  },
  {
    id: 'ease-of-access',
    name: '轻松使用设置中心',
    englishName: 'Ease of Access Center',
    clsid: '{d555645e-d4f8-4c29-a827-d93c859c4f2a}',
    canonicalName: 'Microsoft.EaseOfAccessCenter',
    keywords: ['辅助功能', '无障碍', 'Accessibility']
  },
  {
    id: 'troubleshooting',
    name: '疑难解答',
    englishName: 'Troubleshooting',
    clsid: '{c58c4893-3be0-4b45-abb5-a63e4b8c8651}',
    canonicalName: 'Microsoft.Troubleshooting',
    keywords: ['故障排除', '诊断']
  },
  {
    id: 'sync-center',
    name: '同步中心',
    englishName: 'Sync Center',
    clsid: '{9c73f5e5-7ae7-4e32-a8e8-8d23b85255bf}',
    canonicalName: 'Microsoft.SyncCenter',
    keywords: ['脱机文件']
  },
  {
    id: 'remoteapp-and-desktop-connections',
    name: 'RemoteApp 和桌面连接',
    englishName: 'RemoteApp and Desktop Connections',
    clsid: '{241d7c96-f8bf-4f85-b01f-e2b043341a4b}',
    canonicalName: 'Microsoft.RemoteAppAndDesktopConnections',
    keywords: ['远程应用', 'RemoteApp']
  },
  {
    id: 'work-folders',
    name: '工作文件夹',
    englishName: 'Work Folders',
    clsid: '{ecdb0924-4208-451e-8ee0-373c0956de16}',
    canonicalName: 'Microsoft.WorkFolders',
    keywords: ['同步']
  },
  {
    id: 'phone-and-modem',
    name: '电话和调制解调器',
    englishName: 'Phone and Modem',
    clsid: '{40419485-c444-4567-851a-2dd7bfa1684d}',
    canonicalName: 'Microsoft.PhoneAndModem',
    cpl: 'telephon.cpl',
    keywords: ['拨号规则', 'telephon']
  },
  {
    id: 'windows-mobility-center',
    name: 'Windows 移动中心',
    englishName: 'Windows Mobility Center',
    clsid: '{5ea4f148-308c-46d7-98a9-49041b1dd468}',
    canonicalName: 'Microsoft.MobilityCenter',
    keywords: ['笔记本', '亮度', '电池']
  },
  {
    id: 'taskbar-and-navigation',
    name: '任务栏和导航',
    englishName: 'Taskbar and Navigation',
    clsid: '{0df44eaa-ff21-4412-828e-260a8728e7f1}',
    canonicalName: 'Microsoft.Taskbar',
    keywords: ['任务栏', '开始菜单']
  },
  {
    id: 'personalization',
    name: '个性化',
    englishName: 'Personalization',
    clsid: '{ed834ed6-4b5a-4bfe-8f11-a626dcb6a921}',
    canonicalName: 'Microsoft.Personalization',
    keywords: ['壁纸', '主题', '外观']
  },
  {
    id: 'speech-recognition',
    name: '语音识别',
    englishName: 'Speech Recognition',
    clsid: '{d17d1d6d-cc3f-4815-8fe3-607e7d5d10b3}',
    canonicalName: 'Microsoft.TextToSpeech',
    keywords: ['TTS', '文字转语音', '语音']
  },
  {
    id: 'tablet-pc-settings',
    name: 'Tablet PC 设置',
    englishName: 'Tablet PC Settings',
    clsid: '{80f3f1d5-feca-45f3-bc32-752c152e456e}',
    canonicalName: 'Microsoft.TabletPCSettings',
    cpl: 'tabletpc.cpl',
    keywords: ['平板', '触控笔', '校准', 'tabletpc']
  },
  {
    id: 'pen-and-touch',
    name: '笔和触控',
    englishName: 'Pen and Touch',
    clsid: '{f82df8f7-8b9f-442e-a48c-818ea735ff9b}',
    canonicalName: 'Microsoft.PenAndTouch',
    keywords: ['手写笔', '触摸']
  },
  {
    id: 'game-controllers',
    name: '游戏控制器',
    englishName: 'Game Controllers',
    cpl: 'joy.cpl',
    keywords: ['手柄', '摇杆', 'joy']
  },
  {
    id: 'bluetooth-devices',
    name: '蓝牙设备',
    englishName: 'Bluetooth Devices',
    cpl: 'bthprops.cpl',
    keywords: ['蓝牙', 'bthprops']
  },
  {
    id: 'display-settings',
    name: '显示设置',
    englishName: 'Display Settings',
    cpl: 'desk.cpl',
    keywords: ['分辨率', '屏幕', '缩放', 'desk']
  },
  {
    id: 'add-hardware',
    name: '添加硬件',
    englishName: 'Add Hardware',
    cpl: 'hdwwiz.cpl',
    keywords: ['驱动向导', 'hdwwiz']
  }
]

const CATALOG_BY_CLSID = new Map<string, CatalogEntry>()
for (const item of CONTROL_PANEL_CATALOG) {
  if (item.clsid) CATALOG_BY_CLSID.set(item.clsid.toLowerCase(), item)
}

const SHORTCUT_META: Record<string, { skip?: boolean; name: string; keywords: string[] }> = {
  'control panel': { skip: true, name: '控制面板', keywords: [] },
  'command prompt': { name: '命令提示符', keywords: ['Command Prompt', 'cmd'] },
  'task manager': { name: '任务管理器', keywords: ['Task Manager', 'taskmgr'] },
  run: { name: '运行', keywords: ['Run'] },
  'registry editor': { name: '注册表编辑器', keywords: ['Registry Editor', 'regedit'] },
  'event viewer': { name: '事件查看器', keywords: ['Event Viewer', 'eventvwr'] },
  'disk cleanup': { name: '磁盘清理', keywords: ['Disk Cleanup', 'cleanmgr'] },
  'resource monitor': { name: '资源监视器', keywords: ['Resource Monitor', 'resmon'] },
  'performance monitor': { name: '性能监视器', keywords: ['Performance Monitor', 'perfmon'] },
  'task scheduler': { name: '任务计划程序', keywords: ['Task Scheduler', 'taskschd'] },
  'system information': { name: '系统信息', keywords: ['System Information', 'msinfo32'] },
  'system configuration': { name: '系统配置', keywords: ['System Configuration', 'msconfig'] },
  'computer management': { name: '计算机管理', keywords: ['Computer Management', 'compmgmt'] },
  'component services': { name: '组件服务', keywords: ['Component Services', 'dcomcnfg'] },
  services: { name: '服务', keywords: ['Services', 'services.msc'] },
  dfrgui: {
    name: '优化驱动器',
    keywords: ['Defragment and Optimize Drives', 'dfrgui', '磁盘碎片整理']
  },
  'memory diagnostics tool': {
    name: 'Windows 内存诊断',
    keywords: ['Memory Diagnostics Tool', 'mdsched']
  },
  recoverydrive: { name: '恢复驱动器', keywords: ['Recovery Drive', 'RecoveryDrive'] },
  'iscsi initiator': { name: 'iSCSI 发起程序', keywords: ['iSCSI Initiator', 'iscsicpl'] },
  'windows defender firewall with advanced security': {
    name: '高级安全 Windows Defender 防火墙',
    keywords: ['Windows Defender Firewall with Advanced Security', 'wf.msc', '高级防火墙']
  }
}

/**
 * Maps known English-named Windows Start Menu system shortcuts to localized Chinese names
 * and bilingual search keywords. Marks `Control Panel` to be skipped because the Control
 * Panel entry is provided directly by `discoverWindowsControlPanel`.
 */
export function resolveWindowsShortcutMeta(rawName: string): {
  skip?: boolean
  name: string
  keywords: string[]
} {
  const hit = SHORTCUT_META[rawName.trim().toLowerCase()]
  if (!hit) return { name: rawName, keywords: [] }
  return { skip: hit.skip, name: hit.name, keywords: [...hit.keywords] }
}

/** Parses `reg.exe query` output for the Control Panel NameSpace key into lowercase CLSIDs. */
export function parseControlPanelNameSpace(stdout: string): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  const pattern = /ControlPanel\\NameSpace\\(\{[0-9a-f-]+\})\s*$/i
  for (const line of stdout.split(/\r?\n/)) {
    const match = pattern.exec(line.trim())
    if (!match) continue
    const clsid = match[1].toLowerCase()
    if (seen.has(clsid)) continue
    seen.add(clsid)
    result.push(clsid)
  }
  return result
}

/** Parses `(Default)` and `System.ApplicationName` from `reg.exe query HKCR\CLSID\<clsid>`. */
export function parseClsidMetadata(stdout: string): ClsidMetadata {
  const meta: ClsidMetadata = {}
  const pattern = /^\s*(\(Default\)|System\.ApplicationName)\s+REG_(?:EXPAND_)?SZ\s+(.+)$/i
  for (const line of stdout.split(/\r?\n/)) {
    const match = pattern.exec(line)
    if (!match) continue
    const field = match[1].toLowerCase()
    const value = match[2].trim()
    if (!value) continue
    if (field === '(default)') {
      if (!value.startsWith('@')) meta.displayName = value
    } else if (field === 'system.applicationname') {
      meta.appName = value
    }
  }
  return meta
}

function dedupeKeywords(values: Array<string | undefined>): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const value of values) {
    const trimmed = value?.trim()
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(trimmed)
  }
  return result
}

/**
 * Pure builder turning discovered Control Panel CLSIDs and `.cpl` files into searchable entries.
 * Always includes the top-level `控制面板` entry and deduplicates CLSID + `.cpl` pairs.
 */
export function buildControlPanelEntries(input: {
  system32Dir: string
  namespaceClsids: string[]
  cplFiles: string[]
  extraClsidMeta?: Map<string, ClsidMetadata>
}): ControlPanelEntry[] {
  const controlExe = win32Path.join(input.system32Dir, 'control.exe')
  const entries: ControlPanelEntry[] = [
    {
      id: 'control-panel',
      name: '控制面板',
      subtitle: '控制面板',
      keywords: ['Control Panel', 'control.exe', 'control', '系统设置'],
      iconKey: 'settings',
      iconSource: controlExe,
      command: controlExe,
      args: []
    }
  ]

  const clsidSet = new Set(input.namespaceClsids.map((id) => id.toLowerCase()))
  const cplMap = new Map<string, string>()
  for (const file of input.cplFiles) {
    cplMap.set(file.toLowerCase(), file)
  }

  const consumedClsids = new Set<string>()
  const consumedCpls = new Set<string>()

  for (const item of CONTROL_PANEL_CATALOG) {
    const clsidKey = item.clsid?.toLowerCase()
    const cplKey = item.cpl?.toLowerCase()
    const hasClsid = Boolean(clsidKey && clsidSet.has(clsidKey))
    const actualCpl = cplKey ? cplMap.get(cplKey) : undefined
    if (!hasClsid && !actualCpl) continue

    if (clsidKey && hasClsid) consumedClsids.add(clsidKey)
    if (cplKey && actualCpl) consumedCpls.add(cplKey)

    const args =
      hasClsid && item.canonicalName
        ? ['/name', item.canonicalName]
        : actualCpl
          ? [actualCpl]
          : item.canonicalName
            ? ['/name', item.canonicalName]
            : []
    if (args.length === 0) continue

    entries.push({
      id: item.id,
      name: item.name,
      subtitle: '控制面板',
      keywords: dedupeKeywords([item.englishName, item.cpl, item.canonicalName, ...item.keywords]),
      iconKey: item.iconKey ?? 'settings',
      command: controlExe,
      args
    })
  }

  for (const rawClsid of input.namespaceClsids) {
    const clsid = rawClsid.toLowerCase()
    if (consumedClsids.has(clsid)) continue
    const meta = input.extraClsidMeta?.get(clsid)
    const displayName = meta?.displayName ?? meta?.appName
    if (!displayName) continue

    const useControlName = Boolean(meta?.appName)
    entries.push({
      id: `clsid-${clsid}`,
      name: displayName,
      subtitle: '控制面板',
      keywords: dedupeKeywords([meta?.appName, meta?.displayName]),
      iconKey: 'settings',
      command: useControlName ? controlExe : win32Path.join(input.system32Dir, '..', 'explorer.exe'),
      args: useControlName
        ? ['/name', meta!.appName!]
        : [`shell:::${CP_FOLDER_CLSID}\\::${rawClsid}`]
    })
  }

  for (const file of input.cplFiles) {
    const key = file.toLowerCase()
    if (consumedCpls.has(key) || IGNORED_CPL_FILES.has(key)) continue
    const stem = file.replace(/\.cpl$/i, '')
    if (!stem) continue
    entries.push({
      id: `cpl-${key}`,
      name: stem,
      subtitle: '控制面板',
      keywords: [file],
      iconKey: 'settings',
      command: controlExe,
      args: [win32Path.join(input.system32Dir, file)]
    })
  }

  return entries
}

async function queryControlPanelNameSpace(): Promise<string[]> {
  try {
    const { stdout } = await execFileAsync('reg.exe', ['query', CP_NAMESPACE_KEY], {
      timeout: WIN_CP_TIMEOUT_MS,
      windowsHide: true,
      maxBuffer: 1024 * 1024
    })
    return parseControlPanelNameSpace(stdout)
  } catch {
    return []
  }
}

async function listSystemCplFiles(system32Dir: string): Promise<string[]> {
  try {
    const entries = await readdir(system32Dir, { withFileTypes: true })
    return entries
      .filter((entry) => entry.isFile() && /\.cpl$/i.test(entry.name))
      .map((entry) => entry.name)
  } catch {
    return []
  }
}

async function queryClsidMeta(clsid: string): Promise<ClsidMetadata | null> {
  try {
    const { stdout } = await execFileAsync('reg.exe', ['query', `HKCR\\CLSID\\${clsid}`], {
      timeout: WIN_CP_TIMEOUT_MS,
      windowsHide: true,
      maxBuffer: 256 * 1024
    })
    const meta = parseClsidMetadata(stdout)
    return meta.displayName || meta.appName ? meta : null
  } catch {
    return null
  }
}

/**
 * Discovers Windows Control Panel and its installed applets from the registry NameSpace
 * and `System32\*.cpl`, enriched with bilingual names and Chinese search aliases.
 */
export async function discoverWindowsControlPanel(
  env: NodeJS.ProcessEnv = process.env
): Promise<ControlPanelEntry[]> {
  const winDir = env.SystemRoot || env.WINDIR || 'C:\\Windows'
  const system32Dir = win32Path.join(winDir, 'System32')
  const [namespaceClsids, cplFiles] = await Promise.all([
    queryControlPanelNameSpace(),
    listSystemCplFiles(system32Dir)
  ])

  const unknownClsids = namespaceClsids
    .filter((clsid) => !CATALOG_BY_CLSID.has(clsid.toLowerCase()))
    .slice(0, MAX_UNKNOWN_CLSIDS)

  const extraClsidMeta = new Map<string, ClsidMetadata>()
  const metaResults = await Promise.all(
    unknownClsids.map(async (clsid) => ({ clsid, meta: await queryClsidMeta(clsid) }))
  )
  for (const { clsid, meta } of metaResults) {
    if (meta) extraClsidMeta.set(clsid.toLowerCase(), meta)
  }

  return buildControlPanelEntries({
    system32Dir,
    namespaceClsids,
    cplFiles,
    extraClsidMeta
  })
}
