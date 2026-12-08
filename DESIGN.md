---
schema: plasticine-design/v1
name: "Flashcast"
mode: operate
dials:
  variance: 2
  motion: 2
  density: 8
colors:
  bg: "oklch(0.985 0.004 245)"
  surface: "oklch(0.955 0.006 245)"
  surface-raised: "oklch(1 0 0)"
  border: "oklch(0.88 0.009 245)"
  ink: "oklch(0.18 0.015 245)"
  ink-muted: "oklch(0.45 0.014 245)"
  accent: "oklch(0.52 0.16 255)"
  accent-ink: "oklch(0.99 0.002 255)"
  danger: "oklch(0.54 0.19 25)"
  warning: "oklch(0.58 0.14 70)"
  success: "oklch(0.52 0.14 150)"
dark:
  bg: "oklch(0.16 0.012 250)"
  surface: "oklch(0.20 0.014 250)"
  surface-raised: "oklch(0.24 0.016 250)"
  border: "oklch(0.30 0.015 250)"
  ink: "oklch(0.95 0.006 250)"
  ink-muted: "oklch(0.70 0.012 250)"
  accent: "oklch(0.70 0.14 250)"
  accent-ink: "oklch(0.14 0.015 250)"
  danger: "oklch(0.72 0.16 24)"
  warning: "oklch(0.78 0.14 82)"
  success: "oklch(0.74 0.15 152)"
typography:
  display: "'Inter Variable', 'Inter', 'PingFang SC', 'Noto Sans SC', system-ui, sans-serif"
  body: "'Inter Variable', 'Inter', 'PingFang SC', 'Noto Sans SC', system-ui, sans-serif"
  mono: "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, 'SFMono-Regular', Menlo, monospace"
  base-size: "14px"
  line-height: 1.45
radius:
  sm: "6px"
  md: "10px"
  lg: "14px"
motion:
  fast: "120ms"
  base: "160ms"
  ease: "cubic-bezier(0.2, 0.8, 0.2, 1)"
---

# Visual North Star

- **产品定位与受众**：面向高频键盘用户的跨平台桌面启动器与效率工具（应用检索、剪贴板历史、Chrome 书签、VSCode/Cursor 工作区、自定义插件与设置），追求毫秒级呼出、零视觉干扰、稳定可靠的日常操作体验。
- **单一视觉锚点**：
  - **启动器窗口**：顶部单一命令搜索框为绝对视觉重心，下方为紧凑单列（或剪贴板双栏）结果列表，底部为安静的快捷键提示栏。
  - **设置窗口**：左侧固定宽度导航栏 + 右侧平铺分组列表，靠留白与细分割线建立节奏，不再用重装饰卡片割裂视线。
- **色彩与层次分工**：大面积保持低饱和中性石板色底，仅以 `bg` / `surface` / `surface-raised` 三级明度差和 1px 细线区分层级；主强调色仅用于当前焦点/选中指示、匹配高亮与主要操作按钮。兼容 Flashcast 全部主题包（`--fc-*` 语义变量）。

## Component & Layout Rules

- 遵循 4px 基础栅格：启动器窗口圆角 `14px`（告别 28px 过圆胶囊），列表行高 `44px`（剪贴板双行 `52px`），搜索栏高度 `52px`，底栏高度 `36px`。
- 列表选中态采用克制的纯 CSS 表面提亮 + 左侧 2px 强调色指示条（或细边框），彻底移除 WebGL2 流体透镜、DOM 快照与发光阴影。
- 图标全站统一使用 `lucide-react` 线性 SVG（`strokeWidth={1.75}`），不以 Emoji 充当 UI 图标；所有数字计数与时间采用 `tabular-nums`。
- 交互控件覆盖 `default` / `hover` / `focus-visible` / `active` / `disabled` 五态，快捷键提示使用紧凑 `kbd` 键帽。

## Anti-Slop Redlines

- **零 WebGL2 玻璃引擎**：禁止在桌面工具窗口挂载 WebGL2 液态玻璃着色器、DOM 截图折射层、发光光球（orb）与背景网格线（grid）。
- **零布局变形入场**：启动器呼出与视图切换禁止使用改变容器高度的 WAAPI 弹簧拉长动画或 `clip-path` 展开动画，防止窗口裁切与内容错位；仅保留 ≤140ms 轻量透明度过渡，并遵守 `prefers-reduced-motion`。
- **禁止卡片套卡片**：设置页单组选项共享同一容器 + 1px 内部分割线，禁止每个设置项各自套一层带阴影/高光的独立卡片。
- **禁止伪毛玻璃发脏**：大面积内容区保持高不透明度（≥95%）与清晰文字对比度（正文 ≥4.5:1），不为静态信息堆砌彩色徽章。

## Page Overrides

- 全局规则以本文件为唯一真相源；所有内置与工作区主题包通过 `src/shared/theme.ts` 映射到 `--fc-*` 变量，自动继承本契约的简洁布局、圆角与层次规范。
