import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import stamp from '../assets/stamp.webp';

export function GridBackground({ className = '' }: { className?: string }) {
  const reducedMotion = useStudioReducedMotion();

  return (
    <div
      data-library-item="grid-background"
      className={`motion-study ${className}`}
      role="img"
      aria-label="A hollow cube over a drafting grid that fades toward the edges."
    >
      <div className="gb-mask">
        <div className="gb-field" data-still={reducedMotion || undefined} />
      </div>
      <div className="gb-lens">
        <img src={stamp} alt="" draggable={false} width={432} height={432} />
      </div>
    </div>
  );
}
