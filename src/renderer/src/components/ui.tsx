import {
  AlertTriangle,
  AppWindow,
  ArrowDownToLine,
  Bookmark,
  Braces,
  Check,
  Clipboard,
  Code2,
  FileCode2,
  FileText,
  FolderGit2,
  Globe,
  Image as ImageIcon,
  Info,
  Music2,
  Play,
  Power,
  Puzzle,
  RefreshCw,
  Settings,
  Terminal,
  type LucideIcon
} from 'lucide-react'
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { highlightSegments } from '@shared/fuzzy'
import type { ClipboardKind, PlatformId } from '@shared/types'
import { keycapParts } from '@shared/shortcuts'
import { Switch as LiquidSwitch } from './liquid-glass/controls/Switch'
import { useThemeGlassColors } from './LiquidThemeBridge'
import { LauncherGlassSelection } from '../launcher/LauncherGlassSelection'

export function Keycap({ children }: { children: ReactNode }): React.JSX.Element {
  return <kbd className="fc-keycap">{children}</kbd>
}

export function Keycaps({ parts }: { parts: string[] }): React.JSX.Element {
  return (
    <span className="fc-keycaps">
      {parts.map((part, index) => (
        <Keycap key={`${part}-${index}`}>{part}</Keycap>
      ))}
    </span>
  )
}

export function AcceleratorKeys({
  accelerator,
  platform
}: {
  accelerator: string
  platform: PlatformId
}): React.JSX.Element {
  return <Keycaps parts={keycapParts(accelerator, platform)} />
}

export function Hint({
  keys,
  label,
  tone
}: {
  keys: string[]
  label: string
  tone?: 'danger'
}): React.JSX.Element {
  return (
    <span className={`fc-hint${tone === 'danger' ? ' fc-hint--danger' : ''}`}>
      <Keycaps parts={keys} />
      <span>{label}</span>
    </span>
  )
}

export function Highlight({
  text,
  indices
}: {
  text: string
  indices?: number[]
}): React.JSX.Element {
  const segments = highlightSegments(text, indices)
  return (
    <>
      {segments.map((segment, index) =>
        segment.match ? (
          <mark className="fc-match" key={index}>
            {segment.text}
          </mark>
        ) : (
          <Fragment key={index}>{segment.text}</Fragment>
        )
      )}
    </>
  )
}

const ICONS: Record<string, LucideIcon> = {
  clipboard: Clipboard,
  bookmark: Bookmark,
  settings: Settings,
  update: ArrowDownToLine,
  refresh: RefreshCw,
  power: Power,
  app: AppWindow,
  puzzle: Puzzle,
  terminal: Terminal,
  globe: Globe,
  text: FileText,
  image: ImageIcon,
  video: Play,
  music: Music2,
  code: Code2,
  'file-code': FileCode2,
  folder: FolderGit2,
  snippet: Braces
}

const SCROLL_MARGIN = 8
const smoothScrollMap = new WeakMap<
  HTMLElement,
  { target: number; raf: number; lastTime: number; onWheel: () => void }
>()

export function smoothScrollTo(container: HTMLElement, targetTop: number): void {
  const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight)
  const clamped = Math.max(0, Math.min(maxScroll, targetTop))
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced) {
    container.scrollTop = clamped
    return
  }

  let entry = smoothScrollMap.get(container)
  if (entry) {
    entry.target = clamped
    if (entry.raf) return
  } else {
    const onWheel = (): void => {
      const current = smoothScrollMap.get(container)
      if (current && current.raf) {
        window.cancelAnimationFrame(current.raf)
        current.raf = 0
      }
    }
    container.addEventListener('wheel', onWheel, { passive: true })
    entry = { target: clamped, raf: 0, lastTime: performance.now(), onWheel }
    smoothScrollMap.set(container, entry)
  }

  entry.lastTime = performance.now()
  const step = (now: number): void => {
    const current = smoothScrollMap.get(container)
    if (!current) return
    const dt = Math.min(0.032, Math.max(0.004, (now - current.lastTime) / 1000))
    current.lastTime = now
    const diff = current.target - container.scrollTop
    if (Math.abs(diff) < 0.6) {
      container.scrollTop = current.target
      current.raf = 0
      return
    }
    // Critically smooth exponential ease: buttery at 60Hz and 120Hz, zero stutter
    const factor = 1 - Math.exp(-20 * dt)
    container.scrollTop += diff * factor
    current.raf = window.requestAnimationFrame(step)
  }
  entry.raf = window.requestAnimationFrame(step)
}

/**
 * Smoothly scrolls one row into view without touching ancestor scroll
 * containers. `scrollIntoView()` bubbles up and shifts the launcher's view
 * shell, which detaches the search bar from the panel.
 */
export function scrollRowIntoView(container: HTMLElement | null, index: number): void {
  if (!container) return
  if (index <= 0) {
    smoothScrollTo(container, 0)
    return
  }
  const row = container.querySelector<HTMLElement>(`[data-index="${index}"]`)
  if (!row) return

  // Compute row offset relative to scroll content (immune to ancestor transforms
  // and mid-animation scrollTop).
  let rowTop = 0
  let node: HTMLElement | null = row
  while (node && node !== container) {
    rowTop += node.offsetTop
    const parent = node.offsetParent as HTMLElement | null
    if (!parent || !container.contains(parent)) break
    node = parent
  }

  // If this row is the first item under a section header (e.g. "插件", "应用"),
  // include the header height so scrolling up always reveals the group title.
  const prev = row.previousElementSibling as HTMLElement | null
  const topWithHeader =
    prev && prev.classList.contains('fc-group-title') ? rowTop - prev.offsetHeight : rowTop

  const rowBottom = rowTop + row.offsetHeight
  const pending = smoothScrollMap.get(container)
  const currentScroll = pending && pending.raf ? pending.target : container.scrollTop
  const viewTop = currentScroll + SCROLL_MARGIN
  const viewBottom = currentScroll + container.clientHeight - SCROLL_MARGIN

  if (topWithHeader < viewTop) {
    smoothScrollTo(container, topWithHeader - SCROLL_MARGIN)
  } else if (rowBottom > viewBottom) {
    smoothScrollTo(container, rowBottom - container.clientHeight + SCROLL_MARGIN)
  }
}

export function Glyph({
  name,
  src,
  size = 18
}: {
  name?: string
  src?: string
  size?: number
}): React.JSX.Element {
  if (src) return <img src={src} alt="" width={size} height={size} draggable={false} />
  const Icon = (name && ICONS[name]) || Puzzle
  return <Icon size={size} strokeWidth={1.5} aria-hidden="true" />
}

export function PluginIcon({
  icon,
  iconKey,
  size = 18
}: {
  icon?: string
  iconKey?: string
  size?: number
}): React.JSX.Element {
  return <Glyph name={iconKey ?? 'puzzle'} src={icon} size={size} />
}

export function KindGlyph({ kind, size = 16 }: { kind: ClipboardKind; size?: number }): React.JSX.Element {
  if (kind === 'text') return <FileText size={size} strokeWidth={1.5} aria-hidden="true" />
  if (kind === 'image') return <ImageIcon size={size} strokeWidth={1.5} aria-hidden="true" />
  if (kind === 'video') return <Play size={size} strokeWidth={1.5} aria-hidden="true" />
  return <Music2 size={size} strokeWidth={1.5} aria-hidden="true" />
}

export function Switch({
  checked,
  onChange,
  label,
  disabled = false
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  disabled?: boolean
}): React.JSX.Element {
  const { mode, accentFill } = useThemeGlassColors()
  return (
    <span className="fc-liquid-switch-wrap" aria-label={label} title={label}>
      <LiquidSwitch
        checked={checked}
        onChange={onChange}
        label=""
        disabled={disabled}
        theme={mode}
        color={accentFill}
        size="sm"
      />
    </span>
  )
}

export function IconButton({
  label,
  onClick,
  children,
  className = ''
}: {
  label: string
  onClick?: () => void
  children: ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <button
      type="button"
      className={`fc-icon-button ${className}`}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

export function SkeletonRows({ count = 3 }: { count?: number }): React.JSX.Element {
  return (
    <div className="fc-loading-rows" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="fc-skeleton-row" key={index}>
          <div className="fc-skeleton" />
          <div className="fc-skeleton" />
        </div>
      ))}
    </div>
  )
}

export function useDelayedFlag(active: boolean, delay = 150): boolean {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!active) {
      setVisible(false)
      return
    }
    const timer = window.setTimeout(() => setVisible(true), delay)
    return () => window.clearTimeout(timer)
  }, [active, delay])
  return visible
}

export function useToast(
  initial: { message: string; tone: 'default' | 'success' | 'warning' | 'danger'; duration?: number } | null = null
): {
  toast: { message: string; tone: 'default' | 'success' | 'warning' | 'danger'; duration?: number } | null
  showToast: (toast: { message: string; tone?: 'default' | 'success' | 'warning' | 'danger'; duration?: number }) => void
  dismissToast: () => void
} {
  const [toast, setToast] = useState(initial)
  const timer = useRef<number | null>(null)

  const dismissToast = (): void => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
    setToast(null)
  }

  const showToast = (next: {
    message: string
    tone?: 'default' | 'success' | 'warning' | 'danger'
    duration?: number
  }): void => {
    if (timer.current) window.clearTimeout(timer.current)
    const value = { ...next, tone: next.tone ?? 'default' }
    setToast(value)
    timer.current = window.setTimeout(() => {
      setToast(null)
      timer.current = null
    }, next.duration ?? 2400)
  }

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current)
  }, [])

  return { toast, showToast, dismissToast }
}

export function Toast({
  toast
}: {
  toast: { message: string; tone: 'default' | 'success' | 'warning' | 'danger' } | null
}): React.JSX.Element | null {
  if (!toast) return null
  const Icon = toast.tone === 'success' ? Check : toast.tone === 'danger' ? AlertTriangle : toast.tone === 'warning' ? AlertTriangle : Info
  return (
    <div className="fc-toast" data-tone={toast.tone} role="status" aria-live="polite">
      <span className="fc-toast-icon">
        <Icon size={14} strokeWidth={2} aria-hidden="true" />
      </span>
      <span>{toast.message}</span>
    </div>
  )
}

export function ErrorCard({
  title,
  description,
  children
}: {
  title: string
  description?: string
  children?: ReactNode
}): React.JSX.Element {
  return (
    <div className="fc-error-card" role="alert">
      <div className="fc-error-heading">
        <AlertTriangle size={14} strokeWidth={2} aria-hidden="true" />
        {title}
      </div>
      {description ? <div className="fc-error-description">{description}</div> : null}
      {children ? <div className="fc-error-actions">{children}</div> : null}
    </div>
  )
}

export function useFlipAnimation<T>(items: T[]): {
  containerRef: React.RefObject<HTMLDivElement | null>
} {
  const containerRef = useRef<HTMLDivElement>(null)
  const positions = useRef(new Map<string, number>())

  // Only item membership/order changes should schedule a FLIP. Measuring on
  // every render (e.g. a hover or preview update re-render) makes rows chase
  // their own running transforms and reads as flicker while the pointer moves.
  // Layout offsets are also immune to ancestor entrance transforms and list
  // scrolling, both of which changed getBoundingClientRect() mid-animation.
  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    const nodes = Array.from(container.querySelectorAll<HTMLElement>('[data-flip-id]'))
    const next = new Map<string, number>()
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const node of nodes) {
      const key = node.dataset.flipId
      if (!key) continue
      const top = node.offsetTop
      const previous = positions.current.get(key)
      if (previous !== undefined && Math.abs(previous - top) > 0.5 && !reduced) {
        node.animate(
          [{ transform: `translateY(${previous - top}px)` }, { transform: 'translateY(0)' }],
          { duration: 220, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
        )
      }
      next.set(key, top)
    }
    positions.current = next
  }, [items])

  return { containerRef }
}

export function VirtualList<T>({
  items,
  rowHeight,
  activeIndex,
  renderRow,
  className = ''
}: {
  items: T[]
  rowHeight: number
  activeIndex: number
  renderRow: (item: T, index: number) => ReactNode
  className?: string
}): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [viewport, setViewport] = useState(320)
  const overscan = 6

  useEffect(() => {
    const node = containerRef.current
    if (!node) return
    const update = (): void => setViewport(node.clientHeight || 320)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const node = containerRef.current
    if (!node || activeIndex < 0) return
    const top = activeIndex * rowHeight
    const bottom = top + rowHeight
    const pending = smoothScrollMap.get(node)
    const currentScroll = pending && pending.raf ? pending.target : node.scrollTop
    if (top < currentScroll + SCROLL_MARGIN) {
      smoothScrollTo(node, top - SCROLL_MARGIN)
    } else if (bottom > currentScroll + node.clientHeight - SCROLL_MARGIN) {
      smoothScrollTo(node, bottom - node.clientHeight + SCROLL_MARGIN)
    }
  }, [activeIndex, rowHeight])

  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan)
  const end = Math.min(items.length, Math.ceil((scrollTop + viewport) / rowHeight) + overscan)
  const visible = items.slice(start, end)

  return (
    <div
      ref={containerRef}
      className={`fc-virtual fc-scroll ${className}`}
      id="fc-results"
      role="listbox"
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
    >
      <div className="fc-virtual-canvas" style={{ height: items.length * rowHeight }}>
        <LauncherGlassSelection
          containerRef={containerRef}
          selectedIndex={items.length > 0 ? activeIndex : -1}
          itemCount={items.length}
        />
        <div className="fc-virtual-window" style={{ transform: `translateY(${start * rowHeight}px)` }}>
          {visible.map((item, index) => renderRow(item, start + index))}
        </div>
      </div>
    </div>
  )
}
