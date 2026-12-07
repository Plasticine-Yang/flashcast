/**
 * Kanagawa: Tommaso Laurenzi's ink-on-washi palette, with the dark "Wave"
 * and light "Lotus" variants.
 * https://github.com/rebelot/kanagawa.nvim
 */
import { defineTheme, type ThemePalette } from '../theme'

const KANAGAWA_WAVE_PALETTE: ThemePalette = {
  bg: '#1f1f28',
  bgElevated: '#2a2a37',
  surface: '#7e9cd8',
  border: '#dcd7ba',
  text: '#dcd7ba',
  textSecondary: '#c8c093',
  textTertiary: '#a6a69c',
  accent: '#7e9cd8',
  onAccent: '#1f1f28',
  success: '#98bb6c',
  warning: '#e6c384',
  danger: '#e46876',
  focus: '#7fb4ca',
  accentFill: '#7e9cd8',
  accentFillHover: '#6d8ac4'
}

const KANAGAWA_LOTUS_PALETTE: ThemePalette = {
  bg: '#f2ecbc',
  bgElevated: '#e7dba0',
  surface: '#4d699b',
  border: '#545464',
  text: '#545464',
  textSecondary: '#43436c',
  textTertiary: '#5f5c50',
  accent: '#4d699b',
  onAccent: '#ffffff',
  success: '#3f6b3f',
  warning: '#8f5b00',
  danger: '#a83245',
  focus: '#4d699b',
  accentFill: '#4d699b',
  accentFillHover: '#3f587f'
}

export const KANAGAWA_THEME = defineTheme({
  schemaVersion: 1,
  id: 'kanagawa',
  name: 'Kanagawa',
  description: '和纸与墨色，Wave 与 Lotus 两套明暗变体。',
  version: '1.0.0',
  author: 'Tommaso Laurenzi',
  license: 'MIT',
  homepage: 'https://github.com/rebelot/kanagawa.nvim',
  application: 'generated-tokens',
  variants: {
    dark: {
      label: 'Wave',
      palette: KANAGAWA_WAVE_PALETTE,
      overrides: {
        glassSheen:
          'radial-gradient(125% 95% at 14% -22%, rgba(255, 255, 255, 0.12), transparent 52%), radial-gradient(112% 120% at 8% -20%, rgba(126, 156, 216, 0.24), transparent 58%), radial-gradient(90% 110% at 100% 114%, rgba(127, 180, 202, 0.16), transparent 62%)',
        aurora:
          'radial-gradient(1100px 720px at 6% -14%, rgba(42, 62, 92, 0.58), transparent 60%), radial-gradient(880px 620px at 102% -8%, rgba(106, 149, 137, 0.22), transparent 56%), radial-gradient(1040px 720px at 82% 116%, rgba(149, 127, 184, 0.20), transparent 62%), linear-gradient(158deg, #1f1f28 0%, #181820 52%, #12121a 100%)',
        rowSelectedBg:
          'linear-gradient(180deg, rgba(64, 102, 138, 0.56), rgba(31, 31, 44, 0.72))',
        rowSelectedRim: 'rgba(154, 184, 236, 0.44)',
        glassRimTop: 'rgba(232, 234, 244, 0.40)',
        glassRimBottom: 'rgba(127, 180, 202, 0.22)',
        glassFilter: 'blur(64px) saturate(1.8) brightness(0.74)',
        glassFilterSoft: 'blur(38px) saturate(1.65) brightness(0.86)'
      },
      wallpaperOpacity: 0.2,
      wallpaperSaturate: 0.9
    },
    light: {
      label: 'Lotus',
      palette: KANAGAWA_LOTUS_PALETTE,
      overrides: {
        glassSheen:
          'radial-gradient(128% 92% at 14% -22%, rgba(255, 255, 255, 0.96), transparent 58%), radial-gradient(92% 110% at 100% 114%, rgba(77, 105, 155, 0.20), transparent 62%)',
        aurora:
          'radial-gradient(1100px 720px at 6% -14%, rgba(77, 105, 155, 0.20), transparent 60%), radial-gradient(880px 620px at 102% -8%, rgba(106, 149, 137, 0.18), transparent 56%), radial-gradient(1040px 720px at 82% 116%, rgba(78, 140, 162, 0.12), transparent 62%), linear-gradient(158deg, #f2ecbc 0%, #e7dba0 52%, #dcd5ac 100%)',
        rowSelectedBg:
          'linear-gradient(180deg, rgba(255, 255, 255, 0.94), rgba(77, 105, 155, 0.12))',
        rowSelectedRim: 'rgba(77, 105, 155, 0.28)',
        glassRimTop: 'rgba(255, 255, 255, 0.98)',
        glassRimBottom: 'rgba(77, 105, 155, 0.24)',
        glassFilter: 'blur(64px) saturate(1.68) brightness(1.04)',
        glassFilterSoft: 'blur(38px) saturate(1.5) brightness(1.03)'
      },
      wallpaperOpacity: 0.14,
      wallpaperSaturate: 0.8
    }
  }
})

export default KANAGAWA_THEME
