import { ShieldCheck, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { PermissionStatus } from '@shared/types'
import { Button, IconButton, MacPermissionDragStrip } from '../components/ui'

/**
 * Compact macOS Accessibility repair dialog. Keeps the copy to one sentence
 * and offers a native `.app` drag source so users can drop Flashcast straight
 * into System Settings instead of browsing `/Applications`.
 */
export function PermissionGuide({
  open,
  status,
  busy,
  onClose,
  onOpenSettings,
  onReset,
  onRecheck,
  onRestart
}: {
  open: boolean
  status: PermissionStatus
  busy: boolean
  onClose: () => void
  onOpenSettings: () => void
  onReset: () => void
  onRecheck: () => void
  onRestart: () => void
}): React.JSX.Element | null {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => panelRef.current?.focus(), 40)
    return () => window.clearTimeout(timer)
  }, [open])

  if (!open) return null

  const title = status.stale ? '重新授权自动粘贴' : '开启自动粘贴权限'
  const lead = status.stale
    ? '更新后需移除旧条目，再将图标拖入辅助功能列表。'
    : '打开系统设置，将下方图标拖入辅助功能列表并勾选。'

  return (
    <div className="fc-help-layer" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fc-help-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="fc-help-panel fc-permission-panel" ref={panelRef} tabIndex={-1}>
        <div className="fc-help-head">
          <div className="fc-permission-heading">
            <span className="fc-permission-icon" aria-hidden="true">
              <ShieldCheck size={16} strokeWidth={1.75} />
            </span>
            <div className="fc-help-title">{title}</div>
          </div>
          <IconButton label="稍后处理" onClick={onClose}>
            <X size={15} strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
        </div>

        <div className="fc-permission-body">
          <p className="fc-permission-lead">{lead}</p>

          <MacPermissionDragStrip targetLabel="辅助功能" onOpenSettings={onOpenSettings} />

          <div className="fc-permission-status" aria-live="polite">
            <span className={status.accessibility ? 'is-ok' : 'is-bad'}>
              辅助功能 {status.accessibility ? '已授权' : '未授权'}
            </span>
            <span className="fc-permission-sep" aria-hidden="true">
              ·
            </span>
            <span className={status.postEvent ? 'is-ok' : 'is-bad'}>
              按键权限 {status.postEvent ? '已授权' : '未授权'}
            </span>
            <span className="fc-permission-version tnum">v{status.version}</span>
          </div>

          <div className="fc-permission-actions">
            <Button variant="primary" size="md" onClick={onOpenSettings}>
              打开系统设置
            </Button>
            <Button variant="secondary" size="md" disabled={busy} onClick={onRecheck}>
              重新检查
            </Button>
            <div className="fc-permission-links">
              <button
                type="button"
                className="fc-permission-link"
                disabled={busy}
                onClick={onReset}
              >
                重置旧授权
              </button>
              <button type="button" className="fc-permission-link" onClick={onRestart}>
                重启
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
