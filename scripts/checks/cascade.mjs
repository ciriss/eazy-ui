// Section G — cascade, state/hover, and cross-component style-drift contract.
//
// Recurring QA misses: surface utilities overriding component layout at equal
// specificity, unscoped :hover paint wiping selected/current/error states,
// scattered disabled opacities, ad-hoc press/motion/focus/radius values.

import { aggregate, findAll, read, walk } from './lib.mjs';

const INDEX_CSS = 'src/index.css';
const STYLE_FILES = walk('src/styles', ['.css']);
const SOURCE_FILES = walk('src', ['.css', '.ts', '.tsx']);

const SURFACE_UTILITIES = [
  '.lattice-wash',
  '.grain-dot',
  '.machined-sheen',
  '.fill-grain',
  '.grain-swatch',
  '.phase-grain',
  '.color-field-grain',
  '.skeleton-sweep',
];

const LAYOUT_PROPS = /\b(?:display|position|overflow|overflow-x|overflow-y|inset|top|right|bottom|left|z-index)\s*:/;

const STATE_GUARDS = [
  /:not\(\s*\[aria-selected(?:=["']true["'])?\]/,
  /:not\(\s*\[aria-pressed(?:=["']true["'])?\]/,
  /:not\(\s*\[aria-expanded(?:=["']true["'])?\]/,
  /:not\(\s*\[aria-current/,
  /:not\(\s*\[data-status=["']error["']\]/,
  /:not\(\s*:has\(\s*:checked\s*\)\s*\)/,
  /\[aria-selected=["']true["']\]/,
  /\[aria-pressed=["']true["']\]/,
  /\[aria-expanded=["']true["']\]/,
  /\[aria-current/,
  /\[data-status=["']error["']\]/,
  /:has\(\s*:checked\s*\)/,
  /\[aria-checked=["']true["']\]/,
];

const HOVER_SELECTOR = /:hover|\[data-forced-state=["']hover["']\]|\[data-state=["']hover["']\]/;
const BACKGROUND_DECL = /(?:^|;)\s*background(?:-color)?\s*:/;

const FOCUS_MEDIA_ALLOWLIST = [
  {
    file: 'src/styles/general.css',
    needle: 'outline: 2px solid var(--ink-on-media)',
    reason: 'dark-media crop frame active outline on --bg-media',
  },
  {
    file: 'src/styles/general.css',
    needle: 'outline: 2px solid var(--media-ice)',
    reason: 'dark-media crop frame focus outline on --bg-media',
  },
  {
    file: 'src/styles/studio.css',
    needle: 'outline: 2px solid var(--sky-paper)',
    reason: 'catalog cover search uses print-paper contrast, not the studio focus ring',
  },
];

const ROUND_ALLOWLIST = [
  { file: 'src/components/Avatar.tsx', reason: 'circular avatars are an explicit shape option' },
  { file: 'src/components/SelectionControls.tsx', reason: 'radio marks stay circular' },
  { file: 'src/components/SwitchField.tsx', reason: 'switch track and thumb stay capsules' },
  { file: 'src/components/StageCapsule.tsx', reason: 'pill navigation capsule' },
  { file: 'src/components/TagInput.tsx', reason: 'avatar chips keep a capsule outline' },
  { file: 'src/studio/LibraryRail.tsx', reason: 'studio motion switch track and thumb' },
  { file: 'src/index.css', reason: 'scrollbars and the daylight theme switch track' },
  { file: 'src/styles/tools.css', reason: 'FocalPoint lens mark stays circular' },
  { file: 'src/styles/charts.css', reason: 'usage-ring grain mask is a circular sweep' },
];

const TOKEN_RADII = new Set(['6', '8', '9', '14', '20', '26', '32']);
const TOKEN_RADIUS_MAP = {
  6: '--r-xs',
  8: '--r-inset',
  9: '--r-sm',
  14: '--r-md',
  20: '--r-lg',
  26: '--r-xl',
  32: '--r-2xl',
};

const DISABLED_OPACITY_ALLOWLIST = [
  {
    file: 'src/styles/creative.css',
    needle: '.control-group[aria-busy="true"] > :not(.sr-only) { opacity: 0.3; }',
    reason: 'busy/loading density is distinct from disabled',
  },
  {
    file: 'src/styles/creative.css',
    needle: '.glyph-art[aria-busy="true"] { opacity: 0.32; filter: blur(6px); }',
    reason: 'busy glyph blur uses a lower density than disabled',
  },
  {
    file: 'src/styles/media.css',
    needle: '.control-group[aria-busy="true"] .crop-zoom-row { opacity: 0.55; }',
    reason: 'busy crop zoom stays slightly more visible than disabled',
  },
  {
    file: 'src/styles/tools.css',
    needle: '.copy-trigger[aria-busy] { opacity: 0.6; }',
    reason: 'copy-in-progress is busy, not disabled',
  },
];

function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
}

function skipWs(text, index, end) {
  let i = index;
  while (i < end && /\s/.test(text[i])) i += 1;
  return i;
}

function matchingBrace(text, openIndex, end) {
  let depth = 0;
  for (let i = openIndex; i < end; i += 1) {
    if (text[i] === '{') depth += 1;
    else if (text[i] === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return end - 1;
}

/** Collect style rules, walking into @media/@supports/@layer/@container blocks. */
export function iterateRules(css) {
  const text = stripComments(css);
  const rules = [];

  const parseRange = (start, end) => {
    let i = start;
    while (i < end) {
      i = skipWs(text, i, end);
      if (i >= end) break;
      if (text[i] === '@') {
        let cursor = i;
        while (cursor < end && text[cursor] !== '{' && text[cursor] !== ';') cursor += 1;
        if (cursor < end && text[cursor] === ';') {
          i = cursor + 1;
          continue;
        }
        if (cursor >= end || text[cursor] !== '{') break;
        const close = matchingBrace(text, cursor, end);
        parseRange(cursor + 1, close);
        i = close + 1;
        continue;
      }
      const selectorStart = i;
      while (i < end && text[i] !== '{') i += 1;
      if (i >= end) break;
      const selector = text.slice(selectorStart, i).trim();
      const close = matchingBrace(text, i, end);
      if (selector) {
        rules.push({
          selector,
          body: text.slice(i + 1, close),
          index: selectorStart,
          line: css.slice(0, selectorStart).split('\n').length,
        });
      }
      i = close + 1;
    }
  };

  parseRange(0, text.length);
  return rules;
}

function hasStateGuard(selector) {
  return STATE_GUARDS.some((pattern) => pattern.test(selector));
}

function isSurfaceLayoutRule(selector) {
  return SURFACE_UTILITIES.some((name) => {
    const bare = new RegExp(`(?:^|,)\\s*${name.replace('.', '\\.')}\\s*(?:,|$)`);
    const wrapped = selector.includes(`:where(${name})`);
    return bare.test(selector) && !wrapped;
  });
}

export function runCascadeChecks(report, ctx) {
  const indexCss = ctx.indexCss;

  // G1 — surface utilities must not own layout at component specificity.
  const surfaceFindings = [];
  for (const rule of iterateRules(indexCss)) {
    if (!LAYOUT_PROPS.test(rule.body)) continue;
    if (!isSurfaceLayoutRule(rule.selector)) continue;
    surfaceFindings.push({
      ok: false,
      label: `${INDEX_CSS}:${rule.line} surface utility "${rule.selector}" sets layout (${rule.body.trim().split('\n')[0].trim()}) — wrap layout in :where() or @layer`,
    });
  }
  const whereLattice = /:where\(\.lattice-wash\)\s*\{[^}]*position:\s*relative/.test(indexCss);
  const whereGrain = /:where\(\.grain-dot\)\s*\{[^}]*display:\s*inline-block/.test(indexCss);
  const whereSheen = /:where\(\.machined-sheen\)\s*\{[^}]*position:\s*relative/.test(indexCss);
  if (!whereLattice) {
    surfaceFindings.push({ ok: false, label: `${INDEX_CSS}: :where(.lattice-wash) must own the position:relative default` });
  }
  if (!whereGrain) {
    surfaceFindings.push({ ok: false, label: `${INDEX_CSS}: :where(.grain-dot) must own the display:inline-block default` });
  }
  if (!whereSheen) {
    surfaceFindings.push({ ok: false, label: `${INDEX_CSS}: :where(.machined-sheen) must own the position:relative default` });
  }
  report.check(
    'G1',
    'surface utilities do not override component layout/position at equal specificity',
    aggregate(surfaceFindings, {
      passSummary: `${SURFACE_UTILITIES.length} surface utilities keep layout defaults in :where() / zero-specificity wrappers`,
    }),
  );

  // G2 — hover background rules on stateful controls need selected/current/error guards.
  const hoverFindings = [];
  const STATE_RULE = /\[aria-selected|\[aria-pressed|\[aria-expanded|\[aria-current|\[data-status=["']error["']\]|:has\(\s*:checked\s*\)|\[data-endpoint\]|\[aria-checked/;
  for (const file of [INDEX_CSS, ...STYLE_FILES]) {
    const css = file === INDEX_CSS ? indexCss : read(file);
    const rules = iterateRules(css);
    const statefulSubjects = new Set();
    for (const rule of rules) {
      if (!STATE_RULE.test(rule.selector)) continue;
      for (const part of rule.selector.split(',')) {
        const subject = part.trim().split(/[\s>+~]+/).filter(Boolean).pop() ?? '';
        if (!STATE_RULE.test(subject) && !STATE_RULE.test(part)) continue;
        for (const cls of subject.matchAll(/\.([a-zA-Z0-9_-]+)/g)) statefulSubjects.add(cls[1]);
        if (STATE_RULE.test(subject) && !/\./.test(subject)) {
          const ancestorClass = [...part.matchAll(/\.([a-zA-Z0-9_-]+)/g)].map((match) => match[1]).pop();
          if (ancestorClass) statefulSubjects.add(`${ancestorClass}::${subject.replace(/\[.*$/, '').trim() || 'el'}`);
        }
      }
    }
    for (const rule of rules) {
      if (!HOVER_SELECTOR.test(rule.selector)) continue;
      if (!BACKGROUND_DECL.test(rule.body)) continue;
      if (hasStateGuard(rule.selector)) continue;
      const subjects = rule.selector.split(',').map((part) => part.trim().split(/[\s>+~]+/).filter(Boolean).pop() ?? '');
      const touchesStateful = subjects.some((subject) => {
        const classes = [...subject.matchAll(/\.([a-zA-Z0-9_-]+)/g)].map((match) => match[1]);
        if (classes.some((cls) => statefulSubjects.has(cls))) return true;
        const ancestor = [...rule.selector.matchAll(/\.([a-zA-Z0-9_-]+)/g)].map((match) => match[1])[0];
        const tag = subject.replace(/[:\[].*$/, '').trim();
        return Boolean(ancestor && tag && statefulSubjects.has(`${ancestor}::${tag}`));
      });
      if (!touchesStateful) continue;
      hoverFindings.push({
        ok: false,
        label: `${file}:${rule.line} hover background "${rule.selector.replace(/\s+/g, ' ')}" lacks aria-selected/pressed/expanded/current or data-status=error guards`,
      });
    }
  }
  report.check(
    'G2',
    'hover background rules guard selected, pressed, expanded, current and error states',
    aggregate(hoverFindings, {
      passSummary: `${STYLE_FILES.length + 1} stylesheets: every hover background rule is state-guarded or state-scoped`,
    }),
  );

  // G3 — one disabled opacity token.
  const opacityFindings = [];
  const opacityAllowEvidence = [];
  for (const file of SOURCE_FILES) {
    const source = read(file);
    for (const allowed of DISABLED_OPACITY_ALLOWLIST) {
      if (allowed.file === file && source.includes(allowed.needle)) {
        opacityAllowEvidence.push(`${file}: ${allowed.reason}`);
      }
    }
    if (file.endsWith('.css')) {
      for (const rule of iterateRules(source)) {
        if (!/(?:disabled|aria-disabled|data-state=["']disabled["'])/.test(rule.selector)) continue;
        const opacity = /(?:^|;)\s*opacity\s*:\s*([^;]+)/.exec(rule.body);
        if (!opacity) continue;
        const value = opacity[1].trim();
        if (value === 'var(--opacity-disabled)') continue;
        if (DISABLED_OPACITY_ALLOWLIST.some((entry) => entry.file === file && source.includes(entry.needle) && rule.body.includes(entry.needle.split('{')[1] ?? '___'))) {
          continue;
        }
        opacityFindings.push({
          ok: false,
          label: `${file}:${rule.line} disabled opacity ${value} — use var(--opacity-disabled)`,
        });
      }
    } else {
      for (const { match, line } of findAll(
        source,
        /(?:disabled:opacity-(?:25|30|35|40|45|50)|(?:isDisabled|off|locked|isInert)[^\n]{0,80}opacity-(?:25|30|35|40|45|50)|opacity-(?:25|30|35|40|45|50)[^\n]{0,40}(?:disabled|Disabled))/g,
      )) {
        opacityFindings.push({
          ok: false,
          label: `${file}:${line} scattered disabled opacity ${match[0].trim()} — use opacity-[var(--opacity-disabled)]`,
        });
      }
      for (const { line } of findAll(source, /opacity-45/g)) {
        opacityFindings.push({
          ok: false,
          label: `${file}:${line} opacity-45 — use opacity-[var(--opacity-disabled)]`,
        });
      }
    }
  }
  report.check(
    'G3',
    'disabled opacity uses the canonical --opacity-disabled token',
    aggregate(opacityFindings, {
      passSummary: `disabled paint uses --opacity-disabled: 0.45; documented exceptions: ${opacityAllowEvidence.join('; ') || 'none'}`,
    }),
  );

  // G4 — no ad-hoc active:scale utilities.
  const scaleFindings = [];
  for (const file of SOURCE_FILES.filter((entry) => entry.endsWith('.tsx') || entry.endsWith('.css'))) {
    const source = read(file);
    for (const { match, line } of findAll(source, /(?:peer-)?active:scale-(?:\[[^\]]+\]|[0-9.]+)/g)) {
      scaleFindings.push({
        ok: false,
        label: `${file}:${line} ${match[0]} — use .tactile-press or .btn`,
      });
    }
  }
  report.check(
    'G4',
    'press scale is owned by .tactile-press / .btn, not active:scale utilities',
    aggregate(scaleFindings, { passSummary: '0 active:scale / peer-active:scale utilities in TSX/CSS' }),
  );

  // G5 — raw Tailwind duration/easing utilities.
  const motionFindings = [];
  for (const file of SOURCE_FILES.filter((entry) => entry.endsWith('.tsx'))) {
    const source = read(file);
    for (const { match, line } of findAll(source, /(?<![\w-])duration-\d+(?![\w-])/g)) {
      motionFindings.push({
        ok: false,
        label: `${file}:${line} ${match[0]} — use a --dur-fast, --dur-base or --dur-slow token`,
      });
    }
    for (const { match, line } of findAll(source, /(?<![\w-])duration-\[(?:\d+(?:\.\d+)?)m?s\](?![\w-])/g)) {
      motionFindings.push({
        ok: false,
        label: `${file}:${line} ${match[0]} — use a --dur-fast, --dur-base or --dur-slow token`,
      });
    }
    for (const { match, line } of findAll(source, /(?<![\w-])ease-(?:out|in|in-out|linear)(?![\w-])/g)) {
      motionFindings.push({
        ok: false,
        label: `${file}:${line} ${match[0]} — use an --ease-out, --ease-in-out or --ease-spring token`,
      });
    }
  }
  report.check(
    'G5',
    'transition duration and easing use --dur-* / --ease-* tokens',
    aggregate(motionFindings, {
      passSummary: 'TS/TSX transitions reference duration/ease tokens instead of Tailwind duration-* / ease-* defaults',
    }),
  );

  // G6 — 1.5px focus ring, with a documented dark-media / cover allowlist.
  const focusFindings = [];
  const focusAllowEvidence = [];
  for (const file of SOURCE_FILES.filter((entry) => entry.endsWith('.css'))) {
    const source = read(file);
    for (const allowed of FOCUS_MEDIA_ALLOWLIST) {
      if (allowed.file === file && source.includes(allowed.needle)) {
        focusAllowEvidence.push(`${file}: ${allowed.reason}`);
      }
    }
    for (const { match, line } of findAll(source, /outline:\s*2px\s+solid/g)) {
      const allowed = FOCUS_MEDIA_ALLOWLIST.some(
        (entry) => entry.file === file && source.includes(entry.needle) && match[0] && source.split('\n')[line - 1]?.includes('2px'),
      );
      const lineText = source.split('\n')[line - 1] ?? '';
      const documented = FOCUS_MEDIA_ALLOWLIST.some((entry) => entry.file === file && lineText.includes(entry.needle.replace('outline: ', '')) || (entry.file === file && lineText.includes('2px') && entry.needle.includes(lineText.trim().replace(/;$/, ''))));
      if (FOCUS_MEDIA_ALLOWLIST.some((entry) => entry.file === file && lineText.includes(entry.needle.split('solid ')[1] ?? '___') && lineText.includes('2px'))) {
        continue;
      }
      if (allowed && documented) continue;
      focusFindings.push({
        ok: false,
        label: `${file}:${line} ${match[0]} — use 1.5px solid var(--focus-ring) unless dark-media allowlisted`,
      });
    }
  }
  report.check(
    'G6',
    'focus outlines stay 1.5px --focus-ring outside the dark-media allowlist',
    aggregate(focusFindings, {
      passSummary: `1.5px focus ring enforced; allowlist: ${focusAllowEvidence.join('; ')}`,
    }),
  );

  // G7 — rounded-full / 50% / 999px stay on the documented allowlist; token radii are not duplicated as literals.
  const radiusFindings = [];
  const roundAllowFiles = new Set(ROUND_ALLOWLIST.map((entry) => entry.file));
  for (const file of SOURCE_FILES) {
    const source = read(file);
    const roundHits = [
      ...findAll(source, /rounded-full/g),
      ...findAll(source, /border-radius:\s*(?:50%|999px)/g),
    ];
    if (roundHits.length > 0 && !roundAllowFiles.has(file)) {
      for (const { match, line } of roundHits) {
        radiusFindings.push({
          ok: false,
          label: `${file}:${line} ${match[0]} is outside the circular/pill allowlist`,
        });
      }
    }
    for (const { match, line } of findAll(source, /rounded(?:-[a-z]+)?-\[(\d+)px\]/g)) {
      if (TOKEN_RADII.has(match[1])) {
        radiusFindings.push({
          ok: false,
          label: `${file}:${line} rounded-[${match[1]}px] duplicates var(${TOKEN_RADIUS_MAP[match[1]]})`,
        });
      }
    }
    if (file.endsWith('.css') && file !== 'src/styles/tokens.css') {
      for (const { match, line } of findAll(source, /border-radius:\s*(\d+)px/g)) {
        if (TOKEN_RADII.has(match[1])) {
          radiusFindings.push({
            ok: false,
            label: `${file}:${line} border-radius: ${match[1]}px duplicates var(${TOKEN_RADIUS_MAP[match[1]]})`,
          });
        }
      }
    }
  }
  report.check(
    'G7',
    'pill/circle radii stay allowlisted; token radii are not re-declared as literals',
    aggregate(radiusFindings, {
      passSummary: `rounded-full/50%/999px limited to ${ROUND_ALLOWLIST.length} documented files; literal token radii forbidden`,
    }),
  );
}
