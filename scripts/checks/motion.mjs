// Section E — motion-hook contract per component.
//
// The reduced-motion contract requires one code path (`useStudioReducedMotion()`).
// for every animated component, one rim-steering hook for pointer speculars and
// one shared easing vocabulary. These checks verify the wiring per module.

import { aggregate, parseCubicBezier, read } from './lib.mjs';

/**
 * Documented exception: BeforeAfterCurtain drives a bespoke clamped specular on
 * the drag handle itself (pointer value clamped to ±16px around the handle).
 * The generic useMachinedRim hook has no clamp contract, so the custom write is
 * intentional and scoped to that single component.
 */
const RIM_VAR_WRITE_EXCEPTIONS = new Map([
  ['src/components/BeforeAfterCurtain.tsx', 'custom clamped drag-handle specular (±16px) not expressible via useMachinedRim'],
]);

const CONTEXT_FILE = 'src/context/MotionPreferenceContext.tsx';
const HOOKS_FILE = 'src/hooks/useTactilePhysics.ts';

const MOTION_IMPORT = /from 'motion\/react'/;
const REDUCED_HOOK = /useStudioReducedMotion/;

/** Files using motion helpers must route motion through the reduced-motion hook. */
function motionFiles(ctx) {
  return ctx.tsFiles
    .filter((file) => file.endsWith('.tsx') || file.endsWith('.ts'))
    .map((file) => ({ file, source: read(file) }))
    .filter(({ source }) => MOTION_IMPORT.test(source));
}

export function runMotionChecks(report, ctx) {
  const files = motionFiles(ctx);

  // E1 — every motion/react consumer imports the shared reduced-motion hook.
  const e1Findings = files
    .filter(({ source }) => !REDUCED_HOOK.test(source))
    .map(({ file }) => ({ ok: false, label: `${file}: imports motion/react but not useStudioReducedMotion()` }));
  report.check(
    'E1',
    'every motion/react consumer subscribes to useStudioReducedMotion()',
    aggregate(e1Findings, {
      passSummary: `${files.length}/${files.length} motion/react modules import the shared reduced-motion hook`,
    }),
  );

  // E2 — every motion/react consumer actually branches on reducedMotion.
  const e2Findings = files
    .filter(({ source }) => !/reducedMotion/.test(source))
    .map(({ file }) => ({ ok: false, label: `${file}: imports motion but never branches on reducedMotion` }));
  report.check(
    'E2',
    'every motion/react consumer has a reduced-motion branch',
    aggregate(e2Findings, { passSummary: `${files.length}/${files.length} modules branch on reducedMotion` }),
  );

  // E3 — the preference context is the single source of the OS preference.
  const contextSource = read(CONTEXT_FILE);
  const directMatches = [...ctx.tsFiles, ...ctx.tsxFiles]
    .filter((file) => file !== CONTEXT_FILE)
    .map((file) => ({ file, source: read(file) }))
    .filter(({ source }) => /matchMedia\(\s*['"]\(prefers-reduced-motion/.test(source) || /useReducedMotion\s*\(/.test(source));
  const contextOk =
    /from 'motion\/react'/.test(contextSource) &&
    /useReducedMotion/.test(contextSource) &&
    /forcedReducedMotion/.test(contextSource) &&
    /export function MotionPreferenceProvider/.test(contextSource) &&
    /export function useStudioReducedMotion/.test(contextSource) &&
    /export function useMotionPreference/.test(contextSource) &&
    directMatches.length === 0;
  report.check('E3', 'MotionPreferenceContext is the single reduced-motion source', {
    ok: contextOk,
    evidence: contextOk
      ? [
          `${CONTEXT_FILE}: MotionPreferenceProvider = motion useReducedMotion() || Studio forcedReducedMotion`,
          `no direct prefers-reduced-motion matchMedia / useReducedMotion reads outside the context (${ctx.tsFiles.length + ctx.tsxFiles.length} files scanned)`,
        ]
      : [
          directMatches.map(({ file }) => `${file}: bypasses MotionPreferenceContext`),
          `${CONTEXT_FILE}: must export MotionPreferenceProvider / useStudioReducedMotion / useMotionPreference`,
        ].flat(),
  });

  // E4 — every hardcoded easing array matches one of the locked token curves.
  const tokenCurves = ['--ease-spring', '--ease-out', '--ease-in-out']
    .map((name) => parseCubicBezier(ctx.tokens.get(name)))
    .filter(Boolean);
  const easingFindings = [];
  let easingLiteralCount = 0;
  for (const { file, source } of files) {
    for (const { match, line } of [...source.matchAll(/ease:\s*\[([^\]]*)\]/g)].map((match) => ({
      match,
      line: source.slice(0, match.index).split('\n').length,
    }))) {
      easingLiteralCount += 1;
      const values = match[1].split(',').map((part) => Number.parseFloat(part));
      const known = tokenCurves.some(
        (curve) => curve.length === values.length && curve.every((value, index) => value === values[index]),
      );
      if (!known) {
        easingFindings.push({
          ok: false,
          label: `${file}:${line} easing [${values.join(', ')}] is not a token curve (${tokenCurves.map((curve) => `[${curve.join(', ')}]`).join(' / ')})`,
        });
      }
    }
  }
  report.check(
    'E4',
    'hand-written easing arrays only use the locked token curves',
    aggregate(easingFindings, {
      passSummary: `${easingLiteralCount} easing literals all match --ease-spring/out/in-out`,
    }),
  );

  // E5 — rim CSS custom properties are only written by the shared hook.
  const rimVarWrites = [];
  for (const file of ctx.tsxFiles) {
    const source = read(file);
    for (const property of ['--px', '--py', '--rim-opacity', '--pull-x', '--pull-y']) {
      const pattern = new RegExp(`setProperty\\(\\s*['"]${property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`);
      if (pattern.test(source)) {
        rimVarWrites.push({ file, property });
      }
    }
  }
  const badRimWrites = rimVarWrites.filter(
    ({ file }) => file !== HOOKS_FILE && !RIM_VAR_WRITE_EXCEPTIONS.has(file),
  );
  const exceptionEvidence = [...RIM_VAR_WRITE_EXCEPTIONS].map(
    ([file, reason]) => `exception: ${file} — ${reason}`,
  );
  report.check('E5', 'machined rim CSS variables are only written by useTactilePhysics', {
    ok: badRimWrites.length === 0,
    evidence:
      badRimWrites.length === 0
        ? [
            `${HOOKS_FILE}: owns --px/--py/--rim-opacity/--pull-x/--pull-y writes (0 direct writes elsewhere)`,
            ...exceptionEvidence,
          ]
        : badRimWrites.map(({ file, property }) => `${file}: writes ${property} directly`),
  });

  // E6 — every useMachinedRim() call with options disables the rim when the
  // component is disabled/loading (otherwise the specular would still track).
  const rimCallFindings = [];
  let rimCallCount = 0;
  for (const file of ctx.tsxFiles) {
    const source = read(file);
    for (const { match, line } of [...source.matchAll(/useMachinedRim(?:<[^>]*>)?\(\s*\{/g)].map(
      (match) => ({ match, line: source.slice(0, match.index).split('\n').length }),
    )) {
      rimCallCount += 1;
      const open = source.indexOf('{', match.index);
      let depth = 0;
      let end = open;
      for (let i = open; i < source.length; i += 1) {
        if (source[i] === '{') depth += 1;
        if (source[i] === '}') {
          depth -= 1;
          if (depth === 0) {
            end = i;
            break;
          }
        }
      }
      const options = source.slice(open, end);
      if (!/disabled:/.test(options)) {
        rimCallFindings.push({ ok: false, label: `${file}:${line} useMachinedRim() options omit disabled:` });
      }
    }
  }
  report.check(
    'E6',
    'useMachinedRim() call sites disable pointer tracking for disabled/loading',
    aggregate(rimCallFindings, {
      passSummary: `${rimCallCount}/${rimCallCount} useMachinedRim({...}) call sites pass disabled:`,
    }),
  );

  // E7 — the tactile press is opt-in via the shared class; every primitive's
  // six-state CSS relies on it, so the class must exist and be consumed.
  const consumers = ctx.tsxFiles.filter((file) => /tactile-press/.test(read(file)));
  report.check('E7', 'press feedback is consumed via the shared .tactile-press class', {
    ok: consumers.length > 0,
    evidence: [`${consumers.length} component modules use .tactile-press (${consumers.slice(0, 6).join(', ')}…)`],
  });
}
