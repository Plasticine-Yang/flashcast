/**
 * Dracula: the classic high-saturation purple/cyan dark theme.
 * https://draculatheme.com
 */
import { defineTheme, type ThemePalette } from '../theme'

const DRACULA_DARK_PALETTE: ThemePalette = {
  bg: '#282a36',
  bgElevated: '#44475a',
  surface: '#6272a4',
  border: '#f8f8f2',
  text: '#f8f8f2',
  textSecondary: '#c8c6d0',
  textTertiary: '#a9a7bd',
  accent: '#bd93f9',
  onAccent: '#282a36',
  success: '#50fa7b',
  warning: '#f1fa8c',
  danger: '#ff6b6b',
  focus: '#8be9fd',
  accentFill: '#bd93f9',
  accentFillHover: '#a97ef0'
}

export const DRACULA_THEME = defineTheme({
  schemaVersion: 1,
  id: 'dracula',
  name: 'Dracula',
  description: '高饱和紫与青的经典深色主题。',
  version: '1.0.0',
  author: 'Dracula Theme',
  license: 'MIT',
  homepage: 'https://draculatheme.com',
  application: 'generated-tokens',
  variants: {
    dark: {
      label: 'Dracula',
      palette: DRACULA_DARK_PALETTE,
      overrides: {
        glassSheen:
          'radial-gradient(125% 95% at 14% -22%, rgba(255, 255, 255, 0.13), transparent 52%), radial-gradient(110% 120% at 8% -20%, rgba(189, 147, 249, 0.28), transparent 58%), radial-gradient(90% 110% at 100% 114%, rgba(139, 233, 253, 0.16), transparent 62%)',
        aurora:
          'radial-gradient(1100px 720px at 6% -14%, rgba(189, 147, 249, 0.30), transparent 60%), radial-gradient(880px 620px at 102% -8%, rgba(139, 233, 253, 0.16), transparent 56%), radial-gradient(1040px 720px at 82% 116%, rgba(98, 114, 164, 0.32), transparent 62%), linear-gradient(158deg, #282a36 0%, #1f2030 52%, #15161f 100%)',
        rowSelectedBg:
          'linear-gradient(180deg, rgba(189, 147, 249, 0.30), rgba(68, 71, 90, 0.62))',
        rowSelectedRim: 'rgba(212, 184, 255, 0.48)',
        glassRimTop: 'rgba(242, 232, 255, 0.44)',
        glassRimBottom: 'rgba(139, 233, 253, 0.24)',
        glassFilter: 'blur(64px) saturate(1.85) brightness(0.72)',
        glassFilterSoft: 'blur(38px) saturate(1.68) brightness(0.86)'
      },
      wallpaperOpacity: 0.18,
      wallpaperSaturate: 0.85
    }
  }
})

export default DRACULA_THEME
