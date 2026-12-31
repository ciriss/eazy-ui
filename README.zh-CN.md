# eazy-ui

[English](README.md) · 简体中文 · [在线预览 Studio](https://ui.eazyreel.ai) · [llms.txt](https://ui.eazyreel.ai/llms.txt)

面向 AI 产品的开源 React 组件 Studio 与源码参考库。内置冷石墨深色与冷白浅色双主题设计变量、六态交互舞台（Stage）与规格检查器（Spec），并通过静态契约与真实 Chrome 自动化套件验证视觉、无障碍与交互行为。

![eazy-ui 目录与几何作品实拍](docs/media/studio-geometry.png)

## 项目概览

`eazy-ui` 以可直接在线部署预览的交互式组件 Studio 形态分发，同时提供结构清晰的 React 19 + TypeScript 组件源码：

- **102 个组件（11 个功能分类）**：涵盖人机协同与 Agent 工作流（`ApprovalCard`、`AgentPlan`、`ToolCallCard`、`TraceWaterfall`、`ContextWindow`、`AiAnswer`、`ModelDuel`、`EditReview`、`BranchMap`、`MemoryNote` 等）、数据与用量可视化（`TrendChart`、`StatCard`、`UsageMeter`、`DataTable`、`Heatmap`、`Sparkline`、`TokenMeter`）、通用应用控件与创作工具（`Combobox`、`MultiSelect`、`DateRangePicker`、`DatePicker`、`TimeRange`、`Dialog`、`Drawer`、`SplitPane`、`FileTree`、`CodeBlock`、`ImageCropper`、`SearchField`、`TextArea`、`SelectList`、`ImagePalette`、`GradientEditor`、`FocalPoint`、`AspectRatioPicker`、`SketchPad`）以及粒子与画布视觉控件（`AsciiOrb`、`AsciiImage`、`ParticleText`、`FlipClock`、`VoiceMeter`）。
- **3 个完整页面（Screens）**：`Agent Run`、`Approval Inbox`、`Usage Dashboard`。
- **3 个组合区块（Blocks）**：`KPI Board`、`Agent Overview`、`Mission Timeline`。
- **6 幅矢量插图（Illustrations）** 与 **6 组动效展板（Motion Plates）**，统一遵循双主题色板与减少动态效果（Reduced Motion）降级规则。

| 深色主题（`TrendChart`） | 浅色主题（`TrendChart`） |
| --- | --- |
| ![深色趋势图](docs/media/trend-dark.png) | ![浅色趋势图](docs/media/trend-light.png) |

## 快速开始

### 环境要求

- **Node.js** `>= 22`
- **pnpm** `12.9.1`
- **Google Chrome** 或 **Chromium**（仅运行 `verify:*` 真实浏览器验证套件或重新生成 WebP 静态插图时需要）

### 本地启动 Studio

```bash
pnpm install
pnpm run dev
```

在浏览器打开本地地址即可浏览与操作：

- 目录页支持用 **Jump to** 按视觉与任务分组跳转，用搜索框或 `⌘K` / `Ctrl+K` 命令面板检索组件，或按 **Components / Screens / Blocks / Illustrations / Motion** 分区筛选。
- 点开任意条目可在 **Stage** 实际操作，在顶部工具栏切换 `Default`、`Hover`、`Focus`、`Active`、`Disabled`、`Loading` 六种状态、深浅主题与动态开关；切到 **Spec** / **Notes** 可查看属性定义、键盘操作与源码文件路径。

### 构建与部署在线预览站点

构建产物为纯静态单页应用（输出至 `dist/`），路由基于 URL Hash（如 `#section=components&item=approval-card&view=stage`），无需任何后端服务即可直接分享深链：

```bash
pnpm run build
pnpm run preview
```

仓库已内置 [cloudflare.config.ts](cloudflare.config.ts)，采用 **Cloudflare Workers Static Assets**（`single-page-application` 模式）托管静态资源。Worker 对外地址是 [https://ui.eazyreel.ai](https://ui.eazyreel.ai)。生产环境的 `workers.dev` 路由已关闭。使用 `cf` CLI 部署：

```bash
pnpm exec cf auth login   # CI 环境可配置 CLOUDFLARE_API_TOKEN 环境变量
pnpm run deploy
```

也可直接将 `dist/` 部署至 Vercel、Netlify 或 GitHub Pages（子路径部署时使用 `vite build --base=./`）。

## 源码组织与复用方式

每个条目在 Studio 的 **Spec** / **Notes** 页顶部均标注了精确的仓库文件路径及公开导出状态：

- **公开源码入口（[src/index.ts](src/index.ts)）**：统一导出 `ThemeProvider`、`useTheme`、布局原语（`Page`、`Section`、`Stack`、`Grid`、`Surface`、`Heading`、`Text`、`KeyValue`）以及 83 个独立组件模块与完整 TypeScript 类型。
- **Studio 组合模块与场景参考**：Studio 专属展示模块（见 [scripts/checks/context.mjs](scripts/checks/context.mjs) 中的 `INTERNAL_COMPONENT_MODULES`）及整屏/区块代码位于 `src/components/`、`src/screens/`、`src/blocks/`、`src/illustrations/` 与 `src/motion/`，可按需复制到业务工程中裁剪适配。
- **样式变量与排版边界**：所有组件基于 [src/styles/tokens.css](src/styles/tokens.css)（`:root` 深色与 `[data-theme="light"]` 浅色）及 [src/index.css](src/index.css) 中的共享表面类配合 Tailwind CSS v4 构建。公开组件的自定义 Props 不暴露 `className` 与 `style`（由 [tests/api-surface.test.ts](tests/api-surface.test.ts) 强制约束），外部间距与容器布局通过 `Stack`、`Grid`、`Surface`、`Section`、`Page` 组合控制。

## 设计契约与自动化验证

设计变量、无障碍对比度、动效降级与文案规范均通过自动化脚本强制执行：

| 命令 | 验证内容 |
| --- | --- |
| `pnpm run check` | TypeScript 类型检查（`tsc -b`）、静态契约检查（[scripts/check-contract.mjs](scripts/check-contract.mjs)：表面明度阶梯、88 组 WCAG AA 对比度、按压/焦点环/减少动态样式、字号与颜色字面量卫生、注册表与导出完整性、去营销话术文案检查）以及 Vitest 单元测试。 |
| `pnpm run verify:visual` | 真实 Chrome 桌面（`1440×900`）与移动（`375×812`）双视口、深浅双主题全路由巡检：零横向溢出、零控制台/网络错误、六态 DOM 签名区分度、全局快捷键与减少动态时长（`<= 0.02s`）。 |
| `pnpm run verify:interactions` | 真实 Chrome 交互回归验证（字形下缘裁切、滑块跟手与网点遮罩、音频拖拽定位、分栏触控与预览联动、目录重排与焦点恢复等）。 |
| `pnpm run verify:hit-targets` | 移动端触控目标尺寸检查（满足 WCAG 2.5.8 `>= 24×24` CSS 像素下限）。 |
| `pnpm run verify:performance` | 生产构建单 Chunk 体积上限（`< 500 KB`）与按需懒加载缓存复用检查。 |
| `pnpm run verify` | 依次完整执行 `check`、`build`、`verify:visual`、`verify:interactions`、`verify:hit-targets` 与 `verify:performance`。 |

如需使用本机 Chrome 重新渲染生成 `src/assets/` 下的静态 WebP 素材，可运行：

```bash
node scripts/artwork/render.mjs
```

## 相关文档

- [设计规范](docs/design.md) — 全目录视觉与交互的权威规范，覆盖插画、动效、媒体预览、图像控件和视觉效果。
- [设计与评审笔记](docs/design-review.md) — 第 1–6 轮历史评审记录、前后对照图片/录像及当时的检查清单。
- [工厂文档](docs/factory/BOARD.md) — 设计取舍、PR 通过条件、实证对比规则与任务看板。
- [贡献指南（英文）](CONTRIBUTING.md) — 本地开发工作流、契约细则与 PR 验证要求。
- [AGENTS.md](AGENTS.md) — 代码智能体协作约定。

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。`src/styles/fonts/` 内置的 `Inter` 与 `JetBrains Mono` 字体遵循各自附带的 SIL Open Font License 1.1 协议。
