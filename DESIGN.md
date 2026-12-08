---
schema: plasticine-design/v1
name: "Flashcast"
mode: operate
dials:
  variance: 3
  motion: 7
  density: 8
colors:
  bg: "oklch(0.975 0.006 245)"
  surface: "oklch(0.945 0.008 245)"
  surface-raised: "oklch(1 0 0)"
  border: "oklch(0.86 0.012 245)"
  ink: "oklch(0.17 0.016 245)"
  ink-muted: "oklch(0.44 0.015 245)"
  accent: "oklch(0.54 0.17 252)"
  accent-ink: "oklch(0.99 0.002 252)"
  danger: "oklch(0.55 0.19 25)"
  warning: "oklch(0.58 0.14 70)"
  success: "oklch(0.52 0.14 150)"
dark:
  bg: "oklch(0.15 0.014 250)"
  surface: "oklch(0.20 0.016 250)"
  surface-raised: "oklch(0.25 0.018 250)"
  border: "oklch(0.34 0.018 250)"
  ink: "oklch(0.96 0.006 250)"
  ink-muted: "oklch(0.71 0.012 250)"
  accent: "oklch(0.72 0.15 250)"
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
  lg: "18px"
motion:
  fast: "140ms"
  base: "240ms"
  ease: "cubic-bezier(0.22, 1, 0.36, 1)"
---

# Visual North Star

- **产品定位与受众**：面向高频键盘用户的跨平台桌面启动器与效率工具。以 **简洁架构 + 精致液态玻璃光学质感 + 物理弹簧流体动效** 为核心表达，兼顾毫秒级效率与令人惊艳的视觉手感。
- **单一视觉锚点**：
  - **启动器窗口**：通透的液态玻璃悬浮面板，顶部单一搜索框为焦点，下方为紧凑列表（搭配实时弹簧滑动的液态玻璃选中透镜），底部为安静的键帽提示栏。
  - **设置窗口**：清爽侧栏（搭配弹簧滑动的液态玻璃导航胶囊）+ 右侧克制分组列表，保留呼吸感与层次感。
- **色彩与层次分工**：低饱和中性石板色底搭配高通透玻璃高光描边（顶边高光捕捉 + 指针跟随镜面折射光斑），单一冷蓝强调色仅用于激活透镜、焦点图标、匹配高亮与主动作按钮。

## Component & Layout Rules

- **液态玻璃克制原则（简洁且惊艳）**：
  - 外壳面板采用半透明液态玻璃材质 + 精细双层镜面高光边（`inset 0 1px 0` 顶边折射光 + 指针跟随微弱光斑），**绝不**在背后堆砌装饰网格线或杂乱光球。
  - 交互焦点（列表选中项、设置侧栏当前项、外观模式分段滑块）使用 **物理弹簧流体液态玻璃胶囊（FluidSelectionPill）**：基于真实阻尼弹簧求解器，随键盘 `j/k`/`↑/↓` 或鼠标移动如液滴般丝滑滑动，并在高速移动时产生微妙的形变拉伸与高光流转。
  - 剪贴板预览保持稳定的 Flex 分栏，绝不使用绝对定位重叠或 `clip-path` 变形动画；列表滚动统一使用 `scrollRowIntoView` + `overflow: clip`，根绝父容器被滚动裁切。
- **动效编排（`motion: 7`）**：
  - 启动器呼出采用 **Liquid Bloom**（微缩放 + 微模糊汇聚 + 顶部棱边单次流光扫过 + 首屏行错峰浮现），收起为干脆的 `140ms` 收缩淡出。
  - 插件切换、图标徽章、开关拉丝形变、按钮按压均带克制的弹簧阻尼反馈；全部动效严格尊重 `prefers-reduced-motion` 与 `prefers-reduced-transparency`。
- 遵循 4px 栅格，统一 `lucide-react` 线性图标，数字统一 `tabular-nums`。

## Anti-Slop Redlines

- 禁止使用会触发 DOM 截图黑底或裁切错位的 WebGL2 整页覆盖层；所有玻璃折射与流体透镜均基于 GPU 合成层（`transform` / `opacity` / 镜面渐变 / `backdrop-filter`），保持 120fps 零闪烁。
- 禁止背景网格线、装饰光球和卡片套卡片。
- 保证正文文字对比度 ≥ 4.5:1，焦点环清晰可见。
