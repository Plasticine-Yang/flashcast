/**
 * Shared WebGL2 Liquid Glass optical refraction rim renderer.
 *
 * Uses a single shared offscreen WebGL2 context and copies each rendered frame
 * into the target surface's lightweight 2D canvas, so multiple glass panels,
 * modals and previews never exhaust browser WebGL contexts.
 *
 * Renders physically inspired optical glass phenomena around any rounded rect:
 *   - Rounded-box SDF convex bevel normal field
 *   - Schlick Fresnel grazing reflection
 *   - Subtle RGB chromatic dispersion along the refractive rim
 *   - Studio top-left specular kiss + pointer-tracking dynamic caustic arc
 *   - Theme-accent internal bounce light
 *
 * Cost model: zero frames rendered at rest. Falls back silently to CSS when
 * WebGL2 is unavailable.
 */

export interface RimRenderParams {
  width: number
  height: number
  dpr: number
  radius: number
  /** Normalized pointer/light position [0..1, 0..1] in element space. */
  lightX: number
  lightY: number
  /** Pointer proximity/active weight [0..1]. */
  lightStrength: number
  /** Theme accent color in normalized [0..1] RGB. */
  accent: [number, number, number]
  /** 1 for dark mode, 0 for light mode. */
  dark: number
  /** Bevel thickness in CSS px. */
  bevel: number
  /** Overall optical intensity multiplier [0..1.5]. */
  intensity: number
}

const VERT_SRC = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`

const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uSize;
uniform float uRadius;
uniform vec2 uLight;
uniform float uLightStrength;
uniform vec3 uAccent;
uniform float uDark;
uniform float uBevel;
uniform float uIntensity;

// Signed distance to a rounded rectangle centered at origin.
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

vec2 sdGrad(vec2 p, vec2 b, float r) {
  float e = 0.75;
  float dx = sdRoundBox(p + vec2(e, 0.0), b, r) - sdRoundBox(p - vec2(e, 0.0), b, r);
  float dy = sdRoundBox(p + vec2(0.0, e), b, r) - sdRoundBox(p - vec2(0.0, e), b, r);
  return normalize(vec2(dx, dy) + 1e-5);
}

void main() {
  // Convert UV (bottom-left WebGL) to CSS top-left pixel coordinates.
  vec2 px = vec2(vUv.x * uSize.x, (1.0 - vUv.y) * uSize.y);
  vec2 halfSize = uSize * 0.5;
  vec2 p = px - halfSize;

  float r = min(uRadius, min(halfSize.x, halfSize.y));
  float d = sdRoundBox(p, halfSize, r);

  // Outside the rounded box: discard cleanly with 1px anti-aliasing.
  float insideMask = 1.0 - smoothstep(-0.75, 0.65, d);
  if (insideMask <= 0.001) {
    fragColor = vec4(0.0);
    return;
  }

  // Distance inward from the perimeter (0 at rim, positive inside).
  float distIn = max(0.0, -d);
  float bevel = max(4.0, uBevel);
  float t = clamp(1.0 - distIn / bevel, 0.0, 1.0);

  // Convex glass rim profile: steep curvature near the edge, flat interior.
  float rimCurve = pow(t, 3.2);
  float hairline = exp(-distIn * 1.15);
  float innerGlow = pow(t, 1.65);

  // Outward unit normal in 2D and curved 3D glass normal.
  vec2 n2 = sdGrad(p, halfSize, r);
  float slope = clamp(rimCurve * 0.88, 0.0, 0.94);
  vec3 n3 = normalize(vec3(n2 * slope, sqrt(max(0.01, 1.0 - slope * slope))));

  // Schlick Fresnel grazing factor.
  float fresnel = pow(1.0 - n3.z, 2.4);

  // Studio Apple top-left directional light + subtle bottom-right bounce.
  vec2 studioDir = normalize(vec2(-0.42, -0.91));
  float studioRim = pow(max(0.0, dot(n2, studioDir) * 0.5 + 0.5), 2.6);
  float topArc = smoothstep(0.35, -0.95, n2.y) * exp(-distIn * 0.55);

  vec2 bounceDir = normalize(vec2(0.55, 0.84));
  float bounceRim = pow(max(0.0, dot(n2, bounceDir)), 2.2) * rimCurve;

  // Dynamic pointer-tracking caustic light along the glass edge.
  vec2 lightPx = uLight * uSize;
  vec2 toLight = lightPx - px;
  float lightDist = length(toLight);
  vec2 lightDir2 = toLight / max(lightDist, 1.0);
  float maxDim = max(uSize.x, uSize.y);
  float proximity = exp(-lightDist / (maxDim * 0.34));
  float pointerAlign = pow(max(0.0, dot(n2, lightDir2) * 0.5 + 0.5), 2.2);
  float caustic = proximity * (0.45 + 0.55 * pointerAlign) * uLightStrength;

  // Chromatic dispersion: slightly offset spectral angles along the grazing bevel.
  float dispMask = fresnel * (0.45 + 0.75 * caustic + 0.35 * studioRim);
  float dispR = clamp(dot(n2, normalize(studioDir + vec2(0.14, -0.06))) * 0.5 + 0.5, 0.0, 1.0);
  float dispG = clamp(dot(n2, studioDir) * 0.5 + 0.5, 0.0, 1.0);
  float dispB = clamp(dot(n2, normalize(studioDir + vec2(-0.14, 0.08))) * 0.5 + 0.5, 0.0, 1.0);
  vec3 spectrum = vec3(
    mix(0.88, 1.08, dispR),
    mix(0.94, 1.04, dispG),
    mix(0.96, 1.12, dispB)
  );
  // Blend subtle spectral fringe with theme accent so every theme stays cohesive.
  vec3 prismTint = mix(vec3(1.0), mix(spectrum, uAccent * 1.15 + 0.25, 0.42), 0.55);

  // Specular highlights differ slightly between dark glass and crystal light glass.
  float darkMode = uDark;
  float baseRimAlpha = mix(0.42, 0.34, darkMode);
  float hairlineAlpha = mix(0.68, 0.46, darkMode);

  // White crystal specular + prism dispersion + accent bounce.
  vec3 specColor = mix(vec3(1.0), prismTint, 0.45);
  vec3 accentGlow = mix(uAccent, vec3(1.0), mix(0.32, 0.48, darkMode));

  vec3 color = vec3(0.0);
  float alpha = 0.0;

  // 1. Crisp 1px optical inner edge (Fresnel + studio top kiss).
  float edgeSpec = hairline * (0.28 + 0.72 * studioRim + 0.65 * caustic);
  color += specColor * edgeSpec * hairlineAlpha;
  alpha += edgeSpec * hairlineAlpha;

  // 2. Curved bevel refraction sheen (Fresnel + dispersion).
  float bevelSpec = (rimCurve * 0.55 + fresnel * 0.45) * (0.22 + 0.55 * studioRim + 0.85 * caustic);
  color += prismTint * bevelSpec * baseRimAlpha;
  alpha += bevelSpec * baseRimAlpha;

  // 3. Soft internal caustic top-arc reflection.
  float arcSpec = topArc * mix(0.28, 0.16, darkMode);
  color += vec3(1.0) * arcSpec;
  alpha += arcSpec;

  // 4. Theme-accent internal bounce along the opposite rim & near pointer.
  float accentSpec = (bounceRim * mix(0.26, 0.34, darkMode) + innerGlow * caustic * 0.28);
  color += accentGlow * accentSpec;
  alpha += accentSpec;

  // 5. Ultra-subtle dark grazing contour on the outermost subpixel in light mode
  //    (matches Liquid Glass's crisp edge definition on bright backdrops).
  float outerHair = smoothstep(1.3, 0.0, distIn) * (1.0 - darkMode) * 0.09;
  color = mix(color, vec3(0.06, 0.10, 0.18), outerHair);
  alpha = max(alpha, outerHair);

  // Subtle ambient interior specular bloom when pointer is directly over glass.
  float faceSheen = exp(-lightDist / (maxDim * 0.28)) * uLightStrength * mix(0.06, 0.055, darkMode);
  color += mix(vec3(1.0), accentGlow, 0.35) * faceSheen;
  alpha += faceSheen;

  alpha = clamp(alpha * insideMask * uIntensity, 0.0, 0.92);
  vec3 finalRgb = alpha > 0.001 ? clamp(color / max(alpha, 0.35), 0.0, 1.0) : vec3(0.0);
  fragColor = vec4(finalRgb * alpha, alpha);
}
`

interface SharedWebGLRimEngine {
  canvas: HTMLCanvasElement
  gl: WebGL2RenderingContext
  program: WebGLProgram
  uniforms: {
    uSize: WebGLUniformLocation | null
    uRadius: WebGLUniformLocation | null
    uLight: WebGLUniformLocation | null
    uLightStrength: WebGLUniformLocation | null
    uAccent: WebGLUniformLocation | null
    uDark: WebGLUniformLocation | null
    uBevel: WebGLUniformLocation | null
    uIntensity: WebGLUniformLocation | null
  }
}

let sharedEngine: SharedWebGLRimEngine | null | undefined

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function getSharedEngine(): SharedWebGLRimEngine | null {
  if (sharedEngine !== undefined) return sharedEngine
  if (typeof document === 'undefined') {
    sharedEngine = null
    return null
  }

  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power'
    })
    if (!gl) {
      sharedEngine = null
      return null
    }

    const vert = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC)
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC)
    if (!vert || !frag) {
      sharedEngine = null
      return null
    }

    const program = gl.createProgram()
    if (!program) {
      sharedEngine = null
      return null
    }
    gl.attachShader(program, vert)
    gl.attachShader(program, frag)
    gl.linkProgram(program)
    gl.deleteShader(vert)
    gl.deleteShader(frag)

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      sharedEngine = null
      return null
    }

    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.useProgram(program)

    canvas.addEventListener(
      'webglcontextlost',
      (event) => {
        event.preventDefault()
        sharedEngine = undefined
      },
      false
    )

    sharedEngine = {
      canvas,
      gl,
      program,
      uniforms: {
        uSize: gl.getUniformLocation(program, 'uSize'),
        uRadius: gl.getUniformLocation(program, 'uRadius'),
        uLight: gl.getUniformLocation(program, 'uLight'),
        uLightStrength: gl.getUniformLocation(program, 'uLightStrength'),
        uAccent: gl.getUniformLocation(program, 'uAccent'),
        uDark: gl.getUniformLocation(program, 'uDark'),
        uBevel: gl.getUniformLocation(program, 'uBevel'),
        uIntensity: gl.getUniformLocation(program, 'uIntensity')
      }
    }
    return sharedEngine
  } catch {
    sharedEngine = null
    return null
  }
}

/**
 * Renders the optical refraction rim into `targetCanvas` using the shared
 * WebGL2 context. Returns `true` if drawn, `false` if WebGL2 is unavailable.
 */
export function renderGlassRim(
  targetCanvas: HTMLCanvasElement,
  params: RimRenderParams
): boolean {
  const engine = getSharedEngine()
  if (!engine) return false

  const pixelW = Math.max(1, Math.round(params.width * params.dpr))
  const pixelH = Math.max(1, Math.round(params.height * params.dpr))

  const { canvas: src, gl, program, uniforms } = engine
  if (src.width !== pixelW || src.height !== pixelH) {
    src.width = pixelW
    src.height = pixelH
  }

  gl.viewport(0, 0, pixelW, pixelH)
  gl.useProgram(program)
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT)

  gl.uniform2f(uniforms.uSize, params.width, params.height)
  gl.uniform1f(uniforms.uRadius, params.radius)
  gl.uniform2f(uniforms.uLight, params.lightX, params.lightY)
  gl.uniform1f(uniforms.uLightStrength, params.lightStrength)
  gl.uniform3f(uniforms.uAccent, params.accent[0], params.accent[1], params.accent[2])
  gl.uniform1f(uniforms.uDark, params.dark)
  gl.uniform1f(uniforms.uBevel, params.bevel)
  gl.uniform1f(uniforms.uIntensity, params.intensity)

  gl.drawArrays(gl.TRIANGLES, 0, 3)

  if (targetCanvas.width !== pixelW || targetCanvas.height !== pixelH) {
    targetCanvas.width = pixelW
    targetCanvas.height = pixelH
  }

  const ctx = targetCanvas.getContext('2d')
  if (!ctx) return false
  ctx.clearRect(0, 0, pixelW, pixelH)
  ctx.drawImage(src, 0, 0, pixelW, pixelH)
  return true
}

/** Parses any CSS hex or rgb()/rgba() string into normalized [0..1] RGB. */
export function parseCssColorRgb(value: string): [number, number, number] {
  const trimmed = value.trim().toLowerCase()
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1)
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16) / 255,
        parseInt(hex[1] + hex[1], 16) / 255,
        parseInt(hex[2] + hex[2], 16) / 255
      ]
    }
    if (hex.length >= 6) {
      return [
        parseInt(hex.slice(0, 2), 16) / 255,
        parseInt(hex.slice(2, 4), 16) / 255,
        parseInt(hex.slice(4, 6), 16) / 255
      ]
    }
  }
  const match = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(trimmed)
  if (match) {
    return [
      Math.min(1, Number(match[1]) / 255),
      Math.min(1, Number(match[2]) / 255),
      Math.min(1, Number(match[3]) / 255)
    ]
  }
  return [0.6, 0.77, 1.0]
}
