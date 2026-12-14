import type { ReactNode } from 'react';
import type {
  AspectRatioMode,
  InteractiveState,
  PrimitiveId,
  StudioViewMode,
} from '../../types/studio';

export interface StageRendererProps {
  forcedState: InteractiveState;
  /** Preview surfaces (library cards, spec sheets) hide demo-only controls. */
  preview: boolean;
  aspectRatio: AspectRatioMode;
  stagePlaying: boolean;
  onTogglePlay: () => void;
  viewMode: StudioViewMode;
  onViewModeChange: (next: StudioViewMode) => void;
  isExpandedStage: boolean;
  onToggleExpandedStage: () => void;
  onOpenPalette: () => void;
  onSelectPrimitive: (id: PrimitiveId) => void;
}

export type StageRenderer = (props: StageRendererProps) => ReactNode;
export type StageRendererMap<Ids extends string> = Record<Ids, StageRenderer>;
