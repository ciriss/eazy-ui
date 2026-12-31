import type { PrimitiveSpec } from '../../types/studio';

type GroupId =
  | 'search-field'
  | 'text-area'
  | 'date-picker'
  | 'heatmap'
  | 'sparkline'
  | 'suggestion-row'
  | 'citation-chip'
  | 'attachment-tray'
  | 'voice-meter'
  | 'stepper'
  | 'drawer'
  | 'memory-note'
  | 'token-meter'
  | 'empty-state'
  | 'select-list';

export const EXPANSION_SPECS: Record<GroupId, PrimitiveSpec> = {
  'search-field': {
    props: [
      { name: 'label', type: 'string', description: 'Visible field label.' },
      { name: 'value', type: 'string', description: 'Controlled query text.' },
      { name: 'defaultValue', type: 'string', default: "''", description: 'Initial query when uncontrolled.' },
      { name: 'placeholder', type: 'string', default: "'Search'", description: 'Hint shown in the empty field.' },
      { name: 'onChange', type: '(value: string) => void', description: 'Receives each edit.' },
      { name: 'onSubmit', type: '(value: string) => void', description: 'Receives the query when the form submits.' },
      { name: 'disabled', type: 'boolean', description: 'Block editing and clearing.' },
    ],
    notes: 'Escape clears a non-empty query. Enter submits. IME composition does not clear or submit. The clear button returns focus to the field.',
  },
  'text-area': {
    props: [
      { name: 'label', type: 'string', description: 'Visible label above the field.' },
      { name: 'description', type: 'string', description: 'Quiet helper line under the field.' },
      { name: 'error', type: 'string', description: 'Error copy; when present the field is marked invalid.' },
      { name: 'value', type: 'string', description: 'Controlled text.' },
      { name: 'onChange', type: '(value: string) => void', description: 'Receives each edit.' },
      { name: 'onSubmit', type: '() => void', description: 'Enter submits. Shift+Enter inserts a newline.' },
      { name: 'rows', type: 'number', default: '3', description: 'Visible height in text rows.' },
      { name: 'maxLength', type: 'number', description: 'Caps input length and shows a live character count.' },
      { name: 'autoResize', type: 'boolean', default: 'false', description: 'Grows the well with the content instead of a fixed row count.' },
      { name: 'disabled', type: 'boolean', description: 'Block editing.' },
    ],
    notes: 'IME composition is left alone. Enter submits only when onSubmit is provided. A maxLength value shows the current count beside the label.',
  },
  'date-picker': {
    props: [
      { name: 'value', type: 'string | null', description: 'Controlled ISO date, or null when empty.' },
      { name: 'defaultValue', type: 'string | null', default: 'null', description: 'Initial date when uncontrolled.' },
      { name: 'onChange', type: '(value: string | null) => void', description: 'Receives the chosen date or null after clear.' },
      { name: 'min', type: 'string', description: 'Earliest selectable ISO date.' },
      { name: 'max', type: 'string', description: 'Latest selectable ISO date.' },
      { name: 'disabled', type: 'boolean', description: 'Block selection.' },
    ],
    notes: 'Dates are calendar days, not instants. Arrow keys move by day or week. PageUp and PageDown change month.',
  },
  heatmap: {
    props: [
      { name: 'label', type: 'string', description: 'Accessible name for the board.' },
      { name: 'cells', type: 'HeatmapCell[]', description: 'Days in column order, seven rows per week.' },
      { name: 'value', type: 'string', description: 'Controlled selected date.' },
      { name: 'onChange', type: '(date: string) => void', description: 'Receives the selected date.' },
      { name: 'disabled', type: 'boolean', description: 'Block selection.' },
    ],
    notes: 'Intensity uses four steps against the highest value. Empty days stay on the track color. A Less to More legend sits under the board. Arrow keys move by weekday or week on the column grid and move focus with the selection. Cells stay at least 24px; extra weeks scroll inside the board. Reduced motion skips the settle animation.',
  },
  sparkline: {
    props: [
      { name: 'label', type: 'string', description: 'Series name.' },
      { name: 'values', type: 'number[]', description: 'Oldest to newest samples.' },
      { name: 'labels', type: 'string[]', description: 'Optional readout labels in the same order.' },
      { name: 'value', type: 'number', description: 'Controlled selected index.' },
      { name: 'onChange', type: '(index: number) => void', description: 'Receives the selected index.' },
      { name: 'disabled', type: 'boolean', description: 'Block inspection.' },
    ],
    notes: 'Arrow keys move the readout. Pointer hover and drag scrub the nearest sample across the plot. Square marks sit on the line. Empty and read-only series stay at full opacity. A flat series still draws a midline. Reduced motion shows the settled marks immediately.',
  },
  'suggestion-row': {
    props: [
      { name: 'label', type: 'string', description: 'Group label above the chips.' },
      { name: 'items', type: 'SuggestionItem[]', description: 'Follow-up or starter prompts.' },
      { name: 'value', type: 'string | null', description: 'Controlled selected chip id.' },
      { name: 'defaultValue', type: 'string | null', default: 'null', description: 'Initial chip when uncontrolled.' },
      { name: 'onSelect', type: '(id: string) => void', description: 'Receives the chosen chip id.' },
      { name: 'disabled', type: 'boolean', description: 'Block selection.' },
    ],
    notes: 'Arrow keys move between chips. Home and End jump to the ends of the row. The chosen chip stays pressed. An empty list states that there are no suggestions.',
  },
  'citation-chip': {
    props: [
      { name: 'index', type: 'number', description: 'Citation number shown in the square mark.' },
      { name: 'title', type: 'string', description: 'Source title.' },
      { name: 'source', type: 'string', description: 'Short source name.' },
      { name: 'snippet', type: 'string', description: 'Quoted passage revealed on expand.' },
      { name: 'href', type: 'string', description: 'Optional source URL shown as a link after expand.' },
      { name: 'disabled', type: 'boolean', description: 'Block expansion.' },
    ],
    notes: 'The chip toggles the snippet. The expanded chip uses a tinted surface and a short accent mark. When href is set, the passage includes a link to the source. Width follows the container.',
  },
  'attachment-tray': {
    props: [
      { name: 'label', type: 'string', description: 'Tray heading.' },
      { name: 'items', type: 'AttachmentItem[]', description: 'Attached files with optional detail and kind.' },
      { name: 'onRemove', type: '(id: string) => void', description: 'Called when a file is removed.' },
      { name: 'onAdd', type: '() => void', description: 'Shows an add control when provided.' },
      { name: 'onRetry', type: '(id: string) => void', description: 'Retries a failed upload when provided.' },
      { name: 'disabled', type: 'boolean', description: 'Block removal.' },
    ],
    notes: 'An empty tray keeps the lattice and states that no files are attached. Image items can show a preview. Uploading items show a progress track. Failed items can retry. Remove returns no replacement file.',
  },
  'voice-meter': {
    props: [
      { name: 'label', type: 'string', description: 'Meter name.' },
      { name: 'level', type: 'number', default: '0', description: 'Amplitude from 0 to 1.' },
      { name: 'state', type: "'idle' | 'listening' | 'thinking' | 'error'", default: "'idle'", description: 'Capture state that changes the grain field.' },
      { name: 'error', type: 'string', description: 'Failure copy shown under the field.' },
      { name: 'onToggle', type: '() => void', description: 'Shows Start or Stop when provided.' },
      { name: 'disabled', type: 'boolean', description: 'Dim the meter.' },
    ],
    notes: 'The component never opens a microphone. Listening raises columns from the supplied level. Thinking shows the pixel loader. Error keeps the field still and shows the failure copy. Start and Stop appear only with onToggle.',
  },
  stepper: {
    props: [
      { name: 'label', type: 'string', description: 'Accessible name for the step list.' },
      { name: 'steps', type: 'StepperStep[]', description: 'Ordered steps with optional descriptions.' },
      { name: 'value', type: 'string', description: 'Controlled current step id.' },
      { name: 'defaultValue', type: 'string', description: 'Initial step when uncontrolled.' },
      { name: 'onChange', type: '(id: string) => void', description: 'Receives the chosen step id.' },
      { name: 'orientation', type: "'horizontal' | 'vertical'", default: "'vertical'", description: 'Stack steps in a column or a row.' },
      { name: 'disabled', type: 'boolean', description: 'Block step changes.' },
    ],
    notes: 'Completed steps show a check. The current step uses a tinted surface and a short accent mark. A step with status error keeps a warning mark. Uncontrolled clicks update the current step from defaultValue. Loading replaces the current mark with a pixel ring.',
  },
  drawer: {
    props: [
      { name: 'title', type: 'string', description: 'Sheet heading.' },
      { name: 'trigger', type: 'string', description: 'Label of the opening button.' },
      { name: 'children', type: 'ReactNode', description: 'Sheet content.' },
      { name: 'description', type: 'string', description: 'Supporting line under the title.' },
      { name: 'footer', type: 'ReactNode', description: 'Actions pinned under the scrollable body.' },
      { name: 'direction', type: "'left' | 'right' | 'bottom'", default: "'right'", description: 'Edge the sheet enters from.' },
      { name: 'open', type: 'boolean', description: 'Controlled open state.' },
      { name: 'onOpenChange', type: '(next: boolean) => void', description: 'Receives open and close requests.' },
      { name: 'disabled', type: 'boolean', description: 'Block opening.' },
    ],
    notes: 'The browser owns modal focus. The scrim matches Dialog. The body scrolls inside the sheet. Escape, the close button and a backdrop click dismiss the sheet and return focus to the trigger. Loading keeps the trigger label and shows a pixel ring.',
  },
  'memory-note': {
    props: [
      { name: 'title', type: 'string', description: 'Memory heading.' },
      { name: 'body', type: 'string', description: 'Retrieved text.' },
      { name: 'source', type: 'string', description: 'Where the memory came from.' },
      { name: 'pinned', type: 'boolean', default: 'false', description: 'Whether the note is pinned.' },
      { name: 'onPin', type: '() => void', description: 'Toggles pin when provided.' },
      { name: 'onDismiss', type: '() => void', description: 'Removes the note when provided.' },
      { name: 'disabled', type: 'boolean', description: 'Block pin and dismiss.' },
    ],
    notes: 'Pin and dismiss appear only when their callbacks are provided. Long passages clamp until Show more. The article itself is not a tab stop. The surface keeps the coordinate lattice.',
  },
  'token-meter': {
    props: [
      { name: 'label', type: 'string', description: 'Budget name.' },
      { name: 'used', type: 'number', description: 'Tokens already consumed.' },
      { name: 'limit', type: 'number', description: 'Token budget.' },
      { name: 'disabled', type: 'boolean', description: 'Dim the meter.' },
    ],
    notes: 'Forty cells fill from the used share. The readout stays numeric so the field is not the only source of the value. From 80 percent the meter warns. At or over the limit it switches to the danger tone and states the condition.',
  },
  'empty-state': {
    props: [
      { name: 'title', type: 'string', description: 'Primary empty or recovery heading.' },
      { name: 'description', type: 'string', description: 'Optional supporting line.' },
      { name: 'icon', type: 'ReactNode', description: 'Optional mark above the title.' },
      { name: 'action', type: 'ReactNode', description: 'Optional recovery control.' },
      { name: 'tone', type: "'neutral' | 'warning' | 'danger'", default: "'neutral'", description: 'Neutral uses status. Warning and danger use alert.' },
    ],
    notes: 'The lattice stays behind the copy. Loading replaces the icon with a pixel ring and hides the action until the wait ends.',
  },
  'select-list': {
    props: [
      { name: 'label', type: 'string', description: 'Accessible name for the list.' },
      { name: 'items', type: 'SelectListItem[]', description: 'Rows with title and optional description, meta and slots.' },
      { name: 'value', type: 'string | null', description: 'Selected item id.' },
      { name: 'onChange', type: '(id: string) => void', description: 'Receives the selected id.' },
      { name: 'empty', type: 'ReactNode', description: 'Shown when the list has no items.' },
    ],
    notes: 'Arrow keys move selection. Disabled rows are skipped. An empty list renders the empty node instead of a blank well.',
  },
};
