import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ForcedState, useForcedState } from '../context/ForcedStateContext';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Code,
  Copy,
  DownloadSimple,
  Globe,
  VideoCamera,
} from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { useMachinedRim } from '../hooks/useTactilePhysics';
import type { AspectRatioMode, InteractiveState } from '../types/studio';
import { SegmentedControl } from './SegmentedControl';
import { ToggleSwitch } from './SwitchField';
import { TactileButton } from './TactileButton';
import { writeToClipboard } from '../utils/clipboard';

export type ExportTarget = 'mp4' | 'page' | 'embed';

export interface ExportSheetProps {
  projectTitle?: string;
  aspectRatio?: AspectRatioMode;
  shareUrl?: string;
  onExportMp4?: (opts: {
    fps: 30 | 60;
    aspectRatio: AspectRatioMode;
  }) => void | Promise<void>;
  onCopy?: (kind: 'url' | 'embed', text: string) => void;
  className?: string;
}

const TARGET_ORDER: readonly ExportTarget[] = ['mp4', 'page', 'embed'];

const TAB_BODY_VARIANTS = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir * 10,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir * -10,
  }),
};

/**
 * Unified delivery surface uniting Master MP4 export, public showcase link
 * and responsive embed snippet inside one restrained hardware panel.
 */
export function ExportSheet({
  projectTitle,
  aspectRatio = '16:9',
  shareUrl = 'https://eazy-ui.dev/r/obsidian-prism-04',
  onExportMp4,
  onCopy,
  className = '',
}: ExportSheetProps) {
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const [targetState, setTargetState] = useState<{
    current: ExportTarget;
    direction: 1 | -1;
  }>({
    current: 'mp4',
    direction: 1,
  });
  const [fps, setFps] = useState<30 | 60>(60);
  const [showTrace, setShowTrace] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [copiedKey, setCopiedKey] = useState<'url' | 'embed' | null>(null);
  const [copyFailedKey, setCopyFailedKey] = useState<'url' | 'embed' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [measuredHeight, setMeasuredHeight] = useState<number | 'auto'>('auto');

  const bodyMeasureRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const target = targetState.current;
  const direction = targetState.direction;

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const simulateHover = forcedState === 'hover';
  const simulateFocus = forcedState === 'focus-visible';
  const simulateActive = forcedState === 'active';

  const { ref: rimRef, rimProps } = useMachinedRim<HTMLDivElement>({
    disabled: isDisabled,
  });

  const resolution = aspectRatio === '16:9' ? '1080p' : '1080×1920';
  const embedSnippet = `<iframe src="${shareUrl}?embed=1&trace=${showTrace ? '1' : '0'}" width="${
    aspectRatio === '16:9' ? '960' : '420'
  }" height="${aspectRatio === '16:9' ? '540' : '746'}" frameborder="0" allowfullscreen></iframe>`;

  const handleTargetChange = (next: ExportTarget) => {
    setTargetState((prev) => {
      if (prev.current === next) return prev;
      const prevIdx = TARGET_ORDER.indexOf(prev.current);
      const nextIdx = TARGET_ORDER.indexOf(next);
      return {
        current: next,
        direction: nextIdx >= prevIdx ? 1 : -1,
      };
    });
  };

  useLayoutEffect(() => {
    const el = bodyMeasureRef.current;
    if (!el) return;

    const updateHeight = () => {
      const nextH = el.offsetHeight;
      if (nextH > 0) {
        setMeasuredHeight((prev) => (prev === nextH ? prev : nextH));
      }
    };

    updateHeight();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      updateHeight();
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [target, exporting, exportPct === 100]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    // Without an exporter this is explicitly a local preview, not a fake file.
    if (!exporting || onExportMp4) return;
    if (reducedMotion) {
      setExportPct(100);
      const doneTimer = window.setTimeout(() => setExporting(false), 650);
      return () => window.clearTimeout(doneTimer);
    }

    const timer = window.setInterval(() => {
      setExportPct((prev) => {
        if (prev >= 100) {
          setExporting(false);
          return 100;
        }
        return Math.min(100, prev + 14);
      });
    }, 160);
    return () => window.clearInterval(timer);
  }, [exporting, onExportMp4, reducedMotion]);

  const handleCopy = async (kind: 'url' | 'embed', text: string) => {
    if (isDisabled || isLoading) return;
    try {
      await writeToClipboard(text);
      setCopiedKey(kind);
      setCopyFailedKey(null);
      setAnnouncement(kind === 'url' ? 'Share link copied.' : 'Embed code copied.');
      onCopy?.(kind, text);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedKey((cur) => (cur === kind ? null : cur));
        copyTimerRef.current = null;
      }, 1400);
    } catch {
      setCopiedKey(null);
      setCopyFailedKey(kind);
      setAnnouncement('Copy failed. Check clipboard permissions and try again.');
    }
  };

  const triggerExport = async () => {
    if (isDisabled || isLoading || exporting) return;
    setExportError(null);
    setExportPct(onExportMp4 ? 0 : 12);
    setExporting(true);
    if (!onExportMp4) {
      setAnnouncement('Previewing the export sequence. No file is created.');
      return;
    }
    try {
      await onExportMp4({ fps, aspectRatio });
      setExportPct(100);
      setAnnouncement('Export completed.');
    } catch {
      setExportPct(0);
      setExportError('Export failed. Try again.');
      setAnnouncement('Export failed. Try again.');
    } finally {
      setExporting(false);
    }
  };

  const primaryCtaState: InteractiveState = simulateFocus
    ? 'focus-visible'
    : simulateActive
      ? 'active'
      : forcedState;

  return (
    <div
      data-state={forcedState}
      className={`panel w-full max-w-[480px] rounded-[var(--r-lg)] transition-opacity ${
        isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''
      } ${className}`}
    >
      <div
        ref={rimRef}
        {...rimProps}
        className="machined-sheen overflow-hidden rounded-[inherit] transition-colors duration-[var(--dur-fast)]"
        style={simulateHover ? { background: 'var(--bg-raised)' } : undefined}
      >
        {/* Header + target switcher */}
        <div className="border-b border-[var(--line)] p-4 pb-3.5">
          <div className="mb-4 flex items-center gap-3">
            <span className="export-emblem" aria-hidden="true">
              <DownloadSimple size={22} weight="bold" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-[length:var(--t-subtitle)] font-semibold tracking-tight text-[var(--ink-1)]">
                Export{projectTitle ? ` · ${projectTitle}` : ''}
              </h3>
              <p className="text-[length:var(--t-meta)] tabular-nums text-[var(--ink-3)]">
                {resolution} · {aspectRatio}
              </p>
            </div>
          </div>

          <ForcedState state={isDisabled ? 'disabled' : isLoading ? 'loading' : 'default'}>
          <SegmentedControl<ExportTarget>
            ariaLabel="Export delivery target"
            value={target}
            onChange={handleTargetChange}
            fullWidth
            size="md"
            mono={false}
            options={[
              { value: 'mp4', label: 'Video', icon: <VideoCamera size={15} /> },
              { value: 'page', label: 'Link', icon: <Globe size={15} /> },
              { value: 'embed', label: 'Embed', icon: <Code size={15} /> },
            ]}
          />
          </ForcedState>
        </div>

        {/* Smooth height-morphing & directional-crossfading tab body */}
        <motion.div
          initial={false}
          animate={{ height: reducedMotion ? 'auto' : measuredHeight }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { duration: 0.2, ease: [0.23, 1, 0.32, 1] }
          }
          className="overflow-hidden"
        >
          <div ref={bodyMeasureRef} className="relative">
            <AnimatePresence initial={false} mode="popLayout" custom={direction}>
              <motion.div
                key={target}
                custom={direction}
                variants={TAB_BODY_VARIANTS}
                initial={reducedMotion ? false : 'enter'}
                animate="center"
                exit={reducedMotion ? { opacity: 0 } : 'exit'}
                transition={
                  reducedMotion
                    ? { duration: 0 }
                    : { duration: 0.16, ease: [0.23, 1, 0.32, 1] }
                }
                className="w-full space-y-3.5 p-4"
              >
                {target === 'mp4' && (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[length:var(--t-small)] font-medium text-[var(--ink-1)]">
                        Frame rate
                      </p>
                      <ForcedState state={isDisabled ? 'disabled' : 'default'}>
                      <SegmentedControl<30 | 60>
                        ariaLabel="Export frame rate"
                        size="sm"
                        value={fps}
                        onChange={setFps}
                        options={[
                          { value: 30, label: '30fps' },
                          { value: 60, label: '60fps' },
                        ]}
                      />
                      </ForcedState>
                    </div>

                    {(exporting || exportPct === 100 || exportError) && (
                      <div
                        className="well rounded-[var(--r-sm)] px-3 py-2.5"
                        role={exportError ? 'alert' : undefined}
                      >
                        <div className="mb-1.5 flex items-center justify-between text-[length:var(--t-micro)]">
                          <span className={exportError ? 'text-[var(--danger-ink)]' : 'text-[var(--ink-2)]'}>
                            {exportError
                              ? exportError
                              : exporting
                                ? onExportMp4
                                  ? 'Exporting…'
                                  : 'Previewing…'
                                : onExportMp4
                                  ? 'Export complete'
                                  : 'Preview complete · no file created'}
                          </span>
                          <span
                            className="tabular-nums text-[var(--ink-3)]"
                            style={{ fontFamily: 'var(--font-mono)' }}
                          >
                            {exporting && onExportMp4 ? '—' : `${exportPct}%`}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-[var(--bg-shell)]">
                          <div
                            className={`progress-value relative h-full overflow-hidden rounded-[2px] bg-[var(--accent)] ${
                              exporting && onExportMp4 ? 'skeleton-sweep' : ''
                            }`}
                            style={{
                              width: exporting && onExportMp4 ? '100%' : `${exportPct}%`,
                              transition: reducedMotion ? 'none' : 'width 150ms linear',
                            }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <ForcedState state={primaryCtaState}>
                      <TactileButton
                        variant="primary"
                        loading={isLoading || exporting}
                        disabled={isDisabled}
                        leadingIcon={<DownloadSimple size={14} weight="bold" />}
                        onClick={() => void triggerExport()}
                      >
                        {onExportMp4
                          ? exportPct === 100 && !exporting
                            ? 'Export again'
                            : 'Export MP4'
                          : exportPct === 100 && !exporting
                            ? 'Replay preview'
                            : 'Preview export'}
                      </TactileButton>
                      </ForcedState>
                    </div>
                  </>
                )}

                {target === 'page' && (
                  <>
                    <div className="well flex items-center justify-between gap-2 rounded-[var(--r-sm)] px-3 py-2">
                      <span
                        className="truncate text-[length:var(--t-meta)] text-[var(--ink-2)]"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {shareUrl}
                      </span>
                      <ForcedState state={primaryCtaState}>
                      <TactileButton
                        variant="secondary"
                        size="sm"
                        disabled={isDisabled || isLoading}
                        leadingIcon={
                          copiedKey === 'url' ? (
                            <Check size={12} weight="bold" />
                          ) : (
                            <Copy size={12} />
                          )
                        }
                        onClick={() => void handleCopy('url', shareUrl)}
                      >
                        {copiedKey === 'url' ? 'Copied' : copyFailedKey === 'url' ? 'Retry copy' : 'Copy'}
                      </TactileButton>
                      </ForcedState>
                    </div>

                    <ForcedState state={isDisabled ? 'disabled' : isLoading ? 'loading' : 'default'}>
                    <div className="px-1 py-1">
                      <ToggleSwitch
                        checked={showTrace}
                        onChange={setShowTrace}
                        label="Show prompt history"
                      />
                    </div>
                    </ForcedState>
                  </>
                )}

                {target === 'embed' && (
                  <>
                    <pre
                      className="well m-0 overflow-x-auto rounded-[var(--r-sm)] p-3 text-[length:var(--t-micro)] leading-[1.6] text-[var(--ink-2)]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      <code>{embedSnippet}</code>
                    </pre>
                    <div className="flex items-center justify-end gap-2">
                      <ForcedState state={primaryCtaState}>
                      <TactileButton
                        variant="primary"
                        size="sm"
                        disabled={isDisabled || isLoading}
                        leadingIcon={
                          copiedKey === 'embed' ? (
                            <Check size={12} weight="bold" />
                          ) : (
                            <Copy size={12} />
                          )
                        }
                        onClick={() => void handleCopy('embed', embedSnippet)}
                      >
                        {copiedKey === 'embed'
                          ? 'Copied'
                          : copyFailedKey === 'embed'
                            ? 'Retry copy'
                            : 'Copy code'}
                      </TactileButton>
                      </ForcedState>
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}
