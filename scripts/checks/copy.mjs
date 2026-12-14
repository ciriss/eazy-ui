// Section F — copy-slop lint over user-visible strings.
//
// The studio positions itself against marketing copy. This lint surfaces the
// banned patterns (exclamation marks, fabricated metrics, superlatives, Chinese
// marketing clichés) in rendered JSX text, copy-bearing props and the primitive
// registry summaries/notes — never in class names or source comments.

import { aggregate, findAll, read } from './lib.mjs';

const BANNED_COPY = [
  { pattern: /!/, label: 'exclamation mark', source: 'copy must state facts, not shout' },
  { pattern: /\b(?:10x|100x|1000x)\b/i, label: 'fabricated multiplier' },
  { pattern: /\b9{2}(?:\.\d+)?%/, label: 'fabricated percentage' },
  {
    pattern:
      /\b(?:revolutionary|best[- ]in[- ]class|game[- ]chang\w*|cutting[- ]edge|state[- ]of[- ]the[- ]art|world[- ]class|unleash\w*|supercharge\w*|blazing(?:ly)?|lightning[- ]fast|seamless(?:ly)?|effortless(?:ly)?)\b/i,
    label: 'marketing superlative',
  },
  { pattern: /(?:一键|颠覆|革命性|领先|极致|赋能|魔法)/, label: 'Chinese marketing cliché' },
];

const RAW_COLOR_IN_COPY = /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/;

const COPY_PROPS = [
  'title',
  'label',
  'description',
  'summary',
  'notes',
  'emptyMessage',
  'ariaLabel',
  'aria-label',
  'placeholder',
  'caption',
  'content',
];

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))
    .replace(/^[ \t]*\/\/.*$/gm, '');
}

/**
 * Conservative JSX text extractor: single-line prose between tags, with code
 * constructs filtered out. Avoids matching TypeScript generics / arrow syntax.
 */
export function extractJsxText(source) {
  const cleaned = stripComments(source);
  const results = [];
  const re = />([^<>{}]+)</g;
  let match;
  while ((match = re.exec(cleaned)) !== null) {
    const text = match[1].replace(/&[a-z]+;/gi, ' ').trim();
    if (!text || text.length > 160) continue;
    if (text.includes('\n')) continue;
    if (/[=;{}[\]\\/]/.test(text)) continue;
    if (/=>|\|\||&&|===/.test(text)) continue;
    if (!/[\p{L}\p{N}]/u.test(text)) continue;
    if (!/^[\p{L}\p{N}\s…·⌘⌥⇧↵⌫—–\-'"’(),.:!?%+&×←→]+$/u.test(text)) continue;
    results.push({ text, line: source.slice(0, match.index).split('\n').length });
  }
  return results;
}

function extractCopyPropValues(source) {
  const cleaned = stripComments(source);
  const results = [];
  const re = new RegExp(
    `(?:^|[\\s{,(])(?:${COPY_PROPS.join('|')})\\s*[:=]\\s*(?:'([^']{1,240})'|"([^"]{1,240})"|\`([^\`]{1,240})\`)`,
    'g',
  );
  let match;
  while ((match = re.exec(cleaned)) !== null) {
    const value = match[1] ?? match[2] ?? match[3];
    if (!value || value.includes('${')) continue;
    results.push({ text: value, line: cleaned.slice(0, match.index).split('\n').length });
  }
  return results;
}

function checkCopy(samples, { allowEmpty = false } = {}) {
  const findings = [];
  for (const sample of samples) {
    for (const banned of BANNED_COPY) {
      if (banned.pattern.test(sample.text)) {
        findings.push({
          ok: false,
          label: `${sample.file}:${sample.line} ${banned.label} in “${sample.text.slice(0, 80)}” — ${banned.source}`,
        });
      }
    }
    if (sample.text.trim().length === 0 && !allowEmpty) {
      findings.push({ ok: false, label: `${sample.file}:${sample.line} empty visible copy` });
    }
  }
  return findings;
}

function checkRawColorsInCopy(samples) {
  return samples
    .filter((sample) => RAW_COLOR_IN_COPY.test(sample.text))
    .map((sample) => ({
      ok: false,
      label: `${sample.file}:${sample.line} raw color in visible copy “${sample.text.slice(0, 80)}” — reference a token instead`,
    }));
}

export function runCopyChecks(report, ctx) {
  const tsxSources = ctx.tsxFiles.map((file) => ({ file, source: read(file) }));

  // F1 — registry summaries + spec notes are factual copy.
  const registryCopy = ctx.primitiveSeeds.map((entry) => ({
    file: entry.file,
    line: entry.line,
    text: entry.summary ?? '',
  }));
  const specCopy = ctx.specEntries.map((entry) => ({
    file: entry.file,
    line: entry.line,
    text: entry.notes ?? '',
  }));
  const sectionCopy = Object.values(ctx.sectionItems)
    .flat()
    .flatMap((entry) => [
      { file: entry.file, line: entry.line, text: entry.summary ?? '' },
      { file: entry.file, line: entry.line, text: entry.notes ?? '' },
    ]);
  const registryFindings = checkCopy([...registryCopy, ...specCopy, ...sectionCopy]);
  report.check(
    'F1',
    'primitive summaries and spec notes are factual, marketing-free copy',
    aggregate(registryFindings, {
      passSummary: `${registryCopy.length} summaries + ${specCopy.length} spec notes + ${sectionCopy.length} section copy strings scanned against ${BANNED_COPY.length} banned patterns`,
    }),
  );

  // F2 — rendered JSX text avoids banned copy.
  const jsxSamples = [];
  for (const { file, source } of tsxSources) {
    for (const sample of extractJsxText(source)) {
      jsxSamples.push({ file, line: sample.line, text: sample.text });
    }
  }
  const jsxFindings = checkCopy(jsxSamples);
  report.check(
    'F2',
    'rendered JSX copy avoids exclamations, metrics and superlatives',
    aggregate(jsxFindings, { passSummary: `${jsxSamples.length} rendered text nodes scanned` }),
  );

  // F3 — copy-bearing props (title/label/description/notes/placeholder…) are clean.
  const propSamples = [];
  for (const { file, source } of tsxSources) {
    for (const sample of extractCopyPropValues(source)) {
      propSamples.push({ file, line: sample.line, text: sample.text });
    }
  }
  const propFindings = checkCopy(propSamples);
  report.check(
    'F3',
    'copy-bearing props stay free of marketing patterns',
    aggregate(propFindings, { passSummary: `${propSamples.length} copy-prop strings scanned` }),
  );

  // F4 — visible copy never leaks implementation color literals.
  const copyColorFindings = checkRawColorsInCopy([...registryCopy, ...specCopy, ...jsxSamples, ...propSamples]);
  report.check('F4', 'visible copy references tokens, not raw color literals', {
    ok: copyColorFindings.length === 0,
    evidence:
      copyColorFindings.length === 0
        ? [`${registryCopy.length + specCopy.length + jsxSamples.length + propSamples.length} visible-copy strings contain no #hex / rgb() / hsl()`]
        : copyColorFindings.map((finding) => finding.label),
  });

  // F5 — no placeholder copy (TODO/Lorem/TBD/XXX) reaches the DOM.
  const placeholderFindings = [];
  for (const sample of [...jsxSamples, ...propSamples]) {
    if (/\b(?:lorem ipsum|todo|tbd|fixme|xxx+)\b/i.test(sample.text)) {
      placeholderFindings.push({ ok: false, label: `${sample.file}:${sample.line} placeholder copy “${sample.text.slice(0, 80)}”` });
    }
  }
  report.check('F5', 'no placeholder copy (TODO/Lorem/TBD) reaches rendered strings', {
    ok: placeholderFindings.length === 0,
    evidence:
      placeholderFindings.length === 0
        ? [`${jsxSamples.length + propSamples.length} rendered/copy-prop strings scanned`]
        : placeholderFindings.map((finding) => finding.label),
  });
}
