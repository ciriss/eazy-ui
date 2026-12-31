import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { ArrowUpRight, X } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { useMachinedRim } from '../hooks/useTactilePhysics';

/**
 * NotificationStack — a small deck of notices; dismiss the front one and the
 * next rises into its place.
 *
 * Cards behind are clipped to the front card's height and peeking by a single
 * hairline step, so the deck reads as paper in a tray rather than floating
 * toasts. Escape dismisses the front notice; only the front card is reachable
 * with Tab, screen readers and the pointer.
 */

export type NoticeTone = 'notice' | 'info' | 'warning' | 'danger';
export type NoticePattern = 'grid' | 'orbit' | 'rays';

export interface NoticeAction {
  label: string;
  onClick?: () => void;
}

export interface Notice {
  id: string;
  /** Signal on the leading dot; defaults to the indigo notice trace. */
  tone?: NoticeTone;
  /** Small mono label, for example `Usage`. */
  badge?: string;
  title: string;
  text: string;
  action?: NoticeAction;
  /** Faint line art in the top-right corner of the front card. */
  pattern?: NoticePattern;
}

export interface NotificationStackProps {
  notices?: Notice[];
  /** Called after a notice has been dismissed. */
  onDismiss?: (notice: Notice) => void;
  /** Label above the deck; pass an empty string to hide the header rail. */
  label?: string;
  className?: string;
}

const PEEK = 11;
const DISMISS_MS = 180;
const MAX_DEPTH = 2;

const DEFAULT_NOTICES: Notice[] = [
  {
    id: 'maintenance',
    tone: 'notice',
    title: 'Scheduled maintenance',
    text: 'Render workers pause on Sunday from 02:00 to 03:00 UTC.',
    pattern: 'grid',
  },
  {
    id: 'credits',
    tone: 'warning',
    badge: 'Usage',
    title: 'Credits running low',
    text: 'Atelier has used 8,240 of 10,000 credits.',
    pattern: 'orbit',
  },
  {
    id: 'invites',
    tone: 'info',
    badge: 'Access',
    title: 'Two invites are waiting',
    text: 'Invitations to Mira and Jonas expire in 3 days.',
    pattern: 'rays',
  },
];

const TONE_META: Record<NoticeTone, { dot: string; badgeSurface: string; badgeInk: string }> = {
  notice: {
    dot: 'var(--accent)',
    badgeSurface: 'var(--accent-tint)',
    badgeInk: 'var(--accent-ink)',
  },
  info: {
    dot: 'var(--ink-3)',
    badgeSurface: 'var(--bg-sunken)',
    badgeInk: 'var(--ink-3)',
  },
  warning: {
    dot: 'var(--warning)',
    badgeSurface: 'var(--warning-soft)',
    badgeInk: 'var(--warning-ink)',
  },
  danger: {
    dot: 'var(--danger)',
    badgeSurface: 'var(--danger-soft)',
    badgeInk: 'var(--danger-ink)',
  },
};

function NoticePattern({ kind }: { kind: NoticePattern }) {
  return (
    <svg
      aria-hidden="true"
      width="64"
      height="64"
      viewBox="-32 -32 64 64"
      fill="none"
      className="pointer-events-none absolute bottom-2.5 right-3 text-[var(--ink-3)]"
    >
      {kind === 'grid'
        ? Array.from({ length: 36 }, (_, index) => {
            const col = index % 6;
            const row = Math.floor(index / 6);
            const radius = 0.7 + ((index * 5) % 4) * 0.22;
            return (
              <circle
                key={index}
                cx={col * 7 - 17.5}
                cy={row * 7 - 17.5}
                r={radius}
                fill="currentColor"
                opacity={0.34 + ((col + row) % 3) * 0.14}
              />
            );
          })
        : kind === 'orbit'
          ? [18, 13, 8].map((radius, ring) =>
              Array.from({ length: 10 + ring * 4 }, (_, index) => {
                const angle = (index / (10 + ring * 4)) * Math.PI * 2;
                return (
                  <circle
                    key={`${ring}-${index}`}
                    cx={Math.cos(angle) * radius}
                    cy={Math.sin(angle) * radius * 0.72}
                    r={0.85}
                    fill="currentColor"
                    opacity={0.38 + ring * 0.14}
                  />
                );
              }),
            )
          : Array.from({ length: 7 }, (_, rib) => {
              const y = rib * 5 - 15;
              return (
                <path
                  key={rib}
                  d={`M-24 ${y} C-8 ${y - 7}, 8 ${y + 7}, 24 ${y}`}
                  stroke="currentColor"
                  strokeWidth="1"
                  strokeOpacity={rib % 2 ? 0.4 : 0.58}
                />
              );
            })}
    </svg>
  );
}

export function NotificationStack({
  notices = DEFAULT_NOTICES,
  onDismiss,
  label = 'Notices',
  className = '',
}: NotificationStackProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const stackId = useId();
  const frontRef = useRef<HTMLElement | null>(null);
  const timeoutsRef = useRef<number[]>([]);

  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const [leaving, setLeaving] = useState<Set<string>>(() => new Set());
  const [frontHeight, setFrontHeight] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const isLoading = forcedState === 'loading';
  const isDisabled = forcedState === 'disabled';
  const busy = isLoading || isDisabled;
  const interactiveState = forcedState !== 'default' ? forcedState : hovered ? 'hover' : 'default';

  const { ref: surfaceRef, getRimProps } = useMachinedRim<HTMLElement>({ disabled: busy });

  const remaining = notices.filter(
    (notice) => !dismissed.has(notice.id) && !leaving.has(notice.id),
  );
  const leavingNotices = notices.filter(
    (notice) => leaving.has(notice.id) && !dismissed.has(notice.id),
  );
  const frontNotice = remaining[0];
  const frontId = frontNotice?.id;

  // New notices replace old ones; a dismissed id stays dismissed only while it
  // is still in the incoming list.
  useEffect(() => {
    setDismissed((previous) => {
      const ids = new Set(notices.map((notice) => notice.id));
      let changed = false;
      const next = new Set<string>();
      previous.forEach((id) => {
        if (ids.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : previous;
    });
  }, [notices]);

  useEffect(() => {
    return () => {
      timeoutsRef.current.forEach((timeout) => window.clearTimeout(timeout));
    };
  }, []);

  // The front card sets the deck height; behind cards are clipped to it.
  useLayoutEffect(() => {
    const element = frontRef.current;
    if (!element) {
      setFrontHeight(0);
      return undefined;
    }
    const measure = () => setFrontHeight(element.offsetHeight);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [frontId, remaining.length]);

  const dismiss = (notice: Notice) => {
    if (busy) return;
    const root = surfaceRef.current;
    const shouldRestoreFocus =
      root && document.activeElement instanceof HTMLElement && root.contains(document.activeElement);
    const nextFront = remaining.find((candidate) => candidate.id !== notice.id);
    onDismiss?.(notice);
    const nextCount = remaining.length - 1;
    setAnnouncement(
      nextCount > 0
        ? `Dismissed ${notice.title}. ${nextCount} ${nextCount === 1 ? 'notice' : 'notices'} remaining.`
        : `Dismissed ${notice.title}. No notices remaining.`,
    );
    if (shouldRestoreFocus) {
      window.requestAnimationFrame(() => {
        const nextCard = nextFront
          ? Array.from(root?.querySelectorAll<HTMLElement>('[data-notice-id]') ?? []).find(
              (element) => element.dataset.noticeId === nextFront.id,
            )
          : null;
        const nextButton = nextCard?.querySelector<HTMLButtonElement>(
          'button[aria-label^="Dismiss"]',
        );
        if (nextButton) nextButton.focus();
        else root?.focus();
      });
    }
    if (reducedMotion) {
      setDismissed((previous) => new Set(previous).add(notice.id));
      return;
    }
    setLeaving((previous) => new Set(previous).add(notice.id));
    const timeout = window.setTimeout(() => {
      setDismissed((previous) => new Set(previous).add(notice.id));
      setLeaving((previous) => {
        const next = new Set(previous);
        next.delete(notice.id);
        return next;
      });
    }, DISMISS_MS);
    timeoutsRef.current.push(timeout);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (busy || !frontNotice) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      dismiss(frontNotice);
    }
  };

  const deckHeight =
    remaining.length > 0 ? frontHeight + Math.min(remaining.length - 1, MAX_DEPTH + 1) * PEEK : 0;
  const rootClassName = [
    'machined-sheen relative w-full select-none rounded-[var(--r-md)]',
    'transition-[background-color,box-shadow,transform,opacity] duration-[var(--dur-base)] ease-[var(--ease-out)]',
    forcedState === 'active' ? 'scale-[0.997]' : '',
    isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const cardTransition = reducedMotion
    ? ''
    : 'transition-[transform,opacity,height] duration-[var(--dur-base)] ease-[var(--ease-out)]';

  return (
    <section
      ref={surfaceRef}
      aria-label={label || 'Notices'}
      tabIndex={-1}
      aria-busy={isLoading || undefined}
      aria-disabled={isDisabled || undefined}
      data-state={interactiveState}
      data-forced-state={forcedState === 'default' ? undefined : forcedState}
      style={
        forcedState === 'focus-visible'
          ? { outline: '1.5px solid var(--focus-ring)', outlineOffset: '2px' }
          : undefined
      }
      onKeyDown={handleKeyDown}
      {...getRimProps({
        onPointerEnter: () => setHovered(true),
        onPointerLeave: () => setHovered(false),
      })}
      className={rootClassName}
    >
      {label ? (
        <div className="mb-2 flex items-center justify-between gap-3">
          <span className="text-[length:var(--t-small)] font-medium text-[var(--ink-2)]">
            {label}
          </span>
          {remaining.length > 0 && !isLoading && (
            <span className="text-[length:var(--t-meta)] tabular-nums text-[var(--ink-4)]">
              {remaining.length} open
            </span>
          )}
        </div>
      ) : null}

      {isLoading ? (
        <div className="relative" aria-hidden="true" style={{ height: 158 }}>
          {[0, 1].map((depth) => (
            <div
              key={depth}
              className="absolute inset-x-0 top-0 overflow-hidden rounded-[var(--r-md)] bg-[var(--bg-panel)] shadow-[var(--rim-full),var(--shadow-1)]"
              style={{
                height: 132,
                transform: `translateY(${(depth + 1) * PEEK}px) scale(${1 - (depth + 1) * 0.012})`,
                zIndex: 10 - depth,
              }}
            >
              <div className="flex flex-col gap-2 p-3.5">
                <span className="skeleton-sweep block h-[12px] w-[26%] rounded-[3px] bg-[var(--bg-track)]" />
                <span className="skeleton-sweep block h-[14px] w-[62%] rounded-[4px] bg-[var(--bg-track)]" />
                <span className="skeleton-sweep block h-[12px] w-[88%] rounded-[3px] bg-[var(--bg-track)]" />
              </div>
            </div>
          ))}
          <div className="absolute inset-x-0 top-0 z-20 flex flex-col gap-2 rounded-[var(--r-md)] bg-[var(--bg-panel)] p-3.5 shadow-[var(--rim-full),var(--shadow-2)]">
            <span className="skeleton-sweep block h-[12px] w-[24%] rounded-[3px] bg-[var(--bg-track)]" />
            <span className="skeleton-sweep block h-[14px] w-[58%] rounded-[4px] bg-[var(--bg-track)]" />
            <span className="skeleton-sweep block h-[12px] w-[84%] rounded-[3px] bg-[var(--bg-track)]" />
            <span className="skeleton-sweep mt-1 block h-[20px] w-[30%] rounded-[5px] bg-[var(--bg-track)]" />
          </div>
        </div>
      ) : remaining.length === 0 ? (
        <div className="lattice-wash flex h-[86px] flex-col items-center justify-center gap-1 rounded-[var(--r-md)] border border-[var(--line-strong)] bg-[var(--bg-sunken)]">
          <span className="font-mono text-[length:var(--t-micro)] uppercase tracking-[0.12em] text-[var(--ink-3)]">
            No open notices
          </span>
          <span className="text-[length:var(--t-micro)] text-[var(--ink-4)]">
            The deck clears as each notice is dismissed.
          </span>
        </div>
      ) : (
        <div
          className={`relative ${reducedMotion ? '' : 'transition-[height] duration-[var(--dur-base)] ease-[var(--ease-out)]'}`}
          style={{ height: deckHeight }}
        >
          {remaining.map((notice, depth) => {
            const isFront = depth === 0;
            const tone = TONE_META[notice.tone ?? 'notice'];
            const hidden = depth > MAX_DEPTH + 1;
            return (
              <article
                key={notice.id}
                ref={isFront ? frontRef : undefined}
                aria-labelledby={`${stackId}-${notice.id}-title`}
                aria-hidden={isFront ? undefined : true}
                inert={!isFront}
                data-depth={depth}
                data-notice-id={notice.id}
                className={`absolute inset-x-0 top-0 overflow-hidden rounded-[var(--r-md)] ${
                  isFront ? 'bg-[var(--bg-panel)]' : 'bg-[var(--bg-surface)]'
                } ${cardTransition} ${
                  isFront && interactiveState === 'hover'
                    ? 'shadow-[var(--rim-full),var(--shadow-3)]'
                    : 'shadow-[var(--rim-full),var(--shadow-2)]'
                } ${isFront ? '' : '[&>*]:invisible'} ${hidden ? 'pointer-events-none opacity-0' : ''}`}
                style={{
                  height: isFront ? undefined : frontHeight || undefined,
                  transform: `translateY(${Math.min(depth, MAX_DEPTH) * PEEK}px) scale(${
                    1 - Math.min(depth, MAX_DEPTH) * 0.012
                  })`,
                  zIndex: 20 - depth,
                }}
              >
                <div className="relative flex items-start gap-2.5 p-4" style={{ color: tone.badgeInk }}>
                  <NoticePattern kind={notice.pattern ?? 'grid'} />
                  <span
                    aria-hidden="true"
                    className="grain-dot mt-[5px] h-[7px] w-[7px]"
                    style={{ backgroundColor: tone.dot }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2">
                      {notice.badge ? (
                        <span
                          className="inline-flex min-h-5 max-w-[75%] items-center truncate rounded-[var(--r-xs)] px-1.5 text-[length:var(--t-micro)] font-medium"
                          style={{
                            color: tone.badgeInk,
                            backgroundColor: tone.badgeSurface,
                          }}
                        >
                          {notice.badge}
                        </span>
                      ) : null}
                    </div>
                    <h3
                      id={`${stackId}-${notice.id}-title`}
                      className={`m-0 pr-16 text-[length:var(--t-body)] font-semibold leading-snug tracking-tight text-[var(--ink-1)] ${notice.badge ? 'mt-1.5' : ''}`}
                    >
                      {notice.title}
                    </h3>
                    <p className="m-0 mt-1 pr-[68px] text-[length:var(--t-small)] leading-[1.55] text-[var(--ink-3)]">
                      {notice.text}
                    </p>
                    {notice.action?.onClick ? (
                      <button
                        type="button"
                        disabled={busy || !isFront}
                        onClick={() => notice.action?.onClick?.()}
                        className="tactile-press focus-ring mt-2 inline-flex h-7 items-center gap-1 rounded-[var(--r-xs)] bg-[var(--bg-surface)] px-2 text-[length:var(--t-meta)] font-medium text-[var(--ink-1)] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-1)] disabled:cursor-not-allowed disabled:opacity-[var(--opacity-disabled)]"
                      >
                        {notice.action.label}
                        <ArrowUpRight size={10} weight="bold" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    aria-label={`Dismiss ${notice.title}`}
                    aria-keyshortcuts="Escape"
                    title="Dismiss (Esc)"
                    disabled={busy}
                    onClick={() => dismiss(notice)}
                    className="btn-quiet focus-ring !absolute right-1.5 top-1.5 !h-7 !w-7 !px-0 sm:!h-6 sm:!w-6"
                  >
                    <X size={14} weight="bold" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}

          {leavingNotices.map((notice) => (
            <article
              key={`leaving-${notice.id}`}
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 overflow-hidden rounded-[var(--r-md)] bg-[var(--bg-panel)] shadow-[var(--rim-full),var(--shadow-2)] ${cardTransition}`}
              style={{
                transform: 'translateY(-7px) scale(0.985)',
                opacity: 0,
                zIndex: 30,
              }}
            >
              <div className="flex items-start gap-2.5 px-3.5 pb-3 pt-3">
                <span className="grain-dot mt-[5px] h-[7px] w-[7px] bg-[var(--ink-4)]" />
                <div className="min-w-0 flex-1">
                  <h3 className="m-0 pr-12 text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">
                    {notice.title}
                  </h3>
                  <p className="m-0 mt-0.5 pr-10 text-[length:var(--t-meta)] leading-[1.55] text-[var(--ink-3)]">
                    {notice.text}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </section>
  );
}
