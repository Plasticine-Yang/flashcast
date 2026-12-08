import { useEffect, useLayoutEffect, useRef } from 'react'

interface SpringBox {
  x: number
  y: number
  w: number
  h: number
  vx: number
  vy: number
  vw: number
  vh: number
}

const STIFFNESS = 480
const DAMPING = 32
const EPSILON = 0.08

function stepSpring(pos: number, vel: number, target: number, dt: number): [number, number] {
  const force = (target - pos) * STIFFNESS
  const damping = vel * DAMPING
  const acc = force - damping
  const nextVel = vel + acc * dt
  const nextPos = pos + nextVel * dt
  return [nextPos, nextVel]
}

function measureTarget(
  container: HTMLElement,
  selector: string
): { x: number; y: number; w: number; h: number } | null {
  const target = container.querySelector<HTMLElement>(selector)
  if (!target) return null
  const w = target.offsetWidth
  const h = target.offsetHeight
  if (w === 0 || h === 0) return null

  // Walk offsetParent up to container so measurement is 100% immune to
  // ancestor entrance scale/translate transforms.
  let x = 0
  let y = 0
  let node: HTMLElement | null = target
  while (node && node !== container) {
    x += node.offsetLeft
    y += node.offsetTop
    const parent = node.offsetParent as HTMLElement | null
    if (!parent || !container.contains(parent)) break
    node = parent
  }

  // Fallback for VirtualList where .fc-virtual-window uses translateY(...)
  if (node !== container) {
    const cRect = container.getBoundingClientRect()
    const tRect = target.getBoundingClientRect()
    const scaleX = container.offsetWidth > 0 ? cRect.width / container.offsetWidth : 1
    const scaleY = container.offsetHeight > 0 ? cRect.height / container.offsetHeight : 1
    return {
      x: (tRect.left - cRect.left) / (scaleX || 1) + container.scrollLeft,
      y: (tRect.top - cRect.top) / (scaleY || 1) + container.scrollTop,
      w,
      h
    }
  }

  // Account for VirtualList window translateY if present
  const virtualWindow = target.closest<HTMLElement>('.fc-virtual-window')
  if (virtualWindow && container.contains(virtualWindow)) {
    const match = /translateY\((-?[\d.]+)px\)/.exec(virtualWindow.style.transform)
    if (match) y += Number(match[1]) || 0
  }

  return { x, y, w, h }
}

/**
 * Pure GPU-composited Liquid Glass capsule driven by a damped spring solver.
 * Glides smoothly between rows/nav items with subtle velocity-coupled liquid
 * stretch and specular sheen shift — zero WebGL DOM snapshots, zero clipping.
 */
export function FluidSelectionPill({
  containerRef,
  activeSelector,
  activeKey,
  axis = 'y',
  variant = 'row'
}: {
  containerRef: React.RefObject<HTMLElement | null>
  activeSelector: string | null
  activeKey: string | number | null
  axis?: 'x' | 'y'
  variant?: 'row' | 'nav' | 'segment'
}): React.JSX.Element {
  const pillRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef<SpringBox | null>(null)
  const targetRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null)
  const rafRef = useRef<number>(0)
  const lastTimeRef = useRef<number>(0)

  const paint = (box: SpringBox): void => {
    const el = pillRef.current
    if (!el) return
    const speedY = Math.abs(box.vy)
    const speedX = Math.abs(box.vx)
    const stretchY = axis === 'y' ? 1 + Math.min(0.11, speedY * 0.00012) : 1 - Math.min(0.05, speedX * 0.00005)
    const stretchX = axis === 'x' ? 1 + Math.min(0.12, speedX * 0.00012) : 1 - Math.min(0.014, speedY * 0.000016)
    const sheenOffset =
      axis === 'y'
        ? Math.max(-28, Math.min(28, box.vy * 0.025))
        : Math.max(-28, Math.min(28, box.vx * 0.025))

    el.style.width = `${box.w}px`
    el.style.height = `${box.h}px`
    el.style.transform = `translate3d(${box.x}px, ${box.y}px, 0) scale(${stretchX.toFixed(4)}, ${stretchY.toFixed(4)})`
    el.style.setProperty('--fc-pill-sheen', `${50 + sheenOffset}%`)
    el.style.opacity = '1'
  }

  const startLoop = (): void => {
    if (rafRef.current) return
    lastTimeRef.current = performance.now()
    const tick = (now: number): void => {
      const target = targetRef.current
      const state = stateRef.current
      if (!target || !state) {
        rafRef.current = 0
        return
      }
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTimeRef.current) / 1000))
      lastTimeRef.current = now

      const [nx, vx] = stepSpring(state.x, state.vx, target.x, dt)
      const [ny, vy] = stepSpring(state.y, state.vy, target.y, dt)
      const [nw, vw] = stepSpring(state.w, state.vw, target.w, dt)
      const [nh, vh] = stepSpring(state.h, state.vh, target.h, dt)

      state.x = nx
      state.y = ny
      state.w = nw
      state.h = nh
      state.vx = vx
      state.vy = vy
      state.vw = vw
      state.vh = vh

      const settled =
        Math.abs(target.x - nx) < EPSILON &&
        Math.abs(target.y - ny) < EPSILON &&
        Math.abs(target.w - nw) < EPSILON &&
        Math.abs(target.h - nh) < EPSILON &&
        Math.abs(vx) < EPSILON &&
        Math.abs(vy) < EPSILON

      if (settled) {
        state.x = target.x
        state.y = target.y
        state.w = target.w
        state.h = target.h
        state.vx = 0
        state.vy = 0
        state.vw = 0
        state.vh = 0
        paint(state)
        rafRef.current = 0
        return
      }

      paint(state)
      rafRef.current = window.requestAnimationFrame(tick)
    }
    rafRef.current = window.requestAnimationFrame(tick)
  }

  const sync = (immediate = false): void => {
    const container = containerRef.current
    const el = pillRef.current
    if (!container || !el) return

    if (!activeSelector || activeKey === null || activeKey === -1) {
      targetRef.current = null
      el.style.opacity = '0'
      container.removeAttribute('data-fluid-lens')
      return
    }

    const measured = measureTarget(container, activeSelector)
    if (!measured) {
      targetRef.current = null
      el.style.opacity = '0'
      return
    }

    container.setAttribute('data-fluid-lens', 'ready')
    targetRef.current = measured

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (immediate || reduced || !stateRef.current) {
      stateRef.current = { ...measured, vx: 0, vy: 0, vw: 0, vh: 0 }
      paint(stateRef.current)
      return
    }

    startLoop()
  }

  useLayoutEffect(() => {
    sync(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSelector, activeKey])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver(() => sync(true))
    observer.observe(container)
    return () => {
      observer.disconnect()
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = 0
      }
      container.removeAttribute('data-fluid-lens')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef])

  return (
    <div
      ref={pillRef}
      className={`fc-fluid-pill fc-fluid-pill--${variant}`}
      aria-hidden="true"
    />
  )
}
