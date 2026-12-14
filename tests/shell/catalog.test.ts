import { describe, expect, it } from 'vitest';
import { COMPONENT_CATEGORY_ORDER, LIBRARY_ENTRIES, SECTION_ORDER, entriesForSection } from '../../src/data/library';
import { CATEGORY_LABELS } from '../../src/data/primitives';
import { browseCatalog } from '../../src/studio/catalog';

describe('library index collections', () => {
  it('assigns every item once, with unique jump destinations and no uncategorized components', () => {
    const sections = browseCatalog('all', null, '');
    expect(sections.map(s => s.section)).toEqual(SECTION_ORDER);
    const groups = sections.flatMap(s => s.groups);
    const ids = groups.map(group => group.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain('more');
    expect(groups.every(group => group.entries.length > 0)).toBe(true);
    for (const { section, entries, groups } of sections) {
      expect(groups.flatMap(group => group.entries)).toEqual(entries);
      expect(entries.map(entry => entry.id).sort()).toEqual(entriesForSection(section).map(entry => entry.id).sort());
    }
  });

  it('finds a complete collection by its title, including cards without that phrase', () => {
    const [components] = browseCatalog('components', null, '');
    expect(components.titled).toBe(true);
    const charts = components.groups.find(group => group.id === 'charts')!;
    const [results] = browseCatalog('all', null, '  CHARTS & tables ');
    expect(results.titled).toBe(false);
    expect(results.entries).toEqual(charts.entries);
    expect(results.entries.slice(0, 2).map(entry => entry.id)).toEqual(['trend-chart', 'usage-meter']);
  });

  it('keeps the original category filters and the visible order when compacting search results', () => {
    const [all] = browseCatalog('components', null, '');
    const original = all.groups.map(group => group.entries.map(entry => entry.id));
    for (const id of COMPONENT_CATEGORY_ORDER) {
      const category = CATEGORY_LABELS[id];
      const [filtered] = browseCatalog('components', category, '');
      expect(filtered.titled).toBe(false);
      expect(filtered.entries).toEqual(all.entries.filter(entry => entry.category === category));
      expect(filtered.entries.length).toBe(LIBRARY_ENTRIES.filter(entry => entry.category === category).length);
      expect(filtered.groups.flatMap(group => group.entries)).toEqual(filtered.entries);
    }
    const [single] = browseCatalog('components', null, 'TrendChart');
    expect(single.groups).toHaveLength(1);
    expect(single.entries.map(entry => entry.id)).toEqual(['trend-chart']);
    expect(browseCatalog('components', null, 'no_such_component')).toEqual([]);
    expect(browseCatalog('components', null, '')[0].groups.map(group => group.entries.map(entry => entry.id))).toEqual(original);
  });
});
