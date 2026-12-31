import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { createPortal } from 'react-dom';
import { AnimatePresence, animate, motion, useIsPresent, useMotionValue } from 'motion/react';
import {
  Aperture,
  ArrowUp,
  Check,
  ImageSquare,
  Waveform,
  X,
} from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import {
  computeAnchorTransformOrigin,
  useMachinedRim,
} from '../hooks/useTactilePhysics';
import {
  SAMPLE_PROMPT_ATTACHMENTS,
  type PromptAttachment,
} from '../data/primitives';
import { PixelRing } from './Spinner';

const STYLE_RIGS = [
  'Clean Studio',
  'Dark Glass',
  'Close-up',
  'Soft Light',
] as const;

const AUDIO_CUES = ['Sub-Pulse', 'Ambient'] as const;

const DEFAULT_PROMPT_ATTACHMENTS = SAMPLE_PROMPT_ATTACHMENTS.slice(0, 2);

interface PopupPosition {
  left: number;
  top: number;
  placement: 'top' | 'bottom';
  transformOrigin: string;
}

const MENU_GAP = 6;
const MENU_VIEWPORT_PAD = 8;

function MenuPopupSurface({
  anchorRef,
  onClose,
  children,
}: {
  anchorRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const reducedMotion = useStudioReducedMotion();
  const isPresent = useIsPresent();
  const menuRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [pos, setPos] = useState<PopupPosition | null>(null);

  useLayoutEffect(() => {
    if (!isPresent) return;

    const update = () => {
      const anchor = anchorRef.current;
      const menu = menuRef.current;
      if (!anchor || !menu) return;

      const rect = anchor.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        onCloseRef.current();
        return;
      }

      const menuW = menu.offsetWidth;
      const menuH = menu.offsetHeight;

      const maxLeft = Math.max(MENU_VIEWPORT_PAD, window.innerWidth - menuW - MENU_VIEWPORT_PAD);
      const left = Math.max(MENU_VIEWPORT_PAD, Math.min(rect.left, maxLeft));

      const spaceAbove = rect.top - MENU_VIEWPORT_PAD;
      const spaceBelow = window.innerHeight - rect.bottom - MENU_VIEWPORT_PAD;
      const placeAbove = spaceAbove >= menuH + MENU_GAP || spaceAbove >= spaceBelow;

      const maxTop = Math.max(
        MENU_VIEWPORT_PAD,
        window.innerHeight - menuH - MENU_VIEWPORT_PAD,
      );

      const top = placeAbove
        ? Math.min(Math.max(MENU_VIEWPORT_PAD, rect.top - MENU_GAP - menuH), maxTop)
        : Math.min(Math.max(MENU_VIEWPORT_PAD, rect.bottom + MENU_GAP), maxTop);

      setPos({
        left,
        top,
        placement: placeAbove ? 'top' : 'bottom',
        transformOrigin: computeAnchorTransformOrigin(rect, left, top),
      });
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, { capture: true, passive: true });
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, { capture: true });
    };
  }, [anchorRef, isPresent]);

  useEffect(() => {
    if (!isPresent) return;

    const focusMenuItem = (targetIndex: number | 'initial') => {
      const menu = menuRef.current;
      if (!menu) return;
      const items = Array.from(
        menu.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]:not(:disabled)'),
      );
      if (items.length === 0) return;

      let nextIdx = 0;
      if (targetIndex === 'initial') {
        const checkedIdx = items.findIndex((el) => el.getAttribute('aria-checked') === 'true');
        nextIdx = checkedIdx >= 0 ? checkedIdx : 0;
      } else {
        nextIdx = ((targetIndex % items.length) + items.length) % items.length;
      }

      items.forEach((el, idx) => {
        el.tabIndex = idx === nextIdx ? 0 : -1;
      });
      items[nextIdx]?.focus({ preventScroll: true });
    };

    const raf = requestAnimationFrame(() => focusMenuItem('initial'));

    const onDown = (e: globalThis.MouseEvent) => {
      if (!(e.target instanceof Node)) return;
      if (menuRef.current?.contains(e.target)) return;
      if (anchorRef.current?.contains(e.target)) return;
      onCloseRef.current();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        anchorRef.current?.focus();
        return;
      }
      if (e.key === 'Tab') {
        onCloseRef.current();
        return;
      }

      const menu = menuRef.current;
      if (!menu) return;
      const items = Array.from(
        menu.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]:not(:disabled)'),
      );
      if (items.length === 0) return;

      const currentIdx = items.indexOf(document.activeElement as HTMLButtonElement);

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        focusMenuItem(currentIdx === -1 ? 0 : currentIdx + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        focusMenuItem(currentIdx === -1 ? items.length - 1 : currentIdx - 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        focusMenuItem(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        focusMenuItem(items.length - 1);
      }
    };

    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [anchorRef, isPresent]);

  return (
    <motion.div
      ref={menuRef}
      data-menu-root
      data-placement={pos?.placement}
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
      animate={{
        opacity: 1,
        scale: 1,
        transition: { duration: reducedMotion ? 0 : 0.2, ease: [0.23, 1, 0.32, 1] },
      }}
      exit={
        reducedMotion
          ? { opacity: 0, transition: { duration: 0 } }
          : {
              opacity: 0,
              scale: 0.96,
              transition: { duration: 0.14, ease: [0.23, 1, 0.32, 1] },
            }
      }
      role="menu"
      className="panel fixed z-50 flex flex-col gap-0.5 rounded-[var(--r-md)] p-1.5"
      style={
        pos
          ? {
              left: pos.left,
              top: pos.top,
              width: 'max-content',
              transformOrigin: pos.transformOrigin,
              pointerEvents: isPresent ? 'auto' : 'none',
            }
          : {
              left: 0,
              top: 0,
              width: 'max-content',
              visibility: 'hidden',
              pointerEvents: 'none',
            }
      }
    >
      {children}
    </motion.div>
  );
}

/**
 * Popup menu rendered via portal so it is never clipped by the input
 * surface's overflow-hidden. Measures its actual dimensions before paint,
 * anchors above the trigger by default, and flips below when headroom is tight.
 */
function MenuPopup({
  open,
  anchorRef,
  onClose,
  children,
}: {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return createPortal(
    <AnimatePresence>
      {open && (
        <MenuPopupSurface anchorRef={anchorRef} onClose={onClose}>
          {children}
        </MenuPopupSurface>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function MenuItem({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      tabIndex={selected ? 0 : -1}
      onClick={onClick}
      className={`tactile-press focus-ring flex w-full items-center justify-between gap-3 whitespace-nowrap rounded-[var(--r-sm)] px-2.5 py-2 text-left text-[length:var(--t-small)] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
        selected
          ? 'bg-[var(--bg-raised)] text-[var(--ink-1)]'
          : 'text-[var(--ink-2)] hover:bg-[var(--bg-raised)]/60 hover:text-[var(--ink-1)]'
      }`}
    >
      <span>{label}</span>
      {selected && <Check size={12} weight="bold" className="shrink-0" />}
    </button>
  );
}

export interface PromptSubmission {
  prompt: string;
  attachments: PromptAttachment[];
  styleRig: string | null;
  audioCue: string | null;
}

export interface PromptBoxProps {
  initialValue?: string;
  initialAttachments?: PromptAttachment[];
  onSubmit?: (payload: PromptSubmission) => void | Promise<void>;
  className?: string;
}

export function PromptBox({
  initialValue = '',
  initialAttachments = DEFAULT_PROMPT_ATTACHMENTS,
  onSubmit,
  className = '',
}: PromptBoxProps) {
  const forcedState = useForcedState();
  const inputId = useId();
  const reducedMotion = useStudioReducedMotion();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const rigBtnRef = useRef<HTMLButtonElement>(null);
  const audioBtnRef = useRef<HTMLButtonElement>(null);

  const [value, setValue] = useState(initialValue);
  const [attachments, setAttachments] = useState<PromptAttachment[]>(initialAttachments);
  const [expandedStack, setExpandedStack] = useState(false);
  const fanned = expandedStack || attachments.length === 1;
  const [styleRig, setStyleRig] = useState<string | null>('Clean Studio');
  const [rigMenuOpen, setRigMenuOpen] = useState(false);
  const [audioCue, setAudioCue] = useState<string | null>('Sub-Pulse');
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [charging, setCharging] = useState(false);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const sentTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const fileCounterRef = useRef(0);
  const objectUrlsRef = useRef<Map<string, string>>(new Map());
  const initialAttachmentsKey = initialAttachments
    .map((item) => `${item.id}:${item.previewUrl}`)
    .join('|');

  const charge = useMotionValue(0);

  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';
  const forceHover = forcedState === 'hover';
  const forceFocus = forcedState === 'focus-visible';
  const forceActive = forcedState === 'active';
  const active = focused || forceFocus;

  const chamberRim = useMachinedRim<HTMLDivElement>({
    disabled: isDisabled || isLoading,
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (sentTimerRef.current !== null) {
        window.clearTimeout(sentTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setAttachments(initialAttachments);
    setExpandedStack(false);
    return () => {
      for (const url of objectUrlsRef.current.values()) URL.revokeObjectURL(url);
      objectUrlsRef.current.clear();
    };
  }, [initialAttachmentsKey]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    const sync = () => {
      el.style.height = '0px';
      el.style.height = `${Math.min(Math.max(el.scrollHeight, 76), 260)}px`;
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [value]);

  useEffect(() => {
    if (forceActive && !reducedMotion) charge.set(0.78);
    else if (!charging && !sent) charge.set(0);
  }, [forceActive, charging, sent, reducedMotion, charge]);

  const canSend =
    !isDisabled &&
    !isLoading &&
    !submitting &&
    !sent &&
    (value.trim().length > 0 || attachments.length > 0);
  const dispatchActive = canSend || sent || submitting || isLoading;

  const submit = async () => {
    if (!canSend) return;
    setSubmitting(true);
    setSubmitError(null);
    setCharging(false);
    try {
      await onSubmit?.({ prompt: value.trim(), attachments, styleRig, audioCue });
      if (!mountedRef.current) return;
      setSent(true);
      if (!reducedMotion) {
        animate(charge, 1, { duration: 0.16, ease: [0.23, 1, 0.32, 1] });
      }
      if (sentTimerRef.current !== null) {
        window.clearTimeout(sentTimerRef.current);
      }
      sentTimerRef.current = window.setTimeout(() => {
        setSent(false);
        charge.set(0);
        sentTimerRef.current = null;
      }, 1400);
    } catch {
      if (!mountedRef.current) return;
      setSent(false);
      setSubmitError(
        onSubmit
          ? 'Prompt could not be dispatched. Try again.'
          : 'Prompt validation failed. Try again.',
      );
      charge.set(0);
    } finally {
      if (mountedRef.current) setSubmitting(false);
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!canSend) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    setCharging(true);
    if (!reducedMotion) {
      animate(charge, 1, { duration: 0.34, ease: [0.23, 1, 0.32, 1] });
    }
  };

  const onPointerUp = () => {
    if (!charging) return;
    setCharging(false);
    void submit();
  };

  const onPointerCancel = () => {
    if (!charging) return;
    setCharging(false);
    if (!reducedMotion) {
      animate(charge, 0, { duration: 0.16 });
    } else {
      charge.set(0);
    }
  };

  const appendFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const images = Array.from(files).filter((file) => file.type.startsWith('image/'));
    const available = Math.max(0, 6 - attachments.length);
    setSubmitError(images.length !== files.length
      ? 'Only images can be attached.'
      : images.length > available ? 'Up to 6 images per prompt.' : null);
    const incoming = images.slice(0, available).map((file) => {
      const id = `upload-${++fileCounterRef.current}`;
      const previewUrl = URL.createObjectURL(file);
      objectUrlsRef.current.set(id, previewUrl);
      return { id, label: file.name, resolution: 'RAW', previewUrl };
    });
    if (incoming.length) setAttachments((prev) => [...prev, ...incoming]);
  };

  const removeAttachment = (id: string) => {
    const objectUrl = objectUrlsRef.current.get(id);
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrlsRef.current.delete(id);
    }
    setAttachments((previous) => previous.filter((attachment) => attachment.id !== id));
    setSubmitError(null);
  };

  return (
    <div
      className={`w-full ${className}`}
      onDragOver={(e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        if (!isDisabled && !isLoading && e.dataTransfer.types.includes('Files')) setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (isDisabled || isLoading) return;
        appendFiles(e.dataTransfer.files);
      }}
    >
      {/* Two surfaces only: an outer frame, an inner field. */}
      <div
        data-state={forcedState}
        className={`prompt-shell frame relative rounded-[var(--r-xl)] p-1.5 transition-opacity duration-[var(--dur-base)] ease-[var(--ease-out)] ${
          isDisabled ? 'pointer-events-none opacity-[var(--opacity-disabled)]' : ''
        }`}
      >
        <div
          ref={chamberRim.ref}
          {...chamberRim.rimProps}
          data-forced-state={forceHover ? 'hover' : forceActive ? 'active' : undefined}
          className="machined-sheen relative overflow-hidden rounded-[var(--r-lg)]"
          style={{
            background: forceHover ? 'var(--bg-surface)' : 'var(--bg-panel)',
            boxShadow: active
              ? 'inset 0 0 0 1.5px var(--focus-ring), 0 0 0 3px var(--accent-tint)'
              : 'var(--rim-full)',
            outline: active ? '1.5px solid var(--focus-ring)' : undefined,
            outlineOffset: active ? '2px' : undefined,
            transition: 'background-color var(--dur-base) var(--ease-out), box-shadow var(--dur-base) var(--ease-out), outline-color var(--dur-fast) var(--ease-out)',
          }}
        >
          {dragOver && (
            <div className="lattice-wash pointer-events-none absolute inset-3 z-20 flex items-center justify-center rounded-[var(--r-lg)] border border-[var(--accent)]/70 bg-[var(--bg-shell)]/86">
              <span className="text-[length:var(--t-body)] text-[var(--ink-1)]">
                Drop images
              </span>
            </div>
          )}

          {attachments.length > 0 && (
            <div className="scrollbar-hide overflow-x-auto px-5 pt-5 pb-3">
              <div className="group/stack relative flex w-fit items-center gap-3">
                {attachments.length > 1 && (
                  <button
                    type="button"
                    disabled={isDisabled || isLoading}
                    onClick={() => setExpandedStack(!expandedStack)}
                    aria-expanded={expandedStack}
                    aria-label={`${attachments.length} images`}
                    title={expandedStack ? 'Collapse images' : 'Expand images'}
                    className="focus-ring absolute inset-0 rounded-[var(--r-md)]"
                  />
                )}
                <div
                  className="pointer-events-none relative h-[60px] shrink-0"
                  style={{
                    width: fanned ? 56 + (attachments.length - 1) * 68 : 60 + (attachments.length - 1) * 27,
                    transition: reducedMotion ? 'none' : 'width 320ms var(--ease-spring)',
                  }}
                >
                  {attachments.map((item, index) => {
                    const tilt =
                      attachments.length === 1
                        ? 0
                        : [-9, 6, -4, 5, -3][index % 5];
                    const depth = attachments.length - 1 - index;

                    return (
                      <motion.div
                        key={item.id}
                        initial={false}
                        animate={{
                          x: fanned ? index * 68 : index * 27,
                          rotate: fanned ? 0 : tilt,
                          scale: fanned ? 1 : 1 - depth * 0.018,
                        }}
                        transition={
                          reducedMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 420, damping: 30 }
                        }
                        style={{ zIndex: index + 1, originX: 0 }}
                        className="absolute left-0 top-0 h-14 w-14"
                      >
                        <img
                          src={item.previewUrl}
                          alt={item.label}
                          draggable={false}
                          className={`block h-full w-full rounded-[12px] bg-[var(--bg-panel)] object-cover p-0.5 shadow-[0_2px_6px_color-mix(in_srgb,var(--shadow-color)_55%,transparent),var(--rim-top)] transition-transform duration-[var(--dur-base)] ease-[var(--ease-out)] ${!fanned ? 'group-hover/stack:-translate-y-0.5' : ''}`}
                        />

                        {fanned && !isLoading && !isDisabled && (
                          <button
                            type="button"
                            onClick={() => removeAttachment(item.id)}
                            aria-label={`Remove ${item.label}`}
                            className="tactile-press focus-ring pointer-events-auto absolute -right-1.5 -top-1.5 z-10 flex size-8 items-center justify-center rounded-[var(--r-xs)] bg-[var(--bg-raised)] text-[var(--ink-3)] shadow-[0_1px_3px_color-mix(in_srgb,var(--shadow-color)_70%,transparent)] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] hover:text-[var(--ink-1)] pointer-coarse:size-11"
                          >
                            <X size={12} weight="bold" />
                          </button>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
                {attachments.length > 1 && (
                  <span aria-hidden="true" className="pointer-events-none whitespace-nowrap text-[length:var(--t-meta)] text-[var(--ink-3)]">
                    {attachments.length} images
                  </span>
                )}
              </div>
            </div>
          )}

          {/* The prompt itself — the largest type on the screen. */}
          <div className="px-5 pt-3 pb-2">
            <label htmlFor={inputId} className="sr-only">
              Describe your video
            </label>
            <textarea
              ref={textareaRef}
              id={inputId}
              rows={2}
              value={value}
              disabled={isDisabled || isLoading}
              onChange={(e) => setValue(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                  e.preventDefault();
                  void submit();
                }
              }}
              placeholder="Describe your video…"
              className="block w-full resize-none border-0 bg-transparent p-0 text-[length:var(--t-subtitle)] leading-[1.6] tracking-[-0.011em] text-[var(--ink-1)] placeholder:text-[var(--ink-4)] focus:outline-none disabled:cursor-not-allowed"
            />
          </div>

          {/* Tool row: quiet controls left, the one loud element right. */}
          <div className="flex items-center justify-between gap-2 px-3 pb-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  appendFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
                tabIndex={-1}
              />

              <button
                type="button"
                disabled={isDisabled || isLoading || attachments.length >= 6}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Add image"
                title="Add image"
                className="btn-quiet tactile-press !w-8 !px-0 pointer-coarse:!h-11 pointer-coarse:!w-11"
              >
                <ImageSquare size={16} />
              </button>

              <div className="relative">
                <button
                  ref={rigBtnRef}
                  type="button"
                  disabled={isDisabled || isLoading}
                  onClick={() => { setAudioMenuOpen(false); setRigMenuOpen((prev) => !prev); }}
                  onKeyDown={(e) => {
                    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !rigMenuOpen) {
                      e.preventDefault();
                      setAudioMenuOpen(false);
                      setRigMenuOpen(true);
                    }
                  }}
                  aria-haspopup="menu"
                  aria-label={styleRig ? `Style: ${styleRig}` : 'Style'}
                  aria-expanded={rigMenuOpen && !isDisabled && !isLoading}
                  className={`focus-ring tactile-press btn-quiet pointer-coarse:!min-h-11 ${styleRig ? '!bg-[var(--bg-surface)] !text-[var(--ink-2)] shadow-[var(--rim-full)]' : ''}`}
                >
                  <Aperture size={15} weight={styleRig ? 'fill' : 'regular'} />
                  {styleRig && <span className="hidden sm:inline">{styleRig}</span>}
                </button>

                <MenuPopup
                  open={rigMenuOpen && !isDisabled && !isLoading}
                  anchorRef={rigBtnRef}
                  onClose={() => setRigMenuOpen(false)}
                >
                  {STYLE_RIGS.map((rig) => (
                    <MenuItem
                      key={rig}
                      label={rig}
                      selected={styleRig === rig}
                      onClick={() => {
                        setStyleRig(styleRig === rig ? null : rig);
                        setRigMenuOpen(false);
                        rigBtnRef.current?.focus();
                      }}
                    />
                  ))}
                </MenuPopup>
              </div>

              <div className="relative">
                <button
                  ref={audioBtnRef}
                  type="button"
                  disabled={isDisabled || isLoading}
                  onClick={() => { setRigMenuOpen(false); setAudioMenuOpen((prev) => !prev); }}
                  onKeyDown={(e) => {
                    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !audioMenuOpen) {
                      e.preventDefault();
                      setRigMenuOpen(false);
                      setAudioMenuOpen(true);
                    }
                  }}
                  aria-haspopup="menu"
                  aria-label={audioCue ? `Audio: ${audioCue}` : 'Audio'}
                  aria-expanded={audioMenuOpen && !isDisabled && !isLoading}
                  className={`focus-ring tactile-press btn-quiet pointer-coarse:!min-h-11 ${audioCue ? '!bg-[var(--bg-surface)] !text-[var(--ink-2)] shadow-[var(--rim-full)]' : '!w-8 !px-0 pointer-coarse:!h-11 pointer-coarse:!w-11'}`}
                >
                  <Waveform size={15} weight={audioCue ? 'bold' : 'regular'} />
                  {audioCue && (
                    <span className="hidden text-[length:var(--t-meta)] font-normal text-[var(--ink-3)] md:inline">
                      {audioCue}
                    </span>
                  )}
                </button>

                <MenuPopup
                  open={audioMenuOpen && !isDisabled && !isLoading}
                  anchorRef={audioBtnRef}
                  onClose={() => setAudioMenuOpen(false)}
                >
                  <MenuItem
                    label="None"
                    selected={audioCue === null}
                    onClick={() => {
                      setAudioCue(null);
                      setAudioMenuOpen(false);
                      audioBtnRef.current?.focus();
                    }}
                  />
                  {AUDIO_CUES.map((cue) => (
                    <MenuItem
                      key={cue}
                      label={cue}
                      selected={audioCue === cue}
                      onClick={() => {
                        setAudioCue(audioCue === cue ? null : cue);
                        setAudioMenuOpen(false);
                        audioBtnRef.current?.focus();
                      }}
                    />
                  ))}
                </MenuPopup>
              </div>
            </div>

            <div className="flex shrink-0 items-end gap-2.5">
              {!isLoading && !sent && (
                <span
                  className="prompt-shortcut kbd mb-2 hidden sm:inline"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  ⌘↵
                </span>
              )}

              <div className="relative flex h-11 w-11 items-center justify-center">
                {/* Charge ring. */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 44 44"
                  className="pointer-events-none absolute inset-0 h-11 w-11 -rotate-90"
                >
                  <motion.circle
                    cx="22"
                    cy="22"
                    r="20.5"
                    fill="none"
                    stroke="var(--accent-ink)"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    pathLength={1}
                    animate={{
                      opacity: charging || forceActive ? 1 : sent ? 0.55 : 0,
                    }}
                    transition={{ duration: reducedMotion ? 0 : 0.18 }}
                    style={{
                      pathLength: charge,
                    }}
                  />
                </svg>

                <motion.button
                  type="button"
                  disabled={!canSend}
                  onPointerDown={onPointerDown}
                  onPointerUp={onPointerUp}
                  onPointerLeave={onPointerCancel}
                  onPointerCancel={onPointerCancel}
                  onClick={(e) => {
                    if (e.detail === 0) void submit();
                  }}
                  animate={{
                    scale: !reducedMotion && (charging || forceActive) ? 0.972 : 1,
                  }}
                  transition={
                    reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 24 }
                  }
                  aria-label={
                    submitting
                      ? 'Dispatching prompt'
                      : sent
                        ? onSubmit
                          ? 'Prompt dispatched'
                          : 'Prompt validated'
                        : 'Dispatch prompt'
                  }
                  data-forced-state={forceFocus ? 'focus-visible' : undefined}
                  className={`tactile-press focus-ring relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-[11px] transition-colors duration-[var(--dur-fast)] ease-[var(--ease-out)] ${
                    dispatchActive
                      ? 'primary-action'
                      : 'bg-[var(--bg-raised)] text-[var(--ink-4)]'
                  }`}
                >
                  <span className="grid h-[18px] w-[18px] place-items-center [&>*]:col-start-1 [&>*]:row-start-1">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {isLoading || submitting ? (
                        <motion.span
                          key="loading"
                          initial={reducedMotion ? false : { opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                          transition={reducedMotion ? { duration: 0 } : { duration: 0.14 }}
                          className={`inline-flex ${
                            dispatchActive ? 'text-[var(--ink-on-accent)]' : 'text-[var(--ink-4)]'
                          }`}
                        >
                          <PixelRing size={16} spinning={!reducedMotion} durationMs={1100} />
                        </motion.span>
                      ) : sent ? (
                        <motion.span
                          key="sent"
                          initial={reducedMotion ? false : { opacity: 0, scale: 0.68 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.82 }}
                          transition={
                            reducedMotion
                              ? { duration: 0 }
                              : { type: 'spring', stiffness: 540, damping: 23 }
                          }
                          className="inline-flex items-center justify-center"
                        >
                          <svg aria-hidden="true" viewBox="0 0 18 18" className="h-[18px] w-[18px]">
                            <motion.path
                              d="M3.75 9.45L7.35 13.05L14.25 5.45"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.15"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              initial={{ pathLength: reducedMotion ? 1 : 0 }}
                              animate={{ pathLength: 1 }}
                              transition={
                                reducedMotion
                                  ? { duration: 0 }
                                  : { duration: 0.24, ease: [0.23, 1, 0.32, 1], delay: 0.02 }
                              }
                            />
                          </svg>
                        </motion.span>
                      ) : (
                        <motion.span
                          key="idle"
                          initial={reducedMotion ? false : { opacity: 0, y: 4, scale: 0.86 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -5, scale: 0.86 }}
                          transition={
                            reducedMotion
                              ? { duration: 0 }
                              : { type: 'spring', stiffness: 500, damping: 28 }
                          }
                          className="inline-flex items-center justify-center"
                        >
                          <ArrowUp size={18} weight="bold" />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                </motion.button>
              </div>
            </div>
          </div>
          {submitError ? (
            <p
              role="alert"
              className="m-0 px-4 pb-3 text-[length:var(--t-meta)] text-[var(--danger-ink)]"
            >
              {submitError}
            </p>
          ) : null}
          <span role="status" aria-live="polite" className="sr-only">
            {sent
              ? onSubmit
                ? 'Prompt dispatched.'
                : 'Prompt validated. Connect onSubmit to dispatch it.'
              : ''}
          </span>
        </div>
      </div>
    </div>
  );
}
