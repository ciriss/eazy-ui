import { useEffect, useRef, useState } from 'react';
import type { InteractiveState } from '../../types/studio';
import type { StageRendererMap, StageRendererProps } from './types';
import { ApprovalCard, type ApprovalRisk } from '../../components/ApprovalCard';
import { ToolCallCard, type ToolCallStatus } from '../../components/ToolCallCard';
import { SegmentedControl } from '../../components/SegmentedControl';
import { AgentPlan, type PlanStep, type AgentPlanStatus } from '../../components/AgentPlan';
import { RunControls, type RunStatus } from '../../components/RunControls';
import { DecisionCard, type Decision } from '../../components/DecisionCard';

type AgentsRunsId =
  'approval-card'
  |   'tool-call-card'
  |   'agent-plan'
  |   'run-controls'
  |   'decision-card';

function StageResetButton({ onReset, label }: { onReset: () => void; label: string }) {
  return (
    <button type="button" onClick={onReset} className="btn-quiet focus-ring !h-8 !px-2">
      <span className="font-mono text-[length:var(--t-micro)]">{label}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* approval-card                                                       */
/* ------------------------------------------------------------------ */

function ApprovalDemo({
  preview,
}: {
  forcedState: InteractiveState;
  preview: boolean;
}) {
  const [risk, setRisk] = useState<ApprovalRisk>('medium');
  const [resolved, setResolved] = useState(false);
  const [round, setRound] = useState(0);

  return (
    <div className="flex w-full flex-col items-center gap-5">
      <div className="w-full max-w-[560px]">
        <ApprovalCard
          key={`${round}-${risk}`}
          title="Send the October product update"
          source="gmail.send"
          risk={risk}
          expiresIn={preview ? undefined : 30}
          details={[
            { label: 'To', value: 'Customers · EU (42)' },
            { label: 'Subject', value: 'What changed in October' },
            { label: 'Send', value: 'Today, 9:00' },
          ]}
          allowAlways="Always allow gmail.send"
          onApprove={() => setResolved(true)}
          onDeny={() => setResolved(true)}
        />
      </div>
      {!preview ? (
        <div className="flex h-8 items-center">
          {resolved ? (
            <StageResetButton
              label="New request"
              onReset={() => {
                setResolved(false);
                setRound((previous) => previous + 1);
              }}
            />
          ) : (
            <SegmentedControl<ApprovalRisk>
              ariaLabel="Risk"
              size="sm"
              mono={false}
              value={risk}
              onChange={setRisk}
              options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
              ]}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* tool-call-card                                                      */
/* ------------------------------------------------------------------ */

const TOOL_ARGS = {
  query: 'EU refund policy',
  limit: 5,
  region: 'eu-west-1',
};

const TOOL_RESULT = {
  matches: 3,
  top: 'Refund policy · EU customers',
  score: 0.92,
  latencyMs: 284,
};

function ToolCallDemo({
  preview,
}: {
  forcedState: InteractiveState;
  preview: boolean;
}) {
  const [status, setStatus] = useState<ToolCallStatus>('running');

  return (
    <div className="flex w-full flex-col items-center gap-5">
      <ToolCallCard
        key={status}
        name="search_docs"
        summary={
          status === 'running'
            ? 'Searching the internal handbook'
            : status === 'success'
              ? 'Searched the internal handbook'
              : 'Search did not return'
        }
        status={status}
        args={TOOL_ARGS}
        result={status === 'success' ? TOOL_RESULT : undefined}
        error={
          status === 'error'
            ? 'Rate limit reached. Try again shortly.'
            : undefined
        }
        defaultOpen
        onRetry={() => setStatus('running')}
      />
      {!preview ? (
        <div className="flex flex-wrap items-end justify-center gap-4">
          <SegmentedControl<ToolCallStatus>
            ariaLabel="Status"
            size="sm"
            mono={false}
            value={status}
            onChange={setStatus}
            options={[
              { value: 'running', label: 'Running' },
              { value: 'success', label: 'Success' },
              { value: 'error', label: 'Error' },
            ]}
          />
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* agent-plan                                                          */
/* ------------------------------------------------------------------ */

const PLAN_STEPS: PlanStep[] = [
  {
    id: 'plan-metrics',
    title: 'Collect board metrics',
    detail: 'Revenue, churn and pipeline',
    tool: 'warehouse.query',
  },
  {
    id: 'plan-draft',
    title: 'Draft the update',
    detail: 'Three sections, 120 words each',
    tool: 'docs.write',
  },
  {
    id: 'plan-verify',
    title: 'Verify the totals',
    tool: 'verify.calc',
  },
  {
    id: 'plan-send',
    title: 'Send the board update',
    detail: 'Due today at 18:00',
    tool: 'mail.send',
  },
];

function AgentPlanDemo({
  preview,
}: {
  forcedState: InteractiveState;
  preview: boolean;
}) {
  const [steps, setSteps] = useState<PlanStep[]>(PLAN_STEPS);
  const [status, setStatus] = useState<AgentPlanStatus>('draft');
  const retriedRef = useRef(false);

  useEffect(() => {
    if (status !== 'running' || steps.some((step) => step.status === 'failed')) return;
    const timer = window.setTimeout(() => {
      setSteps((previous) => {
        const next = previous.map((step) => ({ ...step }));
        const activeIndex = next.findIndex((step) => step.status === 'active');
        if (activeIndex === -1) {
          const pendingIndex = next.findIndex(
            (step) => step.status === 'pending' || step.status === undefined,
          );
          if (pendingIndex === -1) return next;
          next[pendingIndex] = { ...next[pendingIndex], status: 'active' };
          return next;
        }
        if (!retriedRef.current && next[activeIndex].id === 'plan-verify') {
          next[activeIndex] = {
            ...next[activeIndex],
            status: 'failed',
            error: 'Totals differ from the warehouse by 0.4 percent.',
          };
          return next;
        }
        next[activeIndex] = { ...next[activeIndex], status: 'done' };
        const pendingIndex = next.findIndex(
          (step) => step.status === 'pending' || step.status === undefined,
        );
        if (pendingIndex !== -1) {
          next[pendingIndex] = { ...next[pendingIndex], status: 'active' };
        }
        return next;
      });
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [status, steps]);

  useEffect(() => {
    if (status !== 'running') return;
    const stillRunning = steps.some(
      (step) =>
        step.status === 'active' || step.status === 'pending' || step.status === 'failed',
    );
    if (!stillRunning) setStatus('done');
  }, [status, steps]);

  const reset = () => {
    retriedRef.current = false;
    setSteps(PLAN_STEPS);
    setStatus('draft');
  };

  return (
    <div className="flex w-full flex-col items-center gap-5">
      <div className="w-full max-w-[460px]">
        <AgentPlan
          title="Prepare the Q3 board update"
          estimate="~2 min"
          steps={steps}
          status={status}
          onChange={setSteps}
          onRun={(next) => {
            retriedRef.current = false;
            setSteps(
              next.map((step) => ({
                ...step,
                status: 'pending',
                error: undefined,
                duration: undefined,
              })),
            );
            setStatus('running');
          }}
          onCancel={status === 'running' ? () => {
            setSteps(steps.map((step) => ({ ...step, status: 'pending', error: undefined, duration: undefined })));
            setStatus('draft');
          } : undefined}
          onRetry={(stepId) => {
            retriedRef.current = true;
            setSteps((previous) =>
              previous.map((step, index) => {
                if (step.id === stepId) {
                  return { ...step, status: 'active', error: undefined };
                }
                const stepIndex = previous.findIndex((candidate) => candidate.id === stepId);
                return index > stepIndex
                  ? { ...step, status: 'pending', error: undefined, duration: undefined }
                  : step;
              }),
            );
            setStatus('running');
          }}
        />
      </div>
      {!preview && steps !== PLAN_STEPS && status !== 'running' && (
        <StageResetButton onReset={reset} label="Reset plan" />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* run-controls                                                        */
/* ------------------------------------------------------------------ */

const RUN_PROMPT = 'Summarise the change in build time and flag any rollback risk.';
const RUN_ANSWER =
  'The runner migration moved the staging pipeline onto the new pool. Mean build time went from 7 minutes to 4 minutes across 120 builds, and two flaky suites stopped retrying. The previous pool stays warm until Friday, so rolling back is still one switch.';

/** A steer is drawn where it lands; snap it to a word boundary for the demo. */
const RUN_STEER_AT = RUN_ANSWER.indexOf(' Mean build time');

function RunControlsDemo({
  preview,
}: {
  forcedState: InteractiveState;
  preview: boolean;
}) {
  const words = RUN_ANSWER.split(' ');
  const [prompt, setPrompt] = useState(RUN_PROMPT);
  const nextId = useRef(1);
  const [visible, setVisible] = useState(18);
  const [status, setStatus] = useState<RunStatus>('running');
  const [queue, setQueue] = useState([{ id: 'queued-1', text: 'Add the rollback command to the note' }]);
  const [steers, setSteers] = useState([{ at: RUN_STEER_AT, text: 'Keep it to the build numbers' }]);
  const [took, setTook] = useState<number | undefined>(undefined);
  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    if (status !== 'running') return undefined;
    if (visible >= words.length) {
      setStatus('done');
      setTook(Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)));
      return undefined;
    }
    const timer = window.setTimeout(() => setVisible((previous) => previous + 1), 220);
    return () => window.clearTimeout(timer);
  }, [status, visible, words.length]);

  const answer = words.slice(0, visible).join(' ');
  const reset = () => {
    setPrompt(RUN_PROMPT);
    startedAtRef.current = Date.now();
    setVisible(12);
    setStatus('running');
    setQueue([]);
    setSteers([{ at: RUN_STEER_AT, text: 'Keep it to the build numbers' }]);
    setTook(undefined);
  };

  return (
    <div className="flex w-full flex-col items-center gap-5">
      <RunControls
        agent={{ id: 'atlas-ops', name: 'Atlas' }}
        prompt={prompt}
        answer={answer}
        status={status}
        steers={steers}
        queue={queue}
        context={0.62 + (visible / words.length) * 0.12}
        took={took}
        onSteer={(text) => setSteers((previous) => [...previous, { at: answer.length, text }])}
        onQueue={(text) => {
          const id = `queued-${++nextId.current}`;
          setQueue((previous) => [...previous, { id, text }]);
        }}
        onUnqueue={(id) => setQueue((previous) => previous.filter((item) => item.id !== id))}
        onStop={() => setStatus('stopped')}
        onResume={() => setStatus('running')}
        onRetry={() => {
          startedAtRef.current = Date.now();
          setVisible(12);
          setStatus('running');
          setQueue([]);
        }}
        onDismiss={() => {
          setStatus('idle');
          setVisible(0);
          setQueue([]);
          setSteers([]);
          setTook(undefined);
        }}
        onSend={(text) => {
          setPrompt(text);
          setSteers([]);
          setTook(undefined);
          startedAtRef.current = Date.now();
          setVisible(12);
          setStatus('running');
        }}
      />
      {!preview && status === 'idle' && <StageResetButton onReset={reset} label="New run" />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* decision-card                                                       */
/* ------------------------------------------------------------------ */

function buildDecisions(): Decision[] {
  return [
    {
      id: 'decision-queue',
      task: 'Ingest pipeline',
      question: 'Which queue should the ingest service use?',
      options: [
        {
          id: 'option-kafka',
          title: 'Kafka',
          summary: 'A durable log that keeps a day of events to replay',
          recommended: true,
        },
        { id: 'option-sqs', title: 'SQS', summary: 'Managed queue with no replay' },
        {
          id: 'option-postgres',
          title: 'Postgres queue',
          summary: 'Uses the database that is already in the stack',
        },
      ],
    },
    {
      id: 'decision-deploy',
      task: 'Deploy',
      question: 'Deploy the ingest service to staging?',
      kind: 'approval',
      facts: [
        { label: 'Branch', value: 'feat/ingest-v2' },
        { label: 'Changes', value: '12 files · 3 migrations' },
        { label: 'Window', value: 'Today, 14:00 UTC' },
      ],
    },
  ];
}

function DecisionDemo({
  preview,
}: {
  forcedState: InteractiveState;
  preview: boolean;
}) {
  const [decisions, setDecisions] = useState<Decision[]>(buildDecisions);

  return (
    <div className="flex w-full flex-col items-center gap-5">
      <DecisionCard
        decisions={decisions}
        onDecide={(id) => setDecisions((previous) => previous.filter((decision) => decision.id !== id))}
      />
      {!preview && !decisions.length && (
        <StageResetButton onReset={() => setDecisions(buildDecisions())} label="New questions" />
      )}
    </div>
  );
}

/** Lazy route boundary used by PrimitiveStage. */
export function AgentsRunsPrimitiveStage({ id, ...props }: StageRendererProps & { id: string }) {
  const renderer = (AGENTS_RUNS_STAGES as Record<string, ((props: StageRendererProps) => React.ReactNode) | undefined>)[id];
  return <>{renderer?.(props)}</>;
}

export const AGENTS_RUNS_STAGES: StageRendererMap<AgentsRunsId> = {
  'approval-card': ({ forcedState, preview }) => (
    <ApprovalDemo forcedState={forcedState} preview={preview} />
  ),
  'tool-call-card': ({ forcedState, preview }) => (
    <ToolCallDemo forcedState={forcedState} preview={preview} />
  ),
  'agent-plan': ({ forcedState, preview }) => (
    <AgentPlanDemo forcedState={forcedState} preview={preview} />
  ),
  'run-controls': ({ forcedState, preview }) => (
    <RunControlsDemo forcedState={forcedState} preview={preview} />
  ),
  'decision-card': ({ forcedState, preview }) => (
    <DecisionDemo forcedState={forcedState} preview={preview} />
  ),
};
