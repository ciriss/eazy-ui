/**
 * Registry reader for the visual verifier.
 *
 * The verifier must drive exactly the primitives declared in the studio registry,
 * so the id list is parsed from the `STUDIO_PRIMITIVES` array literal in
 * `src/data/primitives.ts` — never from a regex over the whole file. This file
 * exports other `id:`-bearing data structures (`DEFAULT_THINKING_STEPS`,
 * `REEL_PRESETS`, `CHAT_TRANSCRIPT`, ...), so a naive global id scan would silently
 * grow the route matrix. Only the array literal is scanned.
 *
 * The count is intentionally dynamic: every route/screenshot/spec/state check is
 * derived from the parsed `ids` length, so a correctly wired new primitive keeps
 * the verifier green without edits.
 * What is validated is the registry *contract*: non-empty, unique, kebab-case ids
 * numbered sequentially from '01'.
 */
import fs from 'node:fs';
import path from 'node:path';

const ID_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/**
 * Extract a balanced `[ ... ]` array literal that follows a `const <name> ... =`
 * declaration. Strings and comments are skipped so brackets inside them cannot
 * desync the balance counter.
 */
export function extractArrayLiteral(source, constName) {
  const declaration = new RegExp(`(?:export\\s+)?const\\s+${constName}\\b[^=]*=\\s*\\[`).exec(source);
  if (!declaration) {
    throw new Error(`Could not find the ${constName} array declaration`);
  }
  const openIndex = declaration.index + declaration[0].length - 1;

  let depth = 0;
  let index = openIndex;
  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];

    if (char === '/' && next === '/') {
      index = source.indexOf('\n', index);
      if (index === -1) break;
      continue;
    }
    if (char === '/' && next === '*') {
      const end = source.indexOf('*/', index + 2);
      if (end === -1) break;
      index = end + 2;
      continue;
    }
    if (char === "'" || char === '"' || char === '`') {
      const quote = char;
      index += 1;
      while (index < source.length) {
        const inner = source[index];
        if (inner === '\\') {
          index += 2;
          continue;
        }
        if (inner === quote) break;
        index += 1;
      }
      index += 1;
      continue;
    }
    if (char === '[') {
      depth += 1;
    } else if (char === ']') {
      depth -= 1;
      if (depth === 0) {
        return source.slice(openIndex, index + 1);
      }
    }
    index += 1;
  }

  throw new Error(`Unbalanced ${constName} array literal`);
}

/** Parse a kebab-case string union declared after `export type <name> =`. */
function parseStringUnion(source, name) {
  const start = source.indexOf(`export type ${name} =`);
  if (start === -1) return [];
  const end = source.indexOf(';', start);
  return [...source.slice(start, end).matchAll(/'([^']+)'/g)].map((match) => match[1]);
}

/** Read one registry seed array (BASE_META / NEW_PRIMITIVE_META) in file order. */
function readSeedArray(repoRoot, relativePath, constName) {
  const filePath = path.join(repoRoot, relativePath);
  const source = fs.readFileSync(filePath, 'utf8');
  const arrayText = extractArrayLiteral(source, constName);
  const ids = [...arrayText.matchAll(/\bid:\s*'([^']+)'/g)].map((match) => match[1]);
  const available = [...arrayText.matchAll(/\bavailable:\s*(true|false)/g)].map(
    (match) => match[1] === 'true',
  );
  return { filePath, ids, available, source };
}

/**
 * The Studio registry is composed from the hand-written base seeds plus the
 * AI-native expansion module; display indexes are derived from that order in
 * primitives.ts. The verifier must drive exactly those ids.
 *
 * @param {string} repoRoot
 * @returns {{ filePath: string, filePaths: string[], ids: string[], indexes: number[], available: boolean[], count: number }}
 */
export function readStudioPrimitives(repoRoot) {
  const base = readSeedArray(repoRoot, path.join('src', 'data', 'primitives.ts'), 'BASE_META');
  const expansion = readSeedArray(
    repoRoot,
    path.join('src', 'data', 'registry', 'new-primitives.ts'),
    'NEW_PRIMITIVE_META',
  );
  const ids = [...base.ids, ...expansion.ids];
  const available = [...base.available, ...expansion.available];
  const derivationDeclared = /\[\.\.\.BASE_META,\s*\.\.\.NEW_PRIMITIVE_META\]\.map\(/.test(
    base.source,
  );

  const problems = [];
  if (ids.length === 0) problems.push('parsed zero entries');
  if (new Set(ids).size !== ids.length) problems.push('duplicate primitive ids');
  const malformed = ids.filter((id) => !ID_PATTERN.test(id));
  if (malformed.length > 0) problems.push(`malformed ids: ${malformed.join(', ')}`);
  if (available.length !== ids.length) {
    problems.push(`parsed ${available.length} available flags for ${ids.length} entries`);
  }
  if (!derivationDeclared) {
    problems.push(
      'primitives.ts must derive STUDIO_PRIMITIVES from [...BASE_META, ...NEW_PRIMITIVE_META]',
    );
  }
  if (problems.length > 0) {
    throw new Error(`Invalid STUDIO_PRIMITIVES registry: ${problems.join('; ')}`);
  }

  const indexes = ids.map((_, position) => position + 1);
  return {
    filePath: base.filePath,
    filePaths: [base.filePath, expansion.filePath],
    ids,
    indexes,
    available,
    count: ids.length,
  };
}

/**
 * Non-component library sections (screens, blocks, illustrations, motion) with
 * their item ids in authored order, plus the expected library total.
 *
 * @param {string} repoRoot
 * @returns {{ sections: Record<string, { ids: string[], filePath: string }>, sectionIds: string[], total: number, componentCount: number, items: Array<{ section: string, id: string }> }}
 */
export function readLibrarySections(repoRoot) {
  const libraryPath = path.join(repoRoot, 'src', 'data', 'library.ts');
  const typesPath = path.join(repoRoot, 'src', 'types', 'library.ts');
  const librarySource = fs.readFileSync(libraryPath, 'utf8');
  const typesSource = fs.readFileSync(typesPath, 'utf8');

  const registryNames = {
    screens: ['SCREEN_ITEMS', 'ScreenId'],
    blocks: ['BLOCK_ITEMS', 'BlockId'],
    illustrations: ['ILLUSTRATION_ITEMS', 'IllustrationId'],
    motion: ['MOTION_ITEMS', 'MotionId'],
  };
  const sections = {};
  const problems = [];
  for (const [section, [constName, unionName]] of Object.entries(registryNames)) {
    const declared = parseStringUnion(typesSource, unionName);
    const arrayText = extractArrayLiteral(librarySource, constName);
    const ids = [...arrayText.matchAll(/\bid:\s*'([^']+)'/g)].map((match) => match[1]);
    if (ids.length === 0) problems.push(`${constName} parsed zero entries`);
    if (declared.length !== ids.length) {
      problems.push(`${constName} has ${ids.length} items but ${unionName} declares ${declared.length}`);
    }
    if (new Set(ids).size !== ids.length) problems.push(`${constName} has duplicate ids`);
    for (const id of ids) {
      if (!ID_PATTERN.test(id)) problems.push(`${constName} malformed id: ${id}`);
    }
    sections[section] = { ids, filePath: libraryPath };
  }
  const componentCount = readStudioPrimitives(repoRoot).count;
  const items = Object.entries(sections).flatMap(([section, entry]) =>
    entry.ids.map((id) => ({ section, id })),
  );
  const allIds = [...items.map((entry) => entry.id)];
  const componentIds = new Set(readStudioPrimitives(repoRoot).ids);
  for (const id of allIds) {
    if (componentIds.has(id)) problems.push(`library id '${id}' collides with a component primitive id`);
  }
  if (new Set(allIds).size !== allIds.length) problems.push('duplicate library section ids');
  if (problems.length > 0) {
    throw new Error(`Invalid library section registries: ${problems.join('; ')}`);
  }

  return {
    sections,
    sectionIds: Object.keys(sections),
    items,
    total: componentCount + items.length,
    componentCount,
  };
}
