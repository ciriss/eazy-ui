# eazy-ui 设计规范

本文是 `ciriss/eazy-ui` 的权威设计规范。视觉与交互判断以本文、[`src/styles/tokens.css`](../src/styles/tokens.css) 和 `pnpm run check` 的强制契约为准。历史评审过程见 [`docs/design-review.md`](design-review.md)。工厂取舍规则见 [`docs/factory/design-principles.md`](factory/design-principles.md)。

说明用中文。代码、标识符、提交信息用英文。可见文案遵守 [`scripts/checks/copy.mjs`](../scripts/checks/copy.mjs)：陈述事实，不用感叹号、营销最高级或虚构指标。

本规范覆盖 Studio 目录里全部可见条目。后续代码切片按本文改表面；在对应检查落地之前，未达标表面仍按本文判定为偏离。

## 1. 范围与核心视觉不变量

### 1.1 目录范围

完整目录以 [`src/studio/catalog.ts`](../src/studio/catalog.ts) 的可见分组和 [`src/data/library.ts`](../src/data/library.ts) 的分区注册为准。审计与改动必须覆盖下列全部条目，不得只抽查表单或图表。

**Components**（目录分组，共 102 项）

| 分组 | 条目 |
| --- | --- |
| Chat & review | `PromptBox`, `ChatStream`, `AIAnswer`, `MessageActions`, `EditReview`, `ModelDuel`, `PromptLibrary`, `ModelPicker`, `SourceMap`, `SuggestionRow`, `CitationChip`, `AttachmentTray` |
| Agents & runs | `AgentPlan`, `ApprovalCard`, `DecisionCard`, `AgentTree`, `TraceWaterfall`, `BranchMap`, `RunControls`, `ThinkingTrace`, `ToolCallCard`, `MemoryNote`, `VoiceMeter` |
| Charts & tables | `TrendChart`, `UsageMeter`, `StatCard`, `ContextWindow`, `DataTable`, `Heatmap`, `Sparkline`, `TokenMeter` |
| Form inputs | `TextField`, `PasswordField`, `PinInput`, `SelectField`, `Combobox`, `MultiSelect`, `NumberInput`, `TagInput`, `SwitchField`, `FileDropzone`, `SketchPad`, `SelectionControls`, `SearchField`, `TextArea` |
| Buttons & controls | `TactileButton`, `CopyButton`, `Dialog`, `PrecisionSlider`, `Rating`, `Tooltip`, `SegmentedControl`, `ActionPopover`, `AspectRatioPicker`, `StageCapsule`, `Pagination`, `Stepper`, `DatePicker` |
| Panels & lists | `TraceSidebar`, `FileTree`, `CommandPalette`, `RevisionStack`, `CodeBlock`, `Accordion`, `SplitPane`, `Breadcrumbs`, `Drawer`, `SelectList` |
| Status & feedback | `Avatar`, `Badge`, `NotificationStack`, `Skeleton`, `Spinner`, `ThinkingLoader`, `InlineAlert`, `UndoToast`, `Progress`, `ExportSheet`, `RecoveryState`, `RenderPipelineBar`, `EmptyState` |
| Color & palettes | `ImagePalette`, `GradientEditor`, `ColorPicker`, `TasteDnaCard`, `Tabs`, `BlendPad` |
| Audio & time | `AudioTrackChip`, `RangeSlider`, `BeatGrid`, `TimeRange`, `FlipClock`, `DateRangePicker` |
| Media previews | `SquircleReelCard`, `FilmstripScrubber`, `ContactSheet`, `BeforeAfterCurtain` |
| Image controls | `ImageCropper`, `FocalPoint` |
| Visual effects | `ParticleText`, `AsciiOrb`, `AsciiImage` |

**Screens**：`Agent Run`，`Approval Inbox`，`Usage Dashboard`。

**Blocks**：`KPI Board`，`Mission Timeline`，`Agent Overview`。

**Illustrations**：`Agent Team`，`Integration Flow`，`Layer Stack`，`Inspect Composer`，`Voice Capture`，`Model Wheel`。

**Motion**：`Grid Background`，`Tilt Card`，`Blur Crossfade`，`Number Ticker`，`Text Reveal`，`Shimmer Loader`。

侧栏功能分类（`INPUT & REASONING` 等）只用于导航。视觉对照以目录分组为准，尤其是 Media previews、Image controls、Visual effects，以及 Illustrations 与 Motion 两个分区。

### 1.2 内容与 Studio 作品的边界

用户上传、调用方传入的图像、视频和文件保留自身色彩。控件只负责外框、裁切、焦点和读数。

Studio 示例图、容器、媒体框、视觉效果和插画必须遵守本文。它们使用主题表面、1px 描边和受控重点色。示例作品不得沿用“媒体、取色工具和插画保留自身色彩”的旧豁免。

取色工具（`ColorPicker`、`GradientEditor`、`ImagePalette`、`BlendPad`）的色样平面可以显示被编辑的颜色。工具外壳、手柄、读数和焦点仍走主题 token。

### 1.3 核心美学

深色是冷石墨，浅色是冷白。表面按明度分层，不靠大面积染色。

| 角色 | Token |
| --- | --- |
| 外壳到悬停 | `--bg-shell`，`--bg-stage`，`--bg-panel`，`--bg-surface`，`--bg-raised`，`--bg-sunken`，`--bg-hover` |
| 细线 | `--line`，`--line-soft`，`--line-strong`，宽度 1px |
| 文字 | `--ink-1` 至 `--ink-4`；等宽读数用 `--font-mono` 与 tabular numerals |
| 正文字体 | `--font-sans`（Inter） |
| 圆角 | 小控件 `--r-xs` / `--r-sm`，面板 `--r-md` / `--r-lg` |
| 动效 | `--dur-fast`，`--dur-base`，`--dur-slow`；`--ease-spring`，`--ease-out`，`--ease-in-out` |
| 禁用 | `--opacity-disabled: 0.45` |
| 按压 | `.tactile-press` 在 active 时 `scale(0.972)` |
| 焦点 | 1.5px `--focus-ring` |

几何是细机加工方角：小圆角、直角端点、方形手柄与方形选中标记。颗粒是细方点或细网点，密度统一。表面可有很轻的颗粒，不叠加扫光或霓虹。

层级先靠明度、留白和字重。边界仍难辨认时再加 1px `--line*`。阴影使用 `--shadow-1` 至 `--shadow-3`、`--shadow-thumb`、`--shadow-popover`，颜色来自 `--shadow-color`。

## 2. 色彩与重点色纪律

`#625bff` 只通过 `--accent`、`--accent-ink`、`--accent-tint` 使用。它标记当前/选中态和主操作。静态画面里重点色覆盖面积以约 10% 为上限。列表行、插画底板和装饰图形不用重点色铺满。

`--viz-1` 至 `--viz-5` 只用于真实数据可视化，并配合线型、读数或图例。插画、视觉效果、头像装饰和加载动画不借用 `--viz-*`。

`--success`、`--warning`、`--danger` 及其 ink/soft 变体只表示真实状态。

`--bg-media`、`--bg-media-raised`、`--ink-on-media`、`--accent-on-media`、`--media-scrim` 只用于媒体画布本身，以及画布上必须叠在画面里的控件。标题、工具栏、元数据和读数放在随主题变化的表面上。

下列颜色退出装饰用途，后续切片改为双主题插画 token 或中性 ink：

- [`src/artwork/optics.ts`](../src/artwork/optics.ts) 的固定钴蓝 `INK` 色板。插画改用随 `--bg-*` / `--ink-*` / `--line*` 变化的双主题 token。
- `--sky-blue`、`--sky-paper`、`--sky-type`、`--sky-violet`、`--sky-night`、`--sky-apricot`、`--sky-lilac`：限制在目录封面印刷和已登记豁免内，不进入组件、插画或视觉效果。
- `--media-ice`、`--media-rose`：限制或弃用。焦点改回 1.5px `--focus-ring`。图表若仍需区分系列，使用 `--viz-*` 与线型。

组件和插画不写 `#hex`、`rgb()`、`hsl()` 字面量。颜色走 token。

## 3. 插画

适用：`AgentTeam`，`IntegrationFlow`，`LayerStack`，`InspectComposer`，`VoiceCapture`，`ModelWheel`。

插画是技术图解。它说明结构、测量、连接和当前选择。画面密度接近工程图，接近操作界面。

### 3.1 描边与几何

- SVG 使用 `vector-effect="non-scaling-stroke"`。
- 主描边 1px，强调描边 1.5px。
- 默认 `stroke-linecap: butt`，`stroke-linejoin: miter` 或 square。
- 面板圆角对齐 `--r-sm` 或 `--r-md`。
- 连接线走正交折线或干脆的直线。
- 按钮、端点、选中标记用方形或小圆角方块。发送键、录音键和选择点与 `TactileButton` 同一套方键语言。

### 3.2 表面与动效

- 底板使用 `--bg-panel` 或 `--bg-sunken`，分隔用 1px `--line`。
- 深色与浅色使用同一套结构，只替换主题 token。
- 阴影使用 token 阴影或 1px 线，不用营销向的大范围 `drop-shadow`。
- 入场可以短动一次。循环旋转、脉冲或扫光只在表达真实进行中状态时保留。
- 减少动态效果时停在可读静帧。

当前 `INK` 钴蓝渐变、圆形发送键、`--viz-*` 角色色和 `.diagram .paper` 的 `drop-shadow(0 10px 12px … 20%)` 属于待收回的偏离，不构成本规范的例外。

## 4. 视觉效果

适用：`ParticleText`，`AsciiOrb`，`AsciiImage`。

- 默认表面是随主题变化的 `--bg-panel` 或 `--bg-sunken`，颗粒用中性 `--ink-*`。整幅画面最多一处重点色。
- 浅色主题下，纯黑底板只用于真正的媒体画布。字符画和粒子场若不是在展示传入图像或视频，就走主题表面。
- 颗粒形状统一为细方粒。同一目录组内不混用圆点与方粒作为装饰差异。
- 不使用霓虹外发光、彩虹渐变，也不借用 `--viz-*`。
- 入场结束后停住，除非正在表达真实的实时状态（例如语音电平）。
- 静止、触屏和减少动态效果下，字形、球面轮廓和图像结构仍须可辨、可选、可复制。

`AsciiImage` 在展示调用方图像时，画布可以保留媒体对比；外壳、密度切换和焦点仍走主题表面与 1.5px `--focus-ring`。

## 5. 媒体预览共享外框

适用：`SquircleReelCard`，`FilmstripScrubber`，`ContactSheet`，`BeforeAfterCurtain`。

四者共用同一套外框：

- 外半径 `--r-lg`，内半径 `--r-md`，内边距 `p-1`（或同一套统一内缩）。
- 外框 1px 发丝线，颜色 `--line` 或 `--rim-full`。
- 不再并存 `26/20`（`--r-xl` / `--r-lg`）与 `20/14`（`--r-lg` / `--r-md`）两套配对。

`--bg-media` 只铺在媒体画布上。标题、章节、时间码、安全区说明和工具条放在 `--bg-panel` 等主题表面上。

徽标与标签统一半径（`--r-xs`）、内边距、对比度和 token 阴影。画面上的说明使用 `--media-scrim` 与 `--ink-on-media`，对比度足够即可。自定义 `70%` / `82%` 阴影和厚重毛玻璃叠层退出这四个组件。

Studio 示例媒体使用中性、同一套题材，浅色主题下外框和元数据仍清楚。用户传入的媒体按原内容显示。

## 6. 图像控件

适用：`ImageCropper`，`FocalPoint`。

二者与媒体预览共用面板外壳和底部读数/控制条。控件本身带框，不作为无外框的裸平面出现。

- 参考线 1px。
- 手柄为 16px 机加工方块，与 `ColorPicker` / `BlendPad` 的 `.plane-pin` 同一套方键。`FocalPoint` 使用方形定位件。历史评审里的圆形镜片例外作废。
- 媒体焦点环为 1.5px `--focus-ring`。裁切框和焦点平面不再使用 `--media-ice` 的 2px 描边。
- 加载、空数据和可恢复错误使用同一套状态。错误态给出说明和 `Retry`。
- 禁用透明度使用 `--opacity-disabled`。

## 7. 全目录视觉验收、集中豁免与门禁映射

### 7.1 全目录视觉 QA

每次完整风格审计都要遍历 [`src/studio/catalog.ts`](../src/studio/catalog.ts) 与 [`src/data/library.ts`](../src/data/library.ts) 的完整注册表。组合为 Light / Dark × Desktop `1440×900` / Mobile `375×812`。每个受检条目与已认可的基准组件并排对照，基准优先用 `TrendChart`、`TactileButton`、`ApprovalCard`。

审计必须包含 Media previews、Image controls、Visual effects、Illustrations 和 Motion。只扫 token 或只跑静态契约，不能代替看图。Illustrations 与 Motion 不得从完整风格审计中排除。

看图时核对：表面层级、1px 线、重点色面积、外框半径配对、焦点环、禁用透明度、静止帧可读性。

### 7.2 集中豁免登记

按文件自行声明的豁免改为集中登记。每一条包含：文件、用途、允许值、理由、验证方式。

当前仍分散在检查脚本里、后续应收拢的例子：

| 位置 | 现状 |
| --- | --- |
| [`scripts/checks/hygiene.mjs`](../scripts/checks/hygiene.mjs) | 文件头 `token-lint-allow` 标记 |
| [`scripts/checks/cascade.mjs`](../scripts/checks/cascade.mjs) | `FOCUS_MEDIA_ALLOWLIST`、`ROUND_ALLOWLIST`、`DISABLED_OPACITY_ALLOWLIST` |
| [`scripts/verify-visual.mjs`](../scripts/verify-visual.mjs) | `command-palette` 六态签名豁免 |

`FocalPoint` 圆形镜片、`--media-ice` 2px 焦点和插画 `INK` 色板不进入豁免表。它们按本文收回。

新增豁免先写入集中登记，再改检查脚本。扩大豁免不能用来让检查变绿。

### 7.3 强制路线

检查继续扩展现有脚本，不另建平行框架。

| 脚本 | 现状 | 下一步 |
| --- | --- | --- |
| [`scripts/check-contract.mjs`](../scripts/check-contract.mjs) | 串联 A–G 段契约 | 接入集中豁免登记；在 artwork 检查就绪后纳入同一入口 |
| [`scripts/checks/hygiene.mjs`](../scripts/checks/hygiene.mjs) | 禁止任意字号、非豁免颜色字面量和过大字面圆角 | 取消插画文件头自豁免；`INK` 字面量改为失败，除非登记在集中表 |
| [`scripts/checks/cascade.mjs`](../scripts/checks/cascade.mjs) | G1–G7：表面布局、悬停守卫、禁用透明度、按压缩放、动效 token、1.5px 焦点、圆角 | 删除 `FocalPoint` 圆形与 `--media-ice` 焦点豁免；媒体焦点统一 1.5px `--focus-ring` |
| `scripts/checks/artwork.mjs`（待新增） | 尚无 | 检查插画描边、`non-scaling-stroke`、线帽、`--viz-*` 误用、`INK` / `--sky-*` 残留、视觉效果表面与颗粒形状 |
| [`scripts/verify-visual.mjs`](../scripts/verify-visual.mjs) | Stage 几何检查目前只对 `components`、`screens`、`blocks` 运行；Illustrations 与 Motion 被跳过 | 去掉该跳过。完整目录在深浅主题和双视口下做几何与风格对照，并与基准组件并排 |

在上述检查落地前，人工全目录 QA 仍按第 7.1 节执行。代码切片不得以“检查尚未覆盖”为由保留本文已禁止的表面。
