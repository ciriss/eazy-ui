// Shared helpers for the executable contract checks.
//
// Zero dependencies on purpose: `node scripts/check-contract.mjs` must run
// anywhere the repo can be cloned, before `pnpm install` if necessary.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SRC = 'src';

export function toRepoPath(absolutePath) {
  return path.relative(ROOT, absolutePath).split(path.sep).join('/');
}

const readCache = new Map();
const stringLineOffsets = new Map();

export function read(repoPath) {
  let text = readCache.get(repoPath);
  if (text === undefined) {
    text = fs.readFileSync(path.join(ROOT, repoPath), 'utf8');
    readCache.set(repoPath, text);
  }
  return text;
}

export function clearReadCache() {
  readCache.clear();
  stringLineOffsets.clear();
}

function getLineOffsets(text) {
  let offsets = stringLineOffsets.get(text);
  if (offsets) return offsets;
  offsets = [];
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) offsets.push(i);
  }
  if (stringLineOffsets.size > 512) stringLineOffsets.clear();
  stringLineOffsets.set(text, offsets);
  return offsets;
}

export function exists(repoPath) {
  return fs.existsSync(path.join(ROOT, repoPath));
}

export function walk(repoDir, extensions) {
  const start = path.join(ROOT, repoDir);
  const out = [];
  const visit = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const child = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === 'dist') continue;
        visit(child);
      } else if (!extensions || extensions.some((ext) => entry.name.endsWith(ext))) {
        out.push(toRepoPath(child));
      }
    }
  };
  visit(start);
  return out.sort();
}

export function lineOf(text, index) {
  const offsets = getLineOffsets(text);
  let lo = 0;
  let hi = offsets.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (offsets[mid] < index) lo = mid + 1;
    else hi = mid;
  }
  return lo + 1;
}

/** All regex matches with their 1-based line number. */
export function findAll(text, regex) {
  const matches = [];
  const flags = regex.flags.includes('g') ? regex.flags : `${regex.flags}g`;
  const re = new RegExp(regex.source, flags);
  let match;
  while ((match = re.exec(text)) !== null) {
    matches.push({ match, line: lineOf(text, match.index), index: match.index });
    if (match[0].length === 0) re.lastIndex += 1;
  }
  return matches;
}

export function findFirstLine(text, needle) {
  const index = text.indexOf(needle);
  return index === -1 ? null : lineOf(text, index);
}

/** `file:line` evidence helper. */
export function location(repoPath, text, needle) {
  const line = typeof needle === 'number' ? needle : findFirstLine(text, needle);
  return line === null ? repoPath : `${repoPath}:${line}`;
}

/**
 * Parses `--token: value;` declarations, tolerating multi-line values
 * (shadow stacks in tokens.css) and trailing comments.
 */
export function parseCssVariables(css) {
  const vars = new Map();
  const re = /(--[a-z0-9-]+)\s*:\s*([\s\S]*?);/gi;
  let match;
  while ((match = re.exec(css)) !== null) {
    vars.set(match[1], match[2].replace(/\s+/g, ' ').trim());
  }
  return vars;
}

export function parseOklchLightness(value) {
  const match = /oklch\(\s*([\d.]+)%/.exec(value ?? '');
  return match ? Number.parseFloat(match[1]) : null;
}

export function parseCubicBezier(value) {
  const match = /cubic-bezier\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)/.exec(
    value ?? '',
  );
  return match ? match.slice(1, 5).map(Number) : null;
}

/** Extracts simple string-literal union members after `export type Name =`. */
export function parseStringUnion(text, typeName) {
  const start = text.indexOf(`export type ${typeName} =`);
  if (start === -1) return [];
  const end = text.indexOf(';', start);
  if (end === -1) return [];
  const body = text.slice(start, end);
  return [...body.matchAll(/'([^']+)'/g)].map((match) => match[1]);
}

/** Extracts string values for a `key: value` block (single-level object). */
export function parseObjectStringValues(text, startMarker) {
  const start = text.indexOf(startMarker);
  if (start === -1) return new Map();
  const values = new Map();
  const re = /^\s{2}'?([a-z0-9-]+)'?\s*:\s*'([^']*)'/gim;
  const block = text.slice(start);
  let match;
  while ((match = re.exec(block)) !== null) {
    values.set(match[1], match[2]);
    if (match[0].length === 0) break;
  }
  return values;
}

/**
 * Collects PASS/FAIL results and prints them grouped by section. Every result
 * carries evidence lines (`path:line`) so a failure is actionable.
 */
export function createReport() {
  const sections = [];
  let current = null;
  const totals = { passed: 0, failed: 0 };

  return {
    section(title, note) {
      current = { title, note, results: [] };
      sections.push(current);
    },
    check(id, title, outcome) {
      if (!current) throw new Error(`check ${id} recorded before any section`);
      const ok = Boolean(outcome.ok);
      const evidence = (Array.isArray(outcome.evidence) ? outcome.evidence : [outcome.evidence])
        .filter(Boolean)
        .flat();
      if (ok) totals.passed += 1;
      else totals.failed += 1;
      current.results.push({ id, title, ok, evidence });
    },
    get failed() {
      return totals.failed;
    },
    render() {
      const lines = [];
      for (const section of sections) {
        lines.push('');
        lines.push(`── ${section.title} ${'─'.repeat(Math.max(4, 64 - section.title.length))}`);
        if (section.note) lines.push(`   ${section.note}`);
        for (const result of section.results) {
          lines.push(`${result.ok ? 'PASS' : 'FAIL'}  ${result.id.padEnd(4)} ${result.title}`);
          for (const item of result.evidence) lines.push(`        ${item}`);
        }
      }
      lines.push('');
      lines.push(
        `${totals.passed} passed, ${totals.failed} failed, ${totals.passed + totals.failed} checks total`,
      );
      return lines.join('\n');
    },
  };
}

/** Aggregates many item findings into one PASS/FAIL outcome. */
export function aggregate(items, { passSummary, maxEvidence = 12 } = {}) {
  const failures = items.filter((item) => !item.ok);
  if (failures.length === 0) {
    return { ok: true, evidence: passSummary ? [passSummary] : [] };
  }
  const evidence = failures.slice(0, maxEvidence).map((item) => item.label);
  if (failures.length > maxEvidence) {
    evidence.push(`… ${failures.length - maxEvidence} more`);
  }
  return { ok: false, evidence };
}

/** oklch(...) → { l, c, h, a } (l in 0..1, a in 0..1). Null when not an oklch literal. */
export function parseOklch(value) {
  const match = /oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)/.exec(
    value ?? '',
  );
  if (!match) return null;
  return {
    l: Number.parseFloat(match[1]) / 100,
    c: Number.parseFloat(match[2]),
    h: Number.parseFloat(match[3]),
    a: match[4] === undefined ? 1 : Number.parseFloat(match[4]),
  };
}

/** #rrggbb → encoded sRGB triple in 0..1. Null when not a 6-digit hex literal. */
export function parseHexSrgb(value) {
  const match = /^#([0-9a-f]{6})$/i.exec((value ?? '').trim());
  if (!match) return null;
  const int = Number.parseInt(match[1], 16);
  return [((int >> 16) & 255) / 255, ((int >> 8) & 255) / 255, (int & 255) / 255];
}

/** OKLCH → encoded sRGB triple in 0..1. */
export function oklchToSrgb(color) {
  const { l, c, h } = color;
  const radians = (h * Math.PI) / 180;
  const a = c * Math.cos(radians);
  const b = c * Math.sin(radians);
  const lp = l + 0.3963377774 * a + 0.2158037573 * b;
  const mp = l - 0.1055613458 * a - 0.0638541728 * b;
  const sp = l - 0.0894841775 * a - 1.291485548 * b;
  const l3 = lp ** 3;
  const m3 = mp ** 3;
  const s3 = sp ** 3;
  const r = 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const g = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const bl = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;
  const encode = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
  return [encode(r), encode(g), encode(bl)].map((channel) => Math.min(1, Math.max(0, channel)));
}

/** WCAG relative luminance for an encoded sRGB triple. */
export function relativeLuminance(rgb) {
  const linear = rgb.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

/** WCAG contrast ratio between an oklch() or #hex foreground and background. */
export function contrastRatio(foreground, background) {
  const fg = parseOklch(foreground) ?? parseHexSrgb(foreground);
  const bg = parseOklch(background) ?? parseHexSrgb(background);
  if (!fg || !bg) return null;
  const fgAlpha = Array.isArray(fg) ? 1 : Math.min(1, Math.max(0, fg.a));
  const fgBase = Array.isArray(fg) ? fg : oklchToSrgb(fg);
  const bgRgb = Array.isArray(bg) ? bg : oklchToSrgb(bg);
  // Composite translucent foreground over opaque background before measuring luminance.
  const fgRgb =
    fgAlpha < 1
      ? fgBase.map((channel, index) => channel * fgAlpha + bgRgb[index] * (1 - fgAlpha))
      : fgBase;
  const a = relativeLuminance(fgRgb);
  const b = relativeLuminance(bgRgb);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** Extracts the brace-balanced body of the first rule matching `selector`. */
export function cssBlock(css, selector) {
  const start = css.indexOf(selector);
  if (start === -1) return '';
  const bodyStart = css.indexOf('{', start);
  if (bodyStart === -1) return '';
  let depth = 0;
  for (let index = bodyStart; index < css.length; index += 1) {
    if (css[index] === '{') depth += 1;
    if (css[index] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(bodyStart + 1, index);
    }
  }
  return '';
}
