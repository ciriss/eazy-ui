import { useEffect, useState } from 'react';
import type { StageRendererMap, StageRendererProps } from './types';
import { AiAnswer, type AnswerSource } from '../../components/AiAnswer';
import { DEFAULT_THINKING_PHASES, ThinkingLoader } from '../../components/ThinkingLoader';
import { PromptLibrary } from '../../components/PromptLibrary';
import { SourceMap } from '../../components/SourceMap';

type AiOutputId =
  'ai-answer'
  |   'thinking-loader'
  |   'prompt-library'
  |   'source-map';

const ANSWER_SOURCES: AnswerSource[] = [
  {
    id: 'runbook',
    name: 'Runbook',
    title: 'Rotating a signing key',
    snippet:
      'Keep both keys active for one cache window.',
  },
  {
    id: 'api',
    name: 'API ref',
    title: 'POST /v1/keys',
    snippet:
      'The response includes the key ID, state and activation date.',
  },
  {
    id: 'module',
    name: 'Terraform',
    title: 'module signing_keys',
    snippet:
      'Each verifier reports the key IDs it accepts.',
  },
];

const ANSWER_INTRO = 'Rotation runs in two phases. Publish the new key, then retire the old one.';
const ANSWER_TEXT = `- Publish the new key with **POST /v1/keys** while the current key still signs. [1,2]
- Keep both keys valid for one cache window. [1]
- Retire the old key once every region reports the new key ID. [2,3]`;

/**
 * Stage compositions for the AI-output primitives. Each specimen is the real
 * component; demo-only chrome stays here, never inside the primitive.
 */
function ThinkingLoaderStage({ preview, forcedState }: StageRendererProps) {
  const [phase, setPhase] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (preview || forcedState !== 'default' || phase !== DEFAULT_THINKING_PHASES.length - 1) return;
    const timer = window.setTimeout(() => setDone(true), 1700);
    return () => window.clearTimeout(timer);
  }, [phase, preview, forcedState]);

  return (
    <div className="relative flex min-h-24 items-center justify-center">
      <ThinkingLoader done={done} onPhaseChange={setPhase} />
      {done && (
        <button type="button" className="btn-quiet focus-ring absolute top-[calc(50%+32px)]" onClick={() => setDone(false)}>
          Replay
        </button>
      )}
    </div>
  );
}

/** Lazy route boundary used by PrimitiveStage. */
export function AiOutputPrimitiveStage({ id, ...props }: StageRendererProps & { id: string }) {
  const renderer = (AI_OUTPUT_STAGES as Record<string, ((props: StageRendererProps) => React.ReactNode) | undefined>)[id];
  return <>{renderer?.(props)}</>;
}

export const AI_OUTPUT_STAGES: StageRendererMap<AiOutputId> = {
  'ai-answer': ({ preview }) => (
    <div className="w-full max-w-[640px]">
      <AiAnswer
        question="How do we rotate a signing key without downtime?"
        sources={preview ? ANSWER_SOURCES.slice(0, 2) : ANSWER_SOURCES}
        answer={preview ? `${ANSWER_INTRO} [1,2]` : ANSWER_TEXT}
      />
    </div>
  ),
  'thinking-loader': ({ ...props }) => <ThinkingLoaderStage {...props} />,
  'prompt-library': ({ }) => (
    <div className="w-full max-w-[680px]">
      <PromptLibrary />
    </div>
  ),
  'source-map': ({ }) => (
    <div className="w-full max-w-[720px]">
      <SourceMap />
    </div>
  ),
};
