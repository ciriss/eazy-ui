import type { NewPrimitiveId } from '../../types/studio';
import type { StageRenderer } from './types';
import { AGENTS_RUNS_STAGES } from './agents-runs';
import { AGENT_VIEWS_STAGES } from './agent-views';
import { AI_OUTPUT_STAGES } from './ai-output';
import { DATA_STATUS_STAGES } from './data-status';
import { CREATIVE_STAGES } from './creative';
import { MEDIA_TOOLS_STAGES } from './media-tools';
import { GENERAL_STAGES } from './general';
import { ESSENTIALS_EXTRA_STAGES } from './essentials-extra';
import { EXPANSION_STAGE_MAP } from './expansion';

/**
 * Exhaustive central stage map for the expanded primitives. Each group module
 * owns its own record; spreading them into a `Record<NewPrimitiveId, …>` makes
 * a missing stage a compile error instead of a blank Studio route.
 */
export const NEW_STAGES: Record<NewPrimitiveId, StageRenderer> = {
  ...AGENTS_RUNS_STAGES,
  ...AGENT_VIEWS_STAGES,
  ...AI_OUTPUT_STAGES,
  ...DATA_STATUS_STAGES,
  ...ESSENTIALS_EXTRA_STAGES,
  ...MEDIA_TOOLS_STAGES,
  ...GENERAL_STAGES,
  ...CREATIVE_STAGES,
  ...EXPANSION_STAGE_MAP,
};
