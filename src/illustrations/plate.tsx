import type { SVGProps } from 'react';
import { DIAGRAM_STROKE } from '../artwork/optics';

export function PlateSvg(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      className="relative h-full w-full"
      viewBox="0 0 760 475"
      preserveAspectRatio="xMidYMid meet"
      fill="none"
      strokeLinecap={DIAGRAM_STROKE.strokeLinecap}
      strokeLinejoin={DIAGRAM_STROKE.strokeLinejoin}
      vectorEffect="non-scaling-stroke"
      {...props}
    />
  );
}
