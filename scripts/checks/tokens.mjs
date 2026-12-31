// Section A — design-token contract.
//
// The cool graphite and ice palettes share type, motion and contrast floors.

import {
  aggregate,
  contrastRatio,
  cssBlock,
  findAll,
  parseCubicBezier,
  parseOklchLightness,
} from './lib.mjs';

const TOKENS_CSS = 'src/styles/tokens.css';

/** Tokens declared once in `:root` because they do not change with the theme. */
const SHARED_TOKENS = [
  '--accent',
  '--ink-on-accent',
  '--font-sans',
  '--font-mono',
  '--t-display',
  '--t-title',
  '--t-subtitle',
  '--t-body',
  '--t-small',
  '--t-meta',
  '--t-micro',
  '--r-xs',
  '--r-sm',
  '--r-md',
  '--r-lg',
  '--r-xl',
  '--r-2xl',
  '--r-inset',
  '--ease-spring',
  '--ease-out',
  '--ease-in-out',
  '--dur-fast',
  '--dur-base',
  '--dur-slow',
  '--opacity-disabled',
  '--bg-media',
  '--bg-media-raised',
  '--ink-on-media',
  '--accent-on-media',
  '--media-ice',
  '--media-rose',
  '--media-scrim',
  '--sky-blue',
  '--sky-paper',
  '--sky-type',
  '--sky-violet',
  '--sky-night',
  '--sky-apricot',
  '--sky-lilac',
];

/** Tokens that must hold a dark value in `:root` and a light value in `[data-theme="light"]`. */
const THEMED_TOKENS = [
  '--bg-shell',
  '--bg-stage',
  '--bg-panel',
  '--bg-surface',
  '--bg-raised',
  '--bg-sunken',
  '--bg-hover',
  '--bg-track',
  '--bg-solid',
  '--bg-solid-hover',
  '--ink-on-solid',
  '--bg-inverse',
  '--ink-inverse',
  '--ink-1',
  '--ink-2',
  '--ink-3',
  '--ink-4',
  '--line',
  '--line-soft',
  '--line-strong',
  '--accent-ink',
  '--accent-tint',
  '--accent-glow',
  '--success',
  '--success-ink',
  '--success-soft',
  '--warning',
  '--warning-ink',
  '--warning-soft',
  '--danger',
  '--danger-ink',
  '--danger-soft',
  '--danger-surface',
  '--danger-surface-hover',
  '--danger-surface-ink',
  '--grid-line',
  '--axis-line',
  '--rim-top',
  '--rim-full',
  '--rim-sunken',
  '--shadow-1',
  '--shadow-2',
  '--shadow-3',
  '--shadow-thumb',
  '--shadow-popover',
  '--shadow-color',
  '--bevel-highlight',
  '--bevel-soft',
  '--bevel-strong',
  '--panel-sheen',
  '--frame-sheen',
  '--sheen',
  '--scrim',
  '--scrim-soft',
  '--focus-ink',
  '--focus-ring',
  '--focus-ring-soft',
  '--viz-1',
  '--viz-2',
  '--viz-3',
  '--viz-4',
  '--viz-5',
  '--selection',
  '--scroll-thumb',
  '--scroll-thumb-hover',
  '--grid-glow',
  '--library-glow',
  '--topbar-from',
  '--topbar-to',
  '--dock-fade-from',
];

/** Dark surface ladder, lowest (page frame) to highest (top layer). */
const DARK_SURFACE_LADDER = [
  ['--bg-shell', 14],
  ['--bg-sunken', 15.4],
  ['--bg-stage', 17.5],
  ['--bg-panel', 20.8],
  ['--bg-surface', 23.5],
  ['--bg-raised', 27.5],
];

/** Light surface ladder: the recessed field is the darkest step, then cool white. */
const LIGHT_SURFACE_LADDER = [
  ['--bg-sunken', 95],
  ['--bg-shell', 97],
  ['--bg-surface', 97.6],
  ['--bg-stage', 98.4],
  ['--bg-panel', 99.8],
  ['--bg-raised', 100],
];

const DARK_INK_LADDER = [
  ['--ink-1', 97],
  ['--ink-2', 88],
  ['--ink-3', 77.5],
  ['--ink-4', 67],
];

const LIGHT_INK_LADDER = [
  ['--ink-1', 22.5],
  ['--ink-2', 31],
  ['--ink-3', 40],
  ['--ink-4', 50],
];

const DARK_SIGNALS = [
  ['--accent-ink', 'oklch(78% 0.125 282)'],
  ['--accent-tint', 'oklch(67% 0.22 280 / 0.18)'],
  ['--success', 'oklch(64% 0.12 155)'],
  ['--success-ink', 'oklch(82% 0.12 155)'],
  ['--warning', 'oklch(72% 0.13 80)'],
  ['--warning-ink', 'oklch(84% 0.12 85)'],
  ['--danger', 'oklch(58% 0.17 25)'],
  ['--danger-ink', 'oklch(80% 0.12 25)'],
  ['--line', 'oklch(100% 0 0 / 0.09)'],
  ['--line-soft', 'oklch(100% 0 0 / 0.055)'],
  ['--line-strong', 'oklch(100% 0 0 / 0.16)'],
  ['--grid-line', 'oklch(100% 0 0 / 0.026)'],
  ['--axis-line', 'oklch(100% 0 0 / 0.055)'],
];

const LIGHT_SIGNALS = [
  ['--accent-ink', 'oklch(46% 0.21 278)'],
  ['--accent-tint', 'oklch(56% 0.22 278 / 0.1)'],
  ['--success', 'oklch(50% 0.12 155)'],
  ['--success-ink', 'oklch(33.5% 0.11 155)'],
  ['--warning', 'oklch(58% 0.13 80)'],
  ['--warning-ink', 'oklch(35% 0.10 80)'],
  ['--danger', 'oklch(52% 0.18 25)'],
  ['--danger-ink', 'oklch(41.5% 0.16 25)'],
  ['--line', 'oklch(25% 0.02 268 / 0.12)'],
  ['--line-soft', 'oklch(25% 0.02 268 / 0.07)'],
  ['--line-strong', 'oklch(25% 0.02 268 / 0.24)'],
  ['--grid-line', 'oklch(25% 0.02 268 / 0.05)'],
  ['--axis-line', 'oklch(25% 0.02 268 / 0.10)'],
];

const TYPE_RAMP = [
  ['--t-display', '34px'],
  ['--t-title', '26px'],
  ['--t-subtitle', '18px'],
  ['--t-body', '15px'],
  ['--t-small', '13.5px'],
  ['--t-meta', '12.5px'],
  ['--t-micro', '11px'],
];

const RADIUS_SCALE = [
  ['--r-xs', '6px'],
  ['--r-sm', '9px'],
  ['--r-md', '14px'],
  ['--r-lg', '20px'],
  ['--r-xl', '26px'],
  ['--r-2xl', '32px'],
  ['--r-inset', '8px'],
];

const MOTION_TOKENS = [
  ['--ease-spring', [0.22, 1.15, 0.36, 1]],
  ['--ease-out', [0.23, 1, 0.32, 1]],
  ['--ease-in-out', [0.65, 0, 0.35, 1]],
];

const DURATION_TOKENS = [
  ['--dur-fast', '120ms'],
  ['--dur-base', '200ms'],
  ['--dur-slow', '420ms'],
];

const OPACITY_TOKENS = [['--opacity-disabled', '0.45']];

const ELEVATION_TOKENS = ['--rim-top', '--rim-full', '--rim-sunken', '--shadow-1', '--shadow-2', '--shadow-3'];

/**
 * WCAG floors, per theme, foreground-on-background. WCAG 1.4.3 has no
 * small-text exemption, so every ink step clears 4.5:1 on every surface that
 * carries text. Focus and semantic text follow AA.
 */
const INKS = ['--ink-1', '--ink-2', '--ink-3', '--ink-4'];
const TEXT_SURFACES = ['--bg-shell', '--bg-stage', '--bg-panel', '--bg-surface', '--bg-raised', '--bg-sunken', '--bg-hover'];
const INK_MATRIX = INKS.flatMap((ink) => TEXT_SURFACES.map((surface) => [ink, surface, 4.5]));
const CONTRAST_FLOORS = {
  dark: [
    ...INK_MATRIX,
    ['--ink-1', '--bg-panel', 4.5],
    ['--ink-2', '--bg-panel', 4.5],
    ['--ink-3', '--bg-panel', 4.5],
    ['--ink-3', '--bg-stage', 4.5],
    ['--ink-3', '--bg-sunken', 4.5],
    ['--accent-ink', '--bg-panel', 4.5],
    ['--focus-ink', '--bg-stage', 3.0],
    ['--success-ink', '--bg-panel', 4.5],
    ['--warning-ink', '--bg-panel', 4.5],
    ['--danger-ink', '--bg-panel', 4.5],
    ['--ink-on-accent', '--accent', 4.5],
    ['--ink-on-solid', '--bg-solid', 4.5],
    ['--ink-inverse', '--bg-inverse', 4.5],
    ['--ink-on-media', '--bg-media', 4.5],
  ],
  light: [
    ...INK_MATRIX,
    ['--ink-1', '--bg-shell', 4.5],
    ['--ink-1', '--bg-panel', 4.5],
    ['--ink-2', '--bg-shell', 4.5],
    ['--ink-2', '--bg-stage', 4.5],
    ['--ink-2', '--bg-panel', 4.5],
    ['--ink-3', '--bg-stage', 4.5],
    ['--ink-3', '--bg-panel', 4.5],
    ['--ink-3', '--bg-sunken', 4.5],
    ['--accent-ink', '--bg-panel', 4.5],
    ['--accent-ink', '--bg-shell', 4.5],
    ['--focus-ink', '--bg-stage', 3.0],
    ['--success-ink', '--bg-panel', 4.5],
    ['--warning-ink', '--bg-panel', 4.5],
    ['--danger-ink', '--bg-panel', 4.5],
    ['--ink-on-accent', '--accent', 4.5],
    ['--ink-on-solid', '--bg-solid', 4.5],
    ['--ink-inverse', '--bg-inverse', 4.5],
    ['--ink-on-media', '--bg-media', 4.5],
  ],
};

/** `src/styles/tokens.css:<line>` evidence for a token declaration. */
function at(ctx, name) {
  const index = ctx.tokensCss.indexOf(`${name}:`);
  if (index === -1) return TOKENS_CSS;
  return `${TOKENS_CSS}:${ctx.tokensCss.slice(0, index).split('\n').length}`;
}

function tokenAt(tokens, name) {
  return tokens.get(name);
}

export function runTokenChecks(report, ctx) {
  const dark = ctx.themeTokens.dark;
  const light = ctx.themeTokens.light;

  // A1 — one accent literal, shared by both themes; its tints are themed.
  const accentLiterals = findAll(ctx.tokensCss, /--accent\s*:\s*#625bff\s*;/g);
  const lightBlock = cssBlock(ctx.tokensCss, '[data-theme="light"]');
  const accentRedefined = /--accent\s*:/.test(lightBlock);
  report.check('A1', '`--accent` is exactly #625bff, declared once, inherited by both themes', {
    ok:
      accentLiterals.length === 1 &&
      tokenAt(dark, '--accent') === '#625bff' &&
      !accentRedefined &&
      tokenAt(dark, '--accent-ink') !== undefined &&
      tokenAt(light, '--accent-ink') !== undefined,
    evidence: [
      accentLiterals.length === 1
        ? `${at(ctx, '--accent')} --accent: #625bff (single declaration, shared)`
        : `${TOKENS_CSS}: expected exactly one --accent: #625bff declaration, found ${accentLiterals.length}`,
      tokenAt(dark, '--accent-ink') === tokenAt(light, '--accent-ink')
        ? `${TOKENS_CSS}: accent-ink must differ between themes`
        : `${TOKENS_CSS}: accent-ink themed (dark ${tokenAt(dark, '--accent-ink')}, light ${tokenAt(light, '--accent-ink')})`,
    ],
  });

  // A2 — the dark ladder stays exactly where it was: cool, ascending, quiet.
  report.check(
    'A2',
    'dark surface ladder is cool-neutral and strictly ascending (shell → raised)',
    ladderOutcome(ctx, dark, DARK_SURFACE_LADDER, {
      maxChroma: 0.008,
      hues: ['268'],
      ascending: true,
    }),
  );

  // A2b — the light ladder is white, not an inversion; relationships are role-first.
  report.check(
    'A2b',
    'light surface ladder is cool white, ordered sunken → shell → surface → stage → panel → raised',
    ladderOutcome(ctx, light, LIGHT_SURFACE_LADDER, {
      maxChroma: 0.01,
      hues: ['268'],
      ascending: true,
    }),
  );

  // A3 — dark ink ladder, exact and strictly descending.
  report.check(
    'A3',
    'dark ink ladder is strictly descending (ink-1 → ink-4)',
    ladderOutcome(ctx, dark, DARK_INK_LADDER, { ascending: false, exact: true }),
  );

  // A3b — light ink ladder mirrors the same contrast hierarchy on white.
  report.check(
    'A3b',
    'light ink ladder mirrors the dark contrast hierarchy (ink-1 → ink-4)',
    ladderOutcome(ctx, light, LIGHT_INK_LADDER, { ascending: true, exact: true }),
  );

  // A4 / A4b — both signal sets keep their exact locked values.
  report.check('A4', 'dark accent, semantic signals and hairlines keep locked values', signalOutcome(ctx, dark, DARK_SIGNALS));
  report.check('A4b', 'light accent, semantic signals and hairlines keep locked light values', signalOutcome(ctx, light, LIGHT_SIGNALS));

  // A5 — every themed token exists in both blocks, and nothing theme-specific
  // leaks into the shared block. This is the guard against one-theme-only paint.
  const darkKeys = [...dark.keys()];
  const lightKeys = [...light.keys()];
  const expectedRoot = new Set([...SHARED_TOKENS, ...THEMED_TOKENS]);
  const missingInLight = THEMED_TOKENS.filter((name) => !lightKeys.includes(name));
  const extraInLight = lightKeys.filter((name) => !THEMED_TOKENS.includes(name));
  const extraInRoot = darkKeys.filter((name) => !expectedRoot.has(name));
  const missingInRoot = [...expectedRoot].filter((name) => !darkKeys.includes(name));
  report.check('A5', 'theme token symmetry: every themed token is defined in both blocks', {
    ok:
      missingInLight.length === 0 &&
      extraInLight.length === 0 &&
      extraInRoot.length === 0 &&
      missingInRoot.length === 0,
    evidence:
      missingInLight.length + extraInLight.length + extraInRoot.length + missingInRoot.length === 0
        ? [
            `${TOKENS_CSS}: ${SHARED_TOKENS.length} shared + ${THEMED_TOKENS.length} themed tokens; both blocks complete`,
          ]
        : [
            ...missingInLight.map((name) => `light block missing ${name}`),
            ...extraInLight.map((name) => `light block has unknown ${name}`),
            ...missingInRoot.map((name) => `root block missing ${name}`),
            ...extraInRoot.map((name) => `root block has unknown ${name}`),
          ],
  });

  // A6 — motion curves and durations are exact, in the shared block.
  const motionFindings = [];
  for (const [name, expected] of MOTION_TOKENS) {
    const parsed = parseCubicBezier(tokenAt(dark, name));
    if (!parsed || parsed.some((value, index) => value !== expected[index])) {
      motionFindings.push({
        ok: false,
        label: `${at(ctx, name)} = ${tokenAt(dark, name) ?? 'missing'} (expected cubic-bezier(${expected.join(', ')}))`,
      });
    }
  }
  for (const [name, expected] of DURATION_TOKENS) {
    if (tokenAt(dark, name) !== expected) {
      motionFindings.push({
        ok: false,
        label: `${at(ctx, name)} = ${tokenAt(dark, name) ?? 'missing'} (expected ${expected})`,
      });
    }
  }
  report.check(
    'A6',
    'motion curves and durations match the locked spring/out/in-out set',
    aggregate(motionFindings, {
      passSummary: `${at(ctx, '--ease-spring')}..${at(ctx, '--dur-slow').split(':').pop()} --ease-spring/out/in-out + --dur-fast/base/slow exact`,
    }),
  );

  const opacityFindings = [];
  for (const [name, expected] of OPACITY_TOKENS) {
    if (tokenAt(dark, name) !== expected) {
      opacityFindings.push({
        ok: false,
        label: `${at(ctx, name)} = ${tokenAt(dark, name) ?? 'missing'} (expected ${expected})`,
      });
    }
  }
  report.check(
    'A6b',
    'disabled opacity token is locked at 0.45',
    aggregate(opacityFindings, {
      passSummary: `${at(ctx, '--opacity-disabled')} --opacity-disabled: 0.45`,
    }),
  );

  // A7 — type ramp is exact.
  const typeFindings = [];
  for (const [name, expected] of TYPE_RAMP) {
    if (tokenAt(dark, name) !== expected) {
      typeFindings.push({
        ok: false,
        label: `${at(ctx, name)} = ${tokenAt(dark, name) ?? 'missing'} (expected ${expected})`,
      });
    }
  }
  report.check(
    'A7',
    'type ramp tokens cover display → micro with locked sizes',
    aggregate(typeFindings, {
      passSummary: `${at(ctx, '--t-display')}..${at(ctx, '--t-micro').split(':').pop()} ${TYPE_RAMP.length} ramp steps exact; micro stays 11px`,
    }),
  );

  // A8 — radius scale is exact.
  const radiusFindings = [];
  for (const [name, expected] of RADIUS_SCALE) {
    if (tokenAt(dark, name) !== expected) {
      radiusFindings.push({
        ok: false,
        label: `${at(ctx, name)} = ${tokenAt(dark, name) ?? 'missing'} (expected ${expected})`,
      });
    }
  }
  report.check(
    'A8',
    'radius scale tokens are exact (xs → 2xl)',
    aggregate(radiusFindings, {
      passSummary: `${at(ctx, '--r-xs')}..${at(ctx, '--r-2xl').split(':').pop()} ${RADIUS_SCALE.length} radius steps exact`,
    }),
  );

  // A9 — elevation recipes exist in both themes and are built from real
  // shadow layers with oklch paint.
  const elevationFindings = [];
  for (const [themeName, tokens] of [
    ['dark', dark],
    ['light', light],
  ]) {
    for (const name of ELEVATION_TOKENS) {
      const value = tokenAt(tokens, name);
      if (!value) {
        elevationFindings.push({ ok: false, label: `${themeName}: ${at(ctx, name)} missing` });
        continue;
      }
      if (!value.includes('oklch(')) {
        elevationFindings.push({ ok: false, label: `${themeName}: ${at(ctx, name)} has no oklch() shadow paint` });
      }
      if (name.startsWith('--shadow-') && value.split('oklch(').length < 3) {
        elevationFindings.push({ ok: false, label: `${themeName}: ${at(ctx, name)} is not a layered shadow` });
      }
      if (name.startsWith('--rim-') && !value.includes('inset')) {
        elevationFindings.push({ ok: false, label: `${themeName}: ${at(ctx, name)} is not an inset rim` });
      }
    }
  }
  report.check(
    'A9',
    'elevation tokens (rims + shadows) exist in both themes, oklch-based and layered',
    aggregate(elevationFindings, {
      passSummary: `${at(ctx, '--rim-top')}..${at(ctx, '--shadow-3').split(':').pop()} ${ELEVATION_TOKENS.length} elevation recipes × 2 themes`,
    }),
  );

  // A10 — WCAG contrast floors, mechanically checked in both themes.
  const contrastFindings = [];
  const contrastEvidence = [];
  for (const [themeName, floorList] of Object.entries(CONTRAST_FLOORS)) {
    const tokens = themeName === 'dark' ? dark : light;
    // Shared tokens live in `:root`; fall back to the dark map for them.
    const resolve = (name) => tokenAt(tokens, name) ?? tokenAt(dark, name);
    for (const [fgName, bgName, floor] of floorList) {
      const ratio = contrastRatio(resolve(fgName), resolve(bgName));
      if (ratio === null) {
        contrastFindings.push({ ok: false, label: `${themeName}: cannot parse ${fgName} / ${bgName}` });
        continue;
      }
      if (ratio + 1e-9 < floor) {
        contrastFindings.push({
          ok: false,
          label: `${themeName}: ${fgName} on ${bgName} = ${ratio.toFixed(2)}:1 < ${floor}:1`,
        });
      }
      contrastEvidence.push(`${themeName} ${fgName.replace('--', '')}/${bgName.replace('--bg-', '')} ${ratio.toFixed(1)}:1`);
    }
  }
  report.check(
    'A10',
    'WCAG contrast floors hold in both themes (every ink on every text surface 4.5:1, focus 3:1)',
    aggregate(contrastFindings, {
      passSummary: `${contrastEvidence.length} contrast pairs verified; ${contrastEvidence.slice(0, 6).join(', ')} …`,
    }),
  );

  // A11 — fonts, color-scheme declarations and tabular numerals are locked.
  const fontSans = tokenAt(dark, '--font-sans') ?? '';
  const fontMono = tokenAt(dark, '--font-mono') ?? '';
  const darkSchemeOk = /color-scheme:\s*dark/.test(cssBlock(ctx.tokensCss, ':root'));
  const lightSchemeOk = /color-scheme:\s*light/.test(lightBlock);
  const tabular = /font-variant-numeric:\s*tabular-nums/.test(ctx.indexCss);
  report.check('A11', 'fonts, per-theme color-scheme and tabular numerals are locked', {
    ok: fontSans.includes('"Inter"') && fontMono.includes('"JetBrains Mono"') && darkSchemeOk && lightSchemeOk && tabular,
    evidence: [
      `${TOKENS_CSS}: --font-sans includes Inter; --font-mono includes JetBrains Mono`,
      darkSchemeOk ? `${TOKENS_CSS}: :root color-scheme: dark` : `${TOKENS_CSS}: missing :root color-scheme: dark`,
      lightSchemeOk
        ? `${TOKENS_CSS}: [data-theme="light"] color-scheme: light`
        : `${TOKENS_CSS}: missing light color-scheme: light`,
      tabular ? 'src/index.css: font-variant-numeric: tabular-nums' : 'src/index.css: missing tabular-nums',
    ],
  });
}

/** Aggregates a surface/ink ladder outcome: exact values, monotonic order, hue. */
function ladderOutcome(ctx, tokens, ladder, { maxChroma, hues, ascending, exact = false }) {
  const findings = [];
  let previous = null;
  for (const [name, expected] of ladder) {
    const value = tokens.get(name);
    const lightness = parseOklchLightness(value);
    if (value === undefined || lightness === null) {
      findings.push({ ok: false, label: `${at(ctx, name)} missing or not oklch()` });
      continue;
    }
    if (exact && Math.abs(lightness - expected) > 0.01) {
      findings.push({
        ok: false,
        label: `${at(ctx, name)} lightness ${lightness}% != locked ${expected}%`,
      });
    }
    if (previous !== null) {
      const ordered = ascending ? lightness > previous : lightness < previous;
      if (!ordered) {
        findings.push({
          ok: false,
          label: `${at(ctx, name)} (${lightness}%) breaks ${ascending ? 'ascending' : 'descending'} ladder after ${previous}%`,
        });
      }
    }
    previous = lightness;
    if (maxChroma !== undefined) {
      const chroma = /oklch\(\s*[\d.]+%\s+([\d.]+)\s+(\d+)/.exec(value);
      if (chroma && Number.parseFloat(chroma[1]) > maxChroma) {
        findings.push({
          ok: false,
          label: `${at(ctx, name)} chroma ${chroma[1]} exceeds cool-neutral ${maxChroma}`,
        });
      }
      if (chroma && !hues.includes(chroma[2])) {
        findings.push({ ok: false, label: `${at(ctx, name)} hue ${chroma[2]} is not cool ${hues.join('/')}` });
      }
    }
  }
  return aggregate(findings, {
    passSummary: `${at(ctx, ladder[0][0])}..${at(ctx, ladder[ladder.length - 1][0]).split(':').pop()} ${ladder
      .map(([name, lightness]) => `${name}=${lightness}%`)
      .join(ascending ? ' < ' : ' > ')}`,
  });
}

/** Aggregates a signal-token set against its locked values. */
function signalOutcome(ctx, tokens, signals) {
  const findings = [];
  for (const [name, expected] of signals) {
    const actual = tokens.get(name);
    if (actual !== expected) {
      findings.push({ ok: false, label: `${at(ctx, name)} = ${actual ?? 'missing'} (expected ${expected})` });
    }
  }
  return aggregate(findings, {
    passSummary: `${at(ctx, '--accent-ink')}..${at(ctx, '--axis-line').split(':').pop()} ${signals.length} signal tokens match the locked contract`,
  });
}
