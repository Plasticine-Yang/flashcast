/**
 * Resolves the enclosing macOS `.app` bundle path from an executable path.
 * Returns `null` for non-bundle paths (Linux/Windows binaries or CLI tools).
 */
export function resolveAppBundlePath(execPath: string): string | null {
  if (!execPath) return null
  const normalized = execPath.replace(/\\/g, '/')
  const contentsMatch = /^(.*?\.app)\/Contents(?:\/|$)/.exec(normalized)
  if (contentsMatch?.[1]) return contentsMatch[1]
  const fallbackMatch = /^(.*?\.app)(?:\/|$)/.exec(normalized)
  return fallbackMatch?.[1] ?? null
}
