import type { PrimitiveSpec } from '../../types/studio';

type GroupId =
  'agent-tree'
  |   'trace-waterfall'
  |   'context-window'
  |   'message-actions'
  |   'model-picker';

export const AGENT_VIEWS_SPECS: Record<GroupId, PrimitiveSpec> = {
  'agent-tree': {
    props: [
      {
        name: 'root',
        type: 'TreeAgent',
        default: 'DEFAULT_AGENT_TREE',
        description:
          'The whole run: id, name, task, status, model, cost, tokens, duration and children. Rebuild the tree as agents start and finish.',
      },
      {
        name: 'title',
        type: 'string',
        default: "'Agents'",
        description: 'Heading of the tree bar. The bar also totals agents, running agents and branch spend.',
      },
      {
        name: 'collapsed',
        type: 'string[]',
        description: 'Folded branch ids when the host owns the fold state.',
      },
      {
        name: 'defaultCollapsed',
        type: 'string[]',
        default: '[]',
        description: 'Branches folded on first render when the tree owns its fold state.',
      },
      {
        name: 'onCollapsedChange',
        type: '(ids: string[]) => void',
        description: 'Called with the full folded id list after a branch folds or opens.',
      },
      {
        name: 'selectedId',
        type: 'string',
        description: 'Selected agent id when the host owns selection.',
      },
      {
        name: 'onSelect',
        type: '(agent: TreeAgent) => void',
        description: 'Called when a card is clicked or activated with Enter.',
      },
      {
        name: 'formatCost',
        type: '(amount: number) => string',
        default: 'defaultFormatCost',
        description: 'Formats every cost figure, including branch totals.',
      },
      {
        name: 'className',
        type: 'string',
        default: "''",
        description: 'Extra class on the root card.',
      },
    ],
    notes:
      'The tree is one roving-focus stop: ArrowUp and ArrowDown move between agents, ArrowLeft folds a branch, ArrowRight opens it or steps into the first child, Enter selects the agent and Space folds branches. Costs on a card with children are branch totals; pass own spend per agent and let the component sum the children. Sub-agent rows connect through a hairline spine drawn with the line tokens.',
  },
  'trace-waterfall': {
    props: [
      {
        name: 'root',
        type: 'TraceSpan',
        default: 'DEFAULT_TRACE',
        description:
          'The run as a span tree: kind, status, start and end in ms from the run start, model, tokens, cost and children.',
      },
      {
        name: 'title',
        type: 'string',
        default: "'Trace'",
        description: 'Heading of the trace bar; the run name and the totals sit beside it.',
      },
      {
        name: 'now',
        type: 'number',
        description:
          'The run clock in ms from the start, for a live run. Defaults to the last finished span end.',
      },
      {
        name: 'openId',
        type: 'string | null',
        description: 'Span whose breakdown is pinned in the bottom tray when the host owns the pin.',
      },
      {
        name: 'onOpenChange',
        type: '(id: string | null, span?: TraceSpan) => void',
        description: 'Called when a breakdown is pinned or released.',
      },
      { name: 'view', type: "'waterfall' | 'tree'", default: "'waterfall'", description: 'Displays span timings or the call hierarchy.' },
    ],
    notes:
      'Each row is a treeitem; ArrowUp and ArrowDown move focus, ArrowLeft and ArrowRight scrub a playhead across the timeline, Enter or Space pins the focused span breakdown in the tray and Escape clears the pin and the playhead. Bars use the viz series tokens per kind with the accent reserved for the running leading edge and the slowest call. Tokens and costs on agent and subagent spans are summed from their children.',
  },
  'context-window': {
    props: [
      {
        name: 'parts',
        type: 'ContextPart[]',
        default: 'DEFAULT_CONTEXT_PARTS',
        description:
          'Parts of the window in fill order: id, label, tokens or items, locked, compact and a palette name.',
      },
      {
        name: 'limit',
        type: 'number',
        default: '200000',
        description: 'Size of the model context window in tokens.',
      },
      {
        name: 'title',
        type: 'string',
        default: "'Context window'",
        description: 'Heading of the card and the accessible name of the group.',
      },
      {
        name: 'model',
        type: 'string',
        description: 'Small monospace tag in the head, usually the model name.',
      },
      {
        name: 'defaultExpanded',
        type: 'string[]',
        default: '[]',
        description: 'Parts whose item lists start open.',
      },
      {
        name: 'onCompact',
        type: '(partId: string) => void | Promise<void>',
        description:
          'Called when Compact is pressed. The button shimmers until the promise settles, then reports the saved tokens.',
      },
      {
        name: 'onRemoveItem',
        type: '(partId: string, itemId: string) => void',
        description: 'Called when a file item is removed from a part.',
      },
    ],
    notes:
      'Hovering a legend row or its cells dims the other parts and rolls the large number to that part. A part with items takes its token count from the kept items, so removals resweep the field and the totals. Compact shrinks the part marked compact to 42 percent, clears its cells and reports the saved tokens in the footer. The field itself is decorative: every number is repeated in the legend and in one polite sentence for screen readers.',
  },
  'message-actions': {
    props: [
      {
        name: 'text',
        type: 'string',
        description: 'Text to copy or read aloud.',
      },
      {
        name: 'actions',
        type: "MessageActionKey[]",
        default: 'DEFAULT_MESSAGE_ACTIONS',
        description: 'Regenerate and feedback require their callbacks. Read aloud is opt-in and needs a local voice.',
      },
      {
        name: 'versions',
        type: 'number | string[]',
        default: '1',
        description:
          'The list or total count. Two or more versions and onVersionChange enable navigation.',
      },
      {
        name: 'version',
        type: 'number',
        description: 'Controlled version, zero based.',
      },
      {
        name: 'onVersionChange',
        type: '(index: number) => void',
        description: 'Called with the version picked in the switcher.',
      },
      {
        name: 'onCopy',
        type: '(text: string) => void',
        description: 'Called after Copy writes the text.',
      },
      {
        name: 'onRegenerate',
        type: '() => void',
        description: 'Called when Regenerate is pressed. Add a version in the host to feed the switcher.',
      },
      {
        name: 'regenerating',
        type: 'boolean',
        default: 'false',
        description: 'Keeps the arrow spinning and the bar busy while a new version is written.',
      },
      {
        name: 'onFeedback',
        type: "(kind: 'up' | 'down' | null, reason?: string) => void",
        description:
          'Receives an upvote, a downvote with a reason, or null when the user withdraws their vote.',
      },
      {
        name: 'quiet',
        type: 'boolean',
        default: 'true',
        description: 'Fades the bar until the message or the bar is hovered or focused.',
      },
    ],
    notes:
      'Copy shows a check or a retry icon. Select a reason to submit a downvote. Escape closes the reason panel and returns focus to the button.',
  },
  'model-picker': {
    props: [
      {
        name: 'models',
        type: 'PickerModel[]',
        default: 'DEFAULT_PICKER_MODELS',
        description:
          'Models to choose from: name, description, speed, quality and cost from 1 to 5, latency, price and context size.',
      },
      {
        name: 'value',
        type: 'string',
        description: 'Chosen model id when the host owns the choice.',
      },
      {
        name: 'defaultValue',
        type: 'string',
        default: 'models[0]?.id',
        description: 'Chosen model on first render when the picker owns the choice.',
      },
      {
        name: 'onChange',
        type: '(id: string) => void',
        description: 'Called with the picked model id.',
      },
      {
        name: 'thinking',
        type: 'boolean',
        description: 'Extended thinking switch when the host owns it.',
      },
      {
        name: 'defaultThinking',
        type: 'boolean',
        default: 'false',
        description: 'Starting state of the thinking switch when uncontrolled.',
      },
      {
        name: 'onThinkingChange',
        type: '(on: boolean) => void',
        description: 'Called when the thinking switch flips.',
      },
      {
        name: 'effort',
        type: "ThinkingEffort",
        description: 'Thinking effort when the host owns it. The control shows only while thinking is on.',
      },
      {
        name: 'defaultEffort',
        type: "ThinkingEffort",
        default: "'medium'",
        description: 'Starting effort when uncontrolled.',
      },
      {
        name: 'onEffortChange',
        type: '(effort: ThinkingEffort) => void',
        description: 'Called with the new effort.',
      },
      {
        name: 'open',
        type: 'boolean',
        description: 'Controlled open state of the menu.',
      },
      {
        name: 'defaultOpen',
        type: 'boolean',
        default: 'false',
        description: 'Opens the menu on first render when uncontrolled.',
      },
      {
        name: 'onOpenChange',
        type: '(open: boolean) => void',
        description: 'Called when the menu opens or closes.',
      },
      {
        name: 'align',
        type: "'start' | 'end'",
        default: "'start'",
        description: 'Which edge of the trigger the menu lines up with.',
      },
      {
        name: 'side',
        type: "'bottom' | 'top'",
        default: "'bottom'",
        description: 'Opens the menu below or above the trigger for a bottom composer.',
      },
      {
        name: 'className',
        type: 'string',
        default: "''",
        description: 'Extra class on the root.',
      },
    ],
    notes:
      'The trigger has a popup, an expanded state and a controls reference. The model list is a listbox with aria-activedescendant: ArrowUp and ArrowDown move, Enter picks, Escape closes and returns focus to the trigger. Thinking is a switch; effort is a three way radio group with one tab stop and left and right arrows. The tray multiplies first-token time by the effort factor (1.6, 2.5 or 4) while thinking is on, and it reports price per million input tokens.',
  },
};
