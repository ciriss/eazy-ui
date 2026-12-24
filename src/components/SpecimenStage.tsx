import { useTheme } from '../context/ThemeContext';
import { useState } from 'react';
import {
  Aperture,
  ArrowCounterClockwise,
  Plus,
  Rectangle,
  Square,
  Trash,
} from '@phosphor-icons/react';
import { FILMSTRIP_FRAMES } from '../data/primitives';
import draft from '../assets/draft.webp';
import draftTall from '../assets/draft-tall.webp';
import viewfinder from '../assets/viewfinder.webp';
import type { AspectRatioMode, InteractiveState } from '../types/studio';
import { ActionPopover, ConfirmDialog, type PopoverItem } from './ActionPopover';
import { AudioTrackChip, type AudioTrackMeta } from './AudioTrackChip';
import { BeforeAfterCurtain } from './BeforeAfterCurtain';
import { ContactSheet } from './ContactSheet';
import { ExportSheet } from './ExportSheet';
import { PrecisionSlider } from './PrecisionSlider';
import { RecoveryState, type RecoveryTone } from './RecoveryState';
import { RenderPipelineBar } from './RenderPipelineBar';
import { RevisionStack } from './RevisionStack';
import { SegmentedControl } from './SegmentedControl';
import { SunkenField, ToggleSwitch } from './SwitchField';
import {
  TactileButton,
  type TactileButtonSize,
} from './TactileButton';
import { TasteDnaCard } from './TasteDnaCard';
import { UndoToast } from './UndoToast';

const POPOVER_ITEMS: PopoverItem[] = [
  { id: '16:9', label: 'Landscape · 16:9', icon: <Rectangle size={16} /> },
  { id: '1:1', label: 'Square · 1:1', icon: <Square size={16} /> },
  { id: '9:16', label: 'Portrait · 9:16', icon: <Rectangle size={16} className="rotate-90" /> },
];

export function TactileButtonSpecimen({ }: { forcedState: InteractiveState }) {
  const [size, setSize] = useState<TactileButtonSize>('md');
  const [action, setAction] = useState('');

  return (
    <div className="flex w-full max-w-[460px] flex-col items-center gap-4">
      <div className="panel flex w-full flex-col gap-4 rounded-[var(--r-xl)] p-5">
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <TactileButton
            variant="primary"
            size={size}
            leadingIcon={<Plus size={13} weight="bold" />}
            onAction={() => setAction('Create')}
          >
            Create
          </TactileButton>
          <TactileButton
            variant="secondary"
            size={size}
            leadingIcon={<Aperture size={15} />}
            onAction={() => setAction('Style')}
          >
            Style
          </TactileButton>
          <TactileButton
            variant="quiet"
            size={size}
            onAction={() => setAction('Preview')}
          >
            Preview
          </TactileButton>
          <TactileButton
            variant="danger"
            size={size}
            leadingIcon={<Trash size={15} />}
            onAction={() => setAction('Delete')}
          >
            Delete
          </TactileButton>
        </div>
        <span role="status" className="sr-only">{action && `${action} button pressed`}</span>
      </div>

      <SegmentedControl<TactileButtonSize>
        ariaLabel="Button size"
        size="sm"
        value={size}
        onChange={setSize}
        options={[
          { value: 'sm', label: 'S' },
          { value: 'md', label: 'M' },
          { value: 'lg', label: 'L' },
        ]}
      />
    </div>
  );
}

export function SegmentedControlSpecimen({ }: { forcedState: InteractiveState }) {
  const [framing, setFraming] = useState('wide');

  return (
    <div className="camera-study panel flex w-full max-w-[444px] flex-col items-center gap-3 rounded-[var(--r-lg)] p-3">
      <div className="camera-field" data-framing={framing}>
        <img src={viewfinder} alt="Blue glass portals in the viewfinder" draggable={false} />
        <span aria-hidden="true" />
      </div>
      <SegmentedControl
        ariaLabel="Camera framing"
        fullWidth
        mono={false}
        value={framing}
        onChange={setFraming}
        options={[
          { value: 'wide', label: 'Wide' },
          { value: 'close', label: 'Close' },
          { value: 'square', label: 'Square' },
          { value: 'portrait', label: 'Portrait' },
        ]}
      />
    </div>
  );
}

export function PrecisionSliderSpecimen({ }: { forcedState: InteractiveState }) {
  const [durationSec, setDurationSec] = useState(6);

  return (
    <div className="w-full max-w-[540px]">
      <PrecisionSlider
        label="Duration"
        min={2}
        max={15}
        step={1}
        value={durationSec}
        defaultValue={6}
        unit="s"
        ticks={[
          { value: 3, label: '3s' },
          { value: 6, label: '6s' },
          { value: 10, label: '10s' },
          { value: 15, label: '15s' },
        ]}
        onChange={setDurationSec}
      />
    </div>
  );
}

export function SwitchFieldSpecimen({ preview }: { preview?: boolean }) {
  const { resolvedTheme, setMode } = useTheme();
  const [slug, setSlug] = useState('launch-teaser');
  const [keepStyle, setKeepStyle] = useState(true);
  const [muteAudio, setMuteAudio] = useState(false);
  return (
    <div className="frame w-full max-w-[460px] rounded-[var(--r-xl)] p-2">
      <div className="space-y-3 rounded-[var(--r-lg)] bg-[var(--bg-surface)] p-4 shadow-[var(--rim-top)]">
        {!preview && (
          <ToggleSwitch variant="theme" label="Dark mode" checked={resolvedTheme === 'dark'}
            onChange={next => setMode(next ? 'dark' : 'light')} />
        )}
        <SunkenField
          label="Link"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          prefix="eazy-ui.dev/"
          maxLength={32}
          clearable
          onClear={() => setSlug('')}
          mono
          placeholder="project-name"
        />

        <div className="divide-y divide-[var(--line-soft)] border-t border-[var(--line)] pt-2">
          <ToggleSwitch
            checked={keepStyle}
            onChange={setKeepStyle}
            label="Keep style"
          />
          <ToggleSwitch
            checked={muteAudio}
            onChange={setMuteAudio}
            label="Mute audio"
          />
        </div>
      </div>
    </div>
  );
}

export function ActionPopoverSpecimen({ }: { forcedState: InteractiveState }) {
  const [selectedId, setSelectedId] = useState('16:9');
  const [dialogOpen, setDialogOpen] = useState(false);

  const items = POPOVER_ITEMS.map((item) => ({
    ...item,
    selected: item.id === selectedId,
  }));

  return (
    <div className="flex w-full max-w-[520px] flex-col items-center">
      {selectedId ? (
        <div className="panel w-full max-w-[390px] rounded-[var(--r-lg)] p-3">
          <div className="well grid h-[164px] place-items-center overflow-hidden rounded-[var(--r-md)]">
            <img
              src={selectedId === '9:16' ? draftTall : draft}
              alt="Draft"
              className="h-[164px] max-w-full rounded-[var(--r-sm)] object-cover"
              style={{ aspectRatio: selectedId.replace(':', '/') }}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="mr-auto px-1 text-[length:var(--t-meta)] tabular-nums text-[var(--ink-3)]">{selectedId}</span>
            <ActionPopover
              triggerLabel="More"
              items={items}
              onSelect={(item) => setSelectedId(item.id)}
            />

            <TactileButton
              variant="danger"
              leadingIcon={<Trash size={13} />}
              onClick={() => setDialogOpen(true)}
            >
              Delete…
            </TactileButton>
          </div>
        </div>
      ) : (
        <TactileButton onClick={() => setSelectedId('16:9')}>Restore sample draft</TactileButton>
      )}

      <ConfirmDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onConfirm={() => {
          setSelectedId('');
          setDialogOpen(false);
        }}
        title="Delete draft?"
        description="You can restore this draft later."
        confirmLabel="Delete"
        tone="danger"
      />
    </div>
  );
}

export function UndoToastSpecimen({ preview }: { forcedState: InteractiveState; preview: boolean }) {
  const [state, setState] = useState<'pending' | 'restored' | 'removed'>('pending');
  const dismiss = () => setState('removed');

  return (
    <div className="grid min-h-[60px] w-full max-w-[440px] place-items-center [&>*]:col-start-1 [&>*]:row-start-1">
      <UndoToast
        item={state === 'pending' ? { id: 'clip', label: 'Clip removed', durationMs: 6500 } : null}
        enableShortcut={!preview}
        onUndo={() => setState('restored')}
        onDismiss={dismiss}
        onExpire={preview ? undefined : dismiss}
      />
      {state !== 'pending' && (
        <TactileButton
          variant="secondary"
          leadingIcon={state === 'restored'
            ? <img src={FILMSTRIP_FRAMES[38].thumbUrl} alt="Restored clip" className="h-5 w-8 rounded-[4px] object-cover" />
            : <ArrowCounterClockwise size={13} aria-hidden="true" />}
          onClick={() => setState('pending')}
        >
          {state === 'restored' ? 'Remove clip' : 'Replay'}
        </TactileButton>
      )}
    </div>
  );
}

export function RenderPipelineSpecimen({ }: { forcedState: InteractiveState }) {
  const [mode, setMode] = useState<'live' | 'ready' | 'failed'>('live');

  return (
    <div className="flex w-full max-w-[640px] flex-col items-center gap-5">
      <RenderPipelineBar
        progressPct={mode === 'ready' ? 100 : mode === 'failed' ? 68 : undefined}
        status={mode === 'live' ? undefined : mode}
      />
      <SegmentedControl<'live' | 'ready' | 'failed'>
        ariaLabel="Render status"
        size="sm"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'live', label: 'Running' },
          { value: 'ready', label: 'Done' },
          { value: 'failed', label: 'Failed' },
        ]}
      />
    </div>
  );
}

export function TasteDnaSpecimen({ }: { forcedState: InteractiveState }) {
  const [locked, setLocked] = useState(true);

  return (
    <div className="flex w-full flex-col items-center">
      <TasteDnaCard
        locked={locked}
        onToggleLock={setLocked}
      />
    </div>
  );
}

export function RevisionStackSpecimen({ }: { forcedState: InteractiveState }) {
  return <RevisionStack />;
}

export function ContactSheetSpecimen({
  aspectRatio,
}: {
  aspectRatio: AspectRatioMode;
  forcedState: InteractiveState;
}) {
  return <ContactSheet aspectRatio={aspectRatio} />;
}

export function BeforeAfterSpecimen({ }: { forcedState: InteractiveState }) {
  return <BeforeAfterCurtain />;
}

export function AudioTrackSpecimen({ }: { forcedState: InteractiveState }) {
  const [track, setTrack] = useState<AudioTrackMeta>();
  const replace = async (file: File) => {
    // Decode at low resolution for the waveform. Playback uses the original file.
    const context = new OfflineAudioContext(1, 1, 8000);
    const audio = await context.decodeAudioData(await file.arrayBuffer());
    if (!audio.duration) throw new Error('Empty track');
    const levels = new Float32Array(48);
    for (let channel = 0; channel < audio.numberOfChannels; channel++) {
      const samples = audio.getChannelData(channel);
      for (let i = 0; i < samples.length; i++) {
        levels[Math.floor(i * levels.length / samples.length)] += samples[i] ** 2;
      }
    }
    const peak = Math.max(Number.EPSILON, ...levels);
    const peaks = Array.from(levels, level => Math.sqrt(level / peak));
    setTrack({ name: file.name, src: file, durationSec: audio.duration, peaks });
  };

  return <AudioTrackChip track={track} onReplaceFile={replace} />;
}

export function ExportSheetSpecimen({
  aspectRatio,
}: {
  aspectRatio: AspectRatioMode;
  forcedState: InteractiveState;
}) {
  return <ExportSheet aspectRatio={aspectRatio} />;
}

export function RecoveryStateSpecimen({ }: { forcedState: InteractiveState }) {
  const [tone, setTone] = useState<RecoveryTone>('qa-blocked');

  return (
    <div className="flex w-full max-w-[540px] flex-col items-center gap-5">
      <RecoveryState
        tone={tone}
        diagnosticDetail={tone === 'qa-blocked' ? 'Frame · 9:16\nLayer · Caption\nEdge · Bottom' : undefined}
        onPrimaryAction={() => undefined}
        onSecondaryAction={() => undefined}
      />

      <SegmentedControl<RecoveryTone>
        ariaLabel="State preset"
        size="sm"
        mono={false}
        value={tone}
        onChange={setTone}
        options={[
          { value: 'qa-blocked', label: 'Clipped' },
          { value: 'render-failed', label: 'Failed' },
          { value: 'offline', label: 'Offline' },
          { value: 'empty', label: 'Empty' },
        ]}
      />
    </div>
  );
}
