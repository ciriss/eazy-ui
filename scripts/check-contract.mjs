#!/usr/bin/env node
// Static contract enforcement for the eazy-ui component studio.
//
// Executable design/quality contract for the studio (converted from the pruned
// prose instructions; these checks are now the source of truth):
// locked design tokens, press + reduced-motion wiring, token/typography hygiene,
// registry/spec/type integrity, App wiring, motion-hook usage and copy-slop.
//
// Zero runtime dependencies (Node ESM + fs only). Exits non-zero if any check
// fails. Every check prints PASS/FAIL with `path:line` evidence.
//
// Usage: node scripts/check-contract.mjs

import { createReport } from './checks/lib.mjs';
import { buildContext } from './checks/context.mjs';
import { runTokenChecks } from './checks/tokens.mjs';
import { runInteractionChecks } from './checks/interaction.mjs';
import { runHygieneChecks } from './checks/hygiene.mjs';
import { runContractChecks } from './checks/contracts.mjs';
import { runMotionChecks } from './checks/motion.mjs';
import { runCopyChecks } from './checks/copy.mjs';
import { runCascadeChecks } from './checks/cascade.mjs';

function main() {
  const report = createReport();
  const ctx = buildContext();

  report.section(
    'A. Design-token contract (src/styles/tokens.css)',
    'Locked ladders, accent, semantic signals, type ramp, radii and motion values.',
  );
  runTokenChecks(report, ctx);

  report.section(
    'B. Press + reduced-motion contract (src/index.css)',
    'One press feel, one focus ring, one OS path and one Studio-toggle path.',
  );
  runInteractionChecks(report, ctx);

  report.section(
    'C. Token & typography hygiene (TS/TSX)',
    'No arbitrary px font sizes, no raw color literals outside decorative artwork, micro-only literal radii.',
  );
  runHygieneChecks(report, ctx);

  report.section(
    'D. Registry / spec / type / studio-wiring contract',
    'PrimitiveId ⇄ meta ⇄ spec ⇄ module ⇄ index.ts ⇄ App Stage+Spec, count-agnostic.',
  );
  runContractChecks(report, ctx);

  report.section(
    'E. Motion-hook contract (per component)',
    'useStudioReducedMotion single path, rim hook ownership, token-only easing.',
  );
  runMotionChecks(report, ctx);

  report.section(
    'F. Copy-slop lint (visible strings)',
    'Facts, not marketing: no exclamations, fabricated metrics, superlatives or placeholder copy.',
  );
  runCopyChecks(report, ctx);

  report.section(
    'G. Cascade, state-hover and style-drift contract',
    'Surface utilities cannot override layout; hover cannot wipe selected/error paint; disabled/press/motion/focus/radius stay tokenized.',
  );
  runCascadeChecks(report, ctx);

  const output = report.render();
  console.log(output);
  console.log('');
  if (report.failed > 0) {
    console.log(`✗ contract check failed: ${report.failed} failing check(s).`);
    process.exitCode = 1;
  } else {
    console.log('✓ contract check passed.');
  }
}

main();
