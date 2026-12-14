import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import type {
  BlockId,
  IllustrationId,
  LibrarySection,
  MotionId,
  ScreenId,
  SectionItemId,
} from '../types/library';
const AgentRun = lazy(async () => ({ default: (await import('../screens/AgentRun')).AgentRun }));
const ApprovalInbox = lazy(async () => ({ default: (await import('../screens/ApprovalInbox')).ApprovalInbox }));
const UsageDashboard = lazy(async () => ({ default: (await import('../screens/UsageDashboard')).UsageDashboard }));
const KpiBoard = lazy(async () => ({ default: (await import('../blocks/KpiBoard')).KpiBoard }));
const MissionTimeline = lazy(async () => ({ default: (await import('../blocks/MissionTimeline')).MissionTimeline }));
const AgentOverview = lazy(async () => ({ default: (await import('../blocks/AgentOverview')).AgentOverview }));
const AgentTeam = lazy(async () => ({ default: (await import('../illustrations/AgentTeam')).AgentTeam }));
const IntegrationFlow = lazy(async () => ({ default: (await import('../illustrations/IntegrationFlow')).IntegrationFlow }));
const LayerStack = lazy(async () => ({ default: (await import('../illustrations/LayerStack')).LayerStack }));
const InspectComposer = lazy(async () => ({ default: (await import('../illustrations/InspectComposer')).InspectComposer }));
const VoiceCapture = lazy(async () => ({ default: (await import('../illustrations/VoiceCapture')).VoiceCapture }));
const ModelWheel = lazy(async () => ({ default: (await import('../illustrations/ModelWheel')).ModelWheel }));
const GridBackground = lazy(async () => ({ default: (await import('../motion/GridBackground')).GridBackground }));
const NumberTicker = lazy(async () => ({ default: (await import('../motion/NumberTicker')).NumberTicker }));
const TextReveal = lazy(async () => ({ default: (await import('../motion/TextReveal')).TextReveal }));
const ShimmerLoader = lazy(async () => ({ default: (await import('../motion/ShimmerLoader')).ShimmerLoader }));
const TiltCard = lazy(async () => ({ default: (await import('../motion/TiltCard')).TiltCard }));
const BlurCrossfade = lazy(async () => ({ default: (await import('../motion/BlurCrossfade')).BlurCrossfade }));

type PlateComponent = ComponentType<{ className?: string }>;

function PlateLoading() {
  return (
    <div role="status" className="flex min-h-32 items-center justify-center text-[length:var(--t-meta)] text-[var(--ink-3)]">
      Loading plate
    </div>
  );
}

function PlateContent({ component: Component }: { component: PlateComponent }) {
  return (
    <Suspense fallback={<PlateLoading />}>
      <Component />
    </Suspense>
  );
}

const SCREEN_COMPONENTS: Record<ScreenId, PlateComponent> = {
  'agent-run': AgentRun,
  'approval-inbox': ApprovalInbox,
  'usage-dashboard': UsageDashboard,
};

const BLOCK_COMPONENTS: Record<BlockId, PlateComponent> = {
  'kpi-board': KpiBoard,
  'mission-timeline': MissionTimeline,
  'agent-overview': AgentOverview,
};

const ILLUSTRATION_COMPONENTS: Record<IllustrationId, PlateComponent> = {
  'agent-team': AgentTeam,
  'integration-flow': IntegrationFlow,
  'layer-stack': LayerStack,
  'inspect-composer': InspectComposer,
  'voice-capture': VoiceCapture,
  'model-wheel': ModelWheel,
};

const MOTION_COMPONENTS: Record<MotionId, PlateComponent> = {
  'grid-background': GridBackground,
  'number-ticker': NumberTicker,
  'text-reveal': TextReveal,
  'shimmer-loader': ShimmerLoader,
  'tilt-card': TiltCard,
  'blur-crossfade': BlurCrossfade,
};

function PageFrame({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div className="page-frame w-full overflow-clip rounded-[var(--r-lg)]" data-plate={id}>
      {children}
    </div>
  );
}

function PlateFrame({ id, children, ratio }: { id: string; children: ReactNode; ratio: string }) {
  return (
    <div className="study-frame panel relative w-full overflow-hidden rounded-[var(--r-lg)]" data-plate={id}
      style={{ aspectRatio: ratio }}>
      {children}
    </div>
  );
}

export interface LibraryStageProps {
  section: Exclude<LibrarySection, 'components'>;
  id: SectionItemId;
  preview?: boolean;
}

/**
 * Stage surface for the non-component sections. Every plate fills the Studio
 * stage and can be scaled down read-only for the library index.
 */
export function LibraryStage({ section, id, preview = false }: LibraryStageProps) {
  if (section === 'screens' || section === 'blocks') {
    const Component = section === 'screens' ? SCREEN_COMPONENTS[id as ScreenId] : BLOCK_COMPONENTS[id as BlockId];
    if (!Component) return null;
    return (
      <div className="relative my-auto w-full max-w-[1180px]">
        <PageFrame id={id}>
          <PlateContent component={Component} />
        </PageFrame>
      </div>
    );
  }
  if (section === 'illustrations') {
    const Component = ILLUSTRATION_COMPONENTS[id as IllustrationId];
    if (!Component) return null;
    return (
      <div className="relative my-auto w-full max-w-[760px]">
        <PlateFrame id={id} ratio="16 / 10">
          <PlateContent component={Component} />
        </PlateFrame>
      </div>
    );
  }
  const Component = MOTION_COMPONENTS[id as MotionId];
  if (!Component) return null;
  if (preview) {
    return (
      <div className="relative my-auto w-full max-w-[760px]">
        <PlateFrame id={id} ratio="16 / 10">
          <PlateContent component={Component} />
        </PlateFrame>
      </div>
    );
  }
  return (
    <div className="relative my-auto w-full max-w-[860px]">
      <PlateFrame id={id} ratio="16 / 9">
        <PlateContent component={Component} />
      </PlateFrame>
    </div>
  );
}
