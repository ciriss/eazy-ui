import { useEffect, useLayoutEffect, useRef } from 'react';
import { particleBrush, type ParticleShape } from '../utils/glyphs';
import type { InteractiveState } from '../types/studio';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

interface CanvasFrame {
  time: number;
  dt: number;
  still: boolean;
  pointer: { x: number; y: number } | null;
  focus: { x: number; y: number; strength: number };
}

interface SceneRenderer {
  (frame: CanvasFrame): boolean;
  /** A full-frame renderer can hold its last frame while a new one is in flight. */
  opaque?: boolean;
  dispose?: () => void;
}

export type CanvasScene = (surface: {
  ctx: CanvasRenderingContext2D;
  scale: number;
  color: (variable: string) => string;
  width: number;
  height: number;
  brush: (diameter: number, palette?: readonly string[], shape?: ParticleShape) => ReturnType<typeof particleBrush>;
}) => SceneRenderer;

interface SceneCanvasProps {
  scene: CanvasScene;
  'data-state': InteractiveState;
  label: string;
  paused?: boolean;
  maxWidth?: number;
  /** A paused scene can still receive a new reading. */
  reading?: string;
  className?: string;
}

/** A sleeping scene wakes on pointer movement, sizing, font or palette changes. */
export function useSceneCanvas(scene: CanvasScene, paused?: boolean, maxWidth = 3072,
  { reading, interactive = true }: { reading?: string; interactive?: boolean } = {}) {
  const ref = useRef<HTMLCanvasElement>(null);
  // A new word or image changes the scene, not the canvas's visibility.
  const visible = useRef(false);
  const invalidate = useRef<() => void>(() => {});
  const reduced = useStudioReducedMotion();
  const still = Boolean(reduced || paused);

  useLayoutEffect(() => { if (still) invalidate.current(); }, [still, reading]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let draw: ReturnType<CanvasScene> | undefined;
    let pointer: CanvasFrame['pointer'] = null;
    const focus = { x: 0, y: 0, strength: 0 };
    // The preview itself is inert so the card keeps its single navigation target.
    const card = canvas.closest<HTMLElement>('[data-library-card]');
    const surface = card ?? canvas;
    let disposed = false;
    let raf = 0;
    let release = 0;
    let last = 0;
    let time = 0;
    let scale = 1;

    function wake() {
      if (visible.current && !document.hidden && !raf && !disposed) raf = requestAnimationFrame(paint);
    }

    function paint(now: number) {
      raf = 0;
      if (!draw || !visible.current || document.hidden) return;
      const dt = !still && last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      time += dt;
      const follow = 1 - Math.exp(-dt * (pointer ? 17 : 7));
      if (pointer) {
        const amount = focus.strength < 0.01 ? 1 : follow;
        focus.x += (pointer.x - focus.x) * amount;
        focus.y += (pointer.y - focus.y) * amount;
      }
      focus.strength += ((pointer ? 1 : 0) - focus.strength) * follow;
      // Clear in backing pixels, then draw the scene in CSS pixels.
      if (!draw.opaque) ctx!.clearRect(0, 0, canvas!.width, canvas!.height);
      ctx!.save();
      ctx!.scale(scale, scale);
      const again = draw({ dt, time, still, pointer, focus });
      ctx!.restore();
      if (again && !still) wake();
    }

    function layout() {
      if (disposed || !visible.current || !canvas || !ctx) return;
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      const previousScale = scale;
      scale = Math.min(card && !still ? 2.5 : 4, maxWidth / width, window.devicePixelRatio || 1);
      // Setting canvas dimensions clears it, even when the size is unchanged.
      if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
      } else if (draw && previousScale === scale) return;
      // A capped surface can keep the same pixel dimensions while its CSS size changes.
      const styles = getComputedStyle(canvas);
      draw?.dispose?.();
      draw = scene({
        ctx, width, height, scale,
        color: variable => styles.getPropertyValue(variable).trim() || styles.color,
        brush: (diameter, palette, shape) => particleBrush(ctx, diameter, scale, palette, shape),
      });
      wake();
    }

    function move(event: PointerEvent) {
      if (!event.isPrimary || (card && event.pointerType !== 'mouse')) return;
      clearTimeout(release);
      const rect = canvas!.getBoundingClientRect();
      if (card && (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom)) {
        if (pointer) resetPointer();
        return;
      }
      pointer = {
        x: (event.clientX - rect.left) * canvas!.clientWidth / rect.width,
        y: (event.clientY - rect.top) * canvas!.clientHeight / rect.height,
      };
      wake();
    }

    function resetPointer() {
      pointer = null;
      wake();
    }
    function leave(event: PointerEvent) {
      // A quick tap can begin and end between two animation frames.
      if (event.pointerType === 'touch' && event.type === 'pointerleave') {
        release = window.setTimeout(resetPointer, 110);
      } else {
        resetPointer();
      }
    }

    invalidate.current = wake;
    const viewport = new IntersectionObserver(([entry]) => {
      if (visible.current === entry.isIntersecting) return;
      visible.current = entry.isIntersecting;
      last = 0;
      if (visible.current) {
        layout();
        wake();
      } else {
        pointer = null;
        focus.strength = 0;
      }
    });
    const resize = new ResizeObserver(layout);
    function refresh() {
      draw?.dispose?.();
      draw = undefined;
      layout();
    }
    const theme = new MutationObserver(refresh);
    viewport.observe(canvas);
    resize.observe(canvas);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('resize', layout);
    document.addEventListener('visibilitychange', wake);
    layout();
    if (document.fonts?.status === 'loading') document.fonts.ready.then(refresh);
    if (!still && interactive) {
      surface.addEventListener('pointerdown', move);
      surface.addEventListener('pointermove', move);
      surface.addEventListener('pointerleave', leave);
      surface.addEventListener('pointercancel', leave);
    }
    return () => {
      disposed = true;
      draw?.dispose?.();
      cancelAnimationFrame(raf);
      clearTimeout(release);
      viewport.disconnect();
      resize.disconnect();
      theme.disconnect();
      window.removeEventListener('resize', layout);
      document.removeEventListener('visibilitychange', wake);
      surface.removeEventListener('pointerdown', move);
      surface.removeEventListener('pointermove', move);
      surface.removeEventListener('pointerleave', leave);
      surface.removeEventListener('pointercancel', leave);
    };
  }, [scene, still, maxWidth, interactive]);

  return ref;
}

export function SceneCanvas({ scene, label, paused, maxWidth, reading, 'data-state': forced,
  className = 'scene-media' }: SceneCanvasProps) {
  const ref = useSceneCanvas(scene, paused, maxWidth, { reading });
  const disabled = forced === 'disabled';
  const loading = forced === 'loading';
  return (
    <canvas ref={ref} role="img" aria-label={label}
      aria-busy={loading || undefined} aria-disabled={disabled || undefined}
      data-state={forced} data-forced-state={forced === 'default' ? undefined : forced}
      className={`glyph-art focus-ring block w-full rounded-[var(--r-md)] ${className}`} />
  );
}
