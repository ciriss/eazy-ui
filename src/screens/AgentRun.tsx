import { useEffect, useMemo, useState } from 'react';
import { AgentPlan, type PlanStep } from '../components/AgentPlan';
import { ApprovalCard, type ApprovalStatus } from '../components/ApprovalCard';
import { TraceWaterfall, type TraceSpan } from '../components/TraceWaterfall';
import { RunControls, type RunStatus } from '../components/RunControls';
import { MessageActions } from '../components/MessageActions';
import { Badge } from '../components/Badge';
import { Avatar } from '../components/Avatar';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

/**
 * AgentRun — one agent run on one page.
 *
 * Review the plan and the pending action next to the trace and the output.
 * Selecting a plan step pins the matching span in the waterfall, and approving
 * the action resolves the header, the plan's last step and the trace.
 */

/* ------------------------------------------------------------------ */
/* Fixture: one run, five steps, one pending approval                  */
/* ------------------------------------------------------------------ */

const RUN_ID = 'run_7c41';
const RUN_TITLE = 'Checkout form refactor';
const RUN_AGENT = { id: 'atlas', name: 'Atlas' };
const RUN_MODEL = 'Sonnet 4.5';
const RUN_BRANCH = 'release/2.4';
const RUN_PROMPT =
  'Share the checkout form across all three steps and open a pull request.';

const PLAN_STEPS: PlanStep[] = [
  {
    id: 'step-context',
    title: 'Map the checkout entry points',
    detail: 'Router, cart and payment routes',
    tool: 'repo.search',
    status: 'done',
    duration: 1_820,
  },
  {
    id: 'step-draft',
    title: 'Draft the shared form shell',
    detail: 'Field validation and error states included',
    tool: 'code.write',
    status: 'done',
    duration: 6_200,
  },
  {
    id: 'step-patch',
    title: 'Patch the three checkout screens',
    detail: 'Cart, shipping and payment',
    tool: 'code.write',
    status: 'done',
    duration: 4_020,
  },
  {
    id: 'step-tests',
    title: 'Run the checkout test suite',
    detail: '124 tests across the three screens',
    tool: 'test.run',
    status: 'done',
    duration: 3_360,
  },
  {
    id: 'step-approve',
    title: 'Open the release pull request',
    tool: 'github.pull_request',
    status: 'active',
  },
];

const TRACE_ROOT: TraceSpan = {
  id: 'run',
  name: RUN_TITLE,
  kind: 'agent',
  status: 'running',
  start: 0,
  detail: 'Orchestrator',
  children: [
    {
      id: 'step-context',
      name: 'Map checkout entry points',
      kind: 'llm',
      status: 'done',
      start: 160,
      end: 1_980,
      detail: RUN_MODEL,
      model: RUN_MODEL,
      tokensIn: 2_840,
      tokensOut: 520,
      cost: 0.06,
    },
    {
      id: 'step-draft',
      name: 'Draft the shared form shell',
      kind: 'llm',
      status: 'done',
      start: 2_100,
      end: 8_300,
      detail: RUN_MODEL,
      model: RUN_MODEL,
      tokensIn: 6_240,
      tokensOut: 1_480,
      cost: 0.11,
    },
    {
      id: 'step-patch',
      name: 'Patch the checkout screens',
      kind: 'subagent',
      status: 'done',
      start: 8_460,
      end: 12_480,
      detail: 'Implementer',
      cost: 0.13,
      children: [
        {
          id: 'edit-cart',
          name: 'edit_file',
          kind: 'tool',
          status: 'done',
          start: 8_540,
          end: 10_220,
          detail: 'cart-form.tsx',
          cost: 0.002,
        },
        {
          id: 'edit-shipping',
          name: 'edit_file',
          kind: 'tool',
          status: 'done',
          start: 10_300,
          end: 11_830,
          detail: 'shipping-step.tsx',
          cost: 0.002,
        },
        {
          id: 'edit-payment',
          name: 'edit_file',
          kind: 'tool',
          status: 'done',
          start: 11_900,
          end: 12_480,
          detail: 'payment-step.tsx',
          cost: 0.002,
        },
      ],
    },
    {
      id: 'step-tests',
      name: 'Run the checkout test suite',
      kind: 'tool',
      status: 'done',
      start: 12_600,
      end: 15_960,
      detail: '124 tests',
      cost: 0.004,
    },
    {
      id: 'step-approve',
      name: 'Open the release pull request',
      kind: 'tool',
      status: 'running',
      start: 16_120,
      detail: 'github.pull_request',
      cost: 0.001,
    },
  ],
};

const APPROVAL_DETAILS = [
  { label: 'Branch', value: `${RUN_BRANCH} → main` },
  { label: 'Diff', value: '14 files · +612 −248' },
  { label: 'Checks', value: 'typecheck, tests, preview build' },
];

const OUTPUT_VERSIONS = [
  'Cart, shipping and payment now share one form. The preview build passed.',
  'All three checkout steps now share validation and error messages. All 124 checkout tests passed.',
];

/* ------------------------------------------------------------------ */
/* Local helpers                                                       */
/* ------------------------------------------------------------------ */

function formatClock(ms: number): string {
  const safe = Math.max(0, ms);
  const minutes = Math.floor(safe / 60_000);
  const seconds = (safe % 60_000) / 1000;
  return `${String(minutes).padStart(2, '0')}:${seconds.toFixed(1).padStart(4, '0')}`;
}

function statusTone(status: ApprovalStatus): 'warning' | 'success' | 'danger' {
  if (status === 'approved') return 'success';
  if (status === 'denied') return 'danger';
  return 'warning';
}

function approvalLabel(status: ApprovalStatus): string {
  if (status === 'approved') return 'Pull request opened';
  if (status === 'denied') return 'Review declined';
  return 'Awaiting approval';
}

function HeaderReadout({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--r-xs)] bg-[var(--bg-sunken)] px-2 py-1 shadow-[var(--rim-sunken)]">
      <span className="sr-only">{label}</span>
      <span
        className="font-mono text-[length:var(--t-micro)] tabular-nums text-[var(--ink-2)]"
        style={{ fontFamily: 'var(--font-mono)' }}
      >
        {value}
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

export function AgentRun({ className = '' }: { className?: string }) {
  const reducedMotion = useStudioReducedMotion();
  const [selectedStepId, setSelectedStepId] = useState<string | null>('step-approve');
  const [approval, setApproval] = useState<ApprovalStatus>('pending');
  const [runStatus, setRunStatus] = useState<RunStatus>('running');
  const [elapsedMs, setElapsedMs] = useState(16_400);
  const [version, setVersion] = useState(OUTPUT_VERSIONS.length - 1);

  const [notes, setNotes] = useState<string[]>([]);

  useEffect(() => {
    if (reducedMotion || runStatus !== 'running') return undefined;
    const timer = window.setInterval(() => {
      setElapsedMs((previous) => previous + 1_000);
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [reducedMotion, runStatus]);

  const outputText = OUTPUT_VERSIONS[version] ?? OUTPUT_VERSIONS[0];
  const stopped = runStatus === 'stopped' && approval === 'pending';

  const planSteps = useMemo<PlanStep[]>(
    () =>
      PLAN_STEPS.map((step) => {
        if (step.id !== 'step-approve') return step;
        if (stopped) return { ...step, status: 'pending' };
        if (approval === 'approved') return { ...step, status: 'done', duration: elapsedMs - 16_120 };
        if (approval === 'denied') return { ...step, status: 'failed', error: 'Review declined' };
        return step;
      }),
    [approval, elapsedMs, stopped],
  );

  const traceRoot = useMemo<TraceSpan>(() => {
    if (runStatus === 'running') return TRACE_ROOT;
    const status = stopped ? 'stopped' : approval === 'approved' ? 'done' : 'failed';
    return {
      ...TRACE_ROOT,
      status,
      end: elapsedMs,
      children: TRACE_ROOT.children?.map((span) =>
        span.id === 'step-approve' ? { ...span, status, end: elapsedMs } : span,
      ),
    };
  }, [approval, elapsedMs, runStatus, stopped]);

  const decide = (next: ApprovalStatus) => {
    setApproval(next);
    setSelectedStepId('step-approve');
    setRunStatus(next === 'approved' ? 'done' : next === 'denied' ? 'stopped' : 'running');
  };

  return (
    <section
      data-library-item="agent-run"
      aria-label="Agent run console"
      className={`workspace-page ${className}`}
    >
      {/* ---- Run header ------------------------------------------------ */}
      <header className="workspace-header">
        <div className="flex min-w-0 flex-1 basis-full items-center gap-2.5 sm:basis-auto">
          <Avatar
            kind="agent"
            name={RUN_AGENT.name}
            seed={RUN_AGENT.id}
            size={40}
            working={runStatus === 'running'}
            decorative
          />
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h2>{RUN_TITLE}</h2>
              <span
                className="shrink-0 font-mono text-[length:var(--t-micro)] text-[var(--ink-4)]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {RUN_ID}
              </span>
            </div>
            <p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[length:var(--t-micro)] text-[var(--ink-3)]">
              <span className="truncate">
                {RUN_AGENT.name} · {RUN_MODEL}
              </span>
              <span aria-hidden="true" className="text-[var(--ink-4)]">
                ·
              </span>
              <span
                className="truncate font-mono text-[var(--ink-3)]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {RUN_BRANCH}
              </span>
            </p>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:justify-end">
          <Badge tone={stopped ? 'neutral' : statusTone(approval)} dot live={runStatus === 'running'}>
            {stopped ? 'Stopped' : approvalLabel(approval)}
          </Badge>
          <HeaderReadout label="Elapsed" value={formatClock(elapsedMs)} />
        </div>
      </header>

      {/* ---- Workbench ------------------------------------------------- */}
      <div className="run-workspace">
        <div className="flex min-w-0 flex-col gap-3">
          <AgentPlan
            steps={planSteps}
            status={runStatus === 'running' ? 'running' : 'done'}
            selectedStepId={selectedStepId}
            onSelectStep={setSelectedStepId}
          />
          {!stopped && (
            <ApprovalCard
              title="Open the release pull request"
              source="github.pull_request"
              risk="high"
              details={APPROVAL_DETAILS}
              allowAlways={false}
              status={approval}
              onApprove={() => decide('approved')}
              onDeny={() => decide('denied')}
            />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <TraceWaterfall
            title="Trace"
            root={traceRoot}
            now={elapsedMs}
            openId={selectedStepId}
            onOpenChange={setSelectedStepId}
          />
          <RunControls
            agent={RUN_AGENT}
            prompt={RUN_PROMPT}
            answer={outputText}
            answerActions={
              <MessageActions
                text={outputText}
                versions={OUTPUT_VERSIONS.length}
                version={version}
                onVersionChange={setVersion}
                quiet
              />
            }
            status={runStatus}
            context={0.58}
            steers={notes.map((text) => ({ at: outputText.length, text }))}
            onSteer={(text) => setNotes((previous) => [...previous, text])}
            onStop={() => setRunStatus('stopped')}
            onResume={stopped ? () => setRunStatus('running') : undefined}
            onRetry={stopped ? undefined : () => {
              decide('pending');
              setElapsedMs(16_400);
              setVersion(OUTPUT_VERSIONS.length - 1);
              setNotes([]);
            }}
            placeholder="Add a note…"
          />
        </div>
      </div>
    </section>
  );
}
