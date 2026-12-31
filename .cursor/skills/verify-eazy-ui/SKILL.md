---
name: verify-eazy-ui
description: Independently verify an eazy-ui production build with the repo's existing Chrome scripts. Use when acting as Benny · 独立验收, reviewing a PR, or collecting proof artifacts for docs/factory/project-goals.md.
---

# verify-eazy-ui

独立验收角色：**Benny · 独立验收**。本技能只驱动仓库已有脚本和生产构建，不另装浏览器驱动，不修改测试、契约或预算。说明用中文；命令、路径和提交信息用英文。

验收对象是当前 PR head 的生产构建 `dist/`，不是 Vite 开发服务器。通过条件以 [`docs/factory/project-goals.md`](../../../docs/factory/project-goals.md) 为准。视觉与交互以 [`docs/design.md`](../../../docs/design.md) 为准。对比方案时遵循 [`docs/factory/empirical-research.md`](../../../docs/factory/empirical-research.md)。

未实际跑过的环境一律写 `NOT CHECKED`，包括原生 Safari、实体手机和屏幕阅读器。不得把未运行的数字写进报告。

## 角色边界

- 开发代理可以跑 `pnpm run check` / `pnpm run verify` 自检，但不能代替本角色签字。
- 本角色复核当前 head SHA 的命令结果、截图、录屏和日志，然后把看板卡片移到 Needs you，等待用户确认。
- 所有 PR 合并都需要用户本人批准。部署到 Cloudflare 需要单独确认。
- 不放宽断言、不扩大豁免、不跳过测试来让检查变绿。

## Launch / Doctor

1. 记录 `git rev-parse HEAD`、`git status --short` 和工作区是否干净。
2. 确认 Node `>= 22`、`pnpm 12.9.1`，以及本机 Chrome/Chromium。必要时设置 `CHROME_PATH`。候选路径见 `scripts/verify/browser.mjs`。
3. 安装并构建生产包：

```bash
pnpm install --frozen-lockfile
pnpm run build
```

4. 用现有静态服务器辅助模块提供 `dist/`（`scripts/verify/static-server.mjs` 的 `createStaticServer` 使用随机空闲端口）。打开 `#view=library`，等到 `input[aria-label="Search the library"]` 和 `[data-library-card]` 出现，才算就绪。
5. 若 `dist/index.html` 缺失、Chrome 无法启动或目录页未就绪，停止验收并报告失败原因。

## Drive

开发中的快速检查：

```bash
pnpm run check
```

定向视觉检查（真实 Chrome，生产构建）：

```bash
node scripts/verify-visual.mjs --ids=approval-card,precision-slider --themes=dark,light --views=desktop,mobile
```

完整门禁（必须在定向检查之后仍跑一遍）：

```bash
pnpm run verify
```

`pnpm run verify` 依次执行 `check`、`build`、`verify:visual`、`verify:interactions`、`verify:hit-targets`、`verify:performance`。它不运行 `pnpm run verify:safari`。

通过用户可见控件操作。稳定选择器：

| 目标 | 选择器 |
| --- | --- |
| 目录搜索 | `input[aria-label="Search the library"]` |
| 目录卡片 | `[data-library-card]` |
| 组件 Stage | `[data-stage-component="<id>"]` |
| Spec 区块 | `[data-spec-section]` |
| 六态工具栏 | `[aria-label="Component interactive state preset"]` |
| 视图工具栏 | `[aria-label="Item view"]` |
| 减少动态效果 | `[aria-label="Simulate prefers-reduced-motion"]` |

复用 `scripts/verify/browser.mjs` 的 `launchChrome` 和 `scripts/verify/static-server.mjs` 的 `createStaticServer`。不要引入 `@playwright/test` 或第二套浏览器框架。

## 核心流程

对每个受影响流程，在生产构建上操作并记录可观察结果。未改动的流程仍要确认没有回归；完整回归以 `pnpm run verify` 为准。

1. **浏览和搜索目录** `#view=library`  
   在 `Search the library` 输入组件名，目录收窄；清空后恢复；分类跳转正常；返回目录时恢复位置和焦点。
2. **深链接和历史记录** `#section=components&item=approval-card&view=stage`  
   刷新后停在同一页；旧链接 `#component=text-field&view=stage` 转为规范链接；无效链接回到目录；分享成功复制当前 URL，失败时提示重试。
3. **键盘导航**  
   ⌘K / Ctrl+K 打开命令面板，Esc 关闭并归还焦点；`[` / `]` 切换条目；`\` 进入 Compose。文本输入框内不触发这些全局快捷键。
4. **组件预览和说明** `view=stage`、`view=spec`、`view=composed`  
   Live 可操作；六种状态可检查；Spec 显示 props、键盘操作和源文件路径；Compose 可用；代码复制保留换行和缩进。
5. **主题和减少动态效果**  
   顶部主题按钮可切换深浅主题；刷新后保留 `localStorage` 键 `eazy-ui.theme`；系统 `prefers-reduced-motion` 与 Studio 开关两条路径都生效。
6. **Agent Run** `#section=screens&item=agent-run&view=stage`  
   选择计划步骤能看到对应 trace；批准或拒绝后，计划、trace 和运行控制同步更新。
7. **Approval Inbox** `#section=screens&item=approval-inbox&view=stage`  
   可筛选待处理和高风险请求；决定后计数更新并打开下一条；All 中仍能查看已处理请求。
8. **Usage Dashboard** `#section=screens&item=usage-dashboard&view=stage`  
   顶部时间范围同步更新指标卡、趋势图、用量、模型表格和预算预测。KPI Board 的三个指标卡和趋势图使用同一时间范围。
9. **图片、插图和动效**  
   `ImageCropper` 导出 PNG 与选区一致；音频拖动后 `currentTime` 一致；画布离开视口后停止绘制。完整风格验收按 [`docs/design.md`](../../../docs/design.md) 遍历目录注册表，覆盖 Media previews、Image controls、Visual effects、Illustrations 和 Motion，并在深浅主题与桌面/移动视口下和基准组件并排对照。不得只做 token 扫描，也不得跳过插画或动效分区。
10. **公共导出和静态构建**  
    `src/index.ts` 的公共导出及类型完整；Studio 注册数据不进入公共导出；`dist/` 可作为无后端静态站点运行。

通过标准的完整表述见 `docs/factory/project-goals.md`。任一保留流程被破坏，验收失败。

## 证据

每次验收绑定当前 head SHA。截图、录屏和日志写入 `artifacts/acceptance/<sha>/`。

### 命令与报告

记录每条命令、退出码和关键输出。`pnpm run verify` 的机器可读报告：

- `artifacts/verify/summary.json`
- `artifacts/verify-interactions/summary.json`
- `artifacts/hit-targets/summary.json`
- `artifacts/verify-performance/summary.json`

GitHub Actions `verify` 工作流会在通过和失败时都上传 `artifacts/`。独立验收应同时查看 CI 产物和本地复跑结果。

### 截图

对每个主题和视口分别截图。`scripts/dev-shots.mjs` 启动时会删除 `--out=` 目录，基线与候选必须使用不同目录。默认只截 desktop，验收必须显式传入 mobile。

```bash
SHA=$(git rev-parse HEAD)
node scripts/dev-shots.mjs \
  --routes=library,stage:approval-card,item:screens/agent-run,item:screens/approval-inbox,item:screens/usage-dashboard \
  --themes=dark,light \
  --views=desktop,mobile \
  --out=artifacts/acceptance/${SHA}/shots
```

要求：

- 深色和浅色都要有图。
- 桌面 `1440×900` 和移动 `375×812` 都要有图。
- 等字体和入场动画结束后再截图；必要时提高 `--wait=`。
- 受影响页面横向溢出为 0。溢出的强制检查以 `verify:visual` 为准。
- 控制台错误、页面错误和意外请求失败为 0。`dev-shots.mjs` 在这些错误上返回非零。

`verify:visual` 会额外写入 `artifacts/verify/` 下的 Stage / Spec / Compose / reduced-motion 截图。浅色移动视口会被检查，但该脚本默认不保存浅色移动截图，因此关键路由仍要用上面的 `dev-shots.mjs` 命令补齐。

### 录屏

交互改动必须附录屏，覆盖实际指针、键盘或触摸操作过程，而不是只截最终帧。用同一套 `launchChrome` + `createStaticServer` 创建带 `recordVideo` 的上下文，把视频留在 `artifacts/acceptance/<sha>/video/`。纯文档或 CI 脚手架改动若没有交互变化，在报告中写明“无交互改动，未录屏”，不要伪造录屏。

### 零错误

每个主题和视口都要确认：

- 控制台错误 = 0
- 页面错误 = 0
- 意外请求失败 = 0（`favicon.ico` 除外）
- 横向溢出 = 0
- 移动端触控目标 ≥ 24×24 CSS px
- 减少动态效果开启后，动画和过渡时长 ≤ 0.02s
- 每个生产 JS chunk ≤ 500 KiB，按需加载检查通过

## 报告格式

把下面内容写入 PR 或验收评论，并附上产物路径或 CI 链接：

```md
## Independent verification · Benny · 独立验收

- Head SHA: <sha>
- Commands:
  - `pnpm run check` → exit <code>
  - `pnpm run verify` → exit <code>
  - `node scripts/dev-shots.mjs ...` → exit <code>
- Themes / viewports: dark+light, desktop 1440×900, mobile 375×812
- Console / page / network errors: <0 or details>
- Horizontal overflow: <0 or details>
- Screenshots: artifacts/acceptance/<sha>/shots/{dark,light}/{desktop,mobile}/
- Video: <path or "no interactive change">
- CI: <verify workflow URL>
- NOT CHECKED:
  - native Safari: NOT CHECKED
  - physical phones: NOT CHECKED
  - screen readers: NOT CHECKED
```

只把实际跑过的环境标为已测。`pnpm run verify:safari` 若未运行，原生 Safari 仍是 `NOT CHECKED`。Chrome 移动视口模拟不能代替实体手机。

## 清理

只关闭本次启动的浏览器、上下文和本地服务器。保留 `artifacts/` 证据，不要删除验收目录。不要改 `main` 分支保护，不要部署。
