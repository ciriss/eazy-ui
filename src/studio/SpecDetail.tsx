import { useState, type ReactNode } from 'react';
import type { PrimitiveId } from '../types/studio';
import type { LibrarySection, SectionItemId } from '../types/library';
import { CATEGORY_LABELS, PRIMITIVE_SPECS, STUDIO_PRIMITIVES } from '../data/primitives';
import { SECTION_LABELS, findLibraryEntry } from '../data/library';
import { STATE_OPTIONS, type InteractiveState } from '../types/studio';
import { PrimitiveStage } from './PrimitiveStage';
import { LibraryStage } from './LibraryStage';

const NOOP = () => {};
const FORCED_STATES = Object.keys(STATE_OPTIONS) as InteractiveState[];

const SECTION_SOURCE_DIRS: Record<LibrarySection, string> = {
  components: 'src/components',
  screens: 'src/screens',
  blocks: 'src/blocks',
  illustrations: 'src/illustrations',
  motion: 'src/motion',
};

const STUDIO_ONLY_PRIMITIVES = new Set<PrimitiveId>([
  'prompt-box',
  'thinking-trace',
  'chat-stream',
  'squircle-reel-card',
  'filmstrip-scrubber',
  'stage-capsule',
  'trace-sidebar',
  'command-palette',
  'undo-toast',
  'render-pipeline-bar',
  'taste-dna-card',
  'revision-stack',
  'contact-sheet',
  'before-after-curtain',
  'audio-track-chip',
  'export-sheet',
  'recovery-state',
  'pagination',
  'run-controls',
  'decision-card',
  'agent-tree',
  'model-picker',
  'thinking-loader',
  'prompt-library',
  'source-map',
  'notification-stack',
]);

const EXPORT_NAME_OVERRIDES: Partial<Record<PrimitiveId, readonly string[]>> = {
  'action-popover': ['ActionPopover', 'ConfirmDialog'],
  progress: ['ProgressBar'],
  'selection-controls': ['Checkbox', 'RadioGroup'],
  'switch-field': ['ToggleSwitch'],
};

function toPascalCase(id: string): string {
  return id
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

export interface SourceInfo {
  sourcePath: string;
  exportedSymbols: readonly string[] | null;
}

export function resolveSourceInfo(section: LibrarySection, itemId: string): SourceInfo {
  const moduleName = toPascalCase(itemId);
  const sourcePath = `${SECTION_SOURCE_DIRS[section]}/${moduleName}.tsx`;
  if (section !== 'components') {
    return { sourcePath, exportedSymbols: null };
  }
  const primitiveId = itemId as PrimitiveId;
  if (STUDIO_ONLY_PRIMITIVES.has(primitiveId)) {
    return { sourcePath, exportedSymbols: null };
  }
  return {
    sourcePath,
    exportedSymbols: EXPORT_NAME_OVERRIDES[primitiveId] ?? [moduleName],
  };
}

export interface SpecDetailProps {
  section: LibrarySection;
  itemId: string;
}

/**
 * Specimen surface. The well is a floor, not a clip: tall specimens grow it to
 * their natural height (the min-height is a floor for short specimens only) and
 * page-scale plates get their own horizontal scroll container so a narrow
 * viewport can still reach the whole composition. The page itself never
 * overflows.
 */
function SpecimenCanvas({ scrollX = false, children }: { scrollX?: boolean; children: ReactNode }) {
  return (
    <div className="spec-canvas flex min-h-[260px] w-full flex-col justify-center rounded-[var(--r-lg)] p-3 sm:p-5">
      <div
        className={`flex w-full justify-center ${
          scrollX ? 'overflow-x-auto overscroll-x-contain pb-1' : ''
        }`}
      >
        <div className="w-full min-w-0">{children}</div>
      </div>
    </div>
  );
}

function PropTable({ primitiveId }: { primitiveId: PrimitiveId }) {
  const spec = PRIMITIVE_SPECS[primitiveId];
  return (
    <div className="flex flex-col gap-4">
      <div className="panel overflow-hidden rounded-[var(--r-md)]">
        <dl className="m-0 divide-y divide-[var(--line)]">
          {spec.props.map((prop) => (
            <div key={prop.name} className="px-4 py-3">
              <dt className="flex flex-col items-start gap-1.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2 sm:gap-y-1">
                <code
                  className="max-w-full break-words text-[length:var(--t-small)] font-medium text-[var(--accent-ink)]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {prop.name}
                </code>
                <code
                  className="min-w-0 [overflow-wrap:anywhere] text-[length:var(--t-meta)] text-[var(--ink-3)]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {prop.type}
                </code>
                {prop.default && (
                  <code className="max-w-full [overflow-wrap:anywhere] rounded-[4px] bg-[var(--bg-sunken)] px-1.5 py-0.5 text-[length:var(--t-micro)] text-[var(--ink-3)]">
                    {prop.default}
                  </code>
                )}
              </dt>
              <dd className="m-0 mt-1.5 text-[length:var(--t-small)] leading-[1.6] text-[var(--ink-3)]">
                {prop.description}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="max-w-[66ch] text-[length:var(--t-small)] leading-[1.7] text-[var(--ink-3)]">
        {spec.notes}
      </p>
    </div>
  );
}

/**
 * Per-item spec sheet: the active item's live specimen, its states and its
 * props (components) or build notes (screens, blocks, plates). One item per
 * view keeps the spec readable and matches how the library is browsed.
 */
export function SpecDetail({ section, itemId }: SpecDetailProps) {
  const [state, setState] = useState<InteractiveState>('default');
  const entry = findLibraryEntry(section, itemId);
  if (!entry) return null;

  const isComponent = section === 'components';
  const primitive = isComponent
    ? STUDIO_PRIMITIVES.find((candidate) => candidate.id === itemId)
    : undefined;
  const primitiveId = isComponent ? (itemId as PrimitiveId) : null;
  const categoryLabel = primitive ? CATEGORY_LABELS[primitive.category] : SECTION_LABELS[section];
  // Screens and blocks are page-sized compositions: they get the whole spec
  // width instead of a side column, so their layout is inspected at its real
  // proportions instead of through a narrow scroll window.
  const isWidePlate = section === 'screens' || section === 'blocks';
  const sourceInfo = resolveSourceInfo(section, itemId);

  return (
    <article
      data-spec-section={itemId}
      className="mx-auto flex w-full max-w-[1260px] flex-col gap-5 px-4 py-5 sm:gap-7 sm:px-8 sm:py-10"
    >
      <header className="flex flex-col gap-2">
        <p className="text-[length:var(--t-small)] font-medium text-[var(--accent-ink)]">
          {categoryLabel}
        </p>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 className="text-[length:var(--t-title)] font-semibold tracking-[-0.045em] sm:text-[length:var(--t-display)]">
            {entry.name}
          </h2>
          {entry.keys && <span className="text-[length:var(--t-meta)] text-[var(--ink-3)]">{entry.keys}</span>}
        </div>
        <p className="max-w-[70ch] text-[length:var(--t-body)] leading-relaxed text-[var(--ink-3)]">
          {entry.summary}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[length:var(--t-meta)] text-[var(--ink-3)]">
          <code className="[overflow-wrap:anywhere] rounded-[4px] bg-[var(--bg-sunken)] px-1.5 py-0.5 font-mono text-[length:var(--t-micro)] text-[var(--ink-2)]">
            {sourceInfo.sourcePath}
          </code>
          {isComponent && (
            <span className="[overflow-wrap:anywhere]">
              {sourceInfo.exportedSymbols
                ? `Public export in src/index.ts (${sourceInfo.exportedSymbols.join(', ')})`
                : 'Studio module (not re-exported from src/index.ts)'}
            </span>
          )}
        </div>
      </header>

      <div className={`grid min-w-0 grid-cols-1 items-start gap-8 ${isWidePlate ? '' : 'xl:grid-cols-[1.25fr_1fr]'}`}>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="sr-only sm:not-sr-only sm:text-[length:var(--t-subtitle)] sm:font-semibold sm:tracking-[-0.03em]">Specimen</h3>
            {isComponent && (
              <div role="group" aria-label="Specimen state" className="seg state-options">
                {FORCED_STATES.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className="seg-item"
                    onClick={() => setState(preset)}
                    aria-pressed={preset === state}
                  >
                    {STATE_OPTIONS[preset]}
                  </button>
                ))}
              </div>
            )}
          </div>
          <SpecimenCanvas scrollX={isWidePlate}>
            {isComponent && primitiveId ? (
              <PrimitiveStage
                id={primitiveId}
                forcedState={state}
                aspectRatio="16:9"
                stagePlaying={false}
                onTogglePlay={NOOP}
                viewMode="stage"
                onViewModeChange={NOOP}
                isExpandedStage={false}
                onToggleExpandedStage={NOOP}
                onOpenPalette={NOOP}
                onSelectPrimitive={NOOP}
                preview
              />
            ) : (
              <div className="w-full">
                <LibraryStage
                  section={section as Exclude<LibrarySection, 'components'>}
                  id={itemId as SectionItemId}
                  preview
                />
              </div>
            )}
          </SpecimenCanvas>
        </div>
        <div
          className={`flex min-w-0 flex-col gap-4 ${
            isWidePlate ? 'lg:max-w-[860px]' : ''
          }`}
        >
          <h3 className="flex min-h-9 items-center text-[length:var(--t-subtitle)] font-semibold tracking-[-0.03em]">
            {isComponent ? 'Props' : 'Build notes'}
          </h3>
          {isComponent && primitiveId ? (
            <PropTable primitiveId={primitiveId} />
          ) : (
            <div className="flex flex-col gap-4">
              <p className="max-w-[62ch] text-[length:var(--t-small)] leading-[1.7] text-[var(--ink-2)]">
                {entry.notes}
              </p>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
