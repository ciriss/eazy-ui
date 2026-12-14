// Section C — token & typography hygiene in TS/TSX.
//
// Component code must consume tokens instead of re-declaring values:
//  * no arbitrary px font sizes — a size utility must come from the type ramp;
//  * no raw color literals (#hex, rgb(), hsl()) outside the token declaration
//    file and explicitly allowlisted decorative-illustration modules;
//  * no duplicated accent literal;
//  * micro radii may be literal, surface radii must use the token scale.
//
// Decorative illustration palettes are the only sanctioned exception. A file
// opts in with a header comment (`token-lint-allow: decorative SVG illustration
// palette`) and must actually contain illustration artwork, so the exception
// cannot be used to silence a semantic color.

import { aggregate, findAll, read } from './lib.mjs';
import { ALLOWLIST_MARKER } from './context.mjs';

const TOKENS_CSS = 'src/styles/tokens.css';
const ACCENT_PATTERN = /#625bff|rgba?\(\s*98\s*,\s*91\s*,\s*255\b|hsla?\(\s*[^)]*98\s*,\s*91\s*,\s*255\b/gi;
const RAW_COLOR_PATTERN = /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/g;
const ARBITRARY_FONT_SIZE = /text-\[[0-9.]+px\]/g;
const INLINE_PX_FONT_SIZE = /fontSize:\s*['"]?[0-9.]+(?:px)?['"]?/g;
const ARBITRARY_RADIUS = /rounded(?:-[a-z]+)?-\[([0-9.]+)px\]/g;
const TOKEN_RADIUS = /rounded(?:-[a-z]+)?-\[var\((--r-[a-z0-9]+)\)\]/g;

const MICRO_RADIUS_MAX_PX = 12;

const ILLUSTRATION_EVIDENCE = [
  /<svg[\s>]/,
  /data:image\/svg/,
  /\bctx\.[a-zA-Z]+\(/,
  /\bthumbUrl\b/,
  /\bcreateKeyframeThumbnail\b/,
];

/** A file opts into the decorative palette allowlist with the marker comment. */
export function isAllowlisted(source) {
  const header = source.split('\n').slice(0, 5).join('\n');
  return header.includes(ALLOWLIST_MARKER);
}

export function runHygieneChecks(report, ctx) {
  const sourceEntries = ctx.tsFiles.map((file) => ({ file, source: read(file) }));
  const allowlisted = sourceEntries.filter(({ source }) => isAllowlisted(source));

  // C1 — no arbitrary px font sizes anywhere in TS/TSX.
  const fontFindings = [];
  for (const { file, source } of sourceEntries) {
    for (const pattern of [ARBITRARY_FONT_SIZE, INLINE_PX_FONT_SIZE]) {
      for (const { line } of findAll(source, pattern)) {
        fontFindings.push({
          ok: false,
          label: `${file}:${line} arbitrary px font size — use a type-ramp length utility (--t-micro/meta/small/body/subtitle)`,
        });
      }
    }
  }
  report.check('C1', 'TS/TSX contain no arbitrary px font sizes', {
    ok: fontFindings.length === 0,
    evidence:
      fontFindings.length === 0
        ? [
            `${sourceEntries.length} TS/TSX files scanned; all font sizes use type-ramp length utilities`,
          ]
        : fontFindings.map((finding) => finding.label),
  });

  // C2 — type-ramp tokens referenced from classes exist in tokens.css.
  const knownTypeTokens = new Set(
    [...ctx.tokens.keys()].filter((name) => name.startsWith('--t-')),
  );
  const invalidTypeRefs = [];
  for (const { file, source } of sourceEntries) {
    for (const { match, line } of findAll(source, /text-\[length:var\((--[a-z0-9-]+)\)\]/g)) {
      if (!knownTypeTokens.has(match[1])) {
        invalidTypeRefs.push({ file, line, token: match[1] });
      }
    }
  }
  report.check(
    'C2',
    'every type-ramp length utility references a declared token',
    {
      ok: invalidTypeRefs.length === 0,
      evidence:
        invalidTypeRefs.length === 0
          ? [
              `${findAll(sourceEntries.map(({ source }) => source).join('\n'), /text-\[length:var\(--t-[a-z]+\)\]/g).length} length utilities reference ${[...knownTypeTokens].sort().join(', ')}`,
            ]
          : invalidTypeRefs.map(({ file, line, token }) => `${file}:${line} unknown type token ${token}`),
    },
  );

  // C3 — raw color literals only in the token file or allowlisted artwork.
  const colorFindings = [];
  const allowlistEvidence = [];
  for (const { file, source } of sourceEntries) {
    const literals = findAll(source, RAW_COLOR_PATTERN);
    if (isAllowlisted(source)) {
      if (literals.length > 0) {
        const markerLine = source.split('\n').findIndex((line) => line.includes(ALLOWLIST_MARKER)) + 1;
        allowlistEvidence.push(
          `${file}:${markerLine} allowlisted (${literals.length} decorative paint literals) — ${ALLOWLIST_MARKER}`,
        );
      }
      continue;
    }
    for (const { line, match } of literals) {
      colorFindings.push({ ok: false, label: `${file}:${line} raw color ${match[0]}` });
    }
  }
  report.check('C3', 'raw color literals stay out of non-illustration TS/TSX', {
    ok: colorFindings.length === 0,
    evidence:
      colorFindings.length === 0
        ? [
            `${sourceEntries.length - allowlisted.length} non-allowlisted modules clean; allowed decorative palettes:`,
            ...allowlistEvidence,
          ]
        : colorFindings.map((finding) => finding.label),
  });

  // C4 — the accent literal may only live in tokens.css + allowlisted artwork.
  const accentFindings = [];
  const allowlistedFiles = new Set(allowlisted.map(({ file }) => file));
  for (const { file, source } of sourceEntries) {
    if (file === TOKENS_CSS || allowlistedFiles.has(file)) continue;
    for (const { line, match } of findAll(source, ACCENT_PATTERN)) {
      accentFindings.push({ ok: false, label: `${file}:${line} accent literal ${match[0]} — use var(--accent)` });
    }
  }
  const accentDefinitions = findAll(ctx.tokensCss, /--accent\s*:\s*#625bff/g);
  report.check('C4', 'accent color is referenced as var(--accent), never re-declared', {
    ok: accentFindings.length === 0 && accentDefinitions.length === 1,
    evidence: [
      `${TOKENS_CSS}:${accentDefinitions[0]?.line ?? '?'} single #625bff declaration`,
      ...(accentFindings.length === 0
        ? [`0 duplicated accent literals outside tokens / allowlisted artwork`]
        : accentFindings.map((finding) => finding.label)),
    ],
  });

  // C5 — radius policy: literal radii are allowed only in the micro band.
  const radiusFindings = [];
  const literalRadiusValues = new Set();
  const knownRadiusTokens = new Set([...ctx.tokens.keys()].filter((name) => name.startsWith('--r-')));
  for (const { file, source } of sourceEntries) {
    for (const { match, line } of findAll(source, ARBITRARY_RADIUS)) {
      const value = Number.parseFloat(match[1]);
      literalRadiusValues.add(value);
      if (!(value > 0 && value <= MICRO_RADIUS_MAX_PX)) {
        radiusFindings.push({
          ok: false,
          label: `${file}:${line} rounded-[${match[1]}px] exceeds the ${MICRO_RADIUS_MAX_PX}px micro band — use var(--r-sm|md|lg|xl|2xl)`,
        });
      }
    }
    for (const { match, line } of findAll(source, TOKEN_RADIUS)) {
      if (!knownRadiusTokens.has(match[1])) {
        radiusFindings.push({ ok: false, label: `${file}:${line} unknown radius token ${match[1]}` });
      }
    }
  }
  report.check(
    'C5',
    'radius policy: literal radii stay micro; surface radii use the token scale',
    aggregate(radiusFindings, {
      passSummary: `literal micro radii {${[...literalRadiusValues].sort((a, b) => a - b).join(', ')}}px ≤ ${MICRO_RADIUS_MAX_PX}px; token refs valid (${knownRadiusTokens.size} radius tokens)`,
    }),
  );

  // C6 — allowlist integrity: exact marker, header position, real artwork,
  // and no stale marker on a file with nothing to exempt.
  const allowlistFindings = [];
  const illustrationEvidence = (source) => ILLUSTRATION_EVIDENCE.some((pattern) => pattern.test(source));
  for (const { file, source } of sourceEntries) {
    const occurrences = source.split(ALLOWLIST_MARKER).length - 1;
    if (occurrences === 0) continue;
    if (occurrences !== 1) {
      allowlistFindings.push({ ok: false, label: `${file}: marker declared ${occurrences} times (expected once, in the header)` });
    }
    if (!isAllowlisted(source)) {
      allowlistFindings.push({ ok: false, label: `${file}: allowlist marker must sit in the first 5 lines (file header)` });
    }
    if (!illustrationEvidence(source)) {
      allowlistFindings.push({
        ok: false,
        label: `${file}: allowlist marker without illustration evidence (svg/canvas/thumbnail code) — semantic colors are not exempt`,
      });
    }
    if (findAll(source, RAW_COLOR_PATTERN).length === 0) {
      allowlistFindings.push({ ok: false, label: `${file}: stale allowlist marker (no paint literals to exempt)` });
    }
  }
  report.check('C6', 'decorative-palette allowlist is exact, scoped and still needed', {
    ok: allowlistFindings.length === 0,
    evidence:
      allowlistFindings.length === 0
        ? [`${allowlisted.length} allowlisted illustration modules, each with header marker + artwork evidence + real paint literals`]
        : allowlistFindings.map((finding) => finding.label),
  });
}
