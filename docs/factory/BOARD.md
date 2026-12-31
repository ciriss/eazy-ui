# eazy-ui 工厂看板

流转规则：主管 Bot 从 Planned 领取任务并交给开发；开发提交 PR 后进入 Proving，由独立验收角色复核；验收通过或需要用户决策时进入 Needs you。所有 PR 必须附实测或录屏证据，并经用户确认后才能合并，之后才移到 Merged。

F1 与 F3 由当前工厂脚手架 PR 实现，等待独立验收与用户确认。F2 只准备配置说明，不修改 GitHub 分支保护。

| Planned | Building | Proving | Needs you | Merged |
| --- | --- | --- | --- | --- |
| **F2 main 分支合并门禁**：准备 `main` 的保护配置，要求 PR、最新 head 上的 `verify` 成功以及用户确认。本次只准备配置；修改 GitHub 设置需用户确认。 | — | **F1 建立独立验收技能**：基于现有 Playwright 脚本创建 `.cursor/skills/verify-eazy-ui/`，覆盖目录搜索、深链接、主题与减少动态效果、Approval Inbox、Usage Dashboard。完成标准：独立验收角色完整运行一次，产出对应提交的截图、录屏和日志。 | — | — |
| **F4 导入边界检查**：从 `src/index.ts` 递归检查公共模块，禁止依赖 `src/studio/`、`src/screens/`、`src/blocks/` 及演示注册数据，报告完整导入路径。先建立基线，再加入 `scripts/check-contract.mjs`。 | — | **F3 CI 保存验收证据**：在 `.github/workflows/verify.yml` 上传 `artifacts/` 下的报告，并生成关键路由的深浅主题截图；失败时也上传。让独立验收角色能从 PR 直接查看。 | — | — |
| **F5 类型和脚本检查**：评估启用 `noUncheckedIndexedAccess` 和 `exactOptionalPropertyTypes`；为 `scripts/**/*.mjs` 加入 JSDoc 类型检查；禁止新增显式 `any`、`@ts-ignore` 和 `@ts-nocheck`。 | — | — | — | — |
| **F6 死代码与过时注释扫描**：扫描未使用的导出和文件，区分 `src/index.ts` 公共 API、Studio 注册入口和仍需保留的旧链接兼容代码。清理单独提 PR。 | — | — | — | — |

## 后续

- `pnpm run deploy` 目前只运行构建和 Cloudflare 部署。可提出改为先执行完整验证，但部署本身仍需用户单独确认。
- `verify.yml` 同时监听所有 push 和 pull_request，PR 分支会重复运行。可作为单独的 CI 优化项。
