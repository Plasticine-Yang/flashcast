import {
  AlertTriangle,
  AppWindow,
  ArrowDownToLine,
  ArrowRight,
  Bookmark,
  Braces,
  Check,
  ChevronDown,
  Clipboard,
  Code2,
  FileCode2,
  FileText,
  FolderGit2,
  Globe,
  GripVertical,
  Image as ImageIcon,
  Info,
  Music2,
  Play,
  Power,
  Puzzle,
  RefreshCw,
  Settings,
  Terminal,
  X,
  type LucideIcon
} from 'lucide-react'
import {
  Fragment,
  forwardRef,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode
} from 'react'
import { createPortal } from 'react-dom'
import { highlightSegments } from '@shared/fuzzy'
import type { ClipboardKind, PlatformId } from '@shared/types'
import { keycapParts } from '@shared/shortcuts'
import { api } from '../bridge'

export function AppMark({ size = 28 }: { size?: number }): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="var(--color-ink)" />
      <path d="M35.5 13 L20 34.5 H29.5 L26 51 L44 29 H34 L39 13 Z" fill="var(--color-paper)" />
    </svg>
  )
}

export function MacPermissionDragStrip({
  targetLabel,
  onOpenSettings
}: {
  targetLabel: string
  onOpenSettings: () => void
}): React.JSX.Element {
  return (
    <div className="fc-drag-strip">
      <div
        className="fc-drag-source"
        draggable
        role="button"
        tabIndex={0}
        aria-label={`拖入 Flashcast.app 到系统设置的${targetLabel}`}
        title="按住拖入系统设置列表"
        onDragStart={(event) => {
          event.preventDefault()
          api.startAppDrag()
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onOpenSettings()
          }
        }}
      >
        <AppMark size={28} />
        <span className="fc-drag-source-copy">
          <span className="fc-drag-source-name">Flashcast.app</span>
          <span className="fc-drag-source-hint">按住拖入</span>
        </span>
        <GripVertical className="fc-drag-grip" size={14} strokeWidth={1.75} aria-hidden="true" />
      </div>
      <ArrowRight className="fc-drag-arrow" size={15} strokeWidth={1.75} aria-hidden="true" />
      <button type="button" className="fc-drag-target" onClick={onOpenSettings}>
        <span className="fc-drag-target-kicker">系统设置</span>
        <span className="fc-drag-target-label">{targetLabel}</span>
      </button>
    </div>
  )
}

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'danger-solid'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'sm' | 'md'
  icon?: ReactNode
  iconPosition?: 'start' | 'end'
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'secondary',
    size = 'sm',
    icon,
    iconPosition = 'start',
    className = '',
    type = 'button',
    children,
    ...rest
  },
  ref
) {
  const classes = `fc-btn fc-btn--${variant} fc-btn--${size}${className ? ` ${className}` : ''}`
  return (
    <button ref={ref} type={type} className={classes} {...rest}>
      {icon && iconPosition === 'start' ? <span className="fc-btn-icon">{icon}</span> : null}
      {children}
      {icon && iconPosition === 'end' ? <span className="fc-btn-icon">{icon}</span> : null}
    </button>
  )
})

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  size?: 'sm' | 'md'
  clearLabel?: string
  onClear?: () => void
  className?: string
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { size = 'md', clearLabel, onClear, value, onChange, className = '', disabled, ...rest },
  ref
) {
  const hasValue = typeof value === 'string' && value.length > 0
  const showClear = Boolean(clearLabel && hasValue && !disabled)

  const handleClear = (): void => {
    if (onClear) {
      onClear()
      return
    }
    if (onChange) {
      const synthetic = {
        target: { value: '' },
        currentTarget: { value: '' }
      } as React.ChangeEvent<HTMLInputElement>
      onChange(synthetic)
    }
  }

  return (
    <span className={`fc-input-wrap fc-input-wrap--${size}${disabled ? ' is-disabled' : ''}${className ? ` ${className}` : ''}`}>
      <input
        ref={ref}
        className="fc-input-field"
        value={value}
        onChange={onChange}
        disabled={disabled}
        {...rest}
      />
      {showClear ? (
        <button
          type="button"
          className="fc-input-clear"
          aria-label={clearLabel}
          onMouseDown={(event) => event.preventDefault()}
          onClick={handleClear}
        >
          <X size={13} strokeWidth={1.75} aria-hidden="true" />
        </button>
      ) : null}
    </span>
  )
})

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export function Select({
  value,
  onChange,
  options,
  disabled = false,
  label,
  className = ''
}: {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  disabled?: boolean
  label: string
  className?: string
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const listId = useId()

  const selected = options.find((opt) => opt.value === value) ?? options[0]

  const updatePosition = (): void => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const estimatedHeight = Math.min(240, options.length * 36 + 12)
    const spaceBelow = window.innerHeight - rect.bottom - 8
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight
    setMenuPos({
      top: openUp ? rect.top - estimatedHeight - 6 : rect.bottom + 6,
      left: Math.min(rect.left, window.innerWidth - Math.max(rect.width, 180) - 8),
      width: Math.max(rect.width, 180)
    })
  }

  useLayoutEffect(() => {
    if (!open) return
    updatePosition()
    const currentIndex = Math.max(
      0,
      options.findIndex((opt) => opt.value === value && !opt.disabled)
    )
    setActiveIndex(currentIndex)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, value])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent): void => {
      const target = event.target as Node
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return
      setOpen(false)
    }
    const onResizeOrScroll = (): void => updatePosition()
    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('resize', onResizeOrScroll)
    window.addEventListener('scroll', onResizeOrScroll, true)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('resize', onResizeOrScroll)
      window.removeEventListener('scroll', onResizeOrScroll, true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const commit = (option: SelectOption | undefined): void => {
    if (!option || option.disabled) return
    onChange(option.value)
    setOpen(false)
    triggerRef.current?.focus()
  }

  const moveActive = (delta: number): void => {
    if (options.length === 0) return
    let idx = activeIndex
    for (let step = 0; step < options.length; step++) {
      idx = (idx + delta + options.length) % options.length
      if (!options[idx]?.disabled) {
        setActiveIndex(idx)
        return
      }
    }
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>): void => {
    if (disabled) return
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!open) setOpen(true)
      else moveActive(1)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) setOpen(true)
      else moveActive(-1)
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!open) setOpen(true)
      else commit(options[activeIndex])
    }
  }

  return (
    <div className={`fc-select-root${className ? ` ${className}` : ''}`}>
      <button
        ref={triggerRef}
        type="button"
        className="fc-select-trigger"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={onKeyDown}
      >
        <span className="fc-select-value">{selected?.label ?? '请选择'}</span>
        <ChevronDown
          size={14}
          strokeWidth={1.75}
          className={`fc-select-chevron${open ? ' is-open' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && menuPos
        ? createPortal(
            <div
              ref={menuRef}
              id={listId}
              role="listbox"
              aria-label={label}
              className="fc-select-menu"
              style={{ top: menuPos.top, left: menuPos.left, width: menuPos.width }}
            >
              {options.map((option, index) => {
                const isSelected = option.value === value
                const isActive = index === activeIndex
                return (
                  <button
                    key={`${option.value}-${index}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={option.disabled}
                    className={`fc-select-option${isSelected ? ' is-selected' : ''}${isActive ? ' is-active' : ''}`}
                    onMouseEnter={() => {
                      if (!option.disabled) setActiveIndex(index)
                    }}
                    onClick={() => commit(option)}
                  >
                    <span className="fc-truncate">{option.label}</span>
                    {isSelected ? <Check size={14} strokeWidth={2} aria-hidden="true" /> : null}
                  </button>
                )
              })}
            </div>,
            document.body
          )
        : null}
    </div>
  )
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
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      disabled={disabled}
      className="fc-switch"
      onClick={() => {
        if (!disabled) onChange(!checked)
      }}
    />
  )
}

export function Checkbox({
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
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`fc-checkbox${checked ? ' is-checked' : ''}`}
      onClick={() => {
        if (!disabled) onChange(!checked)
      }}
    >
      {checked ? <Check size={12} strokeWidth={2.5} aria-hidden="true" /> : null}
    </button>
  )
}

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
    const factor = 1 - Math.exp(-22 * dt)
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

  let rowTop = 0
  let node: HTMLElement | null = row
  while (node && node !== container) {
    rowTop += node.offsetTop
    const parent = node.offsetParent as HTMLElement | null
    if (!parent || !container.contains(parent)) break
    node = parent
  }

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
      className={`fc-icon-button${className ? ` ${className}` : ''}`}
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
  const Icon =
    toast.tone === 'success'
      ? Check
      : toast.tone === 'danger' || toast.tone === 'warning'
        ? AlertTriangle
        : Info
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
          { duration: 150, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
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
        <div className="fc-virtual-window" style={{ transform: `translateY(${start * rowHeight}px)` }}>
          {visible.map((item, index) => renderRow(item, start + index))}
        </div>
      </div>
    </div>
  )
}
