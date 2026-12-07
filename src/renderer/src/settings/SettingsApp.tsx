import { FolderGit2, Info, Keyboard, Palette, Puzzle, SlidersHorizontal } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { BootstrapData } from '@shared/types'
import { isUpdateActionable } from '@shared/update'
import { api } from '../bridge'
import { GlassLayer, GlassLens } from '../components/liquid-glass'
import { LiquidBackdropStage, useThemeCardOptics } from '../components/LiquidThemeBridge'
import { Toast, useToast } from '../components/ui'
import { useUpdateState } from '../hooks/useUpdateState'
import { applyTheme, themeById, upsertThemeDefinition } from '../theme'
import { AboutPage } from './AboutPage'
import { AppearancePage } from './AppearancePage'
import { GeneralPage } from './GeneralPage'
import { PluginsPage } from './PluginsPage'
import { ShortcutsPage } from './ShortcutsPage'
import { WorkspacePage } from './WorkspacePage'
import { InlineSpinner, Logo, SyncChip } from './components'

type PageId = 'general' | 'appearance' | 'plugins' | 'workspace' | 'shortcuts' | 'about'

const NAV: Array<{
  id: PageId
  label: string
  icon: React.JSX.Element
}> = [
  { id: 'general', label: '通用', icon: <SlidersHorizontal size={16} strokeWidth={1.5} aria-hidden="true" /> },
  { id: 'appearance', label: '外观', icon: <Palette size={16} strokeWidth={1.5} aria-hidden="true" /> },
  { id: 'plugins', label: '插件', icon: <Puzzle size={16} strokeWidth={1.5} aria-hidden="true" /> },
  { id: 'workspace', label: '工作区', icon: <FolderGit2 size={16} strokeWidth={1.5} aria-hidden="true" /> },
  { id: 'shortcuts', label: '快捷键', icon: <Keyboard size={16} strokeWidth={1.5} aria-hidden="true" /> },
  { id: 'about', label: '关于', icon: <Info size={16} strokeWidth={1.5} aria-hidden="true" /> }
]

export function SettingsApp(): React.JSX.Element {
  const params = new URLSearchParams(window.location.search)
  const initialPage = (params.get('page') as PageId) || 'general'
  const [page, setPage] = useState<PageId>(NAV.some((item) => item.id === initialPage) ? initialPage : 'general')
  const [data, setData] = useState<BootstrapData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const scrollRef = useRef<HTMLDivElement>(null)
  const autoCheckedRef = useRef(false)
  const dataRef = useRef<BootstrapData | null>(null)
  const { toast, showToast, dismissToast } = useToast()
  const { update, loaded: updateLoaded } = useUpdateState()
  const sidebarGlass = useThemeCardOptics('sidebar')

  dataRef.current = data

  const applyResolvedTheme = (next: BootstrapData): void => {
    dataRef.current = next
    setTheme(next.theme)
    applyTheme(themeById(next.themes, next.themeId), next.theme, next.platform)
    document.documentElement.dataset.preview = window.flashcast ? 'false' : 'true'
  }

  const load = async (): Promise<void> => {
    try {
      const next = await api.getBootstrap()
      setData(next)
      setError(null)
      applyResolvedTheme(next)
    } catch (loadError) {
      setError((loadError as Error).message)
    }
  }

  useEffect(() => {
    void load()
    const offs: Array<() => void> = [
      api.on('plugins:changed', (plugins) => {
        setData((current) => (current ? { ...current, plugins } : current))
      }),
      api.on('prefs:changed', (prefs) => {
        setData((current) => (current ? { ...current, prefs } : current))
      }),
      api.on('workspace:changed', (workspace) => {
        setData((current) => (current ? { ...current, workspace } : current))
      }),
      api.on('shortcuts:changed', ({ shortcuts, errors }) => {
        setData((current) => (current ? { ...current, shortcuts, shortcutErrors: errors } : current))
      }),
      api.on('theme:changed', (payload) => {
        applyTheme(payload.definition, payload.theme)
        setTheme(payload.theme)
        const current = dataRef.current
        if (!current) return
        const next: BootstrapData = {
          ...current,
          theme: payload.theme,
          themeId: payload.themeId,
          themeLocked: payload.locked,
          themeSupportedModes: payload.supportedModes,
          themeFallback: payload.fallbackReason
            ? { requestedId: payload.requestedThemeId, reason: payload.fallbackReason }
            : null,
          themes: upsertThemeDefinition(current.themes, payload.definition),
          prefs: {
            ...current.prefs,
            theme: payload.setting,
            themeId: payload.requestedThemeId
          }
        }
        // Update the ref eagerly: a `themes:changed` emitted right after this
        // event must re-apply the new theme, not the previous one.
        dataRef.current = next
        setData(next)
      }),
      api.on('themes:changed', ({ themes, errors }) => {
        const current = dataRef.current
        if (!current) return
        const next: BootstrapData = { ...current, themes, themeErrors: errors }
        dataRef.current = next
        setData(next)
        const active = themeById(themes, current.themeId)
        if (active) applyTheme(active, current.theme)
      }),
      api.on('toast', (message) => showToast(message))
    ]
    return () => {
      for (const off of offs) off()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [page])

  // Opening "关于" is an explicit request for update information: check when the
  // cached state is missing or older than ten minutes, once per visit.
  useEffect(() => {
    if (page !== 'about') {
      autoCheckedRef.current = false
      return
    }
    if (!updateLoaded || autoCheckedRef.current) return
    autoCheckedRef.current = true
    if (update?.phase === 'downloading' || update?.phase === 'ready') return
    if (update?.checkedAt && Date.now() - update.checkedAt < 10 * 60 * 1000) return
    void api.checkForUpdates().catch(() => undefined)
  }, [page, updateLoaded, update])

  useEffect(() => {
    if (!toast) return
    const dismiss = (): void => dismissToast()
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [toast, dismissToast])

  const onData = (next: BootstrapData): void => {
    setData(next)
    applyResolvedTheme(next)
  }

  if (error) {
    return (
      <div className="settings-root settings-root--message">
        <div className="settings-loading-card">
          <Logo size={44} />
          <h1>无法打开设置</h1>
          <p>{error}</p>
          <button type="button" className="fc-btn" onClick={() => void load()}>
            重试
          </button>
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="settings-root settings-root--message">
        <div className="settings-loading-card">
          <Logo size={44} />
          <InlineSpinner label="正在加载设置…" />
        </div>
      </div>
    )
  }

  return (
    <div className="settings-root" data-platform={data.platform} data-theme={theme}>
      <LiquidBackdropStage variant="settings" />
      <div className="settings-titlebar" aria-hidden="true" />
      <aside className="settings-sidebar rounded-[24px]" data-glass-host="">
        <GlassLayer
          material="clear"
          tint={sidebarGlass.tint}
          blur={sidebarGlass.blur}
          swell={false}
          optics={sidebarGlass.optics}
        />
        <div className="settings-brand">
          <Logo size={30} />
          <div className="settings-brand-copy">
            <span className="settings-brand-name">Flashcast</span>
            <span className="settings-brand-version">v{data.version}</span>
          </div>
        </div>
        <nav className="settings-nav" role="tablist" aria-orientation="vertical" aria-label="设置导航" data-glass-host="">
          <GlassLens value={page} />
          {NAV.map((item) => {
            const active = page === item.id
            const showUpdateDot = item.id === 'about' && isUpdateActionable(update?.phase ?? 'idle')
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`settings-nav-item${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                aria-label={showUpdateDot ? `${item.label}（有可用更新）` : undefined}
                onClick={() => setPage(item.id)}
              >
                {active ? <span data-glass-highlight="" className="settings-nav-highlight rounded-[12px]" /> : null}
                <span className="settings-nav-item-inner">
                  {item.icon}
                  <span>{item.label}</span>
                  {item.id === 'plugins' ? (
                    <span className="settings-nav-count">{data.plugins.length}</span>
                  ) : null}
                  {showUpdateDot ? <span className="settings-nav-dot" aria-hidden="true" /> : null}
                </span>
              </button>
            )
          })}
        </nav>
        <button
          type="button"
          data-glass-host=""
          className="settings-sidebar-workspace rounded-[16px]"
          onClick={() => setPage('workspace')}
          title={data.workspace.path}
        >
          <GlassLayer material="clear" />
          <div className="settings-sidebar-workspace-head">
            <span>工作区</span>
            <SyncChip state={data.workspace.syncState} />
          </div>
          <code>{data.workspace.path}</code>
        </button>
      </aside>

      <main className="settings-main">
        <div className="settings-main-scroll fc-scroll" ref={scrollRef}>
          {page === 'general' ? (
            <GeneralPage
              data={data}
              onData={onData}
              onToast={(message, tone) => showToast({ message, tone })}
              onNavigate={(next) => setPage(next as PageId)}
            />
          ) : null}
          {page === 'appearance' ? (
            <AppearancePage
              data={data}
              onData={onData}
              onToast={(message, tone) => showToast({ message, tone })}
            />
          ) : null}
          {page === 'plugins' ? (
            <PluginsPage
              data={data}
              onData={onData}
              onToast={(message, tone) => showToast({ message, tone })}
            />
          ) : null}
          {page === 'workspace' ? (
            <WorkspacePage
              data={data}
              onData={onData}
              onToast={(message, tone) => showToast({ message, tone })}
            />
          ) : null}
          {page === 'shortcuts' ? (
            <ShortcutsPage
              data={data}
              onData={onData}
              onToast={(message, tone) => showToast({ message, tone })}
            />
          ) : null}
          {page === 'about' ? (
            <AboutPage
              data={data}
              update={update}
              onToast={(message, tone) => showToast({ message, tone })}
            />
          ) : null}
        </div>
      </main>

      <Toast toast={toast} />
      {toast && <button type="button" className="sr-only" onClick={dismissToast}>关闭提示</button>}
    </div>
  )
}
