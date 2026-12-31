import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  X,
} from '@phosphor-icons/react';
import {
  ApprovalCard,
  type ApprovalDetail,
  type ApprovalRisk,
  type ApprovalStatus,
} from '../components/ApprovalCard';
import { SegmentedControl } from '../components/SegmentedControl';
import { Badge } from '../components/Badge';
import { Avatar } from '../components/Avatar';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

/**
 * ApprovalInbox — a review queue for actions an agent wants to take.
 *
 * One list stays in place while a decision opens beside it. Risk tags and
 * timestamps keep the queue scannable; the filter narrows it to waiting work or
 * to the high-risk items only; approving or denying resolves the row in place
 * and moves the decision panel to the next request.
 */

/* ------------------------------------------------------------------ */
/* Fixture: one review queue                                           */
/* ------------------------------------------------------------------ */

type InboxFilter = 'all' | 'waiting' | 'high';

interface InboxRequester {
  name: string;
  team: string;
}

interface InboxRequest {
  id: string;
  title: string;
  summary: string;
  source: string;
  risk: ApprovalRisk;
  requester: InboxRequester;
  raised: string;
  expiresIn: number;
  argument: string;
  details: ApprovalDetail[];
  status: ApprovalStatus;
}

const INBOX: InboxRequest[] = [
  {
    id: 'req-update',
    title: 'Send the October customer update',
    summary: 'Newsletter · EU customer segment',
    source: 'gmail.send',
    risk: 'high',
    requester: { name: 'Maya Chen', team: 'Growth' },
    raised: '2 min ago',
    expiresIn: 38 * 60,
    argument: JSON.stringify(
      {
        to: 'customers-eu (42)',
        subject: 'What changed in October',
        send_at: '2026-10-24T09:00:00Z',
        reply_to: 'product@eazy.app',
      },
      null,
      2,
    ),
    details: [
      { label: 'To', value: 'Customers · EU (42)' },
      { label: 'Subject', value: 'What changed in October' },
      { label: 'Send', value: 'Oct 24, 2026 · 09:00 UTC' },
      { label: 'Reply to', value: 'product@eazy.app' },
    ],
    status: 'pending',
  },

  {
    id: 'req-merge',
    title: 'Merge release/2.4 into main',
    summary: 'GitHub · 14 files changed',
    source: 'github.merge',
    risk: 'high',
    requester: { name: 'Atlas', team: 'Agent' },
    raised: '14 min ago',
    expiresIn: 72 * 60,
    argument: JSON.stringify(
      {
        repository: 'eazy/app',
        head: 'release/2.4',
        base: 'main',
        merge_method: 'squash',
        require_checks: true,
      },
      null,
      2,
    ),
    details: [
      { label: 'Repository', value: 'eazy/app' },
      { label: 'Method', value: 'Squash merge' },
      { label: 'Diff', value: '14 files · +612 −248' },
      { label: 'Checks', value: '3 required · all green' },
    ],
    status: 'pending',
  },

  {
    id: 'req-rotate',
    title: 'Rotate the staging API key',
    summary: 'Secrets · staging only',
    source: 'secrets.rotate',
    risk: 'high',
    requester: { name: 'Noah Park', team: 'Support' },
    raised: '1 h 04 min ago',
    expiresIn: 4 * 3600,
    argument: JSON.stringify(
      {
        environment: 'staging',
        secret: 'STAGING_API_KEY',
        invalidate_after: '10m',
        notify: ['#eng-oncall'],
      },
      null,
      2,
    ),
    details: [
      { label: 'Environment', value: 'staging' },
      { label: 'Secret', value: 'STAGING_API_KEY' },
      { label: 'Grace', value: '10 min overlap' },
      { label: 'Notify', value: '#eng-oncall' },
    ],
    status: 'denied',
  },

  {
    id: 'req-refund',
    title: 'Refund order 8841',
    summary: 'Stripe · 64.00 USD',
    source: 'stripe.refund',
    risk: 'medium',
    requester: { name: 'Noah Park', team: 'Support' },
    raised: '9 min ago',
    expiresIn: 21 * 60,
    argument: JSON.stringify(
      {
        order_id: 'ord_8841',
        amount: 64.0,
        currency: 'usd',
        reason: 'damaged_on_arrival',
        notify_customer: true,
      },
      null,
      2,
    ),
    details: [
      { label: 'Order', value: 'ord_8841 · 1 item' },
      { label: 'Amount', value: '64.00 USD' },
      { label: 'Reason', value: 'Damaged on arrival' },
      { label: 'Notify', value: 'Customer' },
    ],
    status: 'pending',
  },

  {
    id: 'req-delete',
    title: 'Delete 12 archived exports',
    summary: 'Storage · older than 90 days',
    source: 'storage.delete',
    risk: 'medium',
    requester: { name: 'Lin Zhou', team: 'Data' },
    raised: '26 min ago',
    expiresIn: 150 * 60,
    argument: JSON.stringify(
      {
        bucket: 'exports-archive',
        prefix: '2025-06/',
        objects: 12,
        retention_override: false,
      },
      null,
      2,
    ),
    details: [
      { label: 'Bucket', value: 'exports-archive' },
      { label: 'Objects', value: '12 files · 3.4 GB' },
      { label: 'Prefix', value: '2025-06/' },
    ],
    status: 'pending',
  },

  {
    id: 'req-changelog',
    title: 'Post the changelog to #releases',
    summary: 'Slack · 8 members',
    source: 'slack.post',
    risk: 'low',
    requester: { name: 'Atlas', team: 'Agent' },
    raised: '41 min ago',
    expiresIn: 3 * 3600,
    argument: JSON.stringify(
      {
        channel: '#releases',
        blocks: 3,
        preview: 'Release 2.4 · checkout refactor',
        mentions: [],
      },
      null,
      2,
    ),
    details: [
      { label: 'Channel', value: '#releases · 8 members' },
      { label: 'Blocks', value: '3 · release notes' },
      { label: 'Preview', value: 'Release 2.4 · checkout refactor' },
    ],
    status: 'pending',
  },

];

const FILTER_OPTIONS: Array<{ value: InboxFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'high', label: 'High risk' },
];

const RISK_LABEL: Record<ApprovalRisk, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const RISK_TONE: Record<ApprovalRisk, 'danger' | 'warning' | 'neutral'> = {
  high: 'danger',
  medium: 'warning',
  low: 'neutral',
};

function matchesFilter(request: InboxRequest, filter: InboxFilter): boolean {
  if (filter === 'waiting') return request.status === 'pending';
  if (filter === 'high') return request.risk === 'high' && request.status === 'pending';
  return true;
}

/** Resolve the next request to open after a decision lands. */
function nextRequest(list: InboxRequest[], currentId: string): InboxRequest | undefined {
  const start = list.findIndex((request) => request.id === currentId);
  const ordered = start === -1 ? list : [...list.slice(start + 1), ...list.slice(0, start)];
  return ordered.find((request) => request.status === 'pending' && request.id !== currentId);
}

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

export function ApprovalInbox({ className = '' }: { className?: string }) {
  const reducedMotion = useStudioReducedMotion();
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [requests, setRequests] = useState<InboxRequest[]>(INBOX);
  const [selectedId, setSelectedId] = useState<string>(INBOX[0]?.id ?? '');
  const [announcement, setAnnouncement] = useState('');
  const decisionRef = useRef<HTMLDivElement>(null);
  const advanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    };
  }, [filter]);

  const filtered = useMemo(
    () => requests.filter((request) => matchesFilter(request, filter)),
    [requests, filter],
  );

  // Keep one row open per filter: when the filter hides the open request, open
  // the first visible row instead of showing an empty decision panel.
  useEffect(() => {
    if (filtered.length === 0) return;
    if (filtered.some((request) => request.id === selectedId)) return;
    setSelectedId(filtered[0].id);
  }, [filtered, selectedId]);

  const selected = filtered.find((request) => request.id === selectedId) ?? filtered[0];

  const waitingCount = requests.filter((request) => request.status === 'pending').length;
  const highRiskCount = requests.filter(
    (request) => request.status === 'pending' && request.risk === 'high',
  ).length;

  const counts: Record<InboxFilter, number> = {
    all: requests.length,
    waiting: waitingCount,
    high: highRiskCount,
  };

  const resolve = (id: string, status: Exclude<ApprovalStatus, 'pending'>, expired = false) => {
    setRequests((previous) =>
      previous.map((request) => (request.id === id ? { ...request, status } : request)),
    );
    const verb = expired ? 'Expired' : status === 'approved' ? 'Approved' : 'Denied';
    setAnnouncement(`${verb} ${requests.find((request) => request.id === id)?.title ?? 'request'}.`);

    if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
    const advance = () => {
      const next = nextRequest(filtered, id);
      if (next) setSelectedId(next.id);
      advanceTimerRef.current = null;
    };
    if (reducedMotion || filter !== 'all') {
      advance();
      return;
    }
    advanceTimerRef.current = window.setTimeout(advance, 900);
  };

  return (
    <section
      data-library-item="approval-inbox"
      aria-label="Approval inbox"
      className={`workspace-page ${className}`}
    >
      <header className="workspace-header">
        <h2>Approval inbox</h2>
        <SegmentedControl<InboxFilter>
          ariaLabel="Filter approval queue"
          mono={false}
          size="md"
          value={filter}
          onChange={setFilter}
          options={FILTER_OPTIONS.map((option) => ({
            value: option.value,
            label: `${option.label} ${counts[option.value]}`,
          }))}
        />
      </header>

      <div className="inbox-workspace">
        <div className="min-w-0">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-start gap-2 rounded-[var(--r-md)] bg-[var(--bg-panel)] px-3.5 py-4 shadow-[var(--rim-full)]">
              <p className="m-0 text-[length:var(--t-small)] text-[var(--ink-2)]">
                No requests match this filter.
              </p>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="btn-quiet focus-ring !h-7 !px-2 !text-[length:var(--t-micro)]"
              >
                Show all requests
              </button>
            </div>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Requests">
              {filtered.map((request) => {
                const isSelected = selected?.id === request.id;
                const isResolved = request.status !== 'pending';
                return (
                  <li key={request.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={(event) => {
                        if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
                        setSelectedId(request.id);
                        const panel = decisionRef.current;
                        if (panel && panel.getBoundingClientRect().top > event.currentTarget.getBoundingClientRect().bottom) {
                          panel.focus({ preventScroll: true });
                          panel.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'instant' : 'smooth' });
                        }
                      }}
                      aria-pressed={isSelected}
                      className={`tactile-press focus-ring relative flex w-full items-start gap-2.5 overflow-hidden rounded-[var(--r-md)] px-3.5 py-3.5 text-left transition-[background-color,box-shadow,opacity] duration-[var(--dur-base)] ease-[var(--ease-out)] ${
                        isSelected
                          ? 'bg-[var(--accent-tint)] shadow-[inset_0_0_0_1px_var(--accent-glow)]'
                          : 'bg-[var(--bg-panel)] shadow-[var(--rim-full)] hover:bg-[var(--bg-surface)]'
                      } ${isResolved && !isSelected ? 'opacity-70' : ''}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute inset-y-0 left-0 w-[2px] transition-colors duration-[var(--dur-base)] ${
                          isSelected ? 'bg-[var(--accent)]' : 'bg-transparent'
                        }`}
                      />
                      <span className="mt-0.5 shrink-0">
                        {isResolved ? (
                          request.status === 'approved' ? (
                            <Check
                              size={15}
                              weight="bold"
                              aria-label="Approved"
                              className="text-[var(--success-ink)]"
                            />
                          ) : (
                            <X
                              size={15}
                              weight="bold"
                              aria-label="Denied"
                              className="text-[var(--danger-ink)]"
                            />
                          )
                        ) : (
                          <Clock
                            size={15}
                            weight="bold"
                            aria-label="Waiting for a decision"
                            className="text-[var(--ink-3)]"
                          />
                        )}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="min-w-0 flex-1 text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">
                            {request.title}
                          </span>
                          <Badge tone={RISK_TONE[request.risk]} size="sm">
                            {RISK_LABEL[request.risk]}
                          </Badge>
                        </span>
                        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span
                            className="truncate font-mono text-[length:var(--t-micro)] text-[var(--ink-3)]"
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            {request.source}
                          </span>
                          <span aria-hidden="true" className="text-[var(--ink-4)]">
                            ·
                          </span>
                          <span className="truncate text-[length:var(--t-micro)] text-[var(--ink-4)]">
                            {request.requester.name}
                          </span>
                          <span className="ml-auto shrink-0 font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]">
                            {request.raised}
                          </span>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {selected && (
          <div
            ref={decisionRef}
            tabIndex={-1}
            aria-label="Decision"
            role="region"
            className="focus-ring flex min-w-0 scroll-mt-4 flex-col gap-3"
          >
            <ApprovalCard
              key={selected.id}
              title={selected.title}
              description={selected.summary}
              source={selected.source}
              risk={selected.risk}
              expiresIn={selected.expiresIn}
              details={selected.details}
              preview={
                <details className="min-w-0">
                  <summary className="focus-ring cursor-pointer rounded-[var(--r-xs)] py-2 text-[length:var(--t-meta)] text-[var(--ink-2)]">
                    Request JSON
                  </summary>
                  <pre className="m-0 max-h-[160px] select-text overflow-y-auto whitespace-pre-wrap [overflow-wrap:anywhere] rounded-[var(--r-sm)] bg-[var(--bg-sunken)] px-3 py-2 font-mono text-[length:var(--t-micro)] leading-[1.6] text-[var(--ink-2)]">
                    {selected.argument}
                  </pre>
                </details>
              }
              allowAlways={false}
              status={selected.status}
              onApprove={() => resolve(selected.id, 'approved')}
              onDeny={({ reason }) => resolve(selected.id, 'denied', reason === 'timeout')}
            />
            <div className="flex items-center gap-2.5 px-1">
              <Avatar name={selected.requester.name} size={32} decorative />
              <div className="min-w-0">
                <p className="text-[length:var(--t-meta)] font-medium text-[var(--ink-2)]">
                  {selected.requester.name}
                </p>
                <p className="text-[length:var(--t-micro)] text-[var(--ink-4)]">
                  {selected.requester.team} · {selected.raised}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </section>
  );
}
