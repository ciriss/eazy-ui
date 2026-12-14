// Parses the shared sources once so every check module reads the same facts.

import {
  SRC,
  cssBlock,
  exists,
  lineOf,
  parseCssVariables,
  parseStringUnion,
  read,
  walk,
} from './lib.mjs';

/** Files whose literal paint colors are explicitly allowlisted (see hygiene). */
export const ALLOWLIST_MARKER = 'token-lint-allow: decorative SVG illustration palette';

export const COMPONENT_DIR = `${SRC}/components`;
export const INTERNAL_COMPONENT_MODULES = new Set([
  // Studio composite specimens
  'SpecimenStage.tsx',
  'GeneralSpecimens.tsx',
  'ComposedShowcase.tsx',
  // Media / Studio showcase-only modules
  'AudioTrackChip.tsx',
  'BeforeAfterCurtain.tsx',
  'ChatStream.tsx',
  'CommandPalette.tsx',
  'ContactSheet.tsx',
  'ExportSheet.tsx',
  'FilmstripScrubber.tsx',
  'ModelPicker.tsx',
  'PixelLoader.tsx',
  'PromptBox.tsx',
  'PromptLibrary.tsx',
  'RenderPipelineBar.tsx',
  'RevisionStack.tsx',
  'RunControls.tsx',
  'SourceMap.tsx',
  'SquircleReelCard.tsx',
  'StageCapsule.tsx',
  'TasteDnaCard.tsx',
  'ThinkingTrace.tsx',
  'TraceSidebar.tsx',
  // Merged / bundled primitives
  'AgentTree.tsx',
  'DecisionCard.tsx',
  'NotificationStack.tsx',
  'Pagination.tsx',
  'RecoveryState.tsx',
  'ThinkingLoader.tsx',
  'UndoToast.tsx',
]);

/** PascalCase primitive ids map 1:1 to component modules (`data-table` -> DataTable). */
export function componentModuleFor(id) {
  const pascal = id
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  return `${COMPONENT_DIR}/${pascal}.tsx`;
}

/**
 * Parses registry seed objects from a module's array literal. Seeds carry no
 * `index`: the Studio derives it from registry order, so the contract checks
 * seed integrity and verifies the derivation separately.
 */
function parseSeedArray(source, file, marker) {
  const start = source.indexOf(marker);
  if (start === -1) return [];
  const end = source.indexOf('\n];', start);
  const block = source.slice(start, end === -1 ? source.length : end);
  return [...block.matchAll(/  \{\n([\s\S]*?)\n  \},?/g)].map((entry) => {
    const fields = {};
    for (const match of entry[1].matchAll(
      /^    (id|name|category|summary|available|keys):\s*(?:'([^']*)'|(true|false)),?$/gm,
    )) {
      fields[match[1]] = match[2] ?? match[3];
    }
    fields.file = file;
    fields.line = lineOf(source, start + entry.index);
    return fields;
  });
}

/**
 * Parses spec records: the hand-written BASE_SPECS record plus one file per
 * newly added group under src/data/specs. Returns every spec key with its file,
 * line, props and notes so copy/typing checks can inspect the merged set.
 */
/**
 * Parses one non-component section registry (SCREEN_ITEMS, BLOCK_ITEMS, ...)
 * from src/data/library.ts. Section metadata is authored as full sentences so
 * the copy lint can scan summaries and build notes.
 */
function parseSectionItems(source, file, marker) {
  const start = source.indexOf(marker);
  if (start === -1) return [];
  const end = source.indexOf('\n];', start);
  const block = source.slice(start, end === -1 ? source.length : end);
  return [...block.matchAll(/  \{\n([\s\S]*?)\n  \},?/g)].map((entry) => {
    const fields = {};
    for (const match of entry[1].matchAll(/^    (id|name|summary|notes):\s*\n?\s*'([^']*)'/gm)) {
      fields[match[1]] = match[2];
    }
    fields.file = file;
    fields.line = lineOf(source, start + entry.index);
    return fields;
  });
}

function parseSpecEntries(source, file, startMarker) {
  const start = source.indexOf(startMarker);
  if (start === -1) return [];
  const block = source.slice(start);
  const entries = [];
  for (const chunk of block.matchAll(/^  '?([a-z0-9-]+)'?: \{([\s\S]*?)\n  \},?$/gm)) {
    const [, id, body] = chunk;
    const propsMatch = /props:\s*\[([\s\S]*?)\n    \],/.exec(body);
    const names = propsMatch
      ? [...propsMatch[1].matchAll(/name:\s*'([^']+)'/g)].map((match) => match[1])
      : [];
    const notesMatch = /notes:\s*\n?\s*'([^']+)'/.exec(body);
    entries.push({
      id,
      file,
      line: lineOf(source, start + chunk.index),
      props: names,
      notes: notesMatch ? notesMatch[1] : '',
      body,
    });
  }
  return entries;
}

export function buildContext() {
  const tokensCss = read(`${SRC}/styles/tokens.css`);
  const indexCss = read(`${SRC}/index.css`);
  const studioTypes = read(`${SRC}/types/studio.ts`);
  const primitivesSource = read(`${SRC}/data/primitives.ts`);
  const indexSource = read(`${SRC}/index.ts`);
  const appSource = read(`${SRC}/App.tsx`);

  // Theme-scoped token maps: `:root` is shared + dark, `[data-theme="light"]`
  // only carries the overrides. `tokens` keeps the root map for the checks
  // that only care about theme-invariant values.
  const themeTokens = {
    dark: parseCssVariables(cssBlock(tokensCss, ':root')),
    light: parseCssVariables(cssBlock(tokensCss, '[data-theme="light"]')),
  };
  const tokens = themeTokens.dark;
  const interactiveStates = parseStringUnion(studioTypes, 'InteractiveState');
  const primitiveIds = parseStringUnion(studioTypes, 'PrimitiveId');
  const primitiveCategories = parseStringUnion(studioTypes, 'PrimitiveCategory');

  // Registry entries: one `{ ... }` object per primitive.
  const registryStart = primitivesSource.indexOf('export const STUDIO_PRIMITIVES');
  const registryEnd = primitivesSource.indexOf('\n];', registryStart);
  const registryBlock =
    registryStart === -1 || registryEnd === -1 ? '' : primitivesSource.slice(registryStart, registryEnd);
  const registry = [...registryBlock.matchAll(/  \{\n([\s\S]*?)\n  \},?/g)].map((entry) => {
    const fields = {};
    for (const match of entry[1].matchAll(
      /^    (id|index|name|category|summary|available|keys):\s*(?:'([^']*)'|(true|false)),?$/gm,
    )) {
      fields[match[1]] = match[2] ?? match[3];
    }
    fields.line = lineOf(primitivesSource, registryStart + entry.index);
    return fields;
  });

  // Spec keys, accepting both quoted and bare object keys.
  const specsStart = primitivesSource.indexOf('export const PRIMITIVE_SPECS');
  const specsEnd = primitivesSource.indexOf('\n};', specsStart);
  const specsBlock =
    specsStart === -1 || specsEnd === -1 ? '' : primitivesSource.slice(specsStart, specsEnd);
  const specKeys = [...specsBlock.matchAll(/^  '?([a-z0-9-]+)'?: \{/gm)].map((match) => match[1]);

  // STATE_OPTIONS keys in declaration order (the Studio toolbar order).
  const stateOptionsStart = studioTypes.indexOf('export const STATE_OPTIONS');
  const stateOptionsEnd = studioTypes.indexOf('\n};', stateOptionsStart);
  const stateOptionsBlock =
    stateOptionsStart === -1 || stateOptionsEnd === -1
      ? ''
      : studioTypes.slice(stateOptionsStart, stateOptionsEnd);
  const stateOptionKeys = [...stateOptionsBlock.matchAll(/^  '?([a-z-]+)'?: '([^']*)'/gm)].map(
    (match) => ({ id: match[1], label: match[2] }),
  );

  // Registry seeds live in two authored places: the hand-written base in
  // primitives.ts and the AI-native expansion module.
  const primitiveSeeds = [
    ...parseSeedArray(primitivesSource, 'src/data/primitives.ts', 'const BASE_META'),
    ...parseSeedArray(
      read('src/data/registry/new-primitives.ts'),
      'src/data/registry/new-primitives.ts',
      'export const NEW_PRIMITIVE_META',
    ),
  ];
  const newPrimitiveIds = parseStringUnion(studioTypes, 'NewPrimitiveId');
  const specFileList = ['src/data/primitives.ts', ...walk('src/data/specs', ['.ts'])];
  const specEntries = [
    ...parseSpecEntries(primitivesSource, 'src/data/primitives.ts', 'const BASE_SPECS'),
    ...walk('src/data/specs', ['.ts']).flatMap((file) =>
      parseSpecEntries(read(file), file, 'SPECS:'),
    ),
  ];

  // Non-component library sections: ids declared as string unions in
  // types/library.ts, metadata authored in data/library.ts, plates registered
  // in the section map of src/studio/LibraryStage.tsx.
  const libraryTypesSource = read('src/types/library.ts');
  const libraryDataSource = read('src/data/library.ts');
  const sectionUnions = {
    screens: parseStringUnion(libraryTypesSource, 'ScreenId'),
    blocks: parseStringUnion(libraryTypesSource, 'BlockId'),
    illustrations: parseStringUnion(libraryTypesSource, 'IllustrationId'),
    motion: parseStringUnion(libraryTypesSource, 'MotionId'),
  };
  const sectionItems = {
    screens: parseSectionItems(libraryDataSource, 'src/data/library.ts', 'export const SCREEN_ITEMS'),
    blocks: parseSectionItems(libraryDataSource, 'src/data/library.ts', 'export const BLOCK_ITEMS'),
    illustrations: parseSectionItems(
      libraryDataSource,
      'src/data/library.ts',
      'export const ILLUSTRATION_ITEMS',
    ),
    motion: parseSectionItems(libraryDataSource, 'src/data/library.ts', 'export const MOTION_ITEMS'),
  };

  const componentFiles = walk(COMPONENT_DIR, ['.tsx']);
  const publicComponentFiles = componentFiles.filter(
    (file) => !INTERNAL_COMPONENT_MODULES.has(file.split('/').pop()),
  );
  const tsFiles = walk(SRC, ['.ts', '.tsx']);
  const tsxFiles = tsFiles.filter((file) => file.endsWith('.tsx'));

  return {
    tokensCss,
    indexCss,
    studioTypes,
    primitivesSource,
    indexSource,
    appSource,
    tokens,
    themeTokens,
    interactiveStates,
    primitiveIds,
    primitiveCategories,
    registry,
    primitiveSeeds,
    sectionUnions,
    sectionItems,
    libraryDataSource,
    libraryTypesSource,
    specEntries,
    specKeys: specEntries.map((entry) => entry.id),
    newPrimitiveIds,
    stateOptionKeys,
    componentFiles,
    publicComponentFiles,
    tsFiles,
    tsxFiles,
    files: { exists, read },
  };
}
