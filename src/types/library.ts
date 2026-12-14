/**
 * Library taxonomy: the studio is no longer a single primitive list. It mirrors
 * the five surfaces a component library for AI products actually needs —
 * components, screens, blocks, illustrations, motion — while every entry keeps
 * the eazy-ui identity (a cool neutral shell, an indigo accent, live
 * presentation, six real interactive states where interaction exists).
 */
export type LibrarySection = 'components' | 'screens' | 'blocks' | 'illustrations' | 'motion';

export type ScreenId = 'agent-run' | 'approval-inbox' | 'usage-dashboard';

export type BlockId = 'kpi-board' | 'mission-timeline' | 'agent-overview';

export type IllustrationId =
  | 'agent-team'
  | 'integration-flow'
  | 'layer-stack'
  | 'inspect-composer'
  | 'voice-capture'
  | 'model-wheel';

export type MotionId =
  | 'grid-background'
  | 'number-ticker'
  | 'text-reveal'
  | 'shimmer-loader'
  | 'tilt-card'
  | 'blur-crossfade';

export type SectionItemId = ScreenId | BlockId | IllustrationId | MotionId;

/** Metadata every non-component library item carries. */
export interface SectionItemMeta<Id extends string = SectionItemId> {
  id: Id;
  name: string;
  /** One factual sentence: what it is and what it does. No marketing. */
  summary: string;
  /** Implementation notes for the spec view: how it is built, what to wire. */
  notes: string;
}

/** A single browse/search result across every section. */
export interface LibraryEntry {
  id: string;
  name: string;
  section: LibrarySection;
  /** Category inside the section (component category, or null for the others). */
  category: string | null;
  summary: string;
  notes: string | null;
  keys: string | null;
}
