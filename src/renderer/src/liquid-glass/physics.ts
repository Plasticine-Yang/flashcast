/**
 * Damped spring physics & optical motion helpers inspired by Liquid Glass UI.
 * All springs settle cleanly to their exact target so the animation loop stops
 * at rest (zero idle CPU/GPU cost).
 */

export interface Spring {
  x: number
  v: number
}

export interface SpringConfig {
  omega: number
  zeta: number
}

/** Tactile press spring (responsive with slight bounce). */
export const PRESS_SPRING: SpringConfig = { omega: 18, zeta: 0.65 }

/** Smooth pointer-tracking specular light spring. */
export const LIGHT_SPRING: SpringConfig = { omega: 14, zeta: 0.78 }

/** Out-of-phase liquid lens travel springs (width & position). */
export const LENS_POS_SPRING: SpringConfig = { omega: 20, zeta: 0.74 }
export const LENS_SIZE_SPRING: SpringConfig = { omega: 17, zeta: 0.62 }

/**
 * Advances a damped harmonic oscillator toward `target` over `dt` seconds.
 * Returns `true` while still in motion, `false` once settled.
 */
export function stepSpring(
  spring: Spring,
  target: number,
  config: SpringConfig,
  dt: number
): boolean {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05)
  const { omega, zeta } = config
  const d = spring.x - target

  if (zeta > 0.9995) {
    const b = spring.v + omega * d
    const e = Math.exp(-omega * clampedDt)
    spring.x = target + (d + b * clampedDt) * e
    spring.v = (spring.v - omega * b * clampedDt) * e
  } else {
    const wd = omega * Math.sqrt(1 - zeta * zeta)
    const b = (spring.v + zeta * omega * d) / wd
    const e = Math.exp(-zeta * omega * clampedDt)
    const cos = Math.cos(wd * clampedDt)
    const sin = Math.sin(wd * clampedDt)
    const x = (d * cos + b * sin) * e
    spring.x = target + x
    spring.v = e * wd * (b * cos - d * sin) - zeta * omega * x
  }

  const settled =
    Math.abs(spring.x - target) < 5e-4 * Math.max(1, Math.abs(target)) &&
    Math.abs(spring.v) < 0.005

  if (settled) {
    spring.x = target
    spring.v = 0
  }

  return !settled
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function prefersReducedTransparency(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-transparency: reduce)').matches
}

export function isHighContrast(): boolean {
  if (typeof document === 'undefined') return false
  return document.documentElement.dataset.contrast === 'more'
}
