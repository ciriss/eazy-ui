import { BeatGrid } from '../../components/BeatGrid';
import { BlendPad } from '../../components/BlendPad';
import { BranchMap, type BranchNode } from '../../components/BranchMap';
import { EditReview } from '../../components/EditReview';
import { FlipClock } from '../../components/FlipClock';
import { ModelDuel } from '../../components/ModelDuel';
import type { StageRendererMap, StageRendererProps } from './types';

type CreativeId =
  | 'blend-pad'
  | 'beat-grid' | 'edit-review' | 'branch-map' | 'model-duel'
  | 'flip-clock';


const STORY: BranchNode = {
  id: 'start', label: 'Prompt', text: 'Write a closing shot for a film set at a harbor.',
  children: [
    { id: 'first', label: 'Dawn', text: 'The first ferry crosses the harbor just before sunrise.', children: [
      { id: 'quiet', label: 'Quiet', text: 'A single lamp shines on the empty pier.' },
      { id: 'motion', label: 'Motion', text: 'The ferry slips away, drawing a silver line through the dark water.', children: [
        { id: 'short', label: 'Shorter', text: 'A silver wake cuts the harbor in two.' },
      ] },
    ] },
    { id: 'second', label: 'Dusk', text: 'A lighthouse blinks above the last fishing boat.', children: [
      { id: 'rain', label: 'Rain', text: 'Rain blurs the red and green lights on the quay.' },
    ] },
  ],
};

export const CREATIVE_STAGES: StageRendererMap<CreativeId> = {
  'flip-clock': ({ preview }) => (
    <div className={preview ? 'w-[82%] max-w-[668px]' : 'w-full max-w-[668px]'}><FlipClock /></div>
  ),
  'blend-pad': ({}) => (
    <div className="panel w-full max-w-[496px] rounded-[var(--r-lg)] p-5 sm:p-6">
      <BlendPad labels={['Dawn', 'Noon', 'Dusk', 'Tide']} defaultValue={[34, 58]} />
    </div>
  ),
  'beat-grid': ({}) => (
    <div className="panel w-full max-w-[578px] rounded-[var(--r-lg)] p-3 sm:p-6">
      <BeatGrid defaultValue={[[0, 3, 6], [2, 6], [0, 2, 4, 5, 7], [4]]} />
    </div>
  ),
  'edit-review': ({}) => (
    <div className="w-full max-w-[532px]">
      <EditReview title="Scene notes" parts={[
        'The camera ', { before: 'slowly moves', after: 'glides' }, ' through the station. A train ',
        { before: 'is entering', after: 'enters' }, ' from the left. ', { before: 'We hear the sound of', after: 'We hear' }, ' rain on the roof.',
      ]} />
    </div>
  ),
  'branch-map': ({}) => (
    <div className="w-full max-w-[576px]">
      <BranchMap root={STORY} defaultValue="motion" />
    </div>
  ),
  'model-duel': ({}) => (
    <div className="w-full max-w-[634px]">
      <ModelDuel prompt="Describe the last frame in a single sentence." answers={[
        { source: 'Brief preset', text: 'By dawn, a single window still glows over the silent harbor.' },
        { source: 'Cinematic preset', text: 'A lone light hangs above the water as the first boat slips out of frame.' },
      ]} />
    </div>
  ),
};

export function CreativeStage({ id, ...props }: StageRendererProps & { id: string }) {
  return <>{CREATIVE_STAGES[id as CreativeId](props)}</>;
}
