import { useEffect, useState } from 'react'

export interface ThemeGlassColors {
  mode: 'dark' | 'light'
  bg: string
  accent: string
  accentFill: string
}

const DEFAULT_DARK_BG = 'oklch(0.15 0.014 250)'
const DEFAULT_LIGHT_BG = 'oklch(0.975 0.006 245)'
const DEFAULT_ACCENT = 'oklch(0.72 0.15 250)'
const DEFAULT_ACCENT_FILL = 'oklch(0.55 0.17 252)'

function readThemeGlassColors(): ThemeGlassColors {
  if (typeof document === 'undefined') {
    return {
      mode: 'dark',
      bg: DEFAULT_DARK_BG,
      accent: DEFAULT_ACCENT,
      accentFill: DEFAULT_ACCENT_FILL
    }
  }
  const root = document.documentElement
  const style = getComputedStyle(root)
  const mode: 'dark' | 'light' = root.dataset.theme === 'light' ? 'light' : 'dark'
  const bg = style.getPropertyValue('--fc-window-solid').trim() || (mode === 'dark' ? DEFAULT_DARK_BG : DEFAULT_LIGHT_BG)
  const accent = style.getPropertyValue('--fc-accent').trim() || DEFAULT_ACCENT
  const accentFill = style.getPropertyValue('--fc-accent-fill').trim() || DEFAULT_ACCENT_FILL
  return { mode, bg, accent, accentFill }
}

/**
 * Tracks the active Flashcast theme's resolved mode and signature colors so
 * Liquid Glass WebGL2 controls (`Switch`, `Checkbox`) match all built-in
 * themes and any workspace theme pack automatically.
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
