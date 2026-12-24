import { useEffect, useState, type ReactNode } from 'react';
import type { InteractiveState } from '../../types/studio';
import type { StageRendererMap, StageRendererProps } from './types';
import { REVIEWERS } from '../demo/reviewers';
import { Avatar, AvatarGroup } from '../../components/Avatar';
import { Badge, type BadgeTone } from '../../components/Badge';
import { NumberInput } from '../../components/NumberInput';
import { Skeleton, SkeletonLoading } from '../../components/Skeleton';
import { Spinner } from '../../components/Spinner';
import { TagInput } from '../../components/TagInput';

type EssentialsExtraId =
  'badge'
  |   'avatar'
  |   'number-input'
  |   'tag-input'
  |   'skeleton'
  |   'spinner';

interface DemoProps {
  forcedState: InteractiveState;
}

interface PreviewProps extends DemoProps {
  preview: boolean;
}

function SpecimenPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel w-full max-w-[420px] rounded-[var(--r-xl)] p-5 sm:p-6">
      <h3 className="mb-4 mt-0 text-[length:var(--t-small)] font-semibold tracking-tight text-[var(--ink-1)]">
        {title}
      </h3>
      {children}
    </section>
  );
}

// ---------------------------------------------------------------- Badge ----

const RUN_ROWS: Array<{
  title: string;
  label: string;
  tone: BadgeTone;
  live?: boolean;
  dot?: boolean;
}> = [
  { title: 'Weekly usage report', label: 'Running', tone: 'accent', live: true },
  { title: 'Nightly replay', label: 'Needs you', tone: 'warning', dot: true },
  { title: 'Context compaction', label: 'Done', tone: 'success' },
  { title: 'Embedding backfill', label: 'Failed', tone: 'danger' },
  { title: 'Refactor the auth shell', label: 'Queued', tone: 'neutral' },
];

function BadgeDemo() {
  return (
    <SpecimenPanel title="Run status">
      <div className="flex flex-col">
        {RUN_ROWS.map((row) => (
          <div
            key={row.title}
            className="flex items-center justify-between gap-4 border-t border-[var(--line-soft)] py-2 first:border-t-0 first:pt-0 last:pb-0"
          >
            <span className="min-w-0 truncate text-[length:var(--t-small)] text-[var(--ink-2)]">
              {row.title}
            </span>
            <Badge tone={row.tone} live={row.live} dot={row.dot}>
              {row.label}
            </Badge>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-4">
        <Badge count={3} aria-label="3 queued runs" />
        <Badge count={12} tone="accent" aria-label="12 waiting on you" />
        <Badge count={128} tone="danger" aria-label="128 failed runs" />
        <span className="flex-1" />
        <Badge tone="accent" size="md" live detail="step 3 of 5">
          Running
        </Badge>
      </div>
    </SpecimenPanel>
  );
}

// --------------------------------------------------------------- Avatar ----

const CREW = REVIEWERS.slice(0, 4);

function AvatarDemo() {
  return (
    <SpecimenPanel title="Team">
      <div className="grid grid-cols-4 gap-3">
        {CREW.map((person) => (
          <div key={person.name} className="flex flex-col items-center gap-2">
            <Avatar name={person.name} src={person.src} status={person.status} size={40} />
            <span className="text-[length:var(--t-meta)] text-[var(--ink-3)]">{person.name.split(' ')[0]}</span>
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-center justify-between gap-4 border-t border-[var(--line)] pt-4">
        <span className="text-[length:var(--t-small)] text-[var(--ink-2)]">Reviewers</span>
        <AvatarGroup label="8 reviewers" max={4} total={8} size={32}>
          {CREW.slice(0, 3).map((person) => (
            <Avatar key={person.name} name={person.name} src={person.src} />
          ))}
          <Avatar kind="agent" name="Review agent" seed="review" working />
        </AvatarGroup>
      </div>
    </SpecimenPanel>
  );
}

// ---------------------------------------------------------- NumberInput ----

function NumberInputDemo() {
  const [tokens, setTokens] = useState<number | null>(32000);
  const [temperature, setTemperature] = useState<number | null>(0.7);
  const [retries, setRetries] = useState<number | null>(4);

  return (
    <SpecimenPanel title="Run limits">
      <div className="flex flex-col gap-5">
        <NumberInput
          label="Token limit"
          unit="tokens"
          min={1000}
          max={200000}
          step={1000}
          value={tokens}
          onValueChange={setTokens}
        />
        <NumberInput
          label="Temperature"
          min={0}
          max={2}
          step={0.1}
          value={temperature}
          onValueChange={setTemperature}
        />
        <NumberInput
          label="Retries per call"
          min={0}
          max={10}
          step={1}
          value={retries}
          onValueChange={setRetries}
        />
      </div>
    </SpecimenPanel>
  );
}

// ------------------------------------------------------------- TagInput ----

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function TagInputDemo() {
  const [emails, setEmails] = useState<string[]>(['mara@eazy.app', 'jonas@eazy.app']);
  const [labels, setLabels] = useState<string[]>(['draft', 'needs-review']);

  return (
    <div className="panel flex w-full max-w-[460px] flex-col gap-5 rounded-[var(--r-lg)] p-5 sm:p-6">
      <TagInput
        label="Invite people"
        avatar
        splitOnSpace
        max={6}
        value={emails}
        onChange={setEmails}
        placeholder="name@company.com"
        validate={(tag) => (EMAIL.test(tag) ? true : `“${tag}” is not an email address.`)}
      />
      <TagInput
        label="Labels"
        value={labels}
        onChange={setLabels}
        normalize={(tag) => tag.toLowerCase()}
        placeholder="Add a label"
      />
    </div>
  );
}

// -------------------------------------------------------------- Skeleton ----

function SkeletonDemo({ preview, forcedState }: PreviewProps) {
  const [loaded, setLoaded] = useState(false);
  const rows = RUN_ROWS.slice(0, 3);
  const showContent = loaded && forcedState !== 'loading';

  return (
    <div className="flex w-full max-w-[400px] flex-col items-center gap-4">
      <SpecimenPanel title="Recent runs">
        {showContent ? (
          <div className="flex flex-col gap-4">
            {rows.map((row) => (
              <div key={row.title} className="flex h-8 items-center gap-3">
                <Avatar name={row.title} size={32} shape="square" decorative />
                <span className="min-w-0 flex-1 truncate text-[length:var(--t-small)] text-[var(--ink-2)]">
                  {row.title}
                </span>
                <Badge tone={row.tone}>{row.label}</Badge>
              </div>
            ))}
          </div>
        ) : (
          <SkeletonLoading label="Loading recent runs" className="flex flex-col gap-4">
            {rows.map((row, index) => (
              <div key={row.title} className="flex h-8 items-center gap-3">
                <Skeleton width={32} height={32} radius="var(--r-sm)" />
                <div className="min-w-0 flex-1">
                  <Skeleton line height={9} radius={3} width={['74%', '56%', '83%'][index]} />
                </div>
                <Skeleton height={20} width={56} radius={4} />
              </div>
            ))}
          </SkeletonLoading>
        )}
      </SpecimenPanel>
      {!preview && (
        <button
          type="button"
          disabled={forcedState === 'loading' || forcedState === 'disabled'}
          onClick={() => setLoaded(!loaded)}
          className="btn focus-ring"
        >
          {showContent ? 'Show loading' : 'Show content'}
        </button>
      )}
    </div>
  );
}

// --------------------------------------------------------------- Spinner ----

function SpinnerDemo({ forcedState }: DemoProps) {
  const [busy, setBusy] = useState(false);
  const saving = busy || forcedState === 'loading';

  useEffect(() => {
    if (!busy) return;
    const timer = window.setTimeout(() => setBusy(false), 1600);
    return () => window.clearTimeout(timer);
  }, [busy]);

  return (
    <div className="panel flex w-full max-w-[340px] flex-col items-center gap-5 rounded-[var(--r-lg)] p-6">
      <div className="flex w-full items-center justify-evenly gap-3 border-b border-[var(--line-soft)] pb-5">
        <Spinner size={14} tone="muted" />
        <Spinner size={18} />
        <Spinner size={24} />
        <Spinner size={32} tone="accent" label="Loading" />
      </div>
      <button
        type="button"
        disabled={saving || forcedState === 'disabled'}
        aria-busy={saving || undefined}
        onClick={() => setBusy(true)}
        className="btn focus-ring min-w-[132px] gap-2"
      >
        {saving && <Spinner size={14} />}
        {saving ? 'Saving' : 'Save changes'}
      </button>
    </div>
  );
}

/** Lazy route boundary used by PrimitiveStage. */
export function EssentialsExtraPrimitiveStage({ id, ...props }: StageRendererProps & { id: string }) {
  const renderer = (ESSENTIALS_EXTRA_STAGES as Record<string, ((props: StageRendererProps) => React.ReactNode) | undefined>)[id];
  return <>{renderer?.(props)}</>;
}

export const ESSENTIALS_EXTRA_STAGES: StageRendererMap<EssentialsExtraId> = {
  'badge': ({}) => <BadgeDemo />,
  'avatar': ({}) => <AvatarDemo />,
  'number-input': ({}) => <NumberInputDemo />,
  'tag-input': ({}) => <TagInputDemo />,
  'skeleton': ({ forcedState, preview }) => (
    <SkeletonDemo forcedState={forcedState} preview={preview} />
  ),
  'spinner': ({ forcedState }) => <SpinnerDemo forcedState={forcedState} />,
};
