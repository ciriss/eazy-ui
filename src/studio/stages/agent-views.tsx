import { useState } from 'react';
import type { StageRendererMap, StageRendererProps } from './types';
import type { InteractiveState } from '../../types/studio';
import { AgentTree } from '../../components/AgentTree';
import { TraceWaterfall } from '../../components/TraceWaterfall';
import { ContextWindow } from '../../components/ContextWindow';
import { MessageActions } from '../../components/MessageActions';
import { ModelPicker } from '../../components/ModelPicker';
import { PixelLoader } from '../../components/PixelLoader';

type AgentViewsId =
  'agent-tree'
  |   'trace-waterfall'
  |   'context-window'
  |   'message-actions'
  |   'model-picker';

const MESSAGE_VERSIONS = [
  'The pricing page has three plans. Annual billing is selected by default.',
  'Annual prices appear first, with the recommended plan in the middle.',
  'The page highlights the middle plan and compares all three plans below.',
];

function AgentTreeDemo({
  preview,
}: {
  forcedState: InteractiveState;
  preview: boolean;
}) {
  return (
    <div className="w-full max-w-[600px]">
      <AgentTree defaultCollapsed={preview ? ['build'] : undefined} />
    </div>
  );
}

function MessageActionsDemo({
  preview,
}: {
  forcedState: InteractiveState;
  preview: boolean;
}) {
  const [version, setVersion] = useState(MESSAGE_VERSIONS.length - 1);
  return (
    <div className="flex w-full max-w-[560px] flex-col gap-2.5">
      <div className="group panel flex flex-col gap-3 rounded-[var(--r-lg)] px-5 py-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[length:var(--t-small)] font-semibold text-[var(--ink-1)]">
            <PixelLoader decorative active={false} pixelSize={2.5} gap={1.5} className="text-[var(--accent-ink)]" />
            Assistant
          </span>
          <span
            className="text-[length:var(--t-micro)] text-[var(--ink-4)]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            Sonnet 4.5
          </span>
        </div>
        <p className="m-0 text-[length:var(--t-body)] leading-[1.6] text-[var(--ink-2)]">
          {MESSAGE_VERSIONS[version]}
        </p>
        <MessageActions
          text={MESSAGE_VERSIONS[version]}
          versions={MESSAGE_VERSIONS.length}
          version={version}
          onVersionChange={setVersion}
          onRegenerate={() => setVersion((version + 1) % MESSAGE_VERSIONS.length)}
          quiet={!preview}
        />
      </div>
    </div>
  );
}

function ModelPickerDemo({
  preview,
}: {
  forcedState: InteractiveState;
  preview: boolean;
}) {
  return (
    <div className={preview ? 'h-[332px] w-full max-w-[360px]' : 'h-[394px] w-full max-w-[360px]'}>
      <ModelPicker defaultOpen defaultThinking={!preview} defaultEffort="medium" side="bottom" />
    </div>
  );
}

/** Lazy route boundary used by PrimitiveStage. */
export function AgentViewsPrimitiveStage({ id, ...props }: StageRendererProps & { id: string }) {
  const renderer = (AGENT_VIEWS_STAGES as Record<string, ((props: StageRendererProps) => React.ReactNode) | undefined>)[id];
  return <>{renderer?.(props)}</>;
}

export const AGENT_VIEWS_STAGES: StageRendererMap<AgentViewsId> = {
  'agent-tree': ({ forcedState, preview }) => (
    <AgentTreeDemo forcedState={forcedState} preview={preview} />
  ),
  'trace-waterfall': ({ }) => (
    <div className="w-full max-w-[760px]">
      <TraceWaterfall />
    </div>
  ),
  'context-window': ({ preview }) => (
    <div className="mb-10 flex w-full max-w-[760px] justify-center sm:mb-0">
      <ContextWindow defaultExpanded={preview ? [] : ['files']} />
    </div>
  ),
  'message-actions': ({ forcedState, preview }) => (
    <MessageActionsDemo forcedState={forcedState} preview={preview} />
  ),
  'model-picker': ({ forcedState, preview }) => (
    <ModelPickerDemo forcedState={forcedState} preview={preview} />
  ),
};
