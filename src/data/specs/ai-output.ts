import type { PrimitiveSpec } from '../../types/studio';

type GroupId =
  'ai-answer'
  |   'thinking-loader'
  |   'prompt-library'
  |   'source-map';

export const AI_OUTPUT_SPECS: Record<GroupId, PrimitiveSpec> = {
  'ai-answer': {
    props: [
      {
        name: 'question',
        type: 'string',
        description: 'The question shown above the streamed answer.',
      },
      {
        name: 'sources',
        type: 'AnswerSource[]',
        description:
          'Each { id, name, title, snippet, meta? }. Position is the 1-based citation key; name is the short chip label.',
      },
      {
        name: 'answer',
        type: 'string',
        description:
          'Blank lines split paragraphs, lines starting with "- " become list rows, **bold** and [1] / [1,3] citations are parsed inline.',
      },
      {
        name: 'followUps',
        type: 'string[]',
        default: '[]',
        description: 'Shows next questions after the answer completes when onFollowUp is provided.',
      },
      {
        name: 'streaming',
        type: 'boolean',
        default: 'false',
        description: 'More text is still arriving: the answer reveals progressively and copy waits.',
      },
      {
        name: 'onCopy',
        type: '(text: string) => void',
        description: 'Called with the plain answer plus a numbered source list after a successful copy.',
      },
      {
        name: 'onRegenerate',
        type: '() => void',
        description: 'Called when the answer is asked for again; the reveal restarts from the first word.',
      },
      {
        name: 'onFollowUp',
        type: '(question: string) => void',
        description: 'Receives the selected question.',
      },
      {
        name: 'onSourceOpen',
        type: '(source: AnswerSource) => void',
        description: 'Called when a citation chip or source card previews its source.',
      },
    ],
    notes:
      'Select a citation to keep its source in view. Arrow keys move through citations. Escape clears the selection. Sources without a citation appear below the excerpt. Copy includes the numbered source list.',
  },
  'thinking-loader': {
    props: [
      {
        name: 'phases',
        type: 'string[]',
        default: 'DEFAULT_THINKING_PHASES',
        description: 'Labels to walk through, one after another. Two to four words each.',
      },
      {
        name: 'intervalMs',
        type: 'number',
        default: '2100',
        description: 'Time per phase while the phase is not controlled.',
      },
      {
        name: 'phase',
        type: 'number',
        description: 'Controlled index into phases; the timer stops and this phase shows.',
      },
      {
        name: 'done',
        type: 'boolean',
        default: 'false',
        description: 'Settles the loader: the spinner becomes a drawn check and the label becomes doneLabel.',
      },
      {
        name: 'doneLabel',
        type: 'string | ((seconds: number) => string)',
        default: '(s) => `Thought for ${s}s`',
        description: 'Label once done; a function receives the seconds since the loader started.',
      },
      {
        name: 'size',
        type: "'sm' | 'md'",
        default: "'md'",
        description: '32px or 40px chip. Plain labels fit in 24px or 28px.',
      },
      {
        name: 'variant',
        type: "'pill' | 'plain'",
        default: "'pill'",
        description: 'A bordered chip with a phase rail, or just the spinner and the label.',
      },
      {
        name: 'onPhaseChange',
        type: '(index: number) => void',
        description: 'Called when the active phase index changes.',
      },
    ],
    notes:
      'The active segment follows the current phase. Click, Enter or Space advances an uncontrolled sequence. Controlled and completed labels are read-only. Reduced motion keeps the pixel mark still.',
  },
  'prompt-library': {
    props: [
      {
        name: 'templates',
        type: 'PromptTemplate[]',
        default: 'DEMO_TEMPLATES',
        description:
          'Each { id, title, category, description?, body, variables? }. The body holds variables written as {name}.',
      },
      {
        name: 'title',
        type: 'string',
        default: "'Prompt library'",
        description: 'Heading of the index panel.',
      },
      {
        name: 'value',
        type: 'string',
        description: 'Controlled id of the selected template.',
      },
      {
        name: 'defaultValue',
        type: 'string',
        description: 'Selected template id on first render when uncontrolled.',
      },
      {
        name: 'onSelect',
        type: '(id: string) => void',
        description: 'Called when another template is chosen, by pointer or arrow keys.',
      },
      {
        name: 'onUse',
        type: '(prompt, template, values) => void',
        description: 'Called with the assembled prompt once every variable is filled.',
      },
      {
        name: 'onCopy',
        type: '(prompt: string) => void',
        description: 'Called after the assembled prompt was copied.',
      },
    ],
    notes:
      'Edit {name} variables directly in the prompt. Repeated names share one value. Copy keeps any unfilled placeholders. With onUse, Enter moves to the next empty field or uses the complete prompt. The token estimate uses four characters per token.',
  },
  'source-map': {
    props: [
      {
        name: 'doc',
        type: 'SourceDoc',
        default: 'DEMO_DOC',
        description:
          'One input { id, source, title, meta, text, fields }. Each field carries label, type, optional value, quote and origin.',
      },
      {
        name: 'docs',
        type: 'SourceDoc[]',
        description: 'Document list; the first item is shown when supplied.',
      },
      {
        name: 'model',
        type: '{ id, name, subtitle? }',
        default: 'DEFAULT_MODEL',
        description: 'The model that read the input; its id seeds the pixel mark.',
      },
      {
        name: 'onSelect',
        type: '(field: SourceField) => void',
        description: 'Called when a field is picked, with the field that was traced.',
      },
    ],
    notes:
      'Connector geometry is measured from live DOM rects on mount, resize and text scroll, then drawn as SVG elbows in the panel overlay, so a line follows wrapped words instead of a hardcoded coordinate. When the panel is narrower than 576px the columns stack, the SVG steps aside and each traced field prints its quote as a mono excerpt. Fields fill in reading order; forced loading loops the extraction, and reduced motion resolves every field at once. A field with no quote and no origin renders as not in input rather than a guess; a value fetched elsewhere names the system it came from. Selection is a button with aria-pressed, ↑/↓/Home/End walk the fields and Escape clears the trace.',
  },
};
