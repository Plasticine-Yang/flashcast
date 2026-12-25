import { describe, expect, it } from 'vitest'
import { resolveAppBundlePath } from './app-bundle'

describe('resolveAppBundlePath', () => {
  it('resolves packaged macOS app bundle path', () => {
    expect(resolveAppBundlePath('/Applications/Flashcast.app/Contents/MacOS/Flashcast')).toBe(
      '/Applications/Flashcast.app'
    )
  })

  it('resolves Electron dev bundle path', () => {
    expect(
      resolveAppBundlePath(
        '/Users/dev/project/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron'
      )
    ).toBe('/Users/dev/project/node_modules/electron/dist/Electron.app')
  })

  it('handles spaces in the path', () => {
    expect(
      resolveAppBundlePath('/Users/My Name/Applications/Flashcast Beta.app/Contents/MacOS/Flashcast')
    ).toBe('/Users/My Name/Applications/Flashcast Beta.app')
  })

  it('returns null for non-bundle executable paths', () => {
    expect(resolveAppBundlePath('/usr/bin/flashcast')).toBeNull()
    expect(resolveAppBundlePath('C:\\Program Files\\Flashcast\\Flashcast.exe')).toBeNull()
    expect(resolveAppBundlePath('')).toBeNull()
  })
})
