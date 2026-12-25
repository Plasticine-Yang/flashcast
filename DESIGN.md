---
schema: plasticine-design/v1
name: "Flashcast"
mode: operate
dials:
  variance: 2
  motion: 2
  density: 8
colors:
  bg: "oklch(0.97 0 0)"
  surface: "oklch(0.985 0 0)"
  surface-raised: "oklch(1 0 0)"
  surface-recessed: "oklch(0.97 0 0)"
  border: "oklch(0.922 0 0)"
  ink: "oklch(0.145 0 0)"
  ink-muted: "oklch(0.535 0 0)"
  accent: "oklch(0.205 0 0)"
  accent-ink: "oklch(0.985 0 0)"
  danger: "oklch(0.577 0.245 27.325)"
typography:
  display: "'Geist Variable', 'Geist', 'Inter Variable', 'Inter', 'PingFang SC', 'Noto Sans SC', ui-sans-serif, system-ui, sans-serif"
  body: "'Geist Variable', 'Geist', 'Inter Variable', 'Inter', 'PingFang SC', 'Noto Sans SC', ui-sans-serif, system-ui, sans-serif"
  mono: "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace"
  base-size: "14px"
  line-height: 1.43
radius:
  sm: "6px"
  md: "10px"
  lg: "18px"
  xl: "24px"
motion:
  fast: "120ms"
  base: "180ms"
  ease: "cubic-bezier(0.2, 0.8, 0.2, 1)"
---

# Ui — Style Reference
> clinical blueprint on frosted paper

**Theme:** light

Source measurements are normalized; roles and recommendations are interpreted. Font summary lists are independent, not paired by position. HTML examples are reconstructions, not source components.

shadcn/ui is a monochromatic design-system workshop: pure white canvas, soft warm-gray surfaces, and large-radius cards floating on hairline borders. The interface is almost entirely achromatic — black text, white surfaces, gray secondary tones — with a single destructive red reserved for error states and nothing else. Typography leans on Geist's geometric neutrality with tight letter-spacing on display sizes, creating a quiet, code-adjacent feel that reads as developer infrastructure rather than consumer product.

## Tokens — Colors

| Name | Value | Token | Role |
|------|-------|-------|------|
| Canvas | `#f5f5f5` | `--color-canvas` | Page background, muted surface fills, secondary buttons |
| Paper | `#ffffff` | `--color-paper` | Card surfaces, popover backgrounds, primary button fills |
| Surface Alt | `#fafafa` | `--color-surface-alt` | Sidebar background, subtle card variant, input resting state |
| Ink | `#0a0a0a` | `--color-ink` | Primary text, headings, button labels, icon strokes |
| Ink Soft | `#171717` | `--color-ink-soft` | Filled button backgrounds, secondary text on light surfaces |
| Mid Gray | `#737373` (`oklch(0.535 0 0)` calibrated for WCAG AA on `#f5f5f5`) | `--color-mid-gray` | Muted body text, placeholder text, helper labels, icon fills at rest |
| Hairline | `#e5e5e5` | `--color-hairline` | Borders, input outlines, card edges, badge outlines |
| Ember | `#e7000b` | `--color-ember` | Red accent reserved exclusively for destructive states, errors, and critical warnings |

## Tokens — Typography

### Geist — All interface text — body at 14px/400, headings ranging 24–48px/600, buttons at 13–14px/500. Geist's geometric letterforms and uniform stroke width create a developer-tool neutrality; weight 600 at 48px with -0.05em tracking produces tight, confident display headlines that feel engineered rather than editorial. · `--font-geist`
- **Substitute:** Inter
- **Weights:** 400, 500, 600
- **Sizes:** 12, 13, 14, 16, 18, 24, 30, 36, 48
- **Line height:** 1.10, 1.11, 1.20, 1.33, 1.43, 1.50, 1.56, 1.63, 2.00
- **Letter spacing:** -0.0500em at display (48px), -0.0250em at subheading (24–30px), 0.0500em at caption (12px uppercase). Tracking tightens aggressively at large sizes and loosens slightly at small uppercase labels.
- **OpenType features:** `"ss01" on, "cv11" on`

### Type Scale

| Role | Size | Line Height | Letter Spacing | Token |
|------|------|-------------|----------------|-------|
| caption | 12px | 1.33 | 0.6px | `--text-caption` |
| body | 14px | 1.43 | — | `--text-body` |
| body-lg | 16px | 1.5 | — | `--text-body-lg` |
| subheading | 18px | 1.56 | — | `--text-subheading` |
| heading-sm | 24px | 1.33 | -0.6px | `--text-heading-sm` |
| heading | 30px | 1.2 | -0.75px | `--text-heading` |
| heading-lg | 36px | 1.11 | -0.9px | `--text-heading-lg` |
| display | 48px | 1.1 | -2.4px | `--text-display` |

## Tokens — Spacing & Shapes

**Base unit:** 4px
**Density:** compact (`density: 8`)

- **cards / panels / modals:** `24px` (`--pd-radius-xl`)
- **buttons / inputs / badges / pills / selects / nav tabs:** `18px` (`--pd-radius-lg`)
- **nested rows / inner frames:** `10px` (`--pd-radius-md`)
- **small (keycaps / checkboxes / small tiles):** `6px` (`--pd-radius-sm`)

### Shadows

- `--shadow-subtle`: `oklab(0.145 0 0 / 0.05) 0px 0px 0px 1px, rgba(0, 0, 0, 0.1) 0px 1px 3px 0px, rgba(0, 0, 0, 0.1) 0px 1px 2px -1px`

## Components & Named Rules

- **单色原则（Achromatic by Default）**：界面完全由 `#f5f5f5`（Canvas）、`#fafafa`（Surface Alt）、`#ffffff`（Paper）、`#e5e5e5`（Hairline）、`#737373`（Mid Gray，实际校验为 `oklch(0.535 0 0)` 以通过 WCAG AA ≥ 4.5:1）、`#171717`（Ink Soft）、`#0a0a0a`（Ink）构成；禁止引入任何彩色品牌色、主题切换或深色模式。
- **单一破坏性红色法则（Ember Only for Errors）**：`#e7000b`（Ember）仅用于删除、冲突、错误与不可逆警示，且文字只落在 `#ffffff` 纸面表面上（实心危险按钮用 `#ffffff` 字配 `#e7000b` 底），绝不用于装饰。
- **圆角层级法则**：交互元素（按钮、输入框、选择器、徽章、侧栏激活项）统一 `18px` 胶囊圆角；主容器/面板/卡片/弹窗统一 `24px`；嵌套行/预览帧统一 `10px`；键帽/复选框/小图标底块统一 `6px`。
- **静默纸面抬升法则**：卡片、浮窗、菜单始终是纯白 `#ffffff` + `1px solid #e5e5e5` 细边 + 微弱分层阴影 `--shadow-subtle`；禁用渐变、毛玻璃（`backdrop-filter`）、彩色光晕与卡片套卡片。
- **克制动效法则**：`motion: 2`，仅使用 `opacity` 与轻量 `transform`（120–180ms），无模糊入场、无流光扫掠、无弹性过冲，严格尊重 `prefers-reduced-motion`。
- **三层表面堆叠**：Level 0 Canvas `#f5f5f5`（页面底、次级按钮、输入槽、柔和徽章）→ Level 1 Surface Alt `#fafafa`（侧栏、底栏、预览分栏）→ Level 2 Paper `#ffffff`（主浮窗、卡片、弹窗、描边按钮）。
