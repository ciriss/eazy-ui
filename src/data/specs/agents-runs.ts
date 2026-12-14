import type { PrimitiveSpec } from '../../types/studio';

type GroupId =
  'approval-card'
  |   'tool-call-card'
  |   'agent-plan'
  |   'run-controls'
  |   'decision-card';

export const AGENTS_RUNS_SPECS: Record<GroupId, PrimitiveSpec> = {
  'approval-card': {
    props: [
      {
        name: 'title',
        type: 'string',
        description: 'The action the agent wants to take; also the group label.',
      },
      {
        name: 'description',
        type: 'ReactNode',
        description: 'One line of context below the title; truncates on narrow cards.',
      },
      {
        name: 'risk',
        type: '"low" | "medium" | "high"',
        description: 'Risk of the action itself, shown as a tinted tag; hidden when omitted.',
      },
      {
        name: 'source',
        type: 'string',
        description: 'Mono origin label above the title, for example gmail.send.',
      },
      {
        name: 'details',
        type: 'readonly KeyValueItem[]',
        description: 'Key-value preview rows inside the sunken well.',
      },
      {
        name: 'preview',
        type: 'ReactNode',
        description: 'Custom preview content rendered above the details.',
      },
      {
        name: 'expiresIn',
        type: 'number',
        description: 'Seconds until expiry; drives the pausing countdown and the trace bar.',
      },
      {
        name: 'allowAlways',
        type: 'boolean | string',
        default: 'true',
        description: 'Shows the Always allow checkbox or supplies its label.',
      },
      {
        name: 'status',
        type: '"pending" | "approved" | "denied"',
        description: 'Controlled status; omit it to let the card resolve itself.',
      },
      {
        name: 'onApprove',
        type: '(result: { always: boolean }) => void | Promise<void>',
        description: 'Fires on Approve or command-enter; return a promise to lock the card.',
      },
      {
        name: 'onDeny',
        type: '(result: { reason: "user" | "timeout" }) => void',
        description: 'Fires on Deny, escape, or when the countdown reaches zero.',
      },
      { name: 'options', type: 'Array<{ id: string; title: string; summary?: string; recommended?: boolean }>', description: 'Choices shown in the decision tray.' },
      { name: 'onSelectOption', type: '(id: string) => void', description: 'Reports the selected choice.' },
    ],
    notes:
      'Uncontrolled by default; pass status to control it. The countdown ticks once per second, pauses while the card is hovered or focused, and denies the request on timeout. Approve awaits an optional promise and keeps the card locked with a spinner and aria-busy. After a decision the card glides to a compact resolved row, a polite live region announces the result, and focus moves to the row when it was inside the card.',
  },
  'tool-call-card': {
    props: [
      {
        name: 'name',
        type: 'string',
        description: 'Tool name as the agent calls it, shown in mono.',
      },
      {
        name: 'summary',
        type: 'ReactNode',
        description: 'Short human summary next to the name; truncates.',
      },
      {
        name: 'status',
        type: '"running" | "success" | "error"',
        default: '"running"',
        description: 'Drives the spinner and live timer, the check and duration, or the failure.',
      },
      {
        name: 'args',
        type: 'unknown',
        description: 'Arguments; objects and JSON strings are pretty printed and highlighted.',
      },
      {
        name: 'result',
        type: 'unknown',
        description: 'Tool result; plain strings are shown as text.',
      },
      {
        name: 'error',
        type: 'string',
        description: 'Error message shown in the body when status is error.',
      },
      {
        name: 'duration',
        type: 'number',
        description: 'Final duration in milliseconds; otherwise measured while running.',
      },
      {
        name: 'defaultOpen',
        type: 'boolean',
        description: 'Start expanded when uncontrolled.',
      },
      {
        name: 'onRetry',
        type: '() => void',
        description: 'Shows a retry button next to the error.',
      },
    ],
    notes:
      'The header is a real button with aria-expanded and aria-controls. The body stays mounted behind a 0fr to 1fr grid transition and is inert while closed. The timer runs while a call is in progress. Formatted payloads have separate controls for copying and expanding long values. A failed call opens itself with a retry action; a polite live region announces running, finished and failed.',
  },
  'agent-plan': {
    props: [
      {
        name: 'steps',
        type: 'PlanStep[]',
        description: 'Controlled steps: id, title, detail, tool, status, duration and error.',
      },
      {
        name: 'defaultSteps',
        type: 'PlanStep[]',
        default: '[]',
        description: 'Initial steps when uncontrolled; edits stay inside the component.',
      },
      {
        name: 'status',
        type: '"draft" | "running" | "done"',
        default: '"draft"',
        description: 'Review and edit in draft, executing while running, finished when done.',
      },
      {
        name: 'onChange',
        type: '(steps: PlanStep[]) => void',
        description: 'Fires on every rename, remove, reorder and addition.',
      },
      {
        name: 'onRun',
        type: '(steps: PlanStep[]) => void',
        description: 'Fires on Run plan with the steps in their final order.',
      },
      {
        name: 'onCancel',
        type: '() => void',
        description: 'Shows Cancel in review and Cancel run while executing.',
      },
      {
        name: 'onRetry',
        type: '(stepId: string) => void',
        description: 'Shows Retry from here under a failed step.',
      },
      {
        name: 'selectedStepId',
        type: 'string | null',
        description: 'The step linked to the active trace span.',
      },
      {
        name: 'onSelectStep',
        type: '(stepId: string | null) => void',
        description: 'Selects a read-only step. Press again to clear the selection.',
      },
      {
        name: 'title',
        type: 'string',
        default: '"Plan"',
        description: 'The plan goal; labels the ordered list.',
      },
      {
        name: 'estimate',
        type: 'string',
        description: 'Estimated run time shown during review.',
      },
    ],
    notes:
      'In draft each step row is focusable: Enter renames inline, Delete removes, Alt plus arrow keys reorder and plain arrow keys move between rows. The add field keeps focus so several steps can be entered in a row. Running locks editing, marks the active step with aria-current, measures each step duration when duration is not supplied, and the tray shows the elapsed total. Removals, moves, renames and additions are announced in a polite live region.',
  },
  'run-controls': {
    props: [
      {
        name: 'agent',
        type: 'RunAgent',
        default: '{ id: "agent", name: "Agent" }',
        description: 'Name and identity; the id seeds the pixel mark.',
      },
      {
        name: 'prompt',
        type: 'string',
        description: 'What was asked; without it the run area shows a quiet start.',
      },
      {
        name: 'answer',
        type: 'string',
        description: 'The answer so far, updated as it streams in.',
      },
      {
        name: 'answerActions',
        type: 'ReactNode',
        description: 'Optional controls for the current answer, such as copy and version switching.',
      },
      {
        name: 'status',
        type: '"idle" | "running" | "stopped" | "error" | "done"',
        default: '"idle"',
        description: 'Swaps the composer and the run controls between states.',
      },
      {
        name: 'steers',
        type: 'RunSteer[]',
        description: 'Notes sent during the run, drawn at the character where they landed.',
      },
      {
        name: 'queue',
        type: 'QueuedMessage[]',
        description: 'Messages waiting for the run to finish, above the composer.',
      },
      {
        name: 'context',
        type: 'number',
        description: 'Share of the context window in use from 0 to 1; the ring warns from 0.8.',
      },
      {
        name: 'took',
        type: 'number',
        description: 'Seconds the run took, shown in the finished state.',
      },
      {
        name: 'error',
        type: 'string',
        description: 'Error message shown in the answer well when status is error.',
      },
      {
        name: 'mode',
        type: '"chat" | "act"',
        description: 'Controlled run mode; Chat only answers, Act may change things.',
      },
      {
        name: 'defaultMode',
        type: '"chat" | "act"',
        default: '"act"',
        description: 'Starting mode when uncontrolled.',
      },
      {
        name: 'onModeChange',
        type: '(mode: "chat" | "act") => void',
        description: 'Fires when Chat or Act is chosen.',
      },
      {
        name: 'permission',
        type: '"ask" | "edits" | "full"',
        description: 'Controlled activity permission, used only in Act mode.',
      },
      {
        name: 'defaultPermission',
        type: '"ask" | "edits" | "full"',
        default: '"ask"',
        description: 'Starting permission when uncontrolled.',
      },
      {
        name: 'onPermissionChange',
        type: '(permission: "ask" | "edits" | "full") => void',
        description: 'Fires when a permission is chosen from the menu.',
      },
      {
        name: 'onSend',
        type: '(text: string) => void',
        description: 'Fires on Enter while idle.',
      },
      {
        name: 'onSteer',
        type: '(text: string) => void',
        description: 'Fires on Enter while the agent works.',
      },
      {
        name: 'onQueue',
        type: '(text: string) => void',
        description: 'Fires on Option plus Enter while the agent works.',
      },
      {
        name: 'onUnqueue',
        type: '(id: string) => void',
        description: 'Fires from the remove button on a queued message.',
      },
      {
        name: 'onStop',
        type: '() => void',
        description: 'Fires on the Stop button or Escape.',
      },
      {
        name: 'onResume',
        type: '() => void',
        description: 'Carries on from the same word after a stop.',
      },
      {
        name: 'onRetry',
        type: '() => void',
        description: 'Starts the run again from a stopped, failed or finished state.',
      },
      {
        name: 'onDismiss',
        type: '() => void',
        description: 'Clears a stopped or failed run.',
      },
      {
        name: 'placeholder',
        type: 'string',
        default: '"Message the agent"',
        description: 'Text in the empty composer.',
      },
      {
        name: 'className',
        type: 'string',
        description: 'Extra class on the root element.',
      },
    ],
    notes:
      'The answer streams into a fixed height well with a block caret; steering notes render at the character where they landed and queued messages sit above the composer. While running, Enter steers, Option plus Enter queues, Escape stops the run, and the tray swaps Stop for Resume, Retry and Dismiss. Mode is a radio group that also takes left and right arrows; activity permissions open a menu with arrow navigation, Home and End, and Escape. Status changes are announced politely while the streamed words are not.',
  },
  'decision-card': {
    props: [
      {
        name: 'decisions',
        type: 'Decision[]',
        description: 'Open decisions, oldest first. Remove an answered decision from the array.',
      },
      {
        name: 'onDecide',
        type: '(id: string, answer: DecisionAnswer) => void',
        description: 'Receives an option, the typed text, or approve and decline.',
      },
      {
        name: 'onLater',
        type: '(id: string) => void',
        description: 'Fires when escape or Later folds the card.',
      },
      {
        name: 'defaultFolded',
        type: 'boolean',
        default: 'false',
        description: 'Start folded to the one-line waiting row.',
      },
      {
        name: 'labels',
        type: 'Partial<DecisionLabels>',
        description:
          'Overrides for every visible string: later, show, recommended, approve, decline, own, placeholder and empty.',
      },
      {
        name: 'className',
        type: 'string',
        description: 'Extra class on the root element.',
      },
    ],
    notes:
      'Select an option, press its number or enter an answer. Drafts stay with their question. Escape folds the card. Remove an answered question in onDecide to move to the next one.',
  },
};
