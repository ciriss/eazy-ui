import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { SegmentedControl } from './SegmentedControl';
import { ToggleSwitch } from './SwitchField';
import { Brain, CaretUpDown, Check, Cube } from '@phosphor-icons/react';
import { PixelRing } from './Spinner';
import { useMachinedRim } from '../hooks/useTactilePhysics';

/** Strength from 1 to 5. Cost counts up: 5 is the most expensive model. */
export type ModelStrength = 1 | 2 | 3 | 4 | 5;
export type ThinkingEffort = 'low' | 'medium' | 'high';

export interface PickerModel {
  id: string;
  name: string;
  /** Two or three words after the name. */
  description?: string;
  speed?: ModelStrength;
  quality?: ModelStrength;
  cost?: ModelStrength;
  /** Time to first token without extended thinking, in ms. */
  latencyMs?: number;
  /** Input price per million tokens, in dollars. */
  pricePerM?: number;
  /** Context window in thousands of tokens. */
  contextK?: number;
}

export const DEFAULT_PICKER_MODELS: PickerModel[] = [
  {
    id: 'sonnet',
    name: 'Sonnet 4.5',
    description: 'Everyday work',
    speed: 4,
    quality: 4,
    cost: 3,
    latencyMs: 900,
    pricePerM: 15,
    contextK: 200,
  },
  {
    id: 'opus',
    name: 'Opus 4.5',
    description: 'Hardest problems',
    speed: 2,
    quality: 5,
    cost: 5,
    latencyMs: 2100,
    pricePerM: 25,
    contextK: 200,
  },
  {
    id: 'haiku',
    name: 'Haiku 4.5',
    description: 'Quick and light',
    speed: 5,
    quality: 3,
    cost: 1,
    latencyMs: 400,
    pricePerM: 4,
    contextK: 200,
  },
];

const EFFORT_FACTOR: Record<ThinkingEffort, number> = { low: 1.6, medium: 2.5, high: 4 };
const EFFORT_OPTIONS: { value: ThinkingEffort; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];
const STRENGTH_KEYS = ['speed', 'quality', 'cost'] as const;
const STRENGTH_COLORS = { speed: 'var(--viz-2)', quality: 'var(--viz-5)', cost: 'var(--viz-4)' };

function formatLatency(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export interface ModelPickerProps {
  /** Models to choose from. */
  models?: PickerModel[];
  /** Chosen model id (controlled). */
  value?: string;
  /** Chosen model when uncontrolled. Defaults to the first model. */
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** Extended thinking switch (controlled). */
  thinking?: boolean;
  defaultThinking?: boolean;
  onThinkingChange?: (on: boolean) => void;
  /** Thinking effort (controlled). The control only shows while thinking is on. */
  effort?: ThinkingEffort;
  defaultEffort?: ThinkingEffort;
  onEffortChange?: (effort: ThinkingEffort) => void;
  /** Open state of the menu (controlled). */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Which edge of the trigger the menu lines up with. */
  align?: 'start' | 'end';
  /** Opens below or above the trigger. */
  side?: 'bottom' | 'top';
  className?: string;
}

/**
 * The model menu of a chat: point at a model to compare speed, quality and cost
 * bars, switch extended thinking on and pick its effort, and read the projected
 * first-token time and price in the tray before sending.
 */
export function ModelPicker({
  models = DEFAULT_PICKER_MODELS,
  value,
  defaultValue,
  onChange,
  thinking,
  defaultThinking = false,
  onThinkingChange,
  effort,
  defaultEffort = 'medium',
  onEffortChange,
  open,
  defaultOpen = false,
  onOpenChange,
  align = 'start',
  side = 'bottom',
  className = '',
}: ModelPickerProps) {
  const forcedState = useForcedState();
  const uid = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';
  const isLocked = isDisabled || isLoading;

  const [internalValue, setInternalValue] = useState(
    () => defaultValue ?? models[0]?.id ?? '',
  );
  const [internalThinking, setInternalThinking] = useState(defaultThinking);
  const [internalEffort, setInternalEffort] = useState<ThinkingEffort>(defaultEffort);
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const { ref: rimRef, rimProps } = useMachinedRim<HTMLDivElement>({ disabled: isLocked });

  const currentId = value ?? internalValue;
  const hasStrengths = models.some((model) => STRENGTH_KEYS.some((key) => model[key] !== undefined));
  const currentModel = models.find((model) => model.id === currentId) ?? models[0];
  const resolvedThinking = thinking ?? internalThinking;
  const resolvedEffort = effort ?? internalEffort;
  const isOpen = !isLocked && (open ?? internalOpen);
  const inspected = models.find((model) => model.id === hoveredId) ?? currentModel;

  const selectedIndex = Math.max(
    0,
    models.findIndex((model) => model.id === currentModel?.id),
  );

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: globalThis.PointerEvent) => {
      const root = rootRef.current;
      if (!root) return;
      if (event.target instanceof Node && !root.contains(event.target)) {
        if (open === undefined) setInternalOpen(false);
        onOpenChange?.(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [isOpen, onOpenChange, open]);

  const setOpen = (next: boolean) => {
    if (isLocked) return;
    if (open === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };

  const openMenu = (index = selectedIndex) => {
    if (isLocked) return;
    setActiveIndex(Math.min(models.length - 1, Math.max(0, index)));
    setOpen(true);
    window.requestAnimationFrame(() => listRef.current?.focus());
  };

  const closeMenu = (restoreFocus: boolean) => {
    setOpen(false);
    setHoveredId(null);
    if (restoreFocus) window.requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const choose = (model: PickerModel) => {
    if (isLocked) return;
    if (value === undefined) setInternalValue(model.id);
    setAnnouncement(`Using ${model.name}`);
    onChange?.(model.id);
    closeMenu(true);
  };

  const setThinking = (next: boolean) => {
    if (isLocked) return;
    if (thinking === undefined) setInternalThinking(next);
    setAnnouncement(next ? 'Extended thinking on' : 'Extended thinking off');
    onThinkingChange?.(next);
  };

  const setEffort = (next: ThinkingEffort) => {
    if (isLocked) return;
    if (effort === undefined) setInternalEffort(next);
    setAnnouncement(`Effort ${next}`);
    onEffortChange?.(next);
  };

  const baseLatency = inspected?.latencyMs;
  const projectedLatency =
    baseLatency !== undefined
      ? Math.round(baseLatency * (resolvedThinking ? EFFORT_FACTOR[resolvedEffort] : 1))
      : undefined;

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (isLocked) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openMenu();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (isOpen) closeMenu(false);
      else openMenu();
    }
  };

  const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isLocked || models.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = (activeIndex + 1) % models.length;
      setActiveIndex(next);
      setHoveredId(models[next].id);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      const next = (activeIndex - 1 + models.length) % models.length;
      setActiveIndex(next);
      setHoveredId(models[next].id);
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
      setHoveredId(models[0]?.id ?? null);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      const next = models.length - 1;
      setActiveIndex(next);
      setHoveredId(models[next]?.id ?? null);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const model = models[activeIndex];
      if (model) choose(model);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
    }
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
    }
  };

  const rootTone = isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : '';
  const triggerForcedState = simulateFocus
    ? 'focus-visible'
    : simulateActive
      ? 'active'
      : simulateHover
        ? 'hover'
        : undefined;

  return (
    <div
      ref={(element) => {
        rootRef.current = element;
        rimRef.current = element;
      }}
      {...rimProps}
      data-state={forcedState}
      aria-busy={isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      className={`relative w-full max-w-[360px] transition-opacity duration-[var(--dur-base)] ease-[var(--ease-out)] ${rootTone} ${className}`}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={isLocked}
        data-forced-state={triggerForcedState}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `${uid}-list` : undefined}
        onClick={() => {
          if (isOpen) closeMenu(false);
          else openMenu();
        }}
        onKeyDown={handleTriggerKeyDown}
        className="field-well machined-sheen tactile-press focus-ring flex h-11 w-full items-center gap-2.5 rounded-[var(--r-md)] px-3 text-left outline-none"
      >
        {isLoading ? (
          <>
            <PixelRing size={13} className="text-[var(--ink-3)]" />
            <span className="skeleton-sweep h-2.5 w-24 rounded-[3px] bg-[var(--bg-hover)]" aria-hidden="true" />
            <span className="ml-auto skeleton-sweep h-2.5 w-8 rounded-[3px] bg-[var(--bg-hover)]" aria-hidden="true" />
            <span role="status" className="sr-only">
              Loading model list
            </span>
          </>
        ) : (
          <>
            <span className="shrink-0 text-[var(--accent-ink)]" aria-hidden="true">
              {resolvedThinking ? <Brain size={19} weight="duotone" /> : <Cube size={19} weight="duotone" />}
            </span>
            <span className="sr-only">{resolvedThinking ? 'Extended thinking on. Model:' : 'Model:'}</span>{' '}
            <span className="flex min-w-0 flex-1 items-baseline gap-2">
              <span className="truncate text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">
                {currentModel?.name}
              </span>
              {!isOpen && currentModel?.description && (
                <span className="hidden truncate text-[length:var(--t-micro)] text-[var(--ink-4)] sm:inline">
                  {currentModel.description}
                </span>
              )}
            </span>
            {!isOpen && currentModel?.latencyMs !== undefined && (
              <span
                className="shrink-0 text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {formatLatency(
                  currentModel.latencyMs * (resolvedThinking ? EFFORT_FACTOR[resolvedEffort] : 1),
                )}
              </span>
            )}
            <CaretUpDown
              size={12}
              weight="bold"
              aria-hidden="true"
              className={`shrink-0 text-[var(--ink-4)] transition-transform duration-[var(--dur-base)] ease-[var(--ease-out)] ${
                isOpen ? 'rotate-180' : ''
              }`}
            />
          </>
        )}
      </button>

      {isOpen && (
        <div
          role="presentation"
          onKeyDown={handleMenuKeyDown}
          className={`absolute z-20 w-full max-w-[calc(100vw-32px)] overflow-hidden rounded-[var(--r-md)] bg-[var(--bg-panel)] shadow-[var(--shadow-popover),var(--rim-full)] ${
            side === 'bottom' ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
          } ${align === 'end' ? 'right-0' : 'left-0'}`}
        >
          {hasStrengths && (
            <div aria-hidden="true" className="flex justify-end gap-2 px-3.5 pt-2.5 text-center text-[length:var(--t-micro)] capitalize text-[var(--ink-3)]">
              {STRENGTH_KEYS.map((key) => <span key={key} className="w-10">{key}</span>)}
            </div>
          )}
          <div
            ref={listRef}
            id={`${uid}-list`}
            role="listbox"
            aria-label="Models"
            aria-activedescendant={`${uid}-opt-${models[activeIndex]?.id ?? ''}`}
            tabIndex={0}
            onKeyDown={handleListKeyDown}
            className="flex flex-col p-1 outline-none"
          >
            {models.map((model, index) => {
              const isSelected = model.id === currentModel?.id;
              const isActive = index === activeIndex;
              return (
                <div
                  key={model.id}
                  id={`${uid}-opt-${model.id}`}
                  role="option"
                  aria-selected={isSelected}
                  onPointerEnter={() => {
                    setHoveredId(model.id);
                    setActiveIndex(index);
                  }}
                  onPointerLeave={() => setHoveredId(null)}
                  onClick={() => choose(model)}
                  className={`relative flex cursor-pointer items-center gap-2 rounded-[var(--r-sm)] px-2.5 py-2 transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
                    isActive || isSelected
                      ? 'bg-[var(--accent-tint)]'
                      : 'hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded-[1px] bg-[var(--accent)]"
                    />
                  )}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-baseline gap-1.5">
                      <span className="truncate text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">
                        {model.name}
                      </span>
                      {isSelected && (
                        <Check
                          size={10}
                          weight="bold"
                          aria-hidden="true"
                          className="shrink-0 text-[var(--accent-ink)]"
                        />
                      )}
                    </span>
                    <span className="truncate text-[length:var(--t-micro)] text-[var(--ink-4)]">
                      {model.description}
                    </span>
                  </span>

                  {hasStrengths && (
                    <span className="flex shrink-0 items-end gap-2">
                      {STRENGTH_KEYS.map((key) => {
                        const strength = model[key];
                        return (
                          <span key={key} className="flex w-10 items-center justify-center">
                            <span className="flex items-end gap-[2px]">
                              {Array.from({ length: 5 }, (_, step) => {
                                const filled = strength !== undefined && step < strength;
                                return (
                                  <span
                                    key={step}
                                    className="block h-[7px] w-1.5 rounded-[2px] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)]"
                                    style={{ backgroundColor: filled ? STRENGTH_COLORS[key] : 'var(--line)' }}
                                  />
                                );
                              })}
                            </span>
                            <span className="sr-only">{key} {strength === undefined ? 'unavailable' : `${strength} of 5`}</span>
                          </span>
                        );
                      })}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="border-t border-[var(--line)] p-1">
            <ToggleSwitch label="Extended thinking" checked={resolvedThinking} onChange={setThinking} />
            {resolvedThinking && (
              <div className="flex items-center gap-2 px-3 pb-2">
                <SegmentedControl
                  ariaLabel="Thinking effort"
                  value={resolvedEffort}
                  options={EFFORT_OPTIONS}
                  onChange={setEffort}
                  size="sm"
                  mono={false}
                />
                <span
                  className="ml-auto text-[length:var(--t-micro)] text-[var(--ink-4)]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  ×{EFFORT_FACTOR[resolvedEffort]}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[var(--line)] bg-[var(--bg-sunken)] px-2.5 py-1.5">
            <span
              className="text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              First token{' '}
              <span className="text-[var(--ink-2)]">
                {projectedLatency !== undefined ? formatLatency(projectedLatency) : 'n/a'}
              </span>
            </span>
            <span
              className="text-[length:var(--t-micro)] tabular-nums text-[var(--ink-4)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {inspected?.pricePerM !== undefined ? `$${inspected.pricePerM}` : '—'} / M in
            </span>
          </div>

          <span role="status" className="sr-only">
            {`${inspected?.name ?? ''} first token ${
              projectedLatency !== undefined ? formatLatency(projectedLatency) : 'unknown'
            }, ${inspected?.pricePerM !== undefined ? `$${inspected.pricePerM} per million tokens` : 'price unknown'}`}
          </span>
        </div>
      )}

      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}
