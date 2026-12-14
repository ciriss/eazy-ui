import { useEffect, useRef, useState } from 'react';
import { ArrowCounterClockwise, Check, Copy, ImageSquare, PencilSimple, WarningCircle } from '@phosphor-icons/react';
import { AsciiImage } from '../../components/AsciiImage';
import { AsciiOrb } from '../../components/AsciiOrb';
import { AsciiWave } from '../../components/AsciiWave';
import { AuroraVeil } from '../../components/AuroraVeil';
import { BeatGrid } from '../../components/BeatGrid';
import { BlendPad } from '../../components/BlendPad';
import { BranchMap, type BranchNode } from '../../components/BranchMap';
import { ContourField, createContourField } from '../../components/ContourField';
import TerrainWorker from '../../artwork/terrain.worker.ts?worker&inline';
import { DepthGallery } from '../../components/DepthGallery';
import { EditReview } from '../../components/EditReview';
import { FlipClock } from '../../components/FlipClock';
import { FoilCard } from '../../components/FoilCard';
import { LensText } from '../../components/LensText';
import { ModelDuel } from '../../components/ModelDuel';
import { ParticleText } from '../../components/ParticleText';
import { SegmentedControl } from '../../components/SegmentedControl';
import { VOICE_MODES } from '../../data/primitives';
import { writeToClipboard } from '../../utils/clipboard';
import blueHour from '../../assets/gallery/blue-hour.webp';
import ember from '../../assets/gallery/ember.webp';
import afterglow from '../../assets/gallery/afterglow.webp';
import fjord from '../../assets/gallery/fjord.webp';
import eclipse from '../../assets/gallery/eclipse.webp';
import saturn from '../../assets/saturn.webp';
import type { StageRendererMap, StageRendererProps } from './types';

type CreativeId =
  | 'ascii-orb' | 'particle-text' | 'ascii-image' | 'blend-pad'
  | 'beat-grid' | 'edit-review' | 'branch-map' | 'model-duel'
  | 'ascii-wave' | 'aurora-veil' | 'contour-field' | 'lens-text'
  | 'depth-gallery' | 'foil-card' | 'flip-clock';

// Include the small worker in this lazy group. A quick filter change can
// then discard a preview without interrupting an extra module request.
const ContourPreview = createContourField(() => new TerrainWorker());

const STUDIES = [
  { src: blueHour, label: 'Blue hour' }, { src: ember, label: 'Ember' },
  { src: afterglow, label: 'Afterglow' }, { src: fjord, label: 'Fjord' }, { src: eclipse, label: 'Eclipse' },
];

function VoiceStage({ preview }: StageRendererProps) {
  const [mode, setMode] = useState(VOICE_MODES[0].value);
  return (
    <div className={preview ? 'w-full max-w-[436px]' : 'panel flex w-full max-w-[436px] flex-col items-center rounded-[var(--r-xl)] px-4 pb-5 sm:px-7'}>
      <AsciiOrb state={mode} />
      {!preview && (
        <SegmentedControl
          ariaLabel="Voice state" value={mode} onChange={setMode} mono={false} fullWidth size="sm"
          options={VOICE_MODES} />
      )}
    </div>
  );
}

function TextStage({ preview, forcedState }: StageRendererProps) {
  const [word, setWord] = useState('Hello');
  return (
    <div className={preview ? 'w-full' : 'panel flex w-full max-w-[664px] flex-col items-center gap-4 rounded-[var(--r-xl)] px-3 py-6 sm:py-9'}>
      <ParticleText text={word} />
      {!preview && (
        <label className="field-well flex w-40 items-center gap-2 rounded-[var(--r-sm)] px-3">
          <PencilSimple size={15} className="shrink-0 text-[var(--ink-4)]" aria-hidden="true" />
          <input className="h-10 pointer-coarse:min-h-11 min-w-0 flex-1 text-[length:var(--t-small)] outline-none" aria-label="Particle text"
            maxLength={14} value={word} onFocus={e => e.currentTarget.select()} onChange={e => setWord(e.currentTarget.value)}
            disabled={forcedState === 'loading' || forcedState === 'disabled'} />
        </label>
      )}
    </div>
  );
}

function ImageStage({ preview, forcedState }: StageRendererProps) {
  const [columns, setColumns] = useState(512);
  const [source, setSource] = useState<{ url: string; name: string }>();
  const [art, setArt] = useState('');
  const [notice, setNotice] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const blocked = forcedState === 'disabled' || forcedState === 'loading';
  useEffect(() => () => { if (source) URL.revokeObjectURL(source.url); }, [source]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 1800);
    return () => clearTimeout(timer);
  }, [notice]);
  return (
    <div className={preview ? 'w-full' : 'panel w-full max-w-[644px] rounded-[var(--r-xl)] p-3'}>
      <AsciiImage src={source?.url ?? saturn} alt={source?.name ?? 'Saturn and its rings'} columns={columns}
        colorize={!source} reveal={preview} onTextChange={setArt} />
      {!preview && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <SegmentedControl ariaLabel="Character columns" value={columns} onChange={setColumns} size="sm"
            options={[96, 256, 512].map(value => ({ value, label: String(value) }))} />
          <div className="flex items-center gap-1">
            <input ref={picker} type="file" accept="image/*" hidden aria-label="Choose local image" disabled={blocked}
              onChange={e => {
                const file = e.target.files?.[0];
                if (file) setSource({ url: URL.createObjectURL(file), name: file.name });
                e.currentTarget.value = '';
              }} />
            {source && (
              <button type="button" className="btn-quiet" aria-label="Restore Saturn" disabled={blocked} onClick={() => setSource(undefined)}>
                <ArrowCounterClockwise size={17} aria-hidden="true" />
              </button>
            )}
            <button type="button" className="btn-quiet" aria-label="Replace image" disabled={blocked} onClick={() => picker.current?.click()}>
              <ImageSquare size={18} aria-hidden="true" />
            </button>
            <button type="button" className="btn-quiet" aria-label="Copy ASCII text" disabled={blocked || !art}
              onClick={async () => {
                try { await writeToClipboard(art); setNotice('Copied'); }
                catch { setNotice('Copy failed'); }
              }}>
              {notice === 'Copied' ? <Check size={17} aria-hidden="true" /> : notice
                ? <WarningCircle size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
            </button>
            <span className="sr-only" role="status">{notice}</span>
          </div>
        </div>
      )}
    </div>
  );
}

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
  'ascii-orb': ({ ...props }) => <VoiceStage {...props} />,
  'particle-text': ({ ...props }) => <TextStage {...props} />,
  'ascii-image': ({ ...props }) => <ImageStage {...props} />,
  'ascii-wave': ({}) => <AsciiWave />,
  'aurora-veil': ({}) => <AuroraVeil />,
  'contour-field': ({ preview }) => preview ? <ContourPreview /> : <ContourField />,
  'lens-text': ({}) => <LensText text="Refract." />,
  'depth-gallery': ({}) => <DepthGallery label="Twilight studies" items={STUDIES} defaultIndex={2} />,
  'foil-card': ({ preview }) => (
    <div className={preview ? 'w-[73%] max-w-[444px]' : 'w-full max-w-[444px]'}>
      <FoilCard title="Nocturne" subtitle="Studio pass" details={'Evening session\nGallery 4 · West entrance'} />
    </div>
  ),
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
