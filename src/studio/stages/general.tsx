import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { INK } from '../../artwork/optics';
import { REVIEWERS } from '../demo/reviewers';
import { Surface } from './Surface';
import { ArrowRight, DownloadSimple, Folder, ImageSquare, X } from '@phosphor-icons/react';
import { Avatar } from '../../components/Avatar';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { ColorPicker } from '../../components/ColorPicker';
import { Combobox } from '../../components/Combobox';
import { DateRangePicker } from '../../components/DateRangePicker';
import { Dialog } from '../../components/Dialog';
import { FileDropzone } from '../../components/FileDropzone';
import { PinInput } from '../../components/PinInput';
import { RangeSlider } from '../../components/RangeSlider';
import { TextField } from '../../components/TextField';
import { CodeBlock } from '../../components/CodeBlock';
import { FileTree } from '../../components/FileTree';
import { ImageCropper, type ImageCrop } from '../../components/ImageCropper';
import { MultiSelect } from '../../components/MultiSelect';
import { PasswordField } from '../../components/PasswordField';
import { Rating } from '../../components/Rating';
import { SplitPane } from '../../components/SplitPane';
import { TimeRange } from '../../components/TimeRange';
import { AsciiOrb } from '../../components/AsciiOrb';
import { SelectField } from '../../components/SelectField';
import cut from '../../assets/cut.webp';
import projectCover from '../../assets/project.webp';
import { createFilmstripFrame, VOICE_MODES } from '../../data/primitives';
import type { StageRendererMap, StageRendererProps } from './types';

type GeneralId = 'combobox' | 'date-range-picker' | 'file-dropzone' | 'pin-input' | 'breadcrumbs' | 'color-picker' | 'range-slider' | 'dialog'
  | 'image-cropper' | 'time-range' | 'file-tree' | 'multi-select' | 'split-pane' | 'password-field' | 'code-block' | 'rating';

const reviewers = REVIEWERS.map(({ name, src }) => ({
  value: name,
  label: name,
  icon: <Avatar name={name} src={src} decorative size={24} />,
}));

const folders = ['Studio', 'Library', 'Project', 'Keyframes'].map(label => ({ id: label.toLowerCase(), label }));

const keyframes = [5, 23, 41].map(index => ({
  label: `Frame ${String(index + 1).padStart(3, '0')}`,
  src: createFilmstripFrame(index / 47, false, true),
}));

function FolderStage({ forcedState }: StageRendererProps) {
  const [depth, setDepth] = useState(folders.length);
  const next = folders[depth];
  const child = useRef<HTMLButtonElement>(null);
  const trail = useRef<HTMLDivElement>(null);
  const previous = useRef(depth);
  useLayoutEffect(() => {
    if (previous.current === depth) return;
    previous.current = depth;
    const target = child.current ?? trail.current?.querySelector<HTMLElement>('[aria-current="page"]');
    target?.focus({ preventScroll: true });
  }, [depth]);
  return (
    <Surface width={452}>
      <div ref={trail}>
        <Breadcrumbs items={folders.slice(0, depth)} onNavigate={id => setDepth(folders.findIndex(f => f.id === id) + 1)} />
      </div>
      {next ? (
        <button type="button" ref={child} className="btn-quiet mt-4 w-full pointer-coarse:min-h-11"
          disabled={forcedState === 'loading' || forcedState === 'disabled'} onClick={() => setDepth(depth + 1)}>
          <Folder size={17} aria-hidden="true" />
          {next.label}
          <ArrowRight size={14} className="ml-auto" aria-hidden="true" />
        </button>
      ) : (
        <div className="mt-4 grid grid-cols-3 gap-2">
          {keyframes.map(frame => (
            <img key={frame.label} className="aspect-square w-full rounded-[var(--r-sm)] object-cover" alt={frame.label} src={frame.src} />
          ))}
        </div>
      )}
    </Surface>
  );
}

function ProjectStage() {
  const [project, setProject] = useState('Glass studies');
  const [draft, setDraft] = useState(project);
  const [open, setOpen] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    field.current?.focus();
    field.current?.select();
  }, [open]);
  return (
    <Surface width={420}>
      <div className="flex items-center gap-3">
        <img src={projectCover} alt="" className="size-12 rounded-[var(--r-sm)] object-cover" />
        <span className="min-w-0 flex-1 truncate text-[length:var(--t-body)] font-medium" title={project}>{project}</span>
        <Dialog trigger="Rename" title="Rename project" open={open}
          onOpenChange={next => { setOpen(next); setDraft(project); }}>
          <form onSubmit={event => {
            event.preventDefault();
            if (!draft.trim()) return;
            setProject(draft.trim());
            setOpen(false);
          }}>
            <TextField ref={field} label="Project name" maxLength={64} value={draft} onChange={event => setDraft(event.target.value)} />
            <div className="mt-5 flex justify-end">
              <button type="submit" className="btn primary-action pointer-coarse:min-h-11" disabled={!draft.trim() || draft.trim() === project}>Save</button>
            </div>
          </form>
        </Dialog>
      </div>
      <figure className="panel mt-4 rounded-[var(--r-lg)] p-5" aria-hidden="true">
        <div className="mb-5 flex items-center justify-between gap-3">
          <p className="m-0 text-[length:var(--t-subtitle)] font-semibold tracking-tight">Rename project</p>
          <span className="btn-quiet inline-flex size-8 items-center justify-center"><X size={16} /></span>
        </div>
        <p className="m-0 mb-1.5 text-[length:var(--t-meta)] text-[var(--ink-3)]">Project name</p>
        <div className="field-well flex h-11 items-center rounded-[var(--r-sm)] px-3 text-[length:var(--t-small)] text-[var(--ink-2)]">{project}</div>
        <div className="mt-5 flex justify-end">
          <span className="btn primary-action inline-flex h-8 items-center px-3">Save</span>
        </div>
      </figure>
    </Surface>
  );
}

function CalendarStage() {
  const now = new Date();
  const day = (n: number) => new Date(Date.UTC(now.getFullYear(), now.getMonth(), n)).toISOString().slice(0, 10);
  return <DateRangePicker defaultValue={{ start: day(10), end: day(17) }} />;
}

const sheet = `.cover {
  display: grid;
  place-items: center;
  aspect-ratio: 4 / 5;
  overflow: hidden;
}`;

const codeSample = `/* Night Ferry cover */
.cover {
  background: linear-gradient(180deg, var(--bg-stage), var(--bg-panel) 42%, var(--bg-sunken)); /* long declaration that wraps on the stage and on a 375px phone */
  display: grid;
  place-items: center;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  color: var(--ink-1);
}
.cover h1 {
  margin: 0;
  font-size: var(--t-title);
  line-height: 1.1;
}
.cover p {
  margin: 0;
  color: var(--ink-3);
}`;

const sources: Record<string, string> = {
  'cover.css': sheet,
  'title.css': `.title {
  text-wrap: balance;
  line-height: 1.1;
}`,
  'Cover.tsx': `export function Cover() {
  return (
    <article className="cover">
      <h1>Night Ferry</h1>
    </article>
  );
}`,
  'index.ts': "export { Cover } from './Cover';",
};

const project = [
  { id: 'src', label: 'src', children: [
    { id: 'styles', label: 'styles', children: [{ id: 'cover.css', label: 'cover.css' }, { id: 'title.css', label: 'title.css' }] },
    { id: 'Cover.tsx', label: 'Cover.tsx' },
    { id: 'index.ts', label: 'index.ts' },
  ] },
];

function FileStage({ preview }: StageRendererProps) {
  const [selected, setSelected] = useState('cover.css');
  return (
    <div className={preview ? 'w-full' : 'grid w-full max-w-[740px] items-start gap-4 md:grid-cols-[2fr_3fr]'}>
      <div className="panel rounded-[var(--r-md)] p-2">
        <FileTree items={project} label="Project files" defaultExpanded={['src', 'styles']} value={selected} onChange={setSelected} />
      </div>
      {!preview && <CodeBlock filename={selected} code={sources[selected]} />}
    </div>
  );
}

const voicePrint = {
  background: `linear-gradient(48deg, ${INK.night} 14%, ${INK.marine}, ${INK.cobalt})`,
  '--voice-shadow': INK.lapis,
  '--voice-blue': INK.azure,
  '--voice-edge': INK.frost,
  '--voice-light': INK.snow,
} as CSSProperties;

function SplitStage() {
  const [title, setTitle] = useState('Pulse');
  const [mode, setMode] = useState(VOICE_MODES[0].value);
  return (
    <div className="panel w-full max-w-[612px] overflow-hidden rounded-[var(--r-lg)]">
      <SplitPane label="Title editor" defaultValue={45}
        first={
          <div className="voice-editor flex h-full flex-col justify-center gap-5">
            <TextField label="Title" defaultValue={title} maxLength={36} onChange={event => setTitle(event.target.value)} />
            <SelectField label="Mode" value={mode} options={VOICE_MODES}
              onChange={event => setMode(VOICE_MODES[event.currentTarget.selectedIndex].value)} />
          </div>
        }
        second={
          <div className="voice-print" style={voicePrint}>
            <AsciiOrb variant="spectrum" state={mode} />
            <strong className="line-clamp-3 wrap-anywhere">{title}</strong>
          </div>
        } />
    </div>
  );
}

function CropStage({ preview, forcedState }: StageRendererProps) {
  const [file, setFile] = useState<{ url: string; name: string }>();
  const [crop, setCrop] = useState<ImageCrop | null>(null);
  const [failed, setFailed] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const src = file?.url ?? cut;
  const blocked = forcedState === 'disabled' || forcedState === 'loading';
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.url); }, [file]);

  async function download() {
    if (!crop) return;
    setFailed(false);
    try {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = crop.size;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(image, crop.x, crop.y, crop.size, crop.size, 0, 0, crop.size, crop.size);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve));
      if (!blob) throw new Error('Export failed');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'crop.png';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch { setFailed(true); }
  }

  return (
    <div className="panel w-full max-w-[376px] rounded-[var(--r-lg)] px-4 pt-4 pb-2">
      <ImageCropper src={src} alt={file?.name ?? 'Triangular aperture in stacked graphite plates'} onChange={setCrop} />
      {!preview && (
        <div className="flex items-center justify-between gap-1 border-t border-[var(--line)] pt-1">
          <input ref={picker} type="file" accept="image/*" hidden aria-label="Choose local image" disabled={blocked}
            onChange={event => {
              const next = event.target.files?.[0];
              if (next) {
                setFailed(false);
                setCrop(null);
                setFile({ url: URL.createObjectURL(next), name: next.name });
              }
              event.currentTarget.value = '';
            }} />
          <button type="button" className="btn-quiet pointer-coarse:min-h-11" disabled={blocked} onClick={() => picker.current?.click()}>
            <ImageSquare size={17} aria-hidden="true" />Open
          </button>
          {failed && <span role="alert" className="text-[length:var(--t-meta)] text-[var(--danger-ink)]">Export failed</span>}
          <button type="button" className="btn-quiet pointer-coarse:min-h-11" disabled={blocked || !crop} onClick={download}>
            <DownloadSimple size={17} aria-hidden="true" />Save PNG
          </button>
        </div>
      )}
    </div>
  );
}

const formats = ['Images', 'Video', 'Audio', 'Documents', 'Spreadsheets', 'Presentations', 'Archives', 'Code']
  .map(label => ({ label, value: label.toLowerCase() }));

export const GENERAL_STAGES: StageRendererMap<GeneralId> = {
  'combobox': ({}) => (
    <Surface>
      <Combobox label="Reviewer" placeholder="Find a teammate" options={reviewers} defaultValue={reviewers[0].value} />
    </Surface>
  ),
  'date-range-picker': ({}) => <CalendarStage />,
  'file-dropzone': ({}) => (
    <Surface width={432}>
      <FileDropzone label="Drop a file or browse" maxBytes={16 * 1024 ** 2} />
    </Surface>
  ),
  'pin-input': ({ preview }) => (
    <Surface width={380}>
      <PinInput label="Verification code" defaultValue={preview ? '206' : ''} />
    </Surface>
  ),
  'breadcrumbs': ({ ...props }) => <FolderStage {...props} />,
  'color-picker': ({}) => (
    <Surface width={360}>
      <ColorPicker label="Color" />
    </Surface>
  ),
  'range-slider': ({}) => (
    <Surface width={468}>
      <RangeSlider label="Clip duration" min={0} max={60} defaultValue={[12, 42]} format={n => `${n}s`}
        distribution={[2, 4, 8, 7, 10, 12, 16, 19, 17, 14, 23, 27, 19, 12, 12, 11, 9, 10, 19, 20, 19, 14, 12, 9, 5, 8, 10, 7, 5, 12, 9, 4, 3, 1]} />
    </Surface>
  ),
  'dialog': ({}) => <ProjectStage />,
  'image-cropper': ({ ...props }) => <CropStage {...props} />,
  'file-tree': ({ ...props }) => <FileStage {...props} />,
  'split-pane': ({}) => <SplitStage />,
  'time-range': ({}) => (
    <Surface><TimeRange label="Working hours" defaultValue={['09:30', '17:00']} /></Surface>
  ),
  'multi-select': ({ preview }) => (
    <Surface width={360}>
      <MultiSelect label="File types" options={preview ? formats.slice(0, 4) : formats} defaultValue={['images', 'video']} />
    </Surface>
  ),
  'password-field': ({ preview }) => (
    <Surface><PasswordField label="New password" defaultValue={preview ? 'Night Ferry' : ''} autoComplete="new-password" /></Surface>
  ),
  'code-block': ({}) => (
    <div className="w-full max-w-[496px]"><CodeBlock filename="cover.css" code={codeSample} /></div>
  ),
  'rating': ({}) => (
    <Surface width={300}><Rating label="Rate this answer" defaultValue={4} /></Surface>
  ),
};

export function GeneralStage({ id, ...props }: StageRendererProps & { id: string }) {
  return <>{GENERAL_STAGES[id as GeneralId](props)}</>;
}
