// Registry/spec consistency is the data contract behind the Studio: every
// primitive id must have exactly one meta, one spec and one component module.
// Deliberately count-agnostic: adding primitive #33 correctly keeps this green.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CATEGORY_LABELS,
  PRIMITIVE_SPECS,
  STUDIO_PRIMITIVES,
} from '../src/data/primitives';
import { STATE_OPTIONS, type InteractiveState } from '../src/types/studio';

function pascalCase(id: string): string {
  return id
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

const INTERACTIVE_STATES: InteractiveState[] = [
  'default',
  'hover',
  'focus-visible',
  'active',
  'loading',
  'disabled',
];

describe('primitive registry', () => {
  it('has unique ids and names', () => {
    const ids = STUDIO_PRIMITIVES.map((primitive) => primitive.id);
    expect(new Set(ids).size).toBe(ids.length);
    const names = STUDIO_PRIMITIVES.map((primitive) => primitive.name);
    expect(new Set(names).size).toBe(names.length);
    expect(ids.length).toBeGreaterThan(0);
  });

  it('numbers entries sequentially, padded, in registry order', () => {
    const expected = STUDIO_PRIMITIVES.map((_, index) => String(index + 1).padStart(2, '0'));
    expect(STUDIO_PRIMITIVES.map((primitive) => primitive.index)).toEqual(expected);
  });

  it('ships every entry as available with a valid category and factual summary', () => {
    for (const primitive of STUDIO_PRIMITIVES) {
      expect(primitive.available, `${primitive.id} must be available`).toBe(true);
      expect(CATEGORY_LABELS[primitive.category], `${primitive.id} category`).toBeTruthy();
      expect(primitive.name.length).toBeGreaterThan(0);
      expect(primitive.summary.length).toBeGreaterThan(0);
      expect(primitive.summary).not.toMatch(/[!！]/);
    }
  });

  it('covers every category with a non-empty label', () => {
    for (const category of Object.keys(CATEGORY_LABELS) as Array<keyof typeof CATEGORY_LABELS>) {
      expect(CATEGORY_LABELS[category].trim().length).toBeGreaterThan(0);
    }
  });

  it('maps every primitive to a real component module', () => {
    for (const primitive of STUDIO_PRIMITIVES) {
      const modulePath = path.resolve(
        process.cwd(),
        'src/components',
        `${pascalCase(primitive.id)}.tsx`,
      );
      expect(fs.existsSync(modulePath), `${primitive.id} -> ${modulePath}`).toBe(true);
    }
  });
});

describe('primitive specs', () => {
  it('documents exactly the registry ids (both directions)', () => {
    const registryIds = STUDIO_PRIMITIVES.map((primitive) => primitive.id).sort();
    const specIds = Object.keys(PRIMITIVE_SPECS).sort();
    expect(specIds).toEqual(registryIds);
    expect(specIds.length).toBe(STUDIO_PRIMITIVES.length);
  });

  it('gives every spec at least one prop and non-empty notes', () => {
    for (const [id, spec] of Object.entries(PRIMITIVE_SPECS)) {
      expect(spec.props.length, `${id} props`).toBeGreaterThan(0);
      expect(spec.notes.trim().length, `${id} notes`).toBeGreaterThan(0);
      for (const prop of spec.props) {
        expect(prop.name.trim().length, `${id} prop name`).toBeGreaterThan(0);
        expect(prop.type.trim().length, `${id} ${prop.name} type`).toBeGreaterThan(0);
        expect(prop.description.trim().length, `${id} ${prop.name} description`).toBeGreaterThan(0);
      }
    }
  });
});

describe('six-state contract', () => {
  it('exposes the exact six InteractiveState values as toolbar labels', () => {
    expect(Object.keys(STATE_OPTIONS).sort()).toEqual([...INTERACTIVE_STATES].sort());
    const labels = Object.values(STATE_OPTIONS);
    expect(new Set(labels).size).toBe(labels.length);
    for (const label of labels) expect(label.trim().length).toBeGreaterThan(0);
  });

  it('keeps the canonical toolbar order starting with the live/default state', () => {
    expect(Object.keys(STATE_OPTIONS)).toEqual(INTERACTIVE_STATES);
    expect(STATE_OPTIONS.default).toBe('Live');
  });
});
