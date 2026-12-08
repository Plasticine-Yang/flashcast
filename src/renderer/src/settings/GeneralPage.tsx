import { Keyboard } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { BootstrapData, PermissionStatus } from '@shared/types'
import { keycapParts } from '@shared/shortcuts'
import { api } from '../bridge'
import { GlassButton } from '../components/liquid-glass'
import { Switch } from '../components/ui'
import { PageHeader, Section, Row, Select, InlineSpinner } from './components'

export function GeneralPage({
  data,
  onData,
  onToast,
  onNavigate
}: {
  data: BootstrapData
  onData: (data: BootstrapData) => void
  onToast: (message: string, tone?: 'default' | 'success' | 'warning' | 'danger') => void
  onNavigate: (page: string) => void
}): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const [permission, setPermission] = useState<PermissionStatus | null>(null)

  useEffect(() => {
    if (data.platform !== 'darwin') return
    let cancelled = false
    void api
      .getPermissionStatus()
      .then((status) => {
        if (!cancelled) setPermission(status)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [data.platform])

  const refreshPermission = async (): Promise<void> => {
    try {
      setPermission(await api.getPermissionStatus())
    } catch (error) {
      onToast((error as Error).message, 'danger')
    }
  }

  const resetPermission = async (): Promise<void> => {
    try {
      const result = await api.resetPermission('accessibility')
      setPermission(result.status)
      if (!result.ok) onToast(result.error ?? '重置失败，请手动移除旧授权', 'danger')
    } catch (error) {
      onToast((error as Error).message, 'danger')
    }
  }

  const update = async (patch: Parameters<typeof api.updatePrefs>[0]): Promise<void> => {
    setBusy(true)
    try {
      const next = await api.updatePrefs(patch)
      onData(next)
    } catch (error) {
      onToast((error as Error).message, 'danger')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="通用" description="启动行为与语言。所有设置都会保存到当前工作区。" />
      <div className="settings-stack">
        <Section title="启动">
          <div className="settings-group">
            <Row
              label="开机自启"
              description={
                data.platform === 'linux'
                  ? '登录桌面后自动启动并常驻，快捷键随时唤起。'
                  : '登录系统后自动启动并常驻菜单栏 / 托盘。'
              }
            >
              <Switch
                checked={data.prefs.launchAtLogin}
                disabled={busy}
                label="开机自启"
                onChange={(next) => void update({ launchAtLogin: next })}
              />
            </Row>
            <Row
              label="全局快捷键"
              description={`${keycapParts(data.prefs.hotkeys.launcher, data.platform).join(' ')} 唤起启动器，可在快捷键页单独调整。`}
            >
              <GlassButton
                material="clear"
                size="sm"
                icon={<Keyboard size={14} strokeWidth={1.5} aria-hidden="true" />}
                iconPosition="start"
                onClick={() => onNavigate('shortcuts')}
              >
                管理快捷键
              </GlassButton>
            </Row>
          </div>
        </Section>

        {data.platform === 'darwin' ? (
          <Section title="自动粘贴权限">
            <Row
              label="辅助功能"
              description={
                permission
                  ? permission.needsAttention
                    ? permission.stale
                      ? 'Flashcast 更新后，旧授权已对不上当前版本；需要移除旧条目再重新添加。'
                      : '当前没有辅助功能授权，自动粘贴不可用。'
                    : '已授权，自动粘贴可用。'
                  : '正在检查授权状态…'
              }
            >
              <div className="settings-inline-actions">
                <GlassButton
                  material="clear"
                  size="sm"
                  onClick={() => void api.openSystemSettings('accessibility')}
                >
                  打开辅助功能设置
                </GlassButton>
                <GlassButton
                  material="clear"
                  size="sm"
                  onClick={() => void refreshPermission()}
                >
                  重新检查
                </GlassButton>
                {permission?.needsAttention ? (
                  <GlassButton
                    material="clear"
                    size="sm"
                    onClick={() => void resetPermission()}
                  >
                    重置旧授权
                  </GlassButton>
                ) : null}
              </div>
            </Row>
          </Section>
        ) : null}

        <Section title="语言">
          <Row label="界面语言" description="当前版本仅提供简体中文。">
            <Select
              label="界面语言"
              value="zh-CN"
              onChange={() => undefined}
              disabled
              options={[{ value: 'zh-CN', label: '简体中文' }]}
            />
          </Row>
        </Section>

        {busy ? (
          <div className="settings-footnote">
            <InlineSpinner label="正在应用设置…" />
          </div>
        ) : null}
      </div>
    </>
  )
}
