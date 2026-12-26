// Integrity contract for the primitives added in the library expansion:
// one registry meta, one typed spec fragment, one component module, one package
// export and one studio stage renderer per id. The ids are listed here
// explicitly so the suite fails if an expansion primitive silently drops out of
// the registry or a fragment is rewritten without its ids.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRIMITIVE_SPECS, STUDIO_PRIMITIVES } from '../src/data/primitives';
import { NEW_PRIMITIVE_META } from '../src/data/registry/new-primitives';
import { AGENTS_RUNS_SPECS } from '../src/data/specs/agents-runs';
import { AGENT_VIEWS_SPECS } from '../src/data/specs/agent-views';
import { AI_OUTPUT_SPECS } from '../src/data/specs/ai-output';
import { DATA_STATUS_SPECS } from '../src/data/specs/data-status';
import { ESSENTIALS_EXTRA_SPECS } from '../src/data/specs/essentials-extra';
import { CREATIVE_SPECS } from '../src/data/specs/creative';
import { MEDIA_TOOLS_SPECS } from '../src/data/specs/media-tools';
import { GENERAL_SPECS } from '../src/data/specs/general';
import { EXPANSION_SPECS } from '../src/data/specs/expansion';
import { NEW_STAGES } from '../src/studio/stages/new-primitives';
import type { NewPrimitiveId, PrimitiveSpec } from '../src/types/studio';

const NEW_PRIMITIVE_IDS: NewPrimitiveId[] = [
  'approval-card',
  'tool-call-card',
  'agent-plan',
  'run-controls',
  'decision-card',
  'agent-tree',
  'trace-waterfall',
  'context-window',
  'message-actions',
  'model-picker',
  'ai-answer',
  'thinking-loader',
  'prompt-library',
  'source-map',
  'stat-card',
  'trend-chart',
  'usage-meter',
  'notification-stack',
  'badge',
  'avatar',
  'number-input',
  'tag-input',
  'skeleton',
  'spinner',
  'combobox',
  'date-range-picker',
  'file-dropzone',
  'pin-input',
  'breadcrumbs',
  'color-picker',
  'range-slider',
  'dialog',
  'image-cropper',
  'time-range',
  'file-tree',
  'multi-select',
  'split-pane',
  'password-field',
  'code-block',
  'rating',
  'ascii-orb',
  'particle-text',
  'ascii-image',
  'blend-pad',
  'beat-grid',
  'edit-review',
  'branch-map',
  'model-duel',
  'flip-clock',
  'image-palette',
  'gradient-editor',
  'focal-point',
  'aspect-ratio-picker',
  'sketch-pad',
  'copy-button',
  'search-field',
  'text-area',
  'date-picker',
  'heatmap',
  'sparkline',
  'suggestion-row',
  'citation-chip',
  'attachment-tray',
  'voice-meter',
  'stepper',
  'drawer',
  'memory-note',
  'token-meter',
  'empty-state',
  'select-list',
];

const SPEC_FRAGMENTS: Array<Record<string, PrimitiveSpec>> = [
  AGENTS_RUNS_SPECS,
  AGENT_VIEWS_SPECS,
  AI_OUTPUT_SPECS,
  DATA_STATUS_SPECS,
  ESSENTIALS_EXTRA_SPECS,
  MEDIA_TOOLS_SPECS,
  GENERAL_SPECS,
  CREATIVE_SPECS,
  EXPANSION_SPECS,
];

const NEW_PRIMITIVE_ID_SET = new Set<string>(NEW_PRIMITIVE_IDS);

function pascalCase(id: string): string {
  return id
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

describe('expanded primitive registry', () => {
  it('lists exactly the expanded ids in NEW_PRIMITIVE_META', () => {
    expect(NEW_PRIMITIVE_META).toHaveLength(NEW_PRIMITIVE_IDS.length);
    expect(new Set(NEW_PRIMITIVE_META.map((meta) => meta.id))).toEqual(NEW_PRIMITIVE_ID_SET);
  });

  it('keeps every expanded meta available, named, categorised and summarised', () => {
    for (const meta of NEW_PRIMITIVE_META) {
      expect(meta.name, `${meta.id} name`).toMatch(/^[A-Z][A-Za-z]+$/);
      expect(meta.summary.trim().length, `${meta.id} summary`).toBeGreaterThan(0);
      expect(meta.available, `${meta.id} available`).toBe(true);
    }
  });

  it('exposes every expanded id through STUDIO_PRIMITIVES with a unique name', () => {
    const studio = new Map(STUDIO_PRIMITIVES.map((primitive) => [primitive.id, primitive]));
    const names = new Set<string>();
    for (const id of NEW_PRIMITIVE_IDS) {
      const primitive = studio.get(id);
      expect(primitive, `${id} in STUDIO_PRIMITIVES`).toBeDefined();
      expect(primitive?.name.trim().length, `${id} display name`).toBeGreaterThan(0);
      expect(names.has(primitive?.name ?? ''), `${id} duplicate display name`).toBe(false);
      if (primitive?.name) names.add(primitive.name);
    }
  });
});

describe('expanded primitive specs', () => {
  it('documents every expanded id in exactly one spec fragment', () => {
    for (const id of NEW_PRIMITIVE_IDS) {
      const owners = SPEC_FRAGMENTS.filter((fragment) => id in fragment);
      expect(owners, `${id} fragment owners`).toHaveLength(1);
      expect(PRIMITIVE_SPECS[id], `${id} in PRIMITIVE_SPECS`).toBeDefined();
    }
  });

  it('gives every expanded spec a non-empty prop table and factual notes', () => {
    for (const id of NEW_PRIMITIVE_IDS) {
      const spec = PRIMITIVE_SPECS[id];
      expect(spec.props.length, `${id} prop count`).toBeGreaterThan(0);
      expect(spec.notes.trim().length, `${id} notes`).toBeGreaterThan(20);
      const propNames = spec.props.map((prop) => prop.name);
      expect(new Set(propNames).size, `${id} unique prop names`).toBe(propNames.length);
      for (const prop of spec.props) {
        expect(prop.name.trim(), `${id} prop name`).not.toBe('');
        expect(prop.type.trim(), `${id}.${prop.name} type`).not.toBe('');
        expect(prop.description.trim(), `${id}.${prop.name} description`).not.toBe('');
      }
    }
  });

  it('documents no forcedState prop — forced state is studio-internal', () => {
    for (const id of NEW_PRIMITIVE_IDS) {
      const names = PRIMITIVE_SPECS[id].props.map((prop) => prop.name);
      expect(names, `${id} forcedState prop`).not.toContain('forcedState');
    }
  });
});

describe('expanded studio stages', () => {
  it('registers a renderer for every expanded id and nothing else', () => {
    const stageIds = Object.keys(NEW_STAGES).sort();
    expect(stageIds).toEqual([...NEW_PRIMITIVE_IDS].sort());
    for (const id of NEW_PRIMITIVE_IDS) {
      expect(typeof NEW_STAGES[id], `${id} renderer`).toBe('function');
    }
  });

  it('keeps spec fragment keys inside the expanded id set', () => {
    for (const fragment of SPEC_FRAGMENTS) {
      for (const id of Object.keys(fragment)) {
        expect(NEW_PRIMITIVE_ID_SET.has(id), `${id} in expanded ids`).toBe(true);
      }
    }
  });
});

describe('expanded module wiring', () => {
  it('maps every expanded id to an existing component module', () => {
    for (const id of NEW_PRIMITIVE_IDS) {
      const modulePath = path.resolve(process.cwd(), 'src/components', `${pascalCase(id)}.tsx`);
      expect(fs.existsSync(modulePath), `${id} -> src/components/${pascalCase(id)}.tsx`).toBe(true);
    }
  });

  it('re-exports the public expanded components and keeps merged/studio-only ones private', () => {
    const INTERNAL_EXPANDED_IDS = new Set<NewPrimitiveId>([
      'run-controls',
      'decision-card',
      'agent-tree',
      'model-picker',
      'thinking-loader',
      'prompt-library',
      'source-map',
      'notification-stack',
    ]);
    const entry = fs.readFileSync(path.resolve(process.cwd(), 'src/index.ts'), 'utf8');
    for (const id of NEW_PRIMITIVE_IDS) {
      const name = pascalCase(id);
      if (INTERNAL_EXPANDED_IDS.has(id)) {
        expect(entry.includes(`from './components/${name}'`), `${name} kept internal`).toBe(false);
      } else {
        expect(entry.includes(`from './components/${name}'`), `${name} export path`).toBe(true);
        expect(
          entry.includes(`${name}, type ${name}Props`) ||
            new RegExp(`\\b${name}\\b[^}]*type ${name}Props`).test(entry),
          `${name} + ${name}Props export`,
        ).toBe(true);
      }
    }
  });
});
