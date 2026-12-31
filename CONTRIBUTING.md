# Contributing to eazy-ui

Thank you for contributing to `eazy-ui`. Every visual, interaction, and API decision in this repository is backed by executable checks so the Studio remains coherent across themes, input devices, and motion settings.

## Local Setup

1. Install **Node.js >= 22**, **pnpm 12.9.1**, and **Google Chrome** (or set `CHROME_PATH` to a local Chrome/Chromium binary).
2. Install dependencies and start the Studio:

```bash
pnpm install
pnpm run dev
```

## Design Specification

Visual and interaction decisions follow [docs/design.md](docs/design.md). Historical review notes remain in [docs/design-review.md](docs/design-review.md). Token values live in `src/styles/tokens.css`; executable checks live in `pnpm run check`.

## Enforced Repository Contracts

Before opening a pull request, make sure your changes satisfy the contracts enforced by `node scripts/check-contract.mjs` and the unit test suite:

1. **Design tokens (`src/styles/tokens.css`)**
   - Do not use arbitrary pixel font sizes (`text-[13px]` or inline `fontSize`) in TypeScript/TSX. Always reference the type ramp (`--t-display`, `--t-title`, `--t-subtitle`, `--t-body`, `--t-small`, `--t-meta`, `--t-micro`).
   - Do not introduce raw color literals (`#hex`, `rgb()`, `hsl()`) in components. Consume semantic tokens from `src/styles/tokens.css`. Decorative SVG/canvas illustration modules are the sole allowlisted exception and must carry the explicit header marker checked by `scripts/checks/hygiene.mjs`.
   - Maintain theme symmetry and WCAG 4.5:1 text / 3:1 focus contrast floors across both `:root` (dark) and `[data-theme="light"]` (light).
   - Keep surface utilities from owning layout (`:where()` defaults), guard `:hover` paint on selected/current/error controls, and consume `--opacity-disabled`, `--dur-*`, `--ease-*`, 1.5px `--focus-ring`, and `--r-*` radii (`scripts/checks/cascade.mjs`).

2. **Interaction, accessibility, and reduced motion**
   - Interactive controls must remain operable via pointer, touch (`>= 24×24` CSS px hit targets on mobile), and keyboard (including IME composition guards where text is entered).
   - Components must read motion preferences via `useStudioReducedMotion()` and respect both OS `@media (prefers-reduced-motion: reduce)` and the Studio motion toggle (`[data-reduced-motion="true"]`).
   - Registered primitives must wire Studio six-state inspection through `useForcedState()` (`default`, `hover`, `focus-visible`, `active`, `disabled`, `loading`) without exposing `forcedState` on public props.

3. **Public API surface & copy**
   - Every type referenced by an exported symbol in `src/index.ts` must also be exported (`tests/api-surface.test.ts`).
   - Public component props stay within the API surface budget and do not expose `className` or `style`.
   - User-visible copy, summaries, and spec notes must state facts without exclamation marks, marketing superlatives, placeholder strings (`TODO`, `TBD`, `Lorem ipsum`), or fabricated metrics (`scripts/checks/copy.mjs`).
   - Keep source identifiers, comments, UI copy, and commit messages in English.

## Adding or Updating a Catalog Primitive

When adding a new primitive to the Studio catalog:

1. Create the module in `src/components/<PascalName>.tsx`.
2. Register its `PrimitiveId` in `src/types/studio.ts`, metadata seed in `src/data/primitives.ts` (or `src/data/registry/new-primitives.ts`), and prop specification in `src/data/primitives.ts` (or `src/data/specs/`).
3. Wire its Stage specimen in `src/studio/stages/` and, if it is a public reusable module, export it from `src/index.ts` (or list Studio-only modules in `INTERNAL_COMPONENT_MODULES` and `STUDIO_ONLY_PRIMITIVES`).
4. Add unit tests covering keyboard, ARIA, and six-state behavior under `tests/`.

## Pre-Submission Verification

Run fast contract and unit checks during development:

```bash
pnpm run check
```

Before submitting a pull request, run the full real-Chrome verification suite (`1440×900` desktop and `375×812` mobile):

```bash
pnpm run verify
```

In your pull request description, clearly distinguish between checks and environments you actually ran (e.g., Chrome desktop/mobile via `pnpm run verify`) and environments not tested (e.g., physical mobile hardware, native Safari, or screen readers). Mark untested environments as `NOT CHECKED`. Independent verification follows `.cursor/skills/verify-eazy-ui/SKILL.md`.
