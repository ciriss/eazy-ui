import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type PointerEventHandler,
  type Ref,
  type RefCallback,
  type RefObject,
} from 'react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

export interface MachinedRimOptions {
  /** Disables pointer tracking and clears inline CSS rim/pull variables. */
  disabled?: boolean;
  /**
   * Maximum asymptotic press-and-drag micro-pull offset in pixels
   * (`Math.tanh(delta / 36) * pullPx`). Defaults to `0` (disabled).
   */
  pullPx?: number;
}

export interface MachinedRimHandlers<T extends HTMLElement = HTMLElement> {
  onPointerEnter: PointerEventHandler<T>;
  onPointerMove: PointerEventHandler<T>;
  onPointerDown: PointerEventHandler<T>;
  onPointerUp: PointerEventHandler<T>;
  onPointerLeave: PointerEventHandler<T>;
  onPointerCancel: PointerEventHandler<T>;
}

export interface MachinedRimResult<T extends HTMLElement = HTMLElement> {
  /** Target element ref when the component owns its ref directly. */
  ref: RefObject<T | null>;
  /**
   * Composes the internal rim ref with an optional forwarded ref
   * (`ref={attachRef(forwardedRef)}`), keeping callback identity stable.
   */
  attachRef: (externalRef?: Ref<T>) => RefCallback<T>;
  /** Zero-rerender pointer handlers writing `--px`, `--py`, `--rim-opacity`, `--pull-x`, `--pull-y`. */
  rimProps: MachinedRimHandlers<T>;
  /**
   * Chains `rimProps` with external HTML pointer props (e.g. `{...getRimProps(rest)}`)
   * so caller `onPointerDown` / `onPointerMove` / `onPointerLeave` callbacks still run.
   */
  getRimProps: <P extends Partial<MachinedRimHandlers<T>>>(
    externalProps?: P,
  ) => P & MachinedRimHandlers<T>;
}

export interface MagneticDetentResult {
  value: number;
  activeTarget: number | null;
}

export interface PointerPositionEvent {
  clientX: number;
  clientY: number;
  movementX?: number;
  movementY?: number;
}

export interface PointerMovedGuard {
  (event: PointerPositionEvent): boolean;
  shouldAcceptPointerMove: (event: PointerPositionEvent) => boolean;
  reset: () => void;
}

/**
 * Merges multiple React 19 refs (object refs or callback refs, including
 * React 19 cleanup-returning callback refs) into a single callback ref.
 */
export function mergeRefs<T>(...refs: Array<Ref<T> | undefined>): RefCallback<T> {
  return (instance: T | null) => {
    if (instance === null) {
      for (const ref of refs) {
        if (!ref) continue;
        if (typeof ref === 'function') {
          ref(null);
        } else {
          ref.current = null;
        }
      }
      return;
    }

    const cleanups: Array<() => void> = [];
    for (const ref of refs) {
      if (!ref) continue;
      if (typeof ref === 'function') {
        const cleanup = ref(instance);
        if (typeof cleanup === 'function') {
          cleanups.push(cleanup);
        } else {
          cleanups.push(() => {
            ref(null);
          });
        }
      } else {
        ref.current = instance;
        cleanups.push(() => {
          ref.current = null;
        });
      }
    }

    return () => {
      for (const cleanup of cleanups) {
        cleanup();
      }
    };
  };
}

function clearMachinedRimStyles(el: HTMLElement | null, clearCoords: boolean): void {
  if (!el) return;
  el.style.removeProperty('--rim-opacity');
  el.style.removeProperty('--pull-x');
  el.style.removeProperty('--pull-y');
  if (clearCoords) {
    el.style.removeProperty('--px');
    el.style.removeProperty('--py');
  }
}

/**
 * Steers a 1px inset metallic bevel specular (`.machined-sheen`) and optional
 * damped micro-pull (`.machined-pull`) via direct DOM CSS custom property writes
 * (`--px`, `--py`, `--rim-opacity`, `--pull-x`, `--pull-y`) with zero React re-renders
 * and zero idle rAF burn. Completely disabled under `opts?.disabled` or reduced motion.
 */
export function useMachinedRim<T extends HTMLElement = HTMLElement>(
  opts?: MachinedRimOptions,
): MachinedRimResult<T> {
  const reducedMotion = useStudioReducedMotion();
  const disabled = Boolean(opts?.disabled);
  const pullPx = opts?.pullPx ?? 0;
  const inactive = disabled || reducedMotion;

  const ref = useRef<T | null>(null);
  const stateRef = useRef<{
    inactive: boolean;
    pullPx: number;
    pressOrigin: { x: number; y: number } | null;
    rect: DOMRect | null;
    rectTs: number;
  }>({
    inactive,
    pullPx,
    pressOrigin: null,
    rect: null,
    rectTs: 0,
  });

  stateRef.current.inactive = inactive;
  stateRef.current.pullPx = pullPx;

  useEffect(() => {
    if (inactive) {
      stateRef.current.pressOrigin = null;
      stateRef.current.rect = null;
      clearMachinedRimStyles(ref.current, true);
    }
  }, [inactive]);

  useEffect(() => {
    return () => {
      clearMachinedRimStyles(ref.current, true);
    };
  }, []);

  const mergedCacheRef = useRef<{
    ext: Ref<T> | undefined;
    cb: RefCallback<T>;
  } | null>(null);

  const attachRef = useCallback((externalRef?: Ref<T>): RefCallback<T> => {
    if (mergedCacheRef.current && mergedCacheRef.current.ext === externalRef) {
      return mergedCacheRef.current.cb;
    }
    const cb = mergeRefs<T>(ref, externalRef);
    mergedCacheRef.current = { ext: externalRef, cb };
    return cb;
  }, []);

  const rimProps = useMemo<MachinedRimHandlers<T>>(() => {
    const syncPointerCoords = (
      el: T,
      clientX: number,
      clientY: number,
      forceRectRefresh: boolean,
    ): DOMRect => {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      let rect = stateRef.current.rect;
      if (!rect || forceRectRefresh || now - stateRef.current.rectTs > 180) {
        rect = el.getBoundingClientRect();
        stateRef.current.rect = rect;
        stateRef.current.rectTs = now;
      }
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      el.style.setProperty('--px', `${px.toFixed(1)}px`);
      el.style.setProperty('--py', `${py.toFixed(1)}px`);
      el.style.setProperty('--rim-opacity', '1');
      return rect;
    };

    return {
      onPointerEnter: (event: ReactPointerEvent<T>) => {
        if (stateRef.current.inactive) return;
        const el = event.currentTarget;
        if (!ref.current) ref.current = el;
        syncPointerCoords(el, event.clientX, event.clientY, true);
      },
      onPointerMove: (event: ReactPointerEvent<T>) => {
        if (stateRef.current.inactive) return;
        const el = event.currentTarget;
        if (!ref.current) ref.current = el;
        syncPointerCoords(el, event.clientX, event.clientY, false);

        const origin = stateRef.current.pressOrigin;
        const maxPull = stateRef.current.pullPx;
        if (origin && maxPull > 0) {
          const dx = event.clientX - origin.x;
          const dy = event.clientY - origin.y;
          const pullX = Math.tanh(dx / 36) * maxPull;
          const pullY = Math.tanh(dy / 36) * maxPull;
          el.style.setProperty('--pull-x', `${pullX.toFixed(2)}px`);
          el.style.setProperty('--pull-y', `${pullY.toFixed(2)}px`);
        }
      },
      onPointerDown: (event: ReactPointerEvent<T>) => {
        if (stateRef.current.inactive) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        const el = event.currentTarget;
        if (!ref.current) ref.current = el;
        syncPointerCoords(el, event.clientX, event.clientY, true);

        if (stateRef.current.pullPx > 0) {
          stateRef.current.pressOrigin = { x: event.clientX, y: event.clientY };
          el.style.setProperty('--pull-x', '0px');
          el.style.setProperty('--pull-y', '0px');
        }
      },
      onPointerUp: (event: ReactPointerEvent<T>) => {
        stateRef.current.pressOrigin = null;
        const el = event.currentTarget;
        el.style.removeProperty('--pull-x');
        el.style.removeProperty('--pull-y');

        if (stateRef.current.inactive) {
          clearMachinedRimStyles(el, false);
          return;
        }

        const rect = stateRef.current.rect ?? el.getBoundingClientRect();
        const inside =
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom;
        if (event.pointerType !== 'mouse' || !inside) {
          el.style.removeProperty('--rim-opacity');
        }
      },
      onPointerLeave: (event: ReactPointerEvent<T>) => {
        stateRef.current.pressOrigin = null;
        stateRef.current.rect = null;
        clearMachinedRimStyles(event.currentTarget, false);
      },
      onPointerCancel: (event: ReactPointerEvent<T>) => {
        stateRef.current.pressOrigin = null;
        stateRef.current.rect = null;
        clearMachinedRimStyles(event.currentTarget, false);
      },
    };
  }, []);

  const getRimProps = useCallback(
    <P extends Partial<MachinedRimHandlers<T>>>(
      externalProps?: P,
    ): P & MachinedRimHandlers<T> => {
      if (!externalProps) {
        return rimProps as P & MachinedRimHandlers<T>;
      }
      return {
        ...externalProps,
        onPointerEnter: (event) => {
          rimProps.onPointerEnter(event);
          externalProps.onPointerEnter?.(event);
        },
        onPointerMove: (event) => {
          rimProps.onPointerMove(event);
          externalProps.onPointerMove?.(event);
        },
        onPointerDown: (event) => {
          rimProps.onPointerDown(event);
          externalProps.onPointerDown?.(event);
        },
        onPointerUp: (event) => {
          rimProps.onPointerUp(event);
          externalProps.onPointerUp?.(event);
        },
        onPointerLeave: (event) => {
          rimProps.onPointerLeave(event);
          externalProps.onPointerLeave?.(event);
        },
        onPointerCancel: (event) => {
          rimProps.onPointerCancel(event);
          externalProps.onPointerCancel?.(event);
        },
      };
    },
    [rimProps],
  );

  return {
    ref,
    attachRef,
    rimProps,
    getRimProps,
  };
}

/**
 * Computes exact pixel `transform-origin` coordinates from the trigger element's
 * geometric center relative to a positioned floating surface's `(left, top)` origin.
 */
export function computeAnchorTransformOrigin(
  anchorRect: DOMRectReadOnly,
  surfaceLeft: number,
  surfaceTop: number,
): string {
  const originX = Math.round(anchorRect.left + anchorRect.width / 2 - surfaceLeft);
  const originY = Math.round(anchorRect.top + anchorRect.height / 2 - surfaceTop);
  return `${originX}px ${originY}px`;
}

/**
 * Applies smooth C1-continuous cubic Hermite magnetic attraction toward the nearest
 * target within `tolerance` (`blend = t^2 * (3 - 2t)`), avoiding cliff-edge jumps.
 */
export function computeMagneticDetent(
  raw: number,
  targets: readonly number[],
  tolerance: number,
): MagneticDetentResult {
  if (!Number.isFinite(raw) || !Number.isFinite(tolerance) || tolerance <= 0 || targets.length === 0) {
    return { value: raw, activeTarget: null };
  }

  let closestTarget: number | null = null;
  let minDist = Infinity;

  for (let i = 0; i < targets.length; i += 1) {
    const candidate = targets[i];
    if (!Number.isFinite(candidate)) continue;
    const dist = Math.abs(raw - candidate);
    if (dist < minDist) {
      minDist = dist;
      closestTarget = candidate;
    }
  }

  if (closestTarget === null) {
    return { value: raw, activeTarget: null };
  }

  let effectiveTolerance = tolerance;
  for (let i = 0; i < targets.length; i += 1) {
    const other = targets[i];
    if (!Number.isFinite(other) || other === closestTarget) continue;
    const gap = Math.abs(other - closestTarget);
    if (gap * 0.5 < effectiveTolerance) {
      effectiveTolerance = gap * 0.5;
    }
  }

  if (minDist > effectiveTolerance || effectiveTolerance <= 0) {
    return { value: raw, activeTarget: null };
  }

  const t = minDist / effectiveTolerance;
  const smooth = t * t * (3 - 2 * t);
  const value = closestTarget + (raw - closestTarget) * smooth;

  return {
    value,
    activeTarget: closestTarget,
  };
}

/**
 * Asymptotic hyperbolic-tangent rubber-band offset for boundary over-drag.
 */
export function computeRubberBand(overDelta: number, maxOffsetPx = 2.5): number {
  if (!Number.isFinite(overDelta) || overDelta === 0 || !Number.isFinite(maxOffsetPx) || maxOffsetPx <= 0) {
    return 0;
  }
  return Math.tanh(overDelta / 44) * maxOffsetPx;
}

let lastKnownGlobalPointer: { x: number; y: number } | null = null;
let globalPointerTrackerAttached = false;

function ensureGlobalPointerTracker(): void {
  if (globalPointerTrackerAttached || typeof window === 'undefined') return;
  globalPointerTrackerAttached = true;

  const record = (event: globalThis.PointerEvent | globalThis.MouseEvent) => {
    lastKnownGlobalPointer = { x: event.clientX, y: event.clientY };
  };

  window.addEventListener('pointermove', record, { capture: true, passive: true });
  window.addEventListener('pointerdown', record, { capture: true, passive: true });
}

/**
 * Guards floating-menu `onMouseMove` handlers so a stationary cursor (or scroll-induced
 * synthetic `mousemove` under `ArrowUp`/`ArrowDown` navigation) never hijacks focus
 * until the pointer genuinely moves more than `thresholdPx` pixels.
 *
 * Callable directly (`const shouldAccept = usePointerMovedGuard(2); shouldAccept(e)`)
 * or via destructuring (`const { shouldAcceptPointerMove, reset } = usePointerMovedGuard(2)`).
 */
export function usePointerMovedGuard(thresholdPx = 2): PointerMovedGuard {
  ensureGlobalPointerTracker();

  const thresholdRef = useRef(thresholdPx);
  thresholdRef.current = thresholdPx;

  const lastPosRef = useRef<{ x: number; y: number } | null>(
    lastKnownGlobalPointer ? { ...lastKnownGlobalPointer } : null,
  );

  useEffect(() => {
    ensureGlobalPointerTracker();
    if (lastPosRef.current === null && lastKnownGlobalPointer !== null) {
      lastPosRef.current = { ...lastKnownGlobalPointer };
    }
  }, []);

  return useMemo<PointerMovedGuard>(() => {
    const reset = () => {
      lastPosRef.current = lastKnownGlobalPointer ? { ...lastKnownGlobalPointer } : null;
    };

    const shouldAcceptPointerMove = (event: PointerPositionEvent): boolean => {
      const rawThreshold = thresholdRef.current;
      const threshold = Number.isFinite(rawThreshold) ? Math.max(0, rawThreshold) : 0;
      const prev = lastPosRef.current;

      if (prev === null) {
        lastPosRef.current = { x: event.clientX, y: event.clientY };
        if (typeof event.movementX === 'number' && typeof event.movementY === 'number') {
          return Math.hypot(event.movementX, event.movementY) > threshold;
        }
        return false;
      }

      const dist = Math.hypot(event.clientX - prev.x, event.clientY - prev.y);
      if (dist <= threshold) {
        return false;
      }

      lastPosRef.current = { x: event.clientX, y: event.clientY };
      return true;
    };

    return Object.assign(shouldAcceptPointerMove, {
      shouldAcceptPointerMove,
      reset,
    });
  }, []);
}
