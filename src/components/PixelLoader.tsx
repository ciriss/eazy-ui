import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

export interface PixelLoaderProps {
  grid?: 3 | 4;
  pattern?: 'spiral' | 'wave' | 'scan';
  active?: boolean;
  pixelSize?: number;
  gap?: number;
  accentPeak?: boolean;
  decorative?: boolean;
  className?: string;
  label?: string;
}

const SPIRAL_3X3 = [0, 1, 2, 5, 8, 7, 6, 3, 4];
const SPIRAL_4X4 = [0, 1, 2, 3, 7, 11, 15, 14, 13, 12, 8, 4, 5, 6, 10, 9];

export function PixelLoader({
  grid = 3,
  pattern = 'spiral',
  active = true,
  pixelSize = 3,
  gap = 2,
  accentPeak = true,
  decorative = false,
  className = '',
  label = 'Synthesizing',
}: PixelLoaderProps) {
  const reducedMotion = useStudioReducedMotion();
  const totalCells = grid * grid;
  const sequence = grid === 3 ? SPIRAL_3X3 : SPIRAL_4X4;
  const animate = active && !reducedMotion;
  const phases = pattern === 'wave' ? 2 * grid : totalCells;
  const cycleMs = grid === 3 ? 840 : 1120;

  return (
    <span
      role={decorative ? undefined : 'status'}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      className={`inline-grid shrink-0 select-none ${className}`}
      data-pixel-pattern={animate ? pattern : undefined}
      style={{
        gridTemplateColumns: `repeat(${grid}, ${pixelSize}px)`,
        gap,
        color: accentPeak ? 'var(--accent-ink)' : 'var(--ink-1)',
      }}
    >
      {Array.from({ length: totalCells }, (_, index) => {
        const diagonal = Math.floor(index / grid) + index % grid;
        const order = pattern === 'spiral' ? sequence.indexOf(index) : pattern === 'wave' ? diagonal : index;
        const center = index === grid + 1 || (grid === 4 && index === 10);
        const lit = active ? index % (grid + 1) === 0 : center;
        return (
          <span
            key={index}
            aria-hidden="true"
            className="rounded-[18%]"
            style={{
              width: pixelSize,
              height: pixelSize,
              background: animate || (active && center) ? 'currentColor' : lit ? 'var(--ink-2)' : 'var(--ink-4)',
              opacity: lit ? 0.9 : 0.34,
              animationDuration: animate ? `${cycleMs}ms` : undefined,
              animationDelay: animate ? `${(order / phases - 1) * cycleMs}ms` : undefined,
            }}
          />
        );
      })}
    </span>
  );
}
