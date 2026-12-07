import { useEffect, useMemo, useState } from 'react'
import type { GlassOptics } from './liquid-glass'

export interface ThemeGlassColors {
  mode: 'dark' | 'light'
  bg: string
  accent: string
  accentFill: string
}

function readThemeGlassColors(): ThemeGlassColors {
  if (typeof document === 'undefined') {
    return { mode: 'dark', bg: '#0a1222', accent: '#9ac4ff', accentFill: '#2563eb' }
  }
  const root = document.documentElement
  const style = getComputedStyle(root)
  const mode: 'dark' | 'light' = root.dataset.theme === 'light' ? 'light' : 'dark'
  const bg = style.getPropertyValue('--fc-window-solid').trim() || (mode === 'dark' ? '#0a1222' : '#f2f7ff')
  const accent = style.getPropertyValue('--fc-accent').trim() || '#3291ff'
  const accentFill = style.getPropertyValue('--fc-accent-fill').trim() || '#2563eb'
  return { mode, bg, accent, accentFill }
}

/**
 * Tracks the active Flashcast theme's resolved mode and signature colors so
 * Liquid Glass WebGL2 components (`GlassCard`, `Switch`, `GlassButton`) match
 * all 6 built-in themes and any workspace theme pack automatically.
 */
export function useThemeGlassColors(): ThemeGlassColors {
  const [colors, setColors] = useState<ThemeGlassColors>(() => readThemeGlassColors())

  useEffect(() => {
    const sync = (): void => {
      const next = readThemeGlassColors()
      setColors((prev) =>
        prev.mode === next.mode &&
        prev.bg === next.bg &&
        prev.accent === next.accent &&
        prev.accentFill === next.accentFill
          ? prev
          : next
      )
    }

    sync()

    const rootObserver = new MutationObserver(sync)
    rootObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-theme-id', 'class']
    })

    const headObserver = new MutationObserver(sync)
    headObserver.observe(document.head, { childList: true, subtree: true })

    return () => {
      rootObserver.disconnect()
      headObserver.disconnect()
    }
  }, [])

  return colors
}

/**
 * Builds WebGL2 `GlassCard` optics tuned to the active theme:
 * lower tint so the refracted backdrop is genuinely visible through the glass,
 * with crisp curved bevel refraction, subtle chromatic dispersion, and
 * specular cursor light.
 */
export function useThemeCardOptics(
  variant: 'panel' | 'card' | 'sidebar' | 'modal' = 'card'
): { optics: GlassOptics; tint: number; blur: number } {
  const { bg, mode } = useThemeGlassColors()

  return useMemo(() => {
    const dark = mode === 'dark'
    if (variant === 'panel') {
      return {
        tint: dark ? 0.44 : 0.62,
        blur: 5,
        optics: {
          tintColor: bg,
          refraction: 1.35,
          bendDepth: 0.72,
          bendCurve: 9,
          dispersion: 0.22,
          saturation: 1.75,
          light: 0.7,
          cursorLight: true,
          borderColor: '#ffffff',
          borderAlpha: dark ? 0.42 : 0.85,
          borderWidth: 1.1,
          outlineColor: '#000000',
          outlineAlpha: dark ? 0.25 : 0.1,
          outlineWidth: 0.5,
          dark: {
            tintColor: bg,
            tint: 0.44,
            borderColor: '#ffffff',
            borderAlpha: 0.42,
            outlineColor: '#000000',
            outlineAlpha: 0.28
          }
        }
      }
    }

    if (variant === 'sidebar') {
      return {
        tint: dark ? 0.46 : 0.64,
        blur: 5,
        optics: {
          tintColor: bg,
          refraction: 1.25,
          bendDepth: 0.68,
          bendCurve: 10,
          dispersion: 0.16,
          saturation: 1.65,
          light: 0.55,
          cursorLight: true,
          borderColor: '#ffffff',
          borderAlpha: dark ? 0.36 : 0.8,
          borderWidth: 1,
          outlineColor: '#000000',
          outlineAlpha: dark ? 0.22 : 0.08,
          dark: {
            tintColor: bg,
            tint: 0.46,
            borderColor: '#ffffff',
            borderAlpha: 0.36
          }
        }
      }
    }

    if (variant === 'modal') {
      return {
        tint: dark ? 0.56 : 0.74,
        blur: 7,
        optics: {
          tintColor: bg,
          refraction: 1.3,
          bendDepth: 0.7,
          bendCurve: 10,
          dispersion: 0.2,
          saturation: 1.65,
          light: 0.65,
          cursorLight: true,
          borderColor: '#ffffff',
          borderAlpha: dark ? 0.45 : 0.85,
          borderWidth: 1.05,
          dark: {
            tintColor: bg,
            tint: 0.56,
            borderColor: '#ffffff',
            borderAlpha: 0.45
          }
        }
      }
    }

    return {
      tint: dark ? 0.38 : 0.6,
      blur: 3.5,
      optics: {
        tintColor: bg,
        refraction: 1.2,
        bendDepth: 0.65,
        bendCurve: 11,
        dispersion: 0.14,
        saturation: 1.6,
        light: 0.48,
        cursorLight: true,
        borderColor: '#ffffff',
        borderAlpha: dark ? 0.34 : 0.75,
        borderWidth: 0.95,
        outlineColor: '#000000',
        outlineAlpha: dark ? 0.18 : 0.08,
        dark: {
          tintColor: bg,
          tint: 0.38,
          borderColor: '#ffffff',
          borderAlpha: 0.34
        }
      }
    }
  }, [bg, mode, variant])
}

/**
 * Real-DOM luminous stage rendered behind Liquid Glass surfaces.
 *
 * `dom-snapshot.ts` snapshots real DOM elements (backgrounds, gradients, borders)
 * rather than CSS pseudo-elements, so placing luminous orbs, color ribbons and a
 * delicate architectural grid as real DOM nodes gives every `GlassCard`,
 * `GlassButton`, `GlassTabs` lens and `Switch` real geometry and light to bend
 * and refract through WebGL2.
 */
export function LiquidBackdropStage({ variant }: { variant: 'launcher' | 'settings' }): React.JSX.Element {
  return (
    <div
      className={`fc-liquid-stage fc-liquid-stage--${variant}`}
      aria-hidden="true"
    >
      <div className="fc-liquid-orb fc-liquid-orb--a" />
      <div className="fc-liquid-orb fc-liquid-orb--b" />
      <div className="fc-liquid-orb fc-liquid-orb--c" />
      <div className="fc-liquid-ribbon" />
      <div className="fc-liquid-grid" />
    </div>
  )
}
