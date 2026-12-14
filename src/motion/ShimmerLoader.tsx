import { PixelLoader } from '../components/PixelLoader';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';

export function ShimmerLoader({ className = '' }: { className?: string }) {
  const sweep = useStudioReducedMotion() ? undefined : 'skeleton-sweep';

  return (
    <div
      data-library-item="shimmer-loader"
      className={`motion-study ${className}`}
    >
      <style href="motion-shimmer-loader" precedence="default">
        {shimmerCss}
      </style>
      <div className="sh-group panel rounded-[var(--r-lg)]" aria-busy="true">
        <div className="flex items-center gap-2 font-medium">
          <PixelLoader decorative pattern="wave" pixelSize={4} gap={2} />
          <span>Thinking…</span>
        </div>
        <div className="sh-lines" aria-hidden="true">
          <span className={sweep} />
          <span className={sweep} />
          <span className={sweep} />
        </div>
      </div>
    </div>
  );
}

const shimmerCss = /* css */ `
.sh-group {
  width: min(440px, 74%);
  padding: clamp(16px, 4cqw, 32px);
  font-size: clamp(var(--t-body), 2.4cqw, var(--t-subtitle));
  letter-spacing: -0.02em;
}
.sh-lines {
  margin-top: 1.3em;
  display: grid;
  gap: 0.76em;
}
.sh-lines span {
  height: 0.72em;
  border-radius: var(--r-xs);
  background: var(--bg-track);
}
.sh-lines span:nth-child(2) { width: 84%; }
.sh-lines span:nth-child(2)::after { animation-delay: -820ms; }
.sh-lines span:last-child::after { animation-delay: -520ms; }
.sh-lines span:last-child { width: 52%; }
`;
