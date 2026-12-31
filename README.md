# eazy-ui

English · [简体中文](README.zh-CN.md) · [Live Studio](https://ui.eazyreel.ai) · [llms.txt](https://ui.eazyreel.ai/llms.txt)

An open-source React component studio and reference library for AI products, featuring dual-theme design tokens (`dark` graphite and `light` cool paper), six-state interactive specimen stages, and executable quality contracts verified in real Chrome.

![eazy-ui Component Studio catalog](docs/media/studio-geometry.png)

## Overview

`eazy-ui` ships as a self-contained interactive Studio web app alongside reusable React 19 + TypeScript source modules:

- **102 Components** across 11 functional categories — covering human-in-the-loop agent workflows (`ApprovalCard`, `AgentPlan`, `ToolCallCard`, `TraceWaterfall`, `ContextWindow`, `AiAnswer`, `ModelDuel`, `EditReview`, `BranchMap`, `MemoryNote`), data visualization (`TrendChart`, `StatCard`, `UsageMeter`, `DataTable`, `Heatmap`, `Sparkline`, `TokenMeter`), general application controls (`Combobox`, `MultiSelect`, `DateRangePicker`, `DatePicker`, `TimeRange`, `Dialog`, `Drawer`, `SplitPane`, `FileTree`, `CodeBlock`, `ImageCropper`, `SearchField`, `TextArea`, `SelectList`), and procedural canvas/particle studies (`AsciiOrb`, `AsciiImage`, `ParticleText`, `FlipClock`, `VoiceMeter`).
- **3 Full Screens** (`Agent Run`, `Approval Inbox`, `Usage Dashboard`) and **3 Composable Blocks** (`KPI Board`, `Agent Overview`, `Mission Timeline`).
- **6 Vector Illustrations** and **6 Motion Plates** built on the same token palette and reduced-motion rules.
- **Six-State Stage & Spec Inspector**: every component can be operated live or inspected across `Default`, `Hover`, `Focus`, `Active`, `Disabled`, and `Loading` states in both themes, with keyboard shortcuts, prop definitions, and exact source file paths.

| Dark theme (`TrendChart`) | Light theme (`TrendChart`) |
| --- | --- |
| ![Dark theme TrendChart](docs/media/trend-dark.png) | ![Light theme TrendChart](docs/media/trend-light.png) |

## Quick Start

### Prerequisites

- **Node.js** `>= 22`
- **pnpm** `12.9.1` (declared in `packageManager`)
- **Google Chrome** or **Chromium** (required only when running the `verify:*` browser suites or regenerating WebP artwork)

### Run the Studio Locally

```bash
pnpm install
pnpm run dev
```

Open the local URL printed by Vite to browse the catalog:

- Use **Jump to** or the search input (`⌘K` / `Ctrl+K` opens the command palette) to filter by component name, section, or category.
- Open any card to try it live in **Stage**, switch forced interaction states from the toolbar, toggle light/dark themes or reduced motion, and inspect **Spec** / **Notes** for props and keyboard bindings.

### Deploy as an Online Preview Studio

`eazy-ui` builds into a static single-page application in `dist/` with hash-based deep links (`#section=components&item=approval-card&view=stage`), requiring no backend service:

```bash
pnpm run build
pnpm run preview
```

The repository includes [cloudflare.config.ts](cloudflare.config.ts) preconfigured for **Cloudflare Workers Static Assets** (`single-page-application` routing with logs and traces enabled). The Worker serves [https://ui.eazyreel.ai](https://ui.eazyreel.ai). The production `workers.dev` route is disabled. To deploy with the `cf` CLI:

```bash
pnpm exec cf auth login   # or set CLOUDFLARE_API_TOKEN in CI
pnpm run deploy
```

You can also deploy the generated `dist/` directory to any other static host (Vercel, Netlify, or GitHub Pages with `vite build --base=./`).

## Reusing Components in Your Project

`eazy-ui` is distributed as an open-source reference repository rather than a pre-compiled npm package. Every item's **Spec** / **Notes** view displays its exact file path and whether it is part of the public barrel export:

- **Public barrel (`src/index.ts`)**: re-exports `ThemeProvider`, `useTheme`, layout primitives (`Page`, `Section`, `Stack`, `Grid`, `Surface`, `Heading`, `Text`, `KeyValue`), and 83 standalone component modules with complete TypeScript prop types.
- **Studio compositions & plates**: composite Studio modules (listed in `INTERNAL_COMPONENT_MODULES` in `scripts/checks/context.mjs`) and full screens/blocks live in `src/components/`, `src/screens/`, `src/blocks/`, `src/illustrations/`, and `src/motion/` as copy-and-adapt reference implementations.
- **Styling & layout boundary**: components consume CSS custom properties from [src/styles/tokens.css](src/styles/tokens.css) (`:root` dark theme and `[data-theme="light"]` light theme) and shared surface utilities in [src/index.css](src/index.css) with Tailwind CSS v4. Public component props intentionally omit `className` and `style` (enforced by [tests/api-surface.test.ts](tests/api-surface.test.ts)) so visual hierarchy and spacing are composed externally via layout primitives (`Stack`, `Grid`, `Surface`, `Section`, `Page`).

## Enforced Design & Verification Contracts

Visual, interaction, accessibility, and copy rules are enforced automatically rather than left as prose guidelines:

| Command | What it verifies |
| --- | --- |
| `pnpm run check` | TypeScript build (`tsc -b`), static contract check ([scripts/check-contract.mjs](scripts/check-contract.mjs): token ladders, 88 WCAG AA contrast pairs, press/focus/reduced-motion CSS, typography & color-literal hygiene, registry/spec/export wiring, factual copy lint), and Vitest unit tests. |
| `pnpm run verify:visual` | Real Chrome at desktop (`1440×900`) and mobile (`375×812`) across light and dark themes: zero horizontal overflow, zero console/network errors, distinct six-state DOM signatures, keyboard navigation, and reduced-motion timing (`<= 0.02s`). |
| `pnpm run verify:interactions` | End-to-end pointer, keyboard, drag tracking, grain masks, audio seeking, split-pane resizing, and catalog reflow probes in real Chrome. |
| `pnpm run verify:hit-targets` | Mobile touch-target audit enforcing WCAG 2.5.8 (`>= 24×24` CSS px) across interactive controls. |
| `pnpm run verify:performance` | Production chunk size budget (`< 500 KB` per JS chunk) and route-scoped lazy loading without redundant refetches. |
| `pnpm run verify` | Runs `check`, `build`, `verify:visual`, `verify:interactions`, `verify:hit-targets`, and `verify:performance` end to end. |

To regenerate procedural WebP illustrations in `src/assets/` with local Chrome:

```bash
node scripts/artwork/render.mjs
```

## Documentation

- [Design Specification (中文)](docs/design.md) — authoritative visual and interaction rules for the full Studio catalog, including illustrations, motion, media, and visual effects.
- [Design & Review Notes (中文)](docs/design-review.md) — historical Rounds 1–6 review log, before/after comparisons, and earlier checklists.
- [Factory docs](docs/factory/BOARD.md) — design trade-offs, PR pass conditions, evidence rules, and the task board.
- [Contributing Guide](CONTRIBUTING.md) — local workflow, contract rules, and verification requirements for pull requests.
- [AGENTS.md](AGENTS.md) — repository rules for coding agents.

## License

Released under the [MIT License](LICENSE). Bundled fonts (`Inter` and `JetBrains Mono` under `src/styles/fonts/`) are licensed under the SIL Open Font License 1.1.
