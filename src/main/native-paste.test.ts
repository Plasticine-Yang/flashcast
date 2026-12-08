import { describe, expect, it, vi } from 'vitest'

const systemPreferences = vi.hoisted(() => ({
  isTrustedAccessibilityClient: vi.fn(() => true)
}))

vi.mock('electron', () => ({ systemPreferences }))

const {
  MAC_ACCESSIBILITY_HINT,
  MAC_AUTOMATION_HINT,
  activatePreviousApp,
  appleScriptString,
  nativePaste,
  pasteFailureMessage,
  pasteIntoActiveApp,
  pasteScript,
  pasteViaNativeAddon
} = await import('./native-paste')

describe('paste helpers', () => {
  it('escapes app names so they cannot break the AppleScript', () => {
    expect(appleScriptString('Safari')).toBe('"Safari"')
    expect(appleScriptString('My "App"')).toBe('"My \\"App\\""')
    expect(appleScriptString('a\\b')).toBe('"a\\\\b"')
    expect(appleScriptString('two\nlines')).toBe('"two lines"')
  })

  it('presses cmd+V on its own when the target app is unknown', () => {
    expect(pasteScript(null)).toBe(
      'tell application "System Events" to keystroke "v" using command down'
    )
  })

  it('waits for the target to become frontmost before pressing cmd+V', () => {
    const script = pasteScript('Visual Studio Code')
    expect(script).toContain('set frontmost of target to true')
    expect(script).toContain('set target to first process whose name is "Visual Studio Code"')
    expect(script).toContain('if frontmost of target then exit repeat')
    expect(script).toContain('try')
    expect(script.indexOf('exit repeat')).toBeLessThan(script.indexOf('keystroke "v"'))
  })

  it('points at the automation pane for -1743', () => {
    expect(pasteFailureMessage('execution error: (-1743)', 'darwin')).toEqual({
      message: MAC_AUTOMATION_HINT,
      settings: 'automation'
    })
  })

  it('points at the accessibility pane for -25211', () => {
    expect(pasteFailureMessage('not allowed assistive access (-25211)', 'darwin')).toEqual({
      message: MAC_ACCESSIBILITY_HINT,
      settings: 'accessibility'
    })
  })

  it('keeps unknown errors as-is', () => {
    expect(pasteFailureMessage('timed out', 'darwin')).toEqual({ message: 'timed out' })
    expect(pasteFailureMessage('-1743', 'linux')).toEqual({ message: '-1743' })
    expect(pasteFailureMessage('', 'linux')).toEqual({ message: '无法触发粘贴' })
  })

  it('never loads the native addon in unit tests', () => {
    // A real addon would post ⌘V into whatever app is frontmost on the test machine.
    expect(nativePaste()).toBeNull()
    expect(activatePreviousApp('darwin', { pid: 1 })).toBe(false)
    expect(activatePreviousApp('win32', {})).toBe(true)
  })

  it('refuses to paste while accessibility is not granted, and says so', async () => {
    systemPreferences.isTrustedAccessibilityClient.mockReturnValue(false)
    const result = await pasteIntoActiveApp('darwin', { appName: 'Safari' })
    expect(result).toEqual({ ok: false, error: MAC_ACCESSIBILITY_HINT, settings: 'accessibility' })
    // Registered the app in the pane so the user only has to flip the switch.
    expect(systemPreferences.isTrustedAccessibilityClient).toHaveBeenCalledWith(true)
  })

  it('activates and posts paste asynchronously once the target becomes active', async () => {
    let activeChecks = 0
    const hideApp = vi.fn()
    const addon = {
      frontmost: vi.fn(() => null),
      activate: vi.fn(() => true),
      isActive: vi.fn(() => {
        activeChecks += 1
        return activeChecks >= 3
      }),
      postPaste: vi.fn(() => true),
      paste: vi.fn(() => true),
      bundleId: vi.fn(() => 'com.flashcast.app'),
      accessibilityTrusted: vi.fn(() => true),
      postEventTrusted: vi.fn(() => true)
    }

    const ok = await pasteViaNativeAddon(addon, 4242, {
      intervalMs: 1,
      settleMs: 1,
      timeoutMs: 100,
      nudgeAfterMs: 50,
      hideApp
    })

    expect(ok).toBe(true)
    expect(addon.activate).toHaveBeenCalledWith(4242)
    expect(addon.postPaste).toHaveBeenCalledTimes(1)
    expect(hideApp).not.toHaveBeenCalled()
  })

  it('nudges focus with hideApp and times out cleanly without posting to the wrong app', async () => {
    const hideApp = vi.fn()
    const addon = {
      frontmost: vi.fn(() => null),
      activate: vi.fn(() => true),
      isActive: vi.fn(() => false),
      postPaste: vi.fn(() => true),
      paste: vi.fn(() => true),
      bundleId: vi.fn(() => 'com.flashcast.app'),
      accessibilityTrusted: vi.fn(() => true),
      postEventTrusted: vi.fn(() => true)
    }

    const ok = await pasteViaNativeAddon(addon, 4242, {
      intervalMs: 2,
      settleMs: 1,
      timeoutMs: 20,
      nudgeAfterMs: 5,
      hideApp
    })

    expect(ok).toBe(false)
    expect(hideApp).toHaveBeenCalledTimes(1)
    expect(addon.postPaste).not.toHaveBeenCalled()
  })
})
