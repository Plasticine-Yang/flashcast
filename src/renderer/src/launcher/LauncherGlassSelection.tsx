import { useEffect, useRef, type RefObject } from 'react'
import { drawAround, drawDom } from '../components/liquid-glass/dom-snapshot'
import {
  SPRINGS,
  clamp,
  getGlassEngine,
  lerp,
  stepSpring,
  surfaceColorOf,
  type GlassView,
  type Rgb,
  type Spring
} from '../components/liquid-glass/engine'

const ROW_UNITS = 80
const OPTICS = (ROW_UNITS * 1.25) / 120
const SLIDE_SPRING = { omega: 24, zeta: 0.68 }
const TRAVEL_SPRING = { omega: 19, zeta: 0.72 }

interface RowBox {
  x: number
  y: number
  w: number
  h: number
  r: number
}

function readRowGlassPalette(): {
  color: Rgb
  surface: Rgb
  border: Rgb
  dark: boolean
} {
  const engine = getGlassEngine()
  const root = document.documentElement
  const dark = root.dataset.theme !== 'light'
  const style = getComputedStyle(root)
  const accentCss = style.getPropertyValue('--fc-accent').trim() || 'oklch(0.72 0.15 250)'
  const bgCss =
    style.getPropertyValue('--fc-window-solid').trim() ||
    (dark ? 'oklch(0.15 0.014 250)' : 'oklch(0.975 0.006 245)')

  if (!engine) {
    return {
      color: dark ? [0.22, 0.36, 0.62] : [1, 1, 1],
      surface: dark ? [0.06, 0.08, 0.14] : [0.95, 0.97, 1],
      border: [1, 1, 1],
      dark
    }
  }

  const acc = engine.resolveColor(accentCss)
  const bg = engine.resolveColor(bgCss)
  const color: Rgb = dark
    ? [lerp(bg[0], acc[0], 0.52), lerp(bg[1], acc[1], 0.52), lerp(bg[2], acc[2], 0.52)]
    : [lerp(1, acc[0], 0.14), lerp(1, acc[1], 0.14), lerp(1, acc[2], 0.14)]
  const border: Rgb = dark
    ? [lerp(1, acc[0], 0.32), lerp(1, acc[1], 0.32), lerp(1, acc[2], 0.32)]
    : [1, 1, 1]

  const surf = engine.resolveColor(surfaceColorOf(document.body))
  return {
    color,
    surface: [surf[0], surf[1], surf[2]],
    border,
    dark
  }
}

/**
 * Renders a real WebGL2 Liquid Glass pill behind the active launcher row that:
 * - Looks like authentic refracting Liquid Glass at rest (curved bevel, specular
 *   rim, chromatic edge dispersion, live pointer light & surroundings reflection).
 * - Glides fluidly up and down between items with damped spring physics,
 *   stretching like liquid gel along velocity and opening into clearer,
 *   higher-refraction magnifying glass mid-flight before landing with a brief
 *   specular shimmer.
 * - Stops its GPU loop completely at rest (zero idle cost).
 */
export function LauncherGlassSelection({
  containerRef,
  selectedIndex,
  itemCount
}: {
  containerRef: RefObject<HTMLElement | null>
  selectedIndex: number
  itemCount: number
}): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const selectedRef = useRef(selectedIndex)
  const updateTargetRef = useRef<((snap?: boolean) => void) | null>(null)
  selectedRef.current = selectedIndex

  useEffect(() => {
    const canvas = canvasRef.current
    const root = containerRef.current
    if (!canvas || !root) return
    const engine = getGlassEngine()
    const ctx = canvas.getContext('2d')
    if (!engine || !ctx) return

    let palette = readRowGlassPalette()
    let target: RowBox | null = null
    let initialized = false
    let wasTraveling = false

    const mx: Spring = { x: 0, v: 0 }
    const my: Spring = { x: 0, v: 0 }
    const mw: Spring = { x: 0, v: 0 }
    const mh: Spring = { x: 0, v: 0 }
    const travel: Spring = { x: 0, v: 0 }

    const place = (b: RowBox): void => {
      mx.x = b.x
      my.x = b.y
      mw.x = b.w
      mh.x = b.h
      mx.v = my.v = mw.v = mh.v = 0
      travel.x = 0
      travel.v = 0
    }

    const measure = (): RowBox | null => {
      const idx = selectedRef.current
      if (idx < 0) return null
      const row = root.querySelector<HTMLElement>(`[data-index="${idx}"]`)
      if (!row) return null
      const w = row.offsetWidth
      const h = row.offsetHeight
      if (w <= 0 || h <= 0) return null

      let left = 0
      let top = 0
      let node: HTMLElement | null = row
      while (node && node !== root) {
        left += node.offsetLeft
        top += node.offsetTop
        const parent = node.offsetParent as HTMLElement | null
        if (!parent || !root.contains(parent)) break
        node = parent
      }

      if (node !== root) {
        const rootRect = root.getBoundingClientRect()
        const rowRect = row.getBoundingClientRect()
        const scaleX = root.offsetWidth > 0 ? rootRect.width / root.offsetWidth : 1
        const scaleY = root.offsetHeight > 0 ? rootRect.height / root.offsetHeight : 1
        left = (rowRect.left - rootRect.left) / (scaleX || 1) + root.scrollLeft
        top = (rowRect.top - rootRect.top) / (scaleY || 1) + root.scrollTop
      } else {
        const virtualWindow = row.closest<HTMLElement>('.fc-virtual-window')
        if (virtualWindow && root.contains(virtualWindow)) {
          const match = /translateY\((-?[\d.]+)px\)/.exec(virtualWindow.style.transform)
          if (match) top += Number(match[1]) || 0
        }
      }

      const r = parseFloat(getComputedStyle(row).borderTopLeftRadius) || 10
      return {
        x: left + w / 2,
        y: top + h / 2,
        w,
        h,
        r
      }
    }

    const view: GlassView = {
      canvas,
      ctx,
      dirty: false,
      visible: true,
      step: (dt, still) => {
        if (!target) return false
        if (still) {
          place(target)
          wasTraveling = false
          return false
        }

        const a = stepSpring(mx, target.x, SLIDE_SPRING, dt)
        const b = stepSpring(my, target.y, SLIDE_SPRING, dt)
        const c = stepSpring(mw, target.w, SLIDE_SPRING, dt)
        const d = stepSpring(mh, target.h, SLIDE_SPRING, dt)

        const dist = Math.hypot(mx.x - target.x, my.x - target.y)
        const isTraveling = dist > 2.5 || Math.abs(my.v) > 36
        if (wasTraveling && !isTraveling) {
          engine.light(view, { brief: true })
        }
        wasTraveling = isTraveling

        const e = stepSpring(travel, isTraveling ? 1 : 0, TRAVEL_SPRING, dt)
        return a || b || c || d || e
      },
      lens: () => {
        if (!target || mw.x < 4 || mh.x < 4) return null
        const t = clamp(travel.x, 0, 1.15)
        const tc = clamp(t)

        // Liquid velocity deformation: stretches along Y while moving, slightly pinches X.
        const velStretch = clamp(Math.abs(my.v) / 1400, 0, 0.22)
        const scaleY = 1 + velStretch + tc * 0.08
        const scaleX = 1 - velStretch * 0.14 + tc * 0.012

        const hx = (mw.x / 2) * scaleX
        const hy = (mh.x / 2) * scaleY
        const padX = 24
        const padY = 28
        const width = Math.ceil(hx * 2 + padX * 2)
        const height = Math.ceil(hy * 2 + padY * 2)
        const left = mx.x - width / 2
        const top = my.x - height / 2

        const rootRect = root.getBoundingClientRect()
        const screenLeft = rootRect.left - root.scrollLeft + left
        const screenTop = rootRect.top - root.scrollTop + top
        const unit = mh.x / ROW_UNITS
        const radius = Math.min(target.r * (1 + tc * 0.18), hx, hy)
        const bevel = lerp(ROW_UNITS * 0.48, 56 * OPTICS, tc)

        // At rest: rich translucent frosted Liquid Glass. Mid-flight: clearer,
        // higher-refraction magnifying glass with chromatic dispersion.
        const restFrost = palette.dark ? 0.32 : 0.44
        const frost = lerp(restFrost, 0.12, tc)

        return {
          left,
          top,
          width,
          height,
          unit,
          cx: width / 2,
          cy: height / 2,
          hx,
          hy,
          radius,
          bodyX: 0,
          bevel: Math.min(bevel, (radius / unit) * 1.25),
          band: bevel * 0.42,
          shadow: lerp(0.11, 0.18, tc),
          shadowSoftness: lerp(22, 34, tc) * OPTICS,
          shadowOffset: lerp(8, 16, tc) * OPTICS,
          strength: lerp(0.76, 1.0, tc),
          color: palette.color,
          surface: palette.surface,
          edgeClear: 0.28,
          border: palette.border,
          borderAlpha: palette.dark ? lerp(0.46, 0.72, tc) : lerp(0.88, 0.98, tc),
          borderWidth: lerp(1.0, 1.25, tc),
          outline: {
            color: [0, 0, 0],
            alpha: palette.dark ? 0.22 : 0.08,
            width: 0.4
          },
          refraction: {
            paint: (back) => {
              drawDom(back, document.body, {
                origin: { left: screenLeft, top: screenTop },
                skip: (el: Element) =>
                  el === canvas || el.hasAttribute('data-glass-skip') || el.classList.contains('fc-row'),
                onStale: () => {
                  view.dirty = true
                  engine.wake()
                }
              })
            },
            refract: lerp(18, 36, tc) * OPTICS,
            magnify: lerp(0.035, 0.11, tc),
            dispersion: lerp(0.12, 0.26, tc),
            blurCenter: lerp(2.2, 0.4, tc),
            blurEdge: lerp(3.2, 1.4, tc),
            frost,
            blur: lerp(3.5, 1.2, tc),
            blurMix: lerp(0.72, 0.28, tc),
            saturation: lerp(1.65, 1.9, tc)
          },
          cursorLight: true,
          pointerLight: true,
          reflection: {
            height: mh.x,
            paint: (around, reach) => {
              drawAround(
                around,
                document.body,
                { left: screenLeft, top: screenTop, width, height },
                reach,
                {
                  skip: (el) => el === canvas || el.hasAttribute('data-glass-skip'),
                  onStale: () => {
                    view.dirty = true
                    engine.wake()
                  }
                }
              )
            }
          },
          screenX: rootRect.left - root.scrollLeft + mx.x,
          screenY: rootRect.top - root.scrollTop + my.x
        }
      },
      drawn: () => {
        if (!('rowLensReady' in root.dataset)) {
          root.dataset.rowLensReady = ''
        }
      },
      lost: () => {
        delete root.dataset.rowLensReady
      }
    }

    const syncTarget = (snap = false): void => {
      const next = measure()
      if (!next) {
        target = null
        canvas.style.opacity = '0'
        delete root.dataset.rowLensReady
        return
      }
      canvas.style.opacity = '1'
      const prev = target
      target = next
      if (!initialized || snap) {
        place(next)
        initialized = true
      } else if (prev && Math.hypot(prev.x - next.x, prev.y - next.y) > 1) {
        // Kick a subtle impulse into the travel spring so even 1-row hops feel fluid.
        travel.v = Math.max(travel.v, 2.2)
      }
      view.dirty = true
      engine.wake()
    }

    updateTargetRef.current = syncTarget

    engine.add(view)

    const onScroll = (): void => {
      view.dirty = true
      engine.wake()
    }
    const onResize = (): void => {
      syncTarget(true)
    }

    const resizeObserver = new ResizeObserver(onResize)
    resizeObserver.observe(root)

    const themeObserver = new MutationObserver(() => {
      palette = readRowGlassPalette()
      view.dirty = true
      engine.wake()
    })
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-theme-id', 'class']
    })
    const headObserver = new MutationObserver(() => {
      palette = readRowGlassPalette()
      view.dirty = true
      engine.wake()
    })
    headObserver.observe(document.head, { childList: true, subtree: true })

    root.addEventListener('scroll', onScroll, { passive: true })

    // Measure after initial mount & entrance layout settle.
    const raf = window.requestAnimationFrame(() => syncTarget(true))

    return () => {
      window.cancelAnimationFrame(raf)
      updateTargetRef.current = null
      root.removeEventListener('scroll', onScroll)
      resizeObserver.disconnect()
      themeObserver.disconnect()
      headObserver.disconnect()
      delete root.dataset.rowLensReady
      engine.remove(view)
    }
  }, [containerRef])

  useEffect(() => {
    updateTargetRef.current?.(false)
  }, [selectedIndex, itemCount])

  return (
    <canvas
      ref={canvasRef}
      className="fc-row-lens-canvas"
      data-glass-skip=""
      aria-hidden="true"
    />
  )
}
