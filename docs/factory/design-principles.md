# eazy-ui 设计取舍规则

基线：[ciriss/eazy-ui](https://github.com/ciriss/eazy-ui) `main@1e70758b`。说明用中文，代码和提交信息用英文。`package.json` 脚本可用 `pnpm run` 或 `npm run` 调用，二者等价；CI 与 `CONTRIBUTING.md` 使用 `pnpm run`。

1. **视觉一致性优先于单个组件的定制。** 颜色、字号、圆角和动效使用 `src/styles/tokens.css`，同时满足深色 graphite 和浅色 cool paper。外部布局用 `Stack`、`Grid`、`Surface`、`Section`、`Page`；不给公共组件增加 `className` 或 `style`。多个组件确实需要新样式时，先改共享 token 或布局原语。
2. **公共 API 优先保持小而明确。** 新增组件前先检查 `src/index.ts` 和 Studio 目录能否复用或组合。公共组件不引入分类注册数据和 Studio 演示数据；`PromptBox`、`CommandPalette` 这类仅供 Studio 使用的组件保留内部身份。`forcedState` 只通过 `src/context/ForcedStateContext.tsx` 提供，不放进公共 props。
3. **决策和操作的确定性优先于展示效果。** `ApprovalCard` 在用户决定前展示对象和风险，提交中阻止重复提交。`RevisionStack` 区分预览与恢复。删掉无结果的入口，但保留授权范围、费用、不可逆后果和错误恢复信息。预览、确认、取消和撤销的状态要能区分。
4. **可访问性优先于动画和紧凑布局。** 指针、触摸和键盘必须能完成同一操作；移动端点击区域至少 24×24 CSS px，文本输入处理中文 IME。动效使用 `useStudioReducedMotion()`，同时响应系统偏好和 Studio 开关。优先减少附加动效，不降低文字对比度（4.5:1）和焦点对比度（3:1）。
5. **能自动检查的规则，不加成长篇说明。** 新增检查优先扩展 `scripts/check-contract.mjs`、Vitest 和现有 `playwright-core` 验证脚本，避免另建一套并行框架。同类错误出现两次，就补类型或检查，并用旧错误证明新检查会失败。eazy-ui 保持为无后端的静态 Studio；新增运行时依赖需要用户确认。
