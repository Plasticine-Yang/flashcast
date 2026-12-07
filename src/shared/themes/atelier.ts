/**
 * Atelier: a warm editorial theme — paper and ink for light mode, warm ink
 * and ochre for dark mode.
 */
import { defineTheme, type ThemePalette } from '../theme'

const ATELIER_PAPER_PALETTE: ThemePalette = {
  bg: '#f7f3ea',
  bgElevated: '#efeae0',
  surface: '#8a5a00',
  border: '#57534a',
  text: '#1f1e1d',
  textSecondary: '#57534a',
  textTertiary: '#6e685e',
  accent: '#8a5a00',
  onAccent: '#f7f3ea',
  success: '#4f6b3a',
  warning: '#7a4a00',
  danger: '#a33a2a',
  focus: '#8a5a00',
  accentFill: '#8a5a00',
  accentFillHover: '#7a4a00'
}

const ATELIER_INK_PALETTE: ThemePalette = {
  bg: '#1f1e1d',
  bgElevated: '#2b2a27',
  surface: '#d9a066',
  border: '#c9c3b6',
  text: '#f5f1e8',
  textSecondary: '#c9c3b6',
  textTertiary: '#a8a195',
  accent: '#d9a066',
  onAccent: '#1f1e1d',
  success: '#9cb380',
  warning: '#e0b36a',
  danger: '#e07a5f',
  focus: '#e0b36a',
  accentFill: '#d9a066',
  accentFillHover: '#c98f55'
}

export const ATELIER_THEME = defineTheme({
  schemaVersion: 1,
  id: 'atelier',
  name: 'Atelier',
  description: '暖纸、墨色与赭石，安静克制的编辑感暖色主题。',
  version: '1.0.0',
  author: 'Flashcast',
  license: 'MIT',
  application: 'generated-tokens',
  variants: {
    light: {
      label: 'Paper',
      palette: ATELIER_PAPER_PALETTE,
      overrides: {
        glassSheen:
          'radial-gradient(128% 92% at 14% -22%, rgba(255, 255, 255, 0.97), transparent 58%), radial-gradient(92% 110% at 100% 114%, rgba(138, 90, 0, 0.18), transparent 62%)',
        aurora:
          'radial-gradient(1100px 720px at 6% -14%, rgba(138, 90, 0, 0.16), transparent 60%), radial-gradient(880px 620px at 102% -8%, rgba(79, 107, 58, 0.14), transparent 56%), radial-gradient(1040px 720px at 82% 116%, rgba(210, 180, 140, 0.20), transparent 62%), linear-gradient(158deg, #f7f3ea 0%, #efeae0 52%, #e8e1d3 100%)',
        rowSelectedBg:
          'linear-gradient(180deg, rgba(255, 255, 255, 0.96), rgba(138, 90, 0, 0.10))',
        rowSelectedRim: 'rgba(138, 90, 0, 0.26)',
        glassRimTop: 'rgba(255, 255, 255, 0.98)',
        glassRimBottom: 'rgba(138, 90, 0, 0.22)',
        glassFilter: 'blur(64px) saturate(1.65) brightness(1.04)',
        glassFilterSoft: 'blur(38px) saturate(1.48) brightness(1.03)'
      },
      wallpaperOpacity: 0.14,
      wallpaperSaturate: 0.9
    },
    dark: {
      label: 'Ink',
      palette: ATELIER_INK_PALETTE,
      overrides: {
        glassSheen:
          'radial-gradient(125% 95% at 14% -22%, rgba(255, 248, 236, 0.13), transparent 52%), radial-gradient(112% 120% at 8% -20%, rgba(217, 160, 102, 0.25), transparent 58%), radial-gradient(90% 110% at 100% 114%, rgba(255, 235, 200, 0.10), transparent 62%)',
        aurora:
          'radial-gradient(1100px 720px at 6% -14%, rgba(217, 160, 102, 0.22), transparent 60%), radial-gradient(880px 620px at 102% -8%, rgba(79, 107, 58, 0.14), transparent 56%), radial-gradient(1040px 720px at 82% 116%, rgba(43, 42, 39, 0.58), transparent 62%), linear-gradient(158deg, #1f1e1d 0%, #242320 52%, #171614 100%)',
        rowSelectedBg:
          'linear-gradient(180deg, rgba(217, 160, 102, 0.25), rgba(43, 42, 39, 0.72))',
        rowSelectedRim: 'rgba(232, 186, 134, 0.42)',
        glassRimTop: 'rgba(255, 244, 228, 0.40)',
        glassRimBottom: 'rgba(217, 160, 102, 0.22)',
        glassFilter: 'blur(64px) saturate(1.72) brightness(0.74)',
        glassFilterSoft: 'blur(38px) saturate(1.58) brightness(0.86)'
      },
      wallpaperOpacity: 0.18,
      wallpaperSaturate: 0.95
    }
  }
})

export default ATELIER_THEME
