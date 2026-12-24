import type { StageRendererMap, StageRendererProps } from './types';
import { HalftoneSky } from '../../components/HalftoneSky';
import { ImagePalette } from '../../components/ImagePalette';
import { GradientEditor } from '../../components/GradientEditor';
import { FocalPoint } from '../../components/FocalPoint';
import { AspectRatioPicker } from '../../components/AspectRatioPicker';
import { SketchPad } from '../../components/SketchPad';
import { CopyButton } from '../../components/CopyButton';
import { useState } from 'react';
import { Surface } from './Surface';
import { SegmentedControl } from '../../components/SegmentedControl';
import { INK } from '../../artwork/optics';
import spectrum from '../../assets/spectrum.webp';
import focus from '../../assets/focus.webp';
import focusSmall from '../../assets/focus-small.webp';

type GroupId =
  | 'halftone-sky'
  | 'image-palette'
  | 'gradient-editor'
  | 'focal-point'
  | 'aspect-ratio-picker'
  | 'sketch-pad'
  | 'copy-button';

function SkyDemo({ preview }: StageRendererProps) {
  const [tone, setTone] = useState<'day' | 'twilight' | 'ink'>('day');
  return (
    <div className="flex w-full flex-col items-center gap-5">
      <HalftoneSky label="Cloud banks" tone={tone} />
      {!preview && <SegmentedControl ariaLabel="Sky" value={tone} onChange={setTone}
        options={[{ value: 'day', label: 'Day' }, { value: 'twilight', label: 'Dusk' }, { value: 'ink', label: 'Ink' }]} />}
    </div>
  );
}

function FocusDemo() {
  const [point, setPoint] = useState<[number, number]>([34, 52]);
  return (
    <Surface width={444}>
      <FocalPoint src={focus} alt="An eye formed by blue glass lenses" value={point} onChange={setPoint} />
      <div className="mt-4 flex items-center gap-2">
        {['1 / 1', '16 / 9'].map(ratio => (
          <img key={ratio} className="h-14 min-w-0 rounded-[var(--r-xs)] object-cover" alt="" src={focusSmall}
            style={{ aspectRatio: ratio, objectPosition: point.map(n => n + '%').join(' ') }} />
        ))}
        <output className="ml-auto font-mono text-[length:var(--t-meta)] text-[var(--ink-3)]">{point.join('% ')}%</output>
      </div>
    </Surface>
  );
}

const sketch = [
  'M112 200Q189 43 245 95T172 202Q107 206 205 152T247 209Q334 92 317 151T346 188Q430 41 402 105T384 204Q403 226 474 128',
  'M218 238Q373 213 512 209',
];

export const MEDIA_TOOLS_STAGES: StageRendererMap<GroupId> = {
  'halftone-sky': ({ ...props }) => <SkyDemo {...props} />,
  'image-palette': ({}) => <Surface><ImagePalette src={spectrum} alt="Overlapping facets from navy to ice blue" /></Surface>,
  'gradient-editor': ({}) => (
    <Surface>
      <GradientEditor defaultValue={{ angle: 62, colors: [INK.night, INK.lapis, INK.azure, INK.edge] }} />
    </Surface>
  ),
  'focal-point': ({}) => <FocusDemo />,
  'aspect-ratio-picker': ({}) => (
    <Surface width={448}>
      <AspectRatioPicker label="Canvas" options={['1:1', '4:5', '3:2', '16:9', '9:16']} defaultValue="3:2" />
    </Surface>
  ),
  'sketch-pad': ({}) => <Surface width={492}><SketchPad label="Sketch" defaultValue={sketch} /></Surface>,
  'copy-button': ({}) => (
    <div className="panel flex w-full max-w-[364px] items-center justify-between gap-2 rounded-[var(--r-md)] py-2 pl-4 pr-2">
      <code className="truncate text-[length:var(--t-small)]">outline: 2px solid var(--focus-ring)</code>
      <CopyButton text="outline: 2px solid var(--focus-ring)" />
    </div>
  ),
};

export function MediaToolsStage({ id, ...props }: StageRendererProps & { id: string }) {
  return <>{MEDIA_TOOLS_STAGES[id as GroupId](props)}</>;
}
