// Section D — registry, spec, type and studio-wiring contract.
//
// The primitive count is intentionally derived from the sources, never
// hardcoded: adding primitive #33 correctly must keep every check green.
// What is enforced is integrity: one id per meta/spec/module, sequential padded
// indices by registry order, exhaustive categories, complete App wiring and an
// exhaustive six-state toolbar record.

import fs from 'node:fs';
import path from 'node:path';

import { aggregate, exists, findAll, read, walk, ROOT } from './lib.mjs';
import { componentModuleFor, INTERNAL_COMPONENT_MODULES } from './context.mjs';

/**
 * Documented exception: CommandPalette is a portal overlay whose Stage specimen
 * is a launcher button, not the overlay itself. It exposes open/onClose instead
 * of forcedState; its six-state coverage is asserted by the overlay's own
 * open/close/focus contract, not by the static forced-state plumbing.
 */
const SIX_STATE_EXEMPT_MODULES = new Map([['CommandPalette.tsx', 'portal overlay: Stage specimen is a launcher button']]);

const EXPECTED_PADDED_INDEX = (position) => String(position + 1).padStart(2, '0');

export function runContractChecks(report, ctx) {
  const ids = ctx.primitiveIds;
  const idSet = new Set(ids);

  // D1 — the PrimitiveId union itself is unique and non-empty.
  const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
  report.check('D1', 'PrimitiveId union has unique, non-empty members', {
    ok: ids.length > 0 && duplicateIds.length === 0,
    evidence: [
      `src/types/studio.ts: ${ids.length} primitive ids in the union`,
      ...duplicateIds.map((id) => `duplicate id: ${id}`),
    ],
  });

  // D2 — registry seed integrity. Indices are derived from registry order in
  // primitives.ts, so the static contract checks the seeds (one per id, valid
  // category, available, named, summarized) and the derivation expression.
  const d2Findings = [];
  const seedIds = ctx.primitiveSeeds.map((entry) => entry.id);
  for (const id of ids) {
    const count = seedIds.filter((candidate) => candidate === id).length;
    if (count !== 1) {
      d2Findings.push({
        ok: false,
        label: `registry: '${id}' has ${count} seed metas (expected 1)`,
      });
    }
  }
  for (const seed of ctx.primitiveSeeds) {
    if (!idSet.has(seed.id)) {
      d2Findings.push({ ok: false, label: `${seed.file}:${seed.line} seed '${seed.id}' is not in PrimitiveId` });
    }
    if (!ctx.primitiveCategories.includes(seed.category)) {
      d2Findings.push({
        ok: false,
        label: `${seed.file}:${seed.line} '${seed.id}' category '${seed.category}' is not in PrimitiveCategory`,
      });
    }
    if (seed.available !== 'true') {
      d2Findings.push({ ok: false, label: `${seed.file}:${seed.line} '${seed.id}' must be available: true` });
    }
    if (!seed.name || !seed.summary) {
      d2Findings.push({ ok: false, label: `${seed.file}:${seed.line} '${seed.id}' missing name or summary` });
    }
  }
  const categoryLabelsStart = ctx.primitivesSource.indexOf('export const CATEGORY_LABELS');
  const categoryLabelsBlock = ctx.primitivesSource.slice(
    categoryLabelsStart,
    ctx.primitivesSource.indexOf('};', categoryLabelsStart),
  );
  const definedCategories = [...categoryLabelsBlock.matchAll(/^\s*'?([A-Z][A-Z &]*)'?:\s*'[^']*'/gm)].map(
    (match) => match[1].trim(),
  );
  const usedCategories = [...new Set(ctx.primitiveSeeds.map((entry) => entry.category))];
  const categoryIntegrity =
    ctx.primitiveCategories.length > 0 &&
    ctx.primitiveCategories.every((category) => definedCategories.includes(category)) &&
    definedCategories.every((category) => ctx.primitiveCategories.includes(category)) &&
    usedCategories.every((category) => ctx.primitiveCategories.includes(category));
  if (!categoryIntegrity) {
    d2Findings.push({
      ok: false,
      label: `CATEGORY_LABELS (${definedCategories.join(', ')}) does not exactly cover PrimitiveCategory (${ctx.primitiveCategories.join(', ')})`,
    });
  }
  const derivationOk =
    /export const STUDIO_PRIMITIVES:\s*PrimitiveMeta\[\]\s*=\s*\[\.\.\.BASE_META,\s*\.\.\.NEW_PRIMITIVE_META\]\.map\(/.test(
      ctx.primitivesSource,
    ) &&
    /String\(position \+ 1\)\.padStart\(2, '0'\)/.test(ctx.primitivesSource) &&
    ctx.primitiveSeeds.length === ids.length;
  if (!derivationOk) {
    d2Findings.push({
      ok: false,
      label: 'src/data/primitives.ts: STUDIO_PRIMITIVES must derive indices from [...BASE_META, ...NEW_PRIMITIVE_META]',
    });
  }
  report.check(
    'D2',
    'registry seeds: one meta per id, available, exhaustive categories, derived padded indices',
    {
      ok: d2Findings.length === 0,
      evidence:
        d2Findings.length === 0
          ? [
              `${ctx.primitiveSeeds.length} seed metas across BASE_META + NEW_PRIMITIVE_META; indices derived 01..${EXPECTED_PADDED_INDEX(ctx.primitiveSeeds.length - 1)} in registry order; categories {${usedCategories.join(', ')}}`,
            ]
          : d2Findings.map((finding) => finding.label),
    },
  );

  // D3 — PRIMITIVE_SPECS is built from a typed base + one typed record per new
  // group, and the merge is exhaustive over PrimitiveId at compile time.
  const d3Findings = [];
  const baseTyped = /const BASE_SPECS:\s*Record<Exclude<PrimitiveId, NewPrimitiveId>,\s*PrimitiveSpec>/.test(
    ctx.primitivesSource,
  );
  const mergedTyped =
    /const NEW_SPECS:\s*Record<NewPrimitiveId,\s*PrimitiveSpec>/.test(ctx.primitivesSource) &&
    /export const PRIMITIVE_SPECS:\s*Record<PrimitiveId,\s*PrimitiveSpec>/.test(ctx.primitivesSource);
  const fragmentFiles = walk('src/data/specs', ['.ts']);
  const untypedFragments = fragmentFiles.filter(
    (file) => !/Record<[A-Za-z0-9_|'\s]+,\s*PrimitiveSpec>/.test(read(file)),
  );
  if (!baseTyped) {
    d3Findings.push({ ok: false, label: 'src/data/primitives.ts: BASE_SPECS must be Record<Exclude<PrimitiveId, NewPrimitiveId>, PrimitiveSpec>' });
  }
  if (!mergedTyped) {
    d3Findings.push({ ok: false, label: 'src/data/primitives.ts: NEW_SPECS + PRIMITIVE_SPECS typed Record<PrimitiveId | NewPrimitiveId, PrimitiveSpec>' });
  }
  for (const file of untypedFragments) {
    d3Findings.push({ ok: false, label: `${file}: spec fragment must type its Record<GroupId, PrimitiveSpec>` });
  }
  const specKeyCounts = new Map();
  for (const entry of ctx.specEntries) {
    specKeyCounts.set(entry.id, (specKeyCounts.get(entry.id) ?? 0) + 1);
  }
  for (const id of ids) {
    const count = specKeyCounts.get(id) ?? 0;
    if (count !== 1) {
      d3Findings.push({ ok: false, label: `specs: '${id}' has ${count} spec entries (expected 1)` });
    }
  }
  for (const entry of ctx.specEntries) {
    if (!idSet.has(entry.id)) {
      d3Findings.push({ ok: false, label: `${entry.file}:${entry.line} spec '${entry.id}' is not a PrimitiveId` });
    }
    if (entry.props.length === 0) {
      d3Findings.push({ ok: false, label: `${entry.file}:${entry.line} spec '${entry.id}' documents no props` });
    }
    if (!entry.notes || entry.notes.trim().length === 0) {
      d3Findings.push({ ok: false, label: `${entry.file}:${entry.line} spec '${entry.id}' has empty notes` });
    }
    if (/name:\s*''|type:\s*''|description:\s*''/.test(entry.body)) {
      d3Findings.push({ ok: false, label: `${entry.file}:${entry.line} spec '${entry.id}' has an empty prop field` });
    }
  }
  report.check(
    'D3',
    'PRIMITIVE_SPECS: typed base + typed group fragments, props + notes for every id',
    {
      ok: d3Findings.length === 0,
      evidence:
        d3Findings.length === 0
          ? [
              `${ctx.specEntries.length} specs across ${1 + fragmentFiles.length} typed modules (base + ${fragmentFiles.length} groups); every id has props + notes`,
            ]
          : d3Findings.map((finding) => finding.label),
    },
  );

  // D4 — one component module per primitive id, and every public module is
  // re-exported from the package entry (src/index.ts).
  const d4Findings = [];
  for (const id of ids) {
    const modulePath = componentModuleFor(id);
    if (!fs.existsSync(path.join(ROOT, modulePath))) {
      d4Findings.push({ ok: false, label: `missing primitive module ${modulePath} for '${id}'` });
    }
  }
  for (const file of ctx.publicComponentFiles) {
    const moduleName = file.split('/').pop().replace(/\.tsx$/, '');
    const exportPath = `./components/${moduleName}`;
    if (!ctx.indexSource.includes(`from '${exportPath}'`)) {
      d4Findings.push({ ok: false, label: `src/index.ts: public component module '${moduleName}' is not re-exported` });
    }
  }
  report.check(
    'D4',
    'every PrimitiveId maps to one component module; public modules are re-exported from src/index.ts',
    aggregate(d4Findings, {
      passSummary: `${ids.length} primitive modules exist; ${ctx.publicComponentFiles.length} public component modules re-exported from src/index.ts`,
    }),
  );

  // D5 — index.ts export paths all resolve, and studio registries / demo data / internal modules stay private.
  const d5Findings = [];
  for (const { match } of findAll(ctx.indexSource, /from\s+'(\.[^']+)'/g)) {
    const specifier = match[1];
    const candidates = [specifier, `${specifier}.ts`, `${specifier}.tsx`, `${specifier}/index.ts`];
    const resolved = candidates.some((candidate) =>
      fs.existsSync(path.join(ROOT, 'src', path.normalize(candidate))),
    );
    if (!resolved) {
      d5Findings.push({ ok: false, label: `src/index.ts: export path '${specifier}' does not resolve` });
    }
    const compMatch = /^\.\/components\/([^/]+)$/.exec(specifier);
    if (compMatch && INTERNAL_COMPONENT_MODULES.has(`${compMatch[1]}.tsx`)) {
      d5Findings.push({ ok: false, label: `src/index.ts: internal or merged component '${specifier}' must not be public` });
    }
  }
  for (const { match } of findAll(ctx.indexSource, /\b(STATE_OPTIONS|LIBRARY_ENTRIES|DEFAULT_[A-Z_]+)\b/g)) {
    d5Findings.push({ ok: false, label: `src/index.ts: studio registry or demo data '${match[1]}' must not be public` });
  }
  for (const { match } of findAll(ctx.indexSource, /from\s+'(\.\/(?:screens|blocks|illustrations|motion|data\/library|data\/primitives|types\/library|types\/studio|hooks|context\/MotionPreferenceContext)\/?[^']*)'/g)) {
    d5Findings.push({ ok: false, label: `src/index.ts: studio-only module '${match[1]}' must not be public` });
  }
  report.check(
    'D5',
    'src/index.ts export paths resolve and studio registries / demo data stay private',
    aggregate(d5Findings, {
      passSummary: `all ${findAll(ctx.indexSource, /from\s+'(\.[^']+)'/g).length} public export paths resolve; no studio registries or demo data exported`,
    }),
  );

  // D6 — every primitive has a stage renderer in the central typed maps, and
  // the shell exposes the observable stage/spec attributes the browser
  // verifier depends on.
  const d6Findings = [];
  const readStageKeys = (file) =>
    [...read(file).matchAll(/^\s{2,4}'?([a-z][a-z0-9-]+)'?:\s*\(\{/gm)].map((match) => match[1]);
  const existingStageKeys = new Set([
    ...readStageKeys('src/studio/PrimitiveStage.tsx'),
    ...readStageKeys('src/studio/stages/base-primitives.tsx'),
  ]);
  const newStageKeys = new Set(
    walk('src/studio/stages', ['.tsx'])
      .filter(
        (file) =>
          !file.endsWith('types.ts') &&
          !file.endsWith('base-primitives.tsx') &&
          !file.endsWith('new-primitives.tsx') &&
          !file.endsWith('new-primitives.ts'),
      )
      .flatMap((file) => readStageKeys(file)),
  );
  const stageKeys = new Set([...existingStageKeys, ...newStageKeys]);
  for (const id of ids) {
    if (!stageKeys.has(id)) {
      d6Findings.push({ ok: false, label: `no stage renderer for '${id}' in src/studio/**` });
    }
  }
  const stageTyped = /Record<Exclude<PrimitiveId,\s*NewPrimitiveId>,\s*StageRenderer>/.test(
    read('src/studio/PrimitiveStage.tsx'),
  );
  const newStagesTyped =
    /Record<NewPrimitiveId,\s*StageRenderer>/.test(read('src/studio/stages/new-primitives.ts'));
  if (!stageTyped) {
    d6Findings.push({
      ok: false,
      label: 'src/studio/PrimitiveStage.tsx: existing stage renderer map must be Record<Exclude<PrimitiveId, NewPrimitiveId>, StageRenderer>',
    });
  }
  if (!newStagesTyped) {
    d6Findings.push({
      ok: false,
      label: 'src/studio/stages/new-primitives.ts: NEW_STAGES must be Record<NewPrimitiveId, StageRenderer>',
    });
  }
  const appSource = ctx.appSource;
  if (!/data-stage-component=\{route\.itemId/.test(appSource)) {
    d6Findings.push({ ok: false, label: 'src/App.tsx: stage route must expose data-stage-component={route.itemId}' });
  }
  if (!/<PrimitiveStage/.test(appSource) || !/<SpecDetail/.test(appSource)) {
    d6Findings.push({ ok: false, label: 'src/App.tsx: stage/spec routes must render the central PrimitiveStage + SpecDetail' });
  }
  if (!/data-spec-section=\{itemId\}/.test(read('src/studio/SpecDetail.tsx'))) {
    d6Findings.push({ ok: false, label: 'src/studio/SpecDetail.tsx: spec route must expose data-spec-section={itemId}' });
  }
  report.check(
    'D6',
    'every primitive has a typed stage renderer; shell exposes stage + spec observables',
    aggregate(d6Findings, {
      passSummary: `${ids.length}/${ids.length} ids covered by ${existingStageKeys.size} base + ${newStageKeys.size} expansion stage renderers; central maps typed; data-stage-component + data-spec-section wired`,
    }),
  );

  // D7 — STATE_OPTIONS is an exhaustive Record<InteractiveState, string>, used by
  // the Studio toolbar (no duplicate hardcoded state table in App.tsx).
  const d7Findings = [];
  if (!/export const STATE_OPTIONS:\s*Record<InteractiveState,\s*string>/.test(ctx.studioTypes)) {
    d7Findings.push({
      ok: false,
      label: 'src/types/studio.ts: STATE_OPTIONS must be typed Record<InteractiveState, string>',
    });
  }
  const stateKeys = ctx.stateOptionKeys.map((option) => option.id);
  if (stateKeys.length !== ctx.interactiveStates.length || stateKeys.some((key, index) => key !== ctx.interactiveStates[index])) {
    d7Findings.push({
      ok: false,
      label: `src/types/studio.ts: STATE_OPTIONS keys [${stateKeys.join(', ')}] must exactly match InteractiveState [${ctx.interactiveStates.join(', ')}]`,
    });
  }
  const labels = ctx.stateOptionKeys.map((option) => option.label);
  if (new Set(labels).size !== labels.length || labels.some((label) => label.length === 0)) {
    d7Findings.push({ ok: false, label: 'src/types/studio.ts: STATE_OPTIONS labels must be non-empty and unique' });
  }
  if (!/from '\.\/types\/studio'/.test(ctx.appSource) || !/STATE_OPTIONS/.test(ctx.appSource)) {
    d7Findings.push({ ok: false, label: 'src/App.tsx: Studio toolbar must render the typed STATE_OPTIONS record' });
  }
  if (/const STATE_OPTIONS\s*:/.test(ctx.appSource)) {
    d7Findings.push({ ok: false, label: 'src/App.tsx: local STATE_OPTIONS table duplicates the typed record' });
  }
  report.check('D7', 'STATE_OPTIONS is exhaustive and drives the Studio six-state toolbar', {
    ok: d7Findings.length === 0,
    evidence:
      d7Findings.length === 0
        ? [
            `src/types/studio.ts: Record<InteractiveState, string> with ${stateKeys.length} labels [${ctx.stateOptionKeys.map((option) => `${option.id}=${option.label}`).join(', ')}]`,
            'src/App.tsx: toolbar derives its buttons from STATE_OPTIONS',
          ]
        : d7Findings.map((finding) => finding.label),
  });

  // D8 — six-state plumbing: forced state is studio-internal. Every primitive
  // module reads it from useForcedState() (the ForcedState context the Studio
  // stage provides) and pushes it to the DOM (data-state) or delegates it to
  // children through a <ForcedState> wrapper; no public component may declare
  // forcedState in its props. Leaf modules that render data-state must
  // implement the loading/disabled behavior themselves.
  const d8Findings = [];
  for (const id of ids) {
    const moduleName = componentModuleFor(id).split('/').pop();
    if (SIX_STATE_EXEMPT_MODULES.has(moduleName)) continue;
    const source = read(componentModuleFor(id));
    const readsForcedState = /useForcedState\(\)/.test(source);
    const emitsState = /data-state=\{/.test(source);
    const delegatesState = /<ForcedState[\s>]/.test(source);
    if (!readsForcedState) {
      d8Findings.push({ ok: false, label: `${componentModuleFor(id)}: missing useForcedState() read` });
    }
    if (!emitsState && !delegatesState) {
      d8Findings.push({
        ok: false,
        label: `${componentModuleFor(id)}: forced state neither rendered as data-state nor delegated via <ForcedState>`,
      });
    }
    if (emitsState && (!/'loading'/.test(source) || !/'disabled'/.test(source))) {
      d8Findings.push({
        ok: false,
        label: `${componentModuleFor(id)}: data-state leaf must implement 'loading' and 'disabled' behavior`,
      });
    }
  }
  for (const file of walk('src/components', ['.tsx'])) {
    const source = read(file);
    if (/forcedState\?\?:\s*InteractiveState/.test(source)) {
      d8Findings.push({
        ok: false,
        label: `${file}: declares forcedState in props — forced state is studio-internal (useForcedState)`,
      });
    }
  }
  const exemptionEvidence = [...SIX_STATE_EXEMPT_MODULES].map(
    ([moduleName, reason]) => `exception: ${moduleName} (${reason})`,
  );
  report.check(
    'D8',
    'six-state plumbing reaches the DOM for every primitive (useForcedState / data-state / delegated <ForcedState>)',
    aggregate(d8Findings, {
      passSummary: `${ids.length - SIX_STATE_EXEMPT_MODULES.size} primitive modules read useForcedState() and expose it; no src/components props declare forcedState; ${exemptionEvidence.join('; ')}`,
    }),
  );
  // D9 — the four non-component sections: ids, metadata and plate modules are
  // complete and unique across the whole library.
  const SECTION_MODULE_DIRS = {
    screens: 'src/screens',
    blocks: 'src/blocks',
    illustrations: 'src/illustrations',
    motion: 'src/motion',
  };
  const pascal = (id) =>
    id
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('');
  const d9Findings = [];
  const allLibraryIds = new Set(ids);
  for (const [section, unionIds] of Object.entries(ctx.sectionUnions)) {
    const metas = ctx.sectionItems[section];
    const metaIds = metas.map((entry) => entry.id);
    if (unionIds.length === 0) {
      d9Findings.push({ ok: false, label: `src/types/library.ts: ${section} id union is empty` });
    }
    for (const id of unionIds) {
      const count = metaIds.filter((candidate) => candidate === id).length;
      if (count !== 1) {
        d9Findings.push({ ok: false, label: `data/library.ts: ${section} '${id}' has ${count} metas (expected 1)` });
      }
      const modulePath = `${SECTION_MODULE_DIRS[section]}/${pascal(id)}.tsx`;
      if (!exists(modulePath)) {
        d9Findings.push({ ok: false, label: `missing ${section} plate module ${modulePath} for '${id}'` });
      }
      if (allLibraryIds.has(id)) {
        d9Findings.push({ ok: false, label: `library id '${id}' collides with a component primitive id` });
      }
      allLibraryIds.add(id);
    }
    for (const meta of metas) {
      if (!unionIds.includes(meta.id)) {
        d9Findings.push({ ok: false, label: `${meta.file}:${meta.line} '${meta.id}' is not in the ${section} union` });
      }
      if (!meta.name || !meta.summary || !meta.notes) {
        d9Findings.push({ ok: false, label: `${meta.file}:${meta.line} '${meta.id}' missing name/summary/notes` });
      }
    }
  }
  const stageMapSource = read('src/studio/LibraryStage.tsx');
  const registeredPlateIds = [
    ...stageMapSource.matchAll(/^  '?([a-z][a-z0-9-]+)'?:\s*[A-Z][A-Za-z0-9]+,$/gm),
  ].map((match) => match[1]);
  for (const [section, unionIds] of Object.entries(ctx.sectionUnions)) {
    for (const id of unionIds) {
      if (!registeredPlateIds.includes(id)) {
        d9Findings.push({ ok: false, label: `src/studio/LibraryStage.tsx: '${id}' (${section}) is not registered` });
      }
    }
  }
  const libraryDataOk =
    /export const LIBRARY_ENTRIES: LibraryEntry\[\] = \[/.test(ctx.libraryDataSource) &&
    /STUDIO_PRIMITIVES\.map/.test(ctx.libraryDataSource) &&
    /export const LIBRARY_TOTAL = LIBRARY_ENTRIES\.length/.test(ctx.libraryDataSource) &&
    !/LIBRARY_TOTAL\s*=\s*\d+/.test(ctx.libraryDataSource);
  if (!libraryDataOk) {
    d9Findings.push({
      ok: false,
      label: 'src/data/library.ts: LIBRARY_ENTRIES must be derived from STUDIO_PRIMITIVES + section registries, total computed (never hardcoded)',
    });
  }
  report.check(
    'D9',
    'library sections: id unions, metadata, plate modules and central stage registration are complete',
    aggregate(d9Findings, {
      passSummary: `${Object.values(ctx.sectionUnions).reduce((total, list) => total + list.length, 0)} section items across screens/blocks/illustrations/motion; ${registeredPlateIds.length} plates registered; library total derived`,
    }),
  );

  // D10 — the shell exposes the library index surface and routes every section
  // item through the central plate renderer + spec sheet.
  const d10Findings = [];
  if (!/data-library-card=/.test(read('src/studio/LibraryIndex.tsx'))) {
    d10Findings.push({ ok: false, label: 'src/studio/LibraryIndex.tsx: cards must expose data-library-card' });
  }
  if (!/ariaLabel="Filter by library section"/.test(read('src/studio/LibraryIndex.tsx'))) {
    d10Findings.push({ ok: false, label: 'src/studio/LibraryIndex.tsx: section filter group with aria-label is required' });
  }
  for (const marker of ['<LibraryIndex', '<LibraryStage', '<SpecDetail']) {
    if (!ctx.appSource.includes(marker)) {
      d10Findings.push({ ok: false, label: `src/App.tsx: missing ${marker}` });
    }
  }
  if (!/\[data-library-card\]|data-library-card/.test(read('src/studio/LibraryIndex.tsx'))) {
    d10Findings.push({ ok: false, label: 'src/studio/LibraryIndex.tsx: library card attribute missing' });
  }
  report.check(
    'D10',
    'library index + section routing are wired into the shell with observable attributes',
    aggregate(d10Findings, {
      passSummary: 'LibraryIndex exposes data-library-card + section filter; App routes library, plate stage and spec views',
    }),
  );

}
