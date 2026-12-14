// Section B — press + reduced-motion contract in src/index.css.
//
// The design system routes every press, focus ring and motion downgrade through
// one shared stylesheet. These checks keep that single-source contract honest:
// both the OS media query and the Studio toggle must neutralize motion the same
// way, and the forced-state attributes used by the six-state inspector must
// have real CSS behind them.

import { aggregate, findAll } from './lib.mjs';

const INDEX_CSS = 'src/index.css';

const SHARED_CLASSES = [
  '.tactile-press',
  '.machined-pull',
  '.focus-ring',
  '.panel',
  '.well',
  '.field-well',
  '.frame',
  '.btn',
  '.btn-quiet',
  '.seg',
  '.seg-item',
  '.kbd',
  '.field-label',
  '.canvas-field',
  '.scroll-fade',
  '.dock-fade',
];

const REDUCED_MOTION_DECLARATIONS = [
  /animation-duration:\s*0\.01ms\s*!important/,
  /animation-iteration-count:\s*1\s*!important/,
  /transition-duration:\s*0\.01ms\s*!important/,
];

function blockAfterSelectors(css, selectorPattern) {
  const match = selectorPattern.exec(css);
  if (!match) return null;
  const start = css.indexOf('{', match.index);
  if (start === -1) return null;
  let depth = 0;
  for (let i = start; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        return {
          start,
          end: i,
          body: css.slice(start, i),
          line: css.slice(0, match.index).split('\n').length,
        };
      }
    }
  }
  return null;
}

function reducedMotionBlocks(css) {
  // @media (prefers-reduced-motion: reduce) { ... } — balanced brace capture.
  const media = blockAfterSelectors(css, /@media \(prefers-reduced-motion: reduce\)/);
  // Studio toggle: a `*` rule for durations plus sibling rules for press/pull.
  const toggleStart = css.indexOf('[data-reduced-motion="true"] *');
  const toggleBaseEnd = toggleStart === -1 ? -1 : css.indexOf('}', toggleStart);
  const toggleBase =
    toggleStart === -1
      ? null
      : {
          body: css.slice(css.indexOf('{', toggleStart), toggleBaseEnd),
          line: css.slice(0, toggleStart).split('\n').length,
        };
  return { media, toggleBase, css };
}

function toggleRule(css, selector, propertyPattern) {
  const start = css.indexOf(selector);
  if (start === -1) return false;
  const end = css.indexOf('}', start);
  if (end === -1) return false;
  return propertyPattern.test(css.slice(start, end));
}


export function runInteractionChecks(report, ctx) {
  const css = ctx.indexCss;
  const cssLine = (needle) => {
    const index = css.indexOf(needle);
    return index === -1 ? INDEX_CSS : `${INDEX_CSS}:${css.slice(0, index).split('\n').length}`;
  };

  // B1 — unified press feedback: scale(0.972) on active, and only for enabled targets.
  const pressRule = /\.tactile-press:not\(:disabled\):not\(\[aria-disabled="true"\]\):active\s*,\s*\.tactile-press\[data-forced-state="active"\]\s*\{[^}]*transform:\s*scale\(0\.972\)/.exec(
    css,
  );
  report.check('B1', 'press feedback is unified at transform: scale(0.972)', {
    ok: Boolean(pressRule),
    evidence: [
      pressRule
        ? `${cssLine('.tactile-press:not(:disabled)')} .tactile-press:active + [data-forced-state="active"] → scale(0.972)`
        : `${INDEX_CSS}: missing .tactile-press active → scale(0.972) rule`,
    ],
  });

  // B2 — focus-visible ring is visible (outline + offset + double ring shadow).
  const focusStart = css.indexOf('.focus-ring:focus-visible');
  const focusRule = focusStart === -1 ? null : css.slice(focusStart, css.indexOf('}', focusStart));
  const focusOk =
    focusRule !== null &&
    /outline:\s*1\.5px\s+solid/.test(focusRule) &&
    /outline-offset:\s*2px/.test(focusRule) &&
    /box-shadow:/.test(focusRule);
  report.check('B2', 'focus-visible ring is always visible (outline + double-ring shadow)', {
    ok: focusOk,
    evidence: [
      focusOk
        ? `${cssLine('.focus-ring:focus-visible')} .focus-ring:focus-visible has 1.5px outline + ring shadow`
        : `${INDEX_CSS}: .focus-ring:focus-visible must declare outline, offset and box-shadow`,
    ],
  });

  // B3 — OS reduced-motion media block neutralizes motion + press + pull.
  const { media, toggleBase } = reducedMotionBlocks(css);
  const mediaOk =
    media !== null &&
    REDUCED_MOTION_DECLARATIONS.every((pattern) => pattern.test(media.body)) &&
    /scroll-behavior:\s*auto\s*!important/.test(media.body) &&
    /\.tactile-press[^{]*\{[^}]*transform:\s*none/.test(media.body) &&
    /\.machined-pull\s*\{[^}]*translate:\s*none\s*!important/.test(media.body);
  report.check(
    'B3',
    '@media (prefers-reduced-motion: reduce) zeroes animations, press and pull',
    {
      ok: mediaOk,
      evidence: [
        mediaOk
          ? `${INDEX_CSS}:${media.line} OS media block: animation/transition durations zeroed, press transform none, pull translate none`
          : `${INDEX_CSS}: OS reduced-motion block is missing one of animation-duration/iteration/transition-duration/scroll-behavior/tactile-press/machined-pull rules`,
      ],
    },
  );

  // B4 — Studio toggle path (`[data-reduced-motion="true"]`) mirrors the OS path.
  const toggleOk =
    toggleBase !== null &&
    REDUCED_MOTION_DECLARATIONS.every((pattern) => pattern.test(toggleBase.body)) &&
    toggleRule(css, '[data-reduced-motion="true"] .tactile-press', /transform:\s*none/) &&
    toggleRule(css, '[data-reduced-motion="true"] .machined-pull', /translate:\s*none\s*!important/);
  report.check('B4', 'Studio reduced-motion toggle mirrors the OS media query', {
    ok: toggleOk,
    evidence: [
      toggleOk
        ? `${INDEX_CSS}:${toggleBase.line} [data-reduced-motion="true"] carries the same three downgrade declarations + press/pull neutralization`
        : `${INDEX_CSS}: [data-reduced-motion="true"] path must neutralize motion exactly like the OS media query`,
    ],
  });

  // B5 — forced-state attributes used by the six-state inspector have CSS.
  const forcedStateSelectors = [
    ['[data-state="hover"]', 'hover sheen'],
    ['[data-state="disabled"]', 'disabled sheen opacity'],
    ['[data-forced-state="active"]', 'forced active press'],
    ['[data-forced-state="focus-visible"]', 'forced focus ring'],
    ['[data-reduced-motion="true"]', 'Studio reduced toggle'],
  ];
  const forcedFindings = forcedStateSelectors
    .filter(([selector]) => !css.includes(selector))
    .map(([selector, label]) => ({ ok: false, label: `${INDEX_CSS}: missing ${selector} (${label})` }));
  report.check(
    'B5',
    'forced-state attributes (hover/disabled/active/focus-visible/reduced) have real CSS',
    aggregate(forcedFindings, {
      passSummary: forcedStateSelectors.map(([selector]) => selector).join('  '),
    }),
  );

  // B6 — every shared control/surface class is defined exactly once.
  const classFindings = [];
  for (const className of SHARED_CLASSES) {
    const definitions = findAll(css, new RegExp(`^\\${className}\\s*\\{`, 'gm'));
    if (definitions.length !== 1) {
      classFindings.push({
        ok: false,
        label: `${INDEX_CSS}: ${className} has ${definitions.length} top-level definitions (expected exactly 1)`,
      });
    }
  }
  // The sheen has no block of its own: it is a `::before` specular + state selectors.
  if (!css.includes('.machined-sheen::before')) {
    classFindings.push({ ok: false, label: `${INDEX_CSS}: .machined-sheen::before specular definition missing` });
  }
  report.check(
    'B6',
    'shared control/surface classes are single-source in index.css',
    aggregate(classFindings, {
      passSummary: `${SHARED_CLASSES.length} shared classes defined exactly once + .machined-sheen::before specular`,
    }),
  );

  // B7 — CSS font sizes must come from the type ramp (no raw px).
  const rawFontSizes = findAll(css, /font-size:\s*[\d.]+px/g);
  report.check('B7', 'index.css font sizes all use the type-ramp tokens', {
    ok: rawFontSizes.length === 0,
    evidence:
      rawFontSizes.length === 0
        ? [`${INDEX_CSS}: ${findAll(css, /font-size:\s*var\(--t-[a-z]+\)/g).length} font-size declarations all reference var(--t-*)`]
        : rawFontSizes.map(({ line, match }) => `${INDEX_CSS}:${line} ${match[0]}`),
  });
}
