import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import {
  LENS_POS_SPRING,
  LENS_SIZE_SPRING,
  LIGHT_SPRING,
  isHighContrast,
  prefersReducedMotion,
  prefersReducedTransparency,
  stepSpring,
  type Spring
} from './physics'
import { parseCssColorRgb, renderGlassRim } from './refraction-rim'

const REST_LIGHT_X = 0.18
const REST_LIGHT_Y = 0.06

function readThemeOptics(): { accent: [number, number, number]; dark: number } {
  const root = document.documentElement
  const dark = root.dataset.theme === 'light' ? 0 : 1
  const rawAccent = getComputedStyle(root).getPropertyValue('--fc-accent').trim()
  return {
    accent: parseCssColorRgb(rawAccent || '#9ac4ff'),
    dark
  }
}

/**
 * Renders a physically inspired WebGL2 Liquid Glass refraction rim over its
 * positioned parent element.
 *
 * - Automatically tracks parent dimensions, border-radius and theme changes.
 * - Smoothly tracks pointer coordinates with damped spring physics.
 * - Stops its RAF loop completely at rest (zero idle CPU/GPU cost).
 * - Disables cleanly under reduced transparency or high contrast mode.
 */
export function GlassRefractionOverlay({
  bevel = 16,
  intensity = 1,
  radius: explicitRadius,
  className = ''
}: {
  bevel?: number
  intensity?: number
  radius?: number
  className?: string
}): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const host = canvas?.parentElement
    if (!canvas || !host) return

    let width = 0
    let height = 0
    let radius = explicitRadius ?? 20
    let optics = readThemeOptics()
    let disabled = prefersReducedTransparency() || isHighContrast()

    const lightX: Spring = { x: REST_LIGHT_X, v: 0 }
    const lightY: Spring = { x: REST_LIGHT_Y, v: 0 }
    const lightStrength: Spring = { x: 0, v: 0 }

    let targetX = REST_LIGHT_X
    let targetY = REST_LIGHT_Y
    let targetStrength = 0
    let dirty = true
    let rafId = 0
    let lastTs = 0

    const measure = (): void => {
      const rect = host.getBoundingClientRect()
      const nextW = Math.round(rect.width)
      const nextH = Math.round(rect.height)
      const computedRadius =
        explicitRadius ?? (parseFloat(getComputedStyle(host).borderTopLeftRadius) || 18)
      if (nextW !== width || nextH !== height || computedRadius !== radius) {
        width = nextW
        height = nextH
        radius = computedRadius
        dirty = true
      }
    }

    const draw = (): void => {
      if (disabled || width <= 2 || height <= 2) {
        const ctx = canvas.getContext('2d')
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height)
        return
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      renderGlassRim(canvas, {
        width,
        height,
        dpr,
        radius,
        lightX: lightX.x,
        lightY: lightY.x,
        lightStrength: lightStrength.x,
        accent: optics.accent,
        dark: optics.dark,
        bevel,
        intensity
      })
    }

    const tick = (now: number): void => {
      rafId = 0
      const dt = lastTs ? Math.min(0.05, (now - lastTs) / 1000) : 1 / 60
      lastTs = now

      const reduced = prefersReducedMotion()
      let moving = false

      if (reduced) {
        lightX.x = REST_LIGHT_X
        lightY.x = REST_LIGHT_Y
        lightStrength.x = 0
      } else {
        moving =
          stepSpring(lightX, targetX, LIGHT_SPRING, dt) ||
          stepSpring(lightY, targetY, LIGHT_SPRING, dt) ||
          stepSpring(lightStrength, targetStrength, LIGHT_SPRING, dt)
      }

      if (moving || dirty) {
        dirty = false
        draw()
      }

      if (moving) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        lastTs = 0
      }
    }

    const schedule = (): void => {
      if (!rafId) rafId = window.requestAnimationFrame(tick)
    }

    const onPointerMove = (event: PointerEvent): void => {
      if (disabled || prefersReducedMotion()) return
      const rect = host.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
      const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
      targetX = nx
      targetY = ny
      targetStrength = 1
      host.style.setProperty('--fc-mx', `${(nx * 100).toFixed(2)}%`)
      host.style.setProperty('--fc-my', `${(ny * 100).toFixed(2)}%`)
      host.style.setProperty('--fc-hover', '1')
      schedule()
    }

    const onPointerLeave = (): void => {
      targetX = REST_LIGHT_X
      targetY = REST_LIGHT_Y
      targetStrength = 0
      host.style.setProperty('--fc-hover', '0')
      schedule()
    }

    const resizeObserver = new ResizeObserver(() => {
      measure()
      schedule()
    })
    resizeObserver.observe(host)

    const themeObserver = new MutationObserver(() => {
      disabled = prefersReducedTransparency() || isHighContrast()
      optics = readThemeOptics()
      dirty = true
      schedule()
    })
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-theme-id', 'data-contrast']
    })

    // Also observe <head> for dynamically injected theme stylesheets.
    const headObserver = new MutationObserver(() => {
      optics = readThemeOptics()
      dirty = true
      schedule()
    })
    headObserver.observe(document.head, { childList: true, subtree: true })

    host.addEventListener('pointermove', onPointerMove, { passive: true })
    host.addEventListener('pointerleave', onPointerLeave, { passive: true })

    measure()
    schedule()

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      themeObserver.disconnect()
      headObserver.disconnect()
      host.removeEventListener('pointermove', onPointerMove)
      host.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [bevel, intensity, explicitRadius])

  return (
    <canvas
      ref={canvasRef}
      className={`fc-glass-rim-canvas${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    />
  )
}

/**
 * Spring-animated sliding Liquid Glass lens indicator.
 *
 * Place inside a `position: relative` container (e.g. segmented control or
 * sidebar nav) and pass a ref to the container plus the currently active key.
 * The lens measures `[data-lens-active="true"]` and glides smoothly to it
 * with subtle out-of-phase liquid stretch during travel.
 */
export function GlassLens({
  containerRef,
  activeKey,
  className = ''
}: {
  containerRef: RefObject<HTMLElement | null>
  activeKey: string
  className?: string
}): React.JSX.Element {
  const lensRef = useRef<HTMLSpanElement>(null)
  const initializedRef = useRef(false)
  const springsRef = useRef<{
    x: Spring
    y: Spring
    w: Spring
    h: Spring
  }>({
    x: { x: 0, v: 0 },
    y: { x: 0, v: 0 },
    w: { x: 0, v: 0 },
    h: { x: 0, v: 0 }
  })

  useLayoutEffect(() => {
    const lens = lensRef.current
    const container = containerRef.current ?? lens?.parentElement ?? null
    if (!container || !lens) return

    let rafId = 0
    let lastTs = 0

    const measureTarget = (): { x: number; y: number; w: number; h: number } | null => {
      const activeEl = container.querySelector<HTMLElement>('[data-lens-active="true"]')
      if (!activeEl) return null
      return {
        x: activeEl.offsetLeft,
        y: activeEl.offsetTop,
        w: activeEl.offsetWidth,
        h: activeEl.offsetHeight
      }
    }

    const applyTransform = (
      x: number,
      y: number,
      w: number,
      h: number,
      vx: number,
      vy: number
    ): void => {
      const speed = Math.hypot(vx, vy)
      const stretchX = Math.min(0.06, Math.abs(vx) * 0.00018)
      const stretchY = Math.min(0.06, Math.abs(vy) * 0.00018)
      const scaleX = 1 + stretchX - stretchY * 0.35
      const scaleY = 1 + stretchY - stretchX * 0.35
      lens.style.opacity = w > 0 && h > 0 ? '1' : '0'
      lens.style.width = `${w}px`
      lens.style.height = `${h}px`
      lens.style.transform =
        speed > 2
          ? `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`
          : `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`
    }

    const target = measureTarget()
    if (!target) {
      lens.style.opacity = '0'
      return
    }

    const s = springsRef.current
    if (!initializedRef.current || prefersReducedMotion()) {
      s.x = { x: target.x, v: 0 }
      s.y = { x: target.y, v: 0 }
      s.w = { x: target.w, v: 0 }
      s.h = { x: target.h, v: 0 }
      initializedRef.current = true
      applyTransform(target.x, target.y, target.w, target.h, 0, 0)
    } else {
      const tick = (now: number): void => {
        rafId = 0
        const dt = lastTs ? Math.min(0.05, (now - lastTs) / 1000) : 1 / 60
        lastTs = now
        const currentTarget = measureTarget()
        if (!currentTarget) return

        const m1 = stepSpring(s.x, currentTarget.x, LENS_POS_SPRING, dt)
        const m2 = stepSpring(s.y, currentTarget.y, LENS_POS_SPRING, dt)
        const m3 = stepSpring(s.w, currentTarget.w, LENS_SIZE_SPRING, dt)
        const m4 = stepSpring(s.h, currentTarget.h, LENS_SIZE_SPRING, dt)

        applyTransform(s.x.x, s.y.x, s.w.x, s.h.x, s.x.v, s.y.v)
        if (m1 || m2 || m3 || m4) {
          rafId = window.requestAnimationFrame(tick)
        } else {
          lastTs = 0
        }
      }
      rafId = window.requestAnimationFrame(tick)
    }

    const observer = new ResizeObserver(() => {
      const next = measureTarget()
      if (!next) return
      s.x = { x: next.x, v: 0 }
      s.y = { x: next.y, v: 0 }
      s.w = { x: next.w, v: 0 }
      s.h = { x: next.h, v: 0 }
      applyTransform(next.x, next.y, next.w, next.h, 0, 0)
    })
    observer.observe(container)

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [containerRef, activeKey])

  return <span ref={lensRef} className={`fc-glass-lens${className ? ` ${className}` : ''}`} aria-hidden="true" />
}

/**
 * Lightweight delegated pointer tracker for interactive glass cards & buttons.
 * Sets `--fc-mx` and `--fc-my` in CSS percentages on pointer move so CSS
 * specular radial gradients follow the cursor smoothly.
 */
export function handleGlassCardPointerMove(event: React.PointerEvent<HTMLElement>): void {
  const el = event.currentTarget
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const x = ((event.clientX - rect.left) / rect.width) * 100
  const y = ((event.clientY - rect.top) / rect.height) * 100
  el.style.setProperty('--fc-mx', `${x.toFixed(1)}%`)
  el.style.setProperty('--fc-my', `${y.toFixed(1)}%`)
}

/**
 * Inline SVG optical refraction filter for the Launcher's wallpaper layer.
 * Uses a subtle organic glass displacement field (`feDisplacementMap`) so the
 * blurred wallpaper bends optically behind the frosted glass surface.
 */
export function WallpaperRefractionFilter(): React.JSX.Element {
  return (
    <svg
      width="0"
      height="0"
      style={{ position: 'absolute', width: 0, height: 0, pointerEvents: 'none' }}
      aria-hidden="true"
    >
      <defs>
        <filter id="fc-liquid-refract" x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.016"
            numOctaves="2"
            seed="3"
            result="wave"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="wave"
            scale="26"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  )
}
