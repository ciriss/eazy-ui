// Library taxonomy contract: the five sections, their metadata and the
// component/screen/block/illustration/motion registries that drive the index.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BLOCK_ITEMS,
  COMPONENT_CATEGORY_ORDER,
  ILLUSTRATION_ITEMS,
  LIBRARY_ENTRIES,
  LIBRARY_SECTION_COUNTS,
  LIBRARY_TOTAL,
  MOTION_ITEMS,
  SCREEN_ITEMS,
  SECTION_ITEMS,
  SECTION_LABELS,
  SECTION_ORDER,
  entriesForSection,
  findLibraryEntry,
  isSectionItemId,
} from '../src/data/library';
import { CATEGORY_LABELS, STUDIO_PRIMITIVES } from '../src/data/primitives';
import type { LibrarySection, SectionItemMeta } from '../src/types/library';

const SECTION_MODULE_DIRS: Record<Exclude<LibrarySection, 'components'>, string> = {
  screens: 'screens',
  blocks: 'blocks',
  illustrations: 'illustrations',
  motion: 'motion',
};

function pascalCase(id: string): string {
  return id
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

const SECTION_REGISTRIES: Record<Exclude<LibrarySection, 'components'>, SectionItemMeta[]> = {
  screens: SCREEN_ITEMS,
  blocks: BLOCK_ITEMS,
  illustrations: ILLUSTRATION_ITEMS,
  motion: MOTION_ITEMS,
};

describe('library sections', () => {
  it('declares all five sections in order with labels', () => {
    expect(SECTION_ORDER).toEqual(['components', 'screens', 'blocks', 'illustrations', 'motion']);
    for (const section of SECTION_ORDER) {
      expect(SECTION_LABELS[section].trim().length).toBeGreaterThan(0);
    }
  });

  it('has unique library ids across every section', () => {
    const ids = LIBRARY_ENTRIES.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('derives the total and per-section counts from the registries', () => {
    expect(LIBRARY_TOTAL).toBe(LIBRARY_ENTRIES.length);
    expect(LIBRARY_SECTION_COUNTS.components).toBe(STUDIO_PRIMITIVES.length);
    expect(LIBRARY_SECTION_COUNTS.screens).toBe(SCREEN_ITEMS.length);
    expect(LIBRARY_SECTION_COUNTS.blocks).toBe(BLOCK_ITEMS.length);
    expect(LIBRARY_SECTION_COUNTS.illustrations).toBe(ILLUSTRATION_ITEMS.length);
    expect(LIBRARY_SECTION_COUNTS.motion).toBe(MOTION_ITEMS.length);
    const sum = Object.values(LIBRARY_SECTION_COUNTS).reduce((total, count) => total + count, 0);
    expect(LIBRARY_TOTAL).toBe(sum);
  });

  it('gives every non-component item a name, summary and build notes', () => {
    for (const [section, items] of Object.entries(SECTION_REGISTRIES)) {
      for (const item of items) {
        expect(item.id, `${section} id`).toMatch(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/);
        expect(item.name.length, `${section}/${item.id} name`).toBeGreaterThan(0);
        expect(item.summary.length, `${section}/${item.id} summary`).toBeGreaterThan(20);
        expect(item.notes.length, `${section}/${item.id} notes`).toBeGreaterThan(20);
        expect(item.summary, `${section}/${item.id} copy`).not.toMatch(/[!！]/);
      }
    }
  });

  it('maps every non-component item to a real plate module', () => {
    for (const [section, items] of Object.entries(SECTION_REGISTRIES)) {
      for (const item of items) {
        const modulePath = path.resolve(
          process.cwd(),
          'src',
          SECTION_MODULE_DIRS[section as Exclude<LibrarySection, 'components'>],
          `${pascalCase(item.id)}.tsx`,
        );
        expect(fs.existsSync(modulePath), `${section}/${item.id} -> ${modulePath}`).toBe(true);
      }
    }
  });

  it('exposes section items through the shared registry helper', () => {
    expect(SECTION_ITEMS.screens).toBe(SCREEN_ITEMS);
    expect(SECTION_ITEMS.motion).toBe(MOTION_ITEMS);
    expect(entriesForSection('components').length).toBe(STUDIO_PRIMITIVES.length);
    for (const section of SECTION_ORDER) {
      const entries = entriesForSection(section);
      expect(entries.every((entry) => entry.section === section)).toBe(true);
      expect(entries.length).toBe(LIBRARY_SECTION_COUNTS[section]);
    }
  });

  it('finds entries by section and id, and rejects mismatched sections', () => {
    expect(findLibraryEntry('screens', 'agent-run')?.name).toBe('Agent Run');
    expect(findLibraryEntry('components', 'agent-run')).toBeUndefined();
    expect(findLibraryEntry('components', 'prompt-box')?.name).toBe('PromptBox');
    expect(isSectionItemId('screens', 'agent-run')).toBe(true);
    expect(isSectionItemId('screens', 'prompt-box')).toBe(false);
    expect(isSectionItemId('components', 'prompt-box')).toBe(false);
  });

  it('keeps component category labels coherent with the registry order', () => {
    expect(new Set(COMPONENT_CATEGORY_ORDER).size).toBe(COMPONENT_CATEGORY_ORDER.length);
    const usedCategories = new Set(
      LIBRARY_ENTRIES.filter((entry) => entry.section === 'components').map((entry) => entry.category),
    );
    const allowedLabels = COMPONENT_CATEGORY_ORDER.map((category) => CATEGORY_LABELS[category]);
    for (const category of usedCategories) {
      expect(allowedLabels as readonly (string | null)[]).toContain(category);
    }
  });
});
