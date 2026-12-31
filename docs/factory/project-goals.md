# eazy-ui 项目目标

目标：维护 [eazy-ui](https://github.com/ciriss/eazy-ui) 这个用于 AI 产品的 React 组件库和静态 Studio（线上地址 https://ui.eazyreel.ai），让编码代理提交的每个改动都能被独立验收。

## 每个 PR 的通过条件

- 当前 PR head 对应的 `pnpm run check` 和 `pnpm run verify` 退出码均为 0，GitHub 上 `verify` 工作流成功。
- 深色和浅色主题、桌面 1440×900、移动 375×812 下，受影响页面横向溢出为 0，控制台错误和意外请求失败为 0。
- 移动端触控目标宽高均 ≥ 24 CSS px。开启减少动态效果后，现有动画和过渡检查要求时长 ≤ 0.02s。
- 每个生产 JS chunk 符合 `scripts/verify-performance.mjs` 的 500 KiB 预算，按需加载检查继续通过。
- 修复缺陷时，新增或扩展的测试在修复前失败、修复后通过。不通过放宽断言、扩大豁免或跳过测试来让检查变绿。
- 独立验收角色（`Benny · 独立验收`）复核生产构建上的截图，交互改动另附录屏。PR 写明已测和未测环境（原生 Safari、实体手机、屏幕阅读器单独说明）。
- 所有 PR 都要等用户本人确认后才能合并。部署到 Cloudflare 不属于合并授权范围，需单独确认。

默认 `pnpm run verify` 覆盖真实 Chrome 桌面与移动视口，不包含 `pnpm run verify:safari`。未跑的环境必须在 PR 中标为 `NOT CHECKED`。

## 不能破坏的流程

| 流程 | 入口 | 通过标准 |
| --- | --- | --- |
| 浏览和搜索目录 | `#view=library` | `Search the library` 能按组件名筛选；清空后恢复目录；分类跳转正常，返回目录时恢复位置和焦点。 |
| 深链接和历史记录 | `#section=components&item=approval-card&view=stage` | 刷新后停在同一页面；旧链接 `#component=text-field&view=stage` 转为规范链接；无效链接回到目录；分享链接成功时复制当前 URL，失败时提示重试。 |
| 键盘导航 | `src/App.tsx` | ⌘K / Ctrl+K 打开命令面板，Esc 关闭并归还焦点；`[`、`]` 切换条目，`\` 切换到 Compose。文本输入框内不误触全局快捷键。 |
| 组件预览和说明 | `view=stage`、`view=spec`、`view=composed` | 注册组件可在 Live 下操作；六种状态可检查；Spec 显示正确的 props、键盘操作和源文件路径；Compose 可用。代码复制保留原始换行和缩进。 |
| 主题和减少动态效果 | 顶部主题按钮、`Simulate prefers-reduced-motion` | 深浅主题都能切换；用户选择的主题在刷新后保留（localStorage `eazy-ui.theme`）；系统和 Studio 两种减少动态效果路径都生效。 |
| Agent Run | `#section=screens&item=agent-run&view=stage` | 选择计划步骤能查看对应 trace；批准或拒绝请求后，计划、trace 和运行控制同步更新。 |
| Approval Inbox | `#section=screens&item=approval-inbox&view=stage` | 可筛选待处理和高风险请求；做出决定后计数更新并打开下一条待处理请求；All 中仍能查看已处理请求。 |
| Usage Dashboard | `#section=screens&item=usage-dashboard&view=stage` | 顶部时间范围同步更新指标卡、趋势图、用量、模型表格和预算预测。KPI Board 的三个指标卡和趋势图同样使用一个时间范围。 |
| 图片、插图和动效 | `src/blocks/`、`src/illustrations/`、`src/motion/` | `ImageCropper` 导出的 PNG 与选区一致；音频拖动后实际播放位置一致；画布离开视口后停止绘制。 |
| 公共导出和静态构建 | `src/index.ts`、`pnpm run build` | 公共导出及其类型完整，Studio 注册数据不进入公共导出；构建产物可直接作为静态站点运行，无需后端。 |

## 功能目标模板

```md
## 功能：<名称>

- 用户问题：<谁在做什么，现在遇到什么问题>
- 入口：<精确 hash 路由和组件文件>
- 范围内：<本次修改>
- 范围外：<明确不做的内容>
- 公共 API：<无变化 / 新增导出或 props，以及 API 预算变化>
- 验收条件：
  1. <给定初始状态，执行操作，得到可观察结果>
  2. <失败、取消、空数据或边界情况>
- 受影响的保留流程：<引用上表>
- 自动检查：<Vitest 文件、契约检查编号或浏览器验证脚本>
- 证据：<深浅主题、桌面和移动端截图；交互录屏；CI 链接>
- 未测环境：<...>
- 合并：<用户确认当前 head SHA>
```
