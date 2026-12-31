import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { ArrowCounterClockwise } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

export type SourceFieldType = 'string' | 'number' | 'currency' | 'date' | 'id';

export interface SourceField {
  id: string;
  /** The extracted key, shown in mono, e.g. "invoice_no". */
  label: string;
  type: SourceFieldType;
  /** Display value. Omit when the value is not in the input. */
  value?: string;
  /** The exact words in the input this value came from. */
  quote?: string;
  /** Set when the value was looked up outside the input. */
  origin?: { system: string; record?: string };
}

export interface SourceDoc {
  id: string;
  /** Where the input came from, e.g. "Gmail". */
  source: string;
  title: string;
  meta: string;
  /** The raw input text. Quotes must appear here verbatim. */
  text: string;
  fields: SourceField[];
}

export interface SourceMapProps {
  doc?: SourceDoc;
  model?: { id: string; name: string; subtitle?: string };
  /** Controls which document the map shows when more than one is supplied. */
  docs?: SourceDoc[];
  onSelect?: (field: SourceField) => void;
  /** Forced state used by the Studio inspector; components also derive it from real interaction. */
  className?: string;
}

const DEMO_DOC: SourceDoc = {
  id: 'invoice-20418',
  source: 'Gmail',
  title: 'Invoice INV-20418 — November retainer',
  meta: 'billing@northwind.example · 30 Nov',
  text: 'Hi — invoice INV-20418 covers the November retainer. The total due is $4,280.00, payable by 15 December 2026. Our billing code 4417 should appear on the remittance. PO details live in the signed SOW, not in this thread.',
  fields: [
    {
      id: 'invoice-no',
      label: 'invoice_no',
      type: 'id',
      value: 'INV-20418',
      quote: 'invoice INV-20418',
    },
    {
      id: 'amount',
      label: 'amount',
      type: 'currency',
      value: '$4,280.00',
      quote: '$4,280.00',
    },
    {
      id: 'due-date',
      label: 'due_date',
      type: 'date',
      value: '2026-12-15',
      quote: '15 December 2026',
    },
    {
      id: 'billing-code',
      label: 'billing_code',
      type: 'string',
      value: '4417',
      quote: 'billing code 4417',
    },
    {
      id: 'po-number',
      label: 'po_number',
      type: 'string',
    },
    {
      id: 'account-id',
      label: 'account_id',
      type: 'id',
      value: 'ACME-0042',
      origin: { system: 'CRM', record: 'ACME-0042' },
    },
  ],
};

const DEFAULT_MODEL = {
  id: 'field-extractor',
  name: 'Field extractor',
  subtitle: 'invoice schema v3',
};

const TYPE_LABEL: Record<SourceFieldType, string> = {
  string: 'string',
  number: 'number',
  currency: 'currency',
  date: 'date',
  id: 'id',
};

interface QuoteSegment {
  kind: 'text' | 'quote';
  text: string;
  fieldId?: string;
}

interface ConnectorLine {
  fieldId: string;
  path: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

/** Split the input text so every quoted passage can be highlighted separately. */
function segmentText(doc: SourceDoc): QuoteSegment[] {
  const matches: Array<{ start: number; end: number; fieldId: string }> = [];
  for (const field of doc.fields) {
    if (!field.quote) continue;
    const index = doc.text.indexOf(field.quote);
    if (index < 0) continue;
    matches.push({ start: index, end: index + field.quote.length, fieldId: field.id });
  }
  matches.sort((a, b) => a.start - b.start);
  const segments: QuoteSegment[] = [];
  let cursor = 0;
  for (const match of matches) {
    if (match.start < cursor) continue;
    if (match.start > cursor) segments.push({ kind: 'text', text: doc.text.slice(cursor, match.start) });
    segments.push({ kind: 'quote', text: doc.text.slice(match.start, match.end), fieldId: match.fieldId });
    cursor = match.end;
  }
  if (cursor < doc.text.length) segments.push({ kind: 'text', text: doc.text.slice(cursor) });
  return segments;
}

/** A deterministic 3×5 pixel mark derived from the model id. */
function PixelMark({ seed }: { seed: string }) {
  const cells = Array.from({ length: 15 }, (_, index) => {
    const code = seed.charCodeAt(index % Math.max(1, seed.length)) || 0;
    return (code * (index + 3) + index * 7) % 5 !== 0;
  });
  return (
    <span aria-hidden="true" className="grid grid-cols-3 gap-[2px]">
      {cells.map((on, index) => (
        <span
          key={index}
          className="block size-[3px] rounded-[1px]"
          style={{
            backgroundColor: on ? 'var(--accent-ink)' : 'var(--line-strong)',
            opacity: on ? (index % 3 === 0 ? 1 : 0.72) : 1,
          }}
        />
      ))}
    </span>
  );
}

/**
 * What a model pulled out of one document, drawn as an instrument: the input on
 * the left, the extracted fields on the right, and a hairline from every field
 * to the words it came from. A field with no matching words says not in input
 * instead of guessing; a field fetched elsewhere says which system.
 */
export function SourceMap({
  doc = DEMO_DOC,
  model = DEFAULT_MODEL,
  docs,
  onSelect,
  className = '',
}: SourceMapProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const activeDoc = docs && docs.length > 0 ? docs[0] : doc;
  const isDisabled = forcedState === 'disabled';
  const isForcedBusy = forcedState === 'loading';
  const forceHover = forcedState === 'hover';
  const forceFocus = forcedState === 'focus-visible';
  const forceActive = forcedState === 'active';

  const rootRef = useRef<HTMLDivElement>(null);
  const textCardRef = useRef<HTMLDivElement>(null);
  const quoteRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const fieldRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [filledCount, setFilledCount] = useState(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const first = activeDoc.fields.find((field) => field.quote);
    return first ? first.id : null;
  });
  const [lines, setLines] = useState<ConnectorLine[]>([]);
  const [playKey, setPlayKey] = useState(0);
  const [announcement, setAnnouncement] = useState(
    `${activeDoc.title}: extraction ready.`,
  );

  const segments = segmentText(activeDoc);
  const tracedFields = activeDoc.fields.filter((field) => {
    if (!field.quote) return false;
    return activeDoc.text.includes(field.quote);
  });
  const lookedUpFields = activeDoc.fields.filter(
    (field) => !field.quote && field.origin && field.value,
  );
  // Hover takes the trace temporarily; a pinned selection comes back when the
  // pointer leaves. The forced hover state walks the second traced field.
  const forcedHoverId = tracedFields[1]?.id ?? tracedFields[0]?.id ?? null;
  const traceId = hoveredId ?? (forceHover ? forcedHoverId : null);
  const activeTraceId = traceId ?? selectedId;
  const isTraced = (fieldId: string) => fieldId === activeTraceId;

  // Fill the fields in reading order. Forced loading loops so the state reads
  // as in-progress; reduced motion resolves every field at once.
  useEffect(() => {
    if (reducedMotion) {
      setFilledCount(activeDoc.fields.length);
      return;
    }
    let cancelled = false;
    let timer = 0;
    let count = 0;
    const step = () => {
      if (cancelled) return;
      count += 1;
      setFilledCount(count);
      if (count < activeDoc.fields.length) {
        timer = window.setTimeout(step, 65);
        return;
      }
      if (isForcedBusy) {
        timer = window.setTimeout(() => {
          count = 0;
          setFilledCount(0);
          timer = window.setTimeout(step, 140);
        }, 1400);
      }
    };
    timer = window.setTimeout(step, 30);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeDoc.fields.length, reducedMotion, isForcedBusy, playKey]);

  // Measure the words and the field cards, then draw one elbow per traced field.
  const measure = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    const rootRect = root.getBoundingClientRect();
    const textCardRect = textCardRef.current?.getBoundingClientRect() ?? null;
    const traced = activeDoc.fields.filter((field) => field.quote);
    const next: ConnectorLine[] = [];
    traced.forEach((field, slot) => {
      const quoteEl = quoteRefs.current[field.id];
      const fieldEl = fieldRefs.current[field.id];
      if (!quoteEl || !fieldEl) return;
      // getClientRects returns one box per line, so a wrapped quote is
      // anchored on the line it actually ends on.
      const quoteRects = Array.from(quoteEl.getClientRects());
      const lastQuote = quoteRects.length > 0 ? quoteRects[quoteRects.length - 1] : quoteEl.getBoundingClientRect();
      const card = fieldEl.getBoundingClientRect();
      const startX = lastQuote.right - rootRect.left + 3;
      // Anchor in the line gap under the words, not through them: the trace
      // reads as a margin rule rather than a strikethrough.
      const startY = lastQuote.bottom - rootRect.top + 4;
      const endX = card.left - rootRect.left - 4;
      const endY = card.top + card.height / 2 - rootRect.top;
      // Stacked layout has no gutter: the mono excerpt under each field pairs them.
      if (endX - startX < 14) return;
      const gutterStart = (textCardRect ? textCardRect.right - rootRect.left : endX - 34) + 6;
      const gutterEnd = endX - 6;
      const span = Math.max(4, gutterEnd - gutterStart);
      // One channel per field in the gutter, so four traces arrive in order.
      const channel = Math.min(
        gutterEnd,
        Math.max(gutterStart, gutterStart + (span * (slot + 0.5)) / Math.max(1, traced.length)),
      );
      const radius = Math.min(6, Math.abs(endY - startY) / 2, Math.max(2, channel - startX));
      let path: string;
      if (Math.abs(endY - startY) < 1) {
        path = `M ${startX} ${startY} H ${endX}`;
      } else {
        const direction = endY > startY ? 1 : -1;
        path = `M ${startX} ${startY} H ${Math.max(startX, channel - radius)} Q ${channel} ${startY} ${channel} ${
          startY + direction * radius
        } V ${endY - direction * radius} Q ${channel} ${endY} ${channel + radius} ${endY} H ${endX}`;
      }
      next.push({ fieldId: field.id, path, startX, startY, endX, endY });
    });
    setLines(next);
  }, [activeDoc]);

  useLayoutEffect(() => {
    measure();
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(root);
    return () => observer.disconnect();
  }, [measure, filledCount]);

  useEffect(() => {
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [measure]);

  const resolvedCount = tracedFields.length + lookedUpFields.length;
  const isSettled = filledCount >= activeDoc.fields.length;

  const chooseField = (field: SourceField) => {
    if (isDisabled) return;
    setSelectedId((current) => (current === field.id ? null : field.id));
    setHoveredId(field.id);
    onSelect?.(field);
    if (!field.value && !field.origin) {
      setAnnouncement(`${field.label}: not in the input.`);
    } else if (field.origin) {
      setAnnouncement(`${field.label}: ${field.value}, looked up in ${field.origin.system}.`);
    } else {
      setAnnouncement(`${field.label}: ${field.value}, traced to the input.`);
    }
  };

  const onFieldKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (isDisabled) return;
    const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
    if (keys.includes(event.key)) {
      event.preventDefault();
      const nextIndex =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? activeDoc.fields.length - 1
            : Math.min(
                Math.max(index + (event.key === 'ArrowDown' ? 1 : -1), 0),
                activeDoc.fields.length - 1,
              );
      const next = activeDoc.fields[nextIndex];
      if (!next) return;
      setSelectedId(next.id);
      fieldRefs.current[next.id]?.focus();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      setSelectedId(null);
      setHoveredId(null);
      setAnnouncement('Trace cleared.');
    }
  };

  const replay = () => {
    if (isDisabled) return;
    setFilledCount(0);
    setPlayKey((key) => key + 1);
    setAnnouncement('Reading the input again.');
  };

  return (
    <div
      data-state={forcedState}
      aria-busy={isForcedBusy || undefined}
      aria-disabled={isDisabled || undefined}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setSelectedId(null);
          setHoveredId(null);
        }
      }}
      className={`panel @container w-full min-w-0 overflow-hidden rounded-[var(--r-lg)] transition-shadow duration-[var(--dur-base)] ease-[var(--ease-out)] ${isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''} ${className}`}
    >
      {/* Header: the model that read the input and how far the trace reaches. */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[var(--line-soft)] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="item-emblem">
            <PixelMark seed={model.id} />
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-[length:var(--t-body)] font-semibold tracking-tight text-[var(--ink-1)]">
              {model.name}
            </span>
            <span
              className="truncate text-[length:var(--t-micro)] text-[var(--ink-4)]"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {model.subtitle ?? model.id}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span
            className="text-[length:var(--t-micro)] tabular-nums text-[var(--ink-3)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {isForcedBusy || !isSettled ? 'Reading…' : `${resolvedCount}/${activeDoc.fields.length} resolved`}
          </span>
          {!reducedMotion && activeDoc.fields.length > 0 && (
            <button
              type="button"
              disabled={isDisabled || isForcedBusy}
              onClick={replay}
              aria-label="Replay extraction"
              title="Replay extraction"
              className="focus-ring flex h-7 w-7 items-center justify-center rounded-[4px] text-[var(--ink-4)] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-1)] disabled:opacity-[var(--opacity-disabled)] sm:h-6 sm:w-6"
            >
              <ArrowCounterClockwise size={13} />
            </button>
          )}
        </div>
      </div>

      <div ref={rootRef} className="relative px-4 py-3">
        <div className="grid grid-cols-1 gap-3 @xl:grid-cols-[minmax(0,1fr)_minmax(0,268px)] @xl:gap-8">
          {/* Input document: quotes get a hairline of their own; the selected ones take the trace. */}
          <div className="relative flex min-w-0 flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <span
                className="field-label"
              >
                {activeDoc.source}
              </span>
              <span
                className="truncate text-[length:var(--t-micro)] text-[var(--ink-4)]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {activeDoc.meta}
              </span>
            </div>
            <div
              ref={textCardRef}
              className="rounded-[var(--r-md)] bg-[var(--bg-sunken)] p-3.5 shadow-[var(--rim-sunken)]"
            >
              <p className="text-[length:var(--t-small)] font-medium leading-[1.45] text-[var(--ink-1)]">
                {activeDoc.title}
              </p>
              <p
                className="mt-1.5 max-h-[220px] overflow-y-auto pr-1 text-[length:var(--t-small)] leading-[1.85] text-[var(--ink-2)]"
                onScroll={measure}
              >
                {segments.map((segment, index) => {
                  if (segment.kind === 'text') {
                    return <span key={`segment-${index}`}>{segment.text}</span>;
                  }
                  const isLit = segment.fieldId === activeTraceId;
                  return (
                    <span
                      key={`segment-${index}`}
                      ref={(node) => {
                        if (segment.fieldId) quoteRefs.current[segment.fieldId] = node;
                      }}
                      className={`rounded-[2px] px-[2px] py-[1px] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
                        isLit
                          ? 'bg-[var(--accent-tint)] text-[var(--ink-1)] shadow-[inset_0_-1px_0_0_var(--accent)]'
                          : 'bg-[var(--bg-surface)] text-[var(--ink-2)] shadow-[inset_0_-1px_0_0_var(--line-strong)]'
                      }`}
                    >
                      {segment.text}
                    </span>
                  );
                })}
              </p>
              {isForcedBusy && (
                <span
                  aria-hidden="true"
                  className="relative mt-1.5 block h-[2px] overflow-hidden rounded-[1px] bg-[var(--bg-track)]"
                >
                  <span className="progress-indeterminate absolute inset-y-0 w-1/2 rounded-[1px] bg-[var(--accent)]" />
                </span>
              )}
            </div>
          </div>

          {/* Extracted fields: value, source of truth, and the mobile excerpt. */}
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span
                className="field-label"
              >
                Fields
              </span>
            </div>
            <div className="flex flex-col gap-1">
              {activeDoc.fields.map((field, index) => {
                const isFilled = index < filledCount;
                const isSelected = field.id === selectedId;
                const isLit = isTraced(field.id);
                const isMissing = !field.value && !field.origin;
                const quoteFound = Boolean(field.quote && activeDoc.text.includes(field.quote));
                return (
                  <div key={field.id} className="relative" style={{ opacity: isFilled ? 1 : 0.28 }}>
                    <button
                      ref={(node) => {
                        fieldRefs.current[field.id] = node;
                      }}
                      type="button"
                      disabled={isDisabled}
                      data-forced-state={
                        forceFocus && index === 0
                          ? 'focus-visible'
                          : (forceHover || forceActive) && index === 0
                            ? forceActive
                              ? 'active'
                              : 'hover'
                            : undefined
                      }
                      aria-pressed={selectedId === field.id}
                      aria-description={quoteFound ? `${TYPE_LABEL[field.type]} · ${field.quote}` : TYPE_LABEL[field.type]}
                      aria-label={
                        isMissing
                          ? `${field.label}: not in the input`
                          : field.origin
                            ? `${field.label}: ${field.value}, looked up in ${field.origin.system}`
                            : `${field.label}: ${field.value}, from the input`
                      }
                      onMouseEnter={() => setHoveredId(field.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      onFocus={() => setHoveredId(field.id)}
                      onBlur={() => setHoveredId(null)}
                      onClick={() => chooseField(field)}
                      onKeyDown={(event) => onFieldKeyDown(event, index)}
                      className={`focus-ring tactile-press machined-sheen absolute inset-0 w-full rounded-[var(--r-sm)] transition-[background-color,box-shadow,opacity] duration-[var(--dur-base)] ease-[var(--ease-out)] ${
                        isLit && isSelected
                          ? 'bg-[var(--accent-tint)] shadow-[inset_0_0_0_1px_var(--accent-glow)]'
                          : isLit
                            ? 'bg-[var(--bg-hover)] shadow-[var(--rim-full),var(--shadow-1)]'
                            : isSelected
                              ? 'bg-[var(--bg-raised)] shadow-[var(--rim-full)]'
                              : 'bg-[var(--bg-surface)] shadow-[var(--rim-full)]'
                      }`}
                    />
                    <div aria-hidden="true" className="pointer-events-none relative flex flex-col gap-0.5 px-3 py-1.5 text-left">
                      {isLit && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-1.5 left-0 w-[2px] rounded-[1px] bg-[var(--accent)]"
                        />
                      )}
                      <span className="flex items-baseline justify-between gap-2">
                        <span
                          className={`truncate text-[length:var(--t-meta)] ${
                            isLit ? 'text-[var(--ink-2)]' : 'text-[var(--ink-3)]'
                          }`}
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {field.label}
                        </span>
                        <span
                          className="shrink-0 text-[length:var(--t-micro)] text-[var(--ink-4)]"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {TYPE_LABEL[field.type]}
                        </span>
                      </span>
                      <span className="flex items-baseline justify-between gap-2">
                        <span
                          className={`min-w-0 truncate text-[length:var(--t-small)] ${
                            isMissing
                              ? 'text-[length:var(--t-small)] text-[var(--ink-4)]'
                              : isLit
                                ? 'font-medium text-[var(--accent-ink)]'
                                : 'font-medium text-[var(--ink-1)]'
                          }`}
                        >
                          {isMissing ? 'not in input' : field.value}
                        </span>
                        {field.origin && (
                          <span className="shrink-0 font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">
                            via {field.origin.system}
                          </span>
                        )}
                      </span>
                      {quoteFound && field.quote && field.quote !== field.value && (
                        <span
                          className="mt-0.5 block truncate text-[length:var(--t-micro)] text-[var(--ink-4)] @xl:hidden"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          → {field.quote}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Connector layer: one elbow from a field to its words, accent only when traced. */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden h-full w-full @xl:block"
        >
          {lines.map((line) => {
            const isLit = isTraced(line.fieldId);
            const fieldIndex = activeDoc.fields.findIndex((field) => field.id === line.fieldId);
            const isDrawn = fieldIndex >= 0 && fieldIndex < filledCount;
            return (
              <g
                key={line.fieldId}
                style={{
                  opacity: isDrawn ? 1 : 0,
                  transition: reducedMotion
                    ? 'none'
                    : 'opacity 200ms var(--ease-out)',
                }}
              >
                <path
                  d={line.path}
                  fill="none"
                  stroke={isLit ? 'var(--accent)' : 'var(--line-strong)'}
                  strokeWidth={isLit ? 1.25 : 1}
                  strokeLinecap="round"
                  opacity={isLit ? 1 : 0.62}
                  style={
                    isLit
                      ? { filter: 'drop-shadow(0 0 2px var(--accent-glow))' }
                      : undefined
                  }
                />
                <rect
                  x={line.startX - (isLit ? 2.3 : 1.7)}
                  y={line.startY - (isLit ? 2.3 : 1.7)}
                  width={(isLit ? 2.3 : 1.7) * 2}
                  height={(isLit ? 2.3 : 1.7) * 2}
                  rx={0.6}
                  fill={isLit ? 'var(--accent)' : 'var(--line-strong)'}
                  opacity={isLit ? 1 : 0.72}
                />
                <rect
                  x={line.endX - (isLit ? 2.1 : 1.5)}
                  y={line.endY - (isLit ? 2.1 : 1.5)}
                  width={(isLit ? 2.1 : 1.5) * 2}
                  height={(isLit ? 2.1 : 1.5) * 2}
                  rx={0.6}
                  fill={isLit ? 'var(--accent)' : 'var(--line-strong)'}
                  opacity={isLit ? 1 : 0.72}
                />
              </g>
            );
          })}
        </svg>
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}

SourceMap.displayName = 'SourceMap';
