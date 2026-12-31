import type { PrimitiveSpec } from '../../types/studio';

type GroupId =
  | 'combobox'
  | 'date-range-picker'
  | 'file-dropzone'
  | 'pin-input'
  | 'breadcrumbs'
  | 'color-picker'
  | 'range-slider'
  | 'dialog'
  | 'image-cropper'
  | 'time-range'
  | 'file-tree'
  | 'multi-select'
  | 'split-pane'
  | 'password-field'
  | 'code-block'
  | 'rating';

export const GENERAL_SPECS: Record<GroupId, PrimitiveSpec> = {
  'combobox': {
    props: [
      { name: 'label', type: 'string', description: 'Visible label for the search field.' },
      { name: 'options', type: 'Option[]', description: 'Choices with unique values, labels and optional icons.' },
      { name: 'value', type: 'string', description: 'Selected option value in controlled mode.' },
      { name: 'defaultValue', type: 'string', description: 'Initial selection when uncontrolled.' },
      { name: 'onChange', type: '(value: string) => void', description: 'Called on a change of selection, never on a search keystroke.' },
      { name: 'placeholder', type: 'string', default: "'Search…'", description: 'Text visible when searching.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Close the list and block input.' },
    ],
    notes: 'Type to filter by label or description. Arrow keys skip disabled options. Enter selects the highlighted result. Escape and blur preserve the previous selection. IME composition does not move the highlight or commit a choice.',
  },
  'date-range-picker': {
    props: [
      { name: 'value', type: 'DateRange | null', description: 'Controlled start and optional end date.' },
      { name: 'defaultValue', type: 'DateRange | null', default: 'null', description: 'Initial range.' },
      { name: 'onChange', type: '(range: DateRange | null) => void', description: 'Called on each selection and with null on clear.' },
      { name: 'min', type: 'string', description: 'First selectable date, inclusive.' },
      { name: 'max', type: 'string', description: 'Last selectable date, inclusive.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Disable dates, navigation and clearing.' },
    ],
    notes: 'Choose two dates in either order. The first selection has no end date. Arrow keys move by day or week. Page Up and Page Down move by month, or by year with Shift. All dates use YYYY-MM-DD.',
  },
  'file-dropzone': {
    props: [
      { name: 'label', type: 'string', description: 'Visible action for the empty drop target.' },
      { name: 'accept', type: 'string', description: 'Comma-separated MIME types, categories or file extensions.' },
      { name: 'maxBytes', type: 'number', description: 'Maximum file size in bytes, inclusive.' },
      { name: 'value', type: 'File | null', description: 'Controlled file or null for an empty target.' },
      { name: 'onChange', type: '(file: File | null) => void', description: 'Receives the selection or null on removal.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Disable browsing, dropping and removal.' },
    ],
    notes: 'Select or drop a single local file. Invalid replacements keep the previous choice. The component never uploads files. Validate the file again wherever it is processed.',
  },
  'pin-input': {
    props: [
      { name: 'label', type: 'string', description: 'Visible label for the code field.' },
      { name: 'length', type: 'number', default: '6', description: 'Number of digits, from 4 to 8.' },
      { name: 'name', type: 'string', description: 'Form field name.' },
      { name: 'value', type: 'string', description: 'Controlled digit string.' },
      { name: 'defaultValue', type: 'string', description: 'Initial code.' },
      { name: 'onChange', type: '(code: string) => void', description: 'Receives sanitized digits.' },
      { name: 'onComplete', type: '(code: string) => void', description: 'Receives the full code after a user change.' },
      { name: 'error', type: 'string', description: 'Field validation message.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Prevent edits and focus.' },
    ],
    notes: 'One text input preserves leading zeros, paste and one-time-code autofill. Full-width digits are normalized. Completion reports the code without submitting a form.',
  },
  'breadcrumbs': {
    props: [
      { name: 'items', type: 'BreadcrumbItem[]', description: 'Path ordered from root to the current item, each with a unique id, label and optional href.' },
      { name: 'onNavigate', type: '(id: string) => void', description: 'Receives the selected parent id. Optional when items provide href values.' },
      { name: 'label', type: 'string', default: "'Breadcrumbs'", description: 'Accessible name of the navigation region.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Disable parent links, the overflow menu and callback navigation.' },
    ],
    notes: 'The last item represents the current location. Paths with more than three entries keep the first and last visible and move the middle entries into a keyboard-accessible menu. Items may include an href for native link navigation.',
  },
  'color-picker': {
    props: [
      { name: 'label', type: 'string', description: 'Accessible name of the color controls.' },
      { name: 'value', type: 'string', description: 'Controlled hex color.' },
      { name: 'defaultValue', type: 'string', description: 'Initial hex color.' },
      { name: 'onChange', type: '(hex: string) => void', description: 'Receives a six-digit hex color including its leading hash.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Disable all color controls.' },
    ],
    notes: 'Use the color plane for saturation and brightness. Shift plus arrows moves ten units. Adjust the hue strip or enter three or six hex digits, then press Enter or leave the field.',
  },
  'range-slider': {
    props: [
      { name: 'label', type: 'string', description: 'Label shared by both bounds.' },
      { name: 'min', type: 'number', default: '0', description: 'Lower limit.' },
      { name: 'max', type: 'number', default: '100', description: 'Upper limit.' },
      { name: 'step', type: 'number', default: '1', description: 'Smallest adjustment from the minimum.' },
      { name: 'value', type: '[number, number]', description: 'Controlled lower and upper bounds.' },
      { name: 'defaultValue', type: '[number, number]', default: '[min, max]', description: 'Initial range.' },
      { name: 'onChange', type: '(range: [number, number]) => void', description: 'Called with the ordered pair.' },
      { name: 'format', type: '(value: number) => string', description: 'Formats the readout and accessible value.' },
      { name: 'distribution', type: 'number[]', description: 'Optional counts for evenly spaced bins.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Lock both handles.' },
    ],
    notes: 'Drag either handle or press the track to move the nearer one. Both handles are keyboard accessible. Home and End respect the opposite bound. The histogram appears only with positive bin counts.',
  },
  'dialog': {
    props: [
      { name: 'title', type: 'string', description: 'Visible heading and accessible name.' },
      { name: 'trigger', type: 'string', description: 'Button label.' },
      { name: 'children', type: 'ReactNode', description: 'Dialog body and actions.' },
      { name: 'description', type: 'string', description: 'Supporting line under the title.' },
      { name: 'footer', type: 'ReactNode', description: 'Actions pinned under the scrollable body.' },
      { name: 'open', type: 'boolean', description: 'Controlled open state.' },
      { name: 'onOpenChange', type: '(open: boolean) => void', description: 'Receives open or dismiss requests.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Disable the trigger and hide the dialog.' },
    ],
    notes: 'The trigger opens a native modal dialog. The body scrolls inside the dialog. Escape, the close control and the backdrop request dismissal. Closing restores focus. Loading keeps the trigger label and shows a pixel ring. Use open and onOpenChange together to coordinate a form.',
  },
  'image-cropper': {
    props: [
      { name: 'src', type: 'string', description: 'Image URL or a local object URL.' },
      { name: 'alt', type: 'string', description: 'Text alternative for the source image.' },
      { name: 'onChange', type: '(crop: ImageCrop | null) => void', description: 'Receives x, y and size in original image pixels on load and on edits. A failed load reports null.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Lock zoom and pan.' },
    ],
    notes: 'The square starts centered at 125% zoom. Drag to pan. Tab to each crop coordinate to adjust it by one pixel. Zoom keeps the center in bounds. A failed image shows a retry control. The Studio can save a local PNG.',
  },
  'time-range': {
    props: [
      { name: 'label', type: 'string', description: 'Visible name of this interval.' },
      { name: 'value', type: '[string, string]', description: 'Controlled pair of local times in HH:mm format.' },
      { name: 'defaultValue', type: '[string, string]', default: "['', '']", description: 'Initial start and end.' },
      { name: 'onChange', type: '(range: [string, string]) => void', description: 'Receives the edited times, with empty strings for cleared fields.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Prevent edits in both time fields.' },
    ],
    notes: 'The controls follow the system locale. An earlier end time means the following day. Equal times give zero minutes. Times are local clock readings without a date or time zone.',
  },
  'file-tree': {
    props: [
      { name: 'label', type: 'string', description: 'Accessible name of the tree.' },
      { name: 'items', type: 'readonly FileTreeItem[]', description: 'Files and folders with unique ids, labels and optional children.' },
      { name: 'defaultExpanded', type: 'readonly string[]', default: '[]', description: 'Ids of folders initially open.' },
      { name: 'value', type: 'string', description: 'Selected file id.' },
      { name: 'defaultValue', type: 'string', description: 'Initial selected file when uncontrolled.' },
      { name: 'onChange', type: '(id: string) => void', description: 'Receives a new file selection.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Disable navigation and selection.' },
    ],
    notes: 'Up and Down move focus. Left closes a folder or visits its parent. Right opens a folder or moves to its first child. Enter and Space toggle folders or select files. Home and End reach the first and last visible rows.',
  },
  'multi-select': {
    props: [
      { name: 'label', type: 'string', description: 'Name of the group.' },
      { name: 'options', type: "readonly Omit<Option, 'icon'>[]", description: 'Choices with unique values, labels and optional descriptions or disabled states.' },
      { name: 'value', type: 'readonly string[]', description: 'Controlled selection.' },
      { name: 'defaultValue', type: 'readonly string[]', default: '[]', description: 'Initial selection.' },
      { name: 'onChange', type: '(values: string[]) => void', description: 'Receives every selected value, including any outside the current filter.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Block filtering and selection.' },
    ],
    notes: 'Lists longer than six choices include a filter for labels and descriptions. Select all applies to enabled matches and keeps selections outside the filter. Clear all removes every selection. Tab between matches and press Space to toggle an item.',
  },
  'split-pane': {
    props: [
      { name: 'label', type: 'string', description: 'Accessible name of the first pane for the divider.' },
      { name: 'first', type: 'ReactNode', description: 'Left pane content.' },
      { name: 'second', type: 'ReactNode', description: 'Right pane content.' },
      { name: 'value', type: 'number', description: 'Controlled width of the left pane, from 20 to 80 percent.' },
      { name: 'defaultValue', type: 'number', default: '50', description: 'Initial width in percent.' },
      { name: 'onChange', type: '(percent: number) => void', description: 'Receives the new width as a whole percentage.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Prevent resizing.' },
    ],
    notes: 'Drag the divider or use Left and Right for single percentage points. Shift moves ten points. Home and End choose the limits.',
  },
  'password-field': {
    props: [
      { name: 'label', type: 'string', description: 'Visible input label.' },
      { name: 'name', type: 'string', description: 'Form field name.' },
      { name: 'autoComplete', type: "'current-password' | 'new-password'", default: "'current-password'", description: 'Hint for password managers.' },
      { name: 'value', type: 'string', description: 'Controlled password.' },
      { name: 'defaultValue', type: 'string', description: 'Initial password when uncontrolled.' },
      { name: 'onChange', type: '(value: string) => void', description: 'Receives the edited password.' },
      { name: 'error', type: 'string', description: 'Validation message linked to the input.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Mask the value and disable editing.' },
    ],
    notes: 'The visibility control keeps the same input and its selection. Leaving the field and its button returns to masked text.',
  },
  'code-block': {
    props: [
      { name: 'code', type: 'string', description: 'Source text to render and copy.' },
      { name: 'filename', type: 'string', description: 'Optional caption for the code.' },
      { name: 'lineNumbers', type: 'boolean', default: 'false', description: 'Show a line-number gutter beside the source.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Disable copy and the code tools.' },
    ],
    notes: 'Long lines wrap on screen. Each line number stays on the same row as its source line, including wrapped lines. Tools toggle line numbers, wrapping and expansion of blocks longer than twelve lines. The collapsed view shows those twelve lines in full. Copy uses the original string and reports a failed write if the browser blocks clipboard access.',
  },
  'rating': {
    props: [
      { name: 'label', type: 'string', description: 'Question shown above the score marks.' },
      { name: 'name', type: 'string', description: 'Form field name for the group.' },
      { name: 'value', type: 'number', description: 'Controlled rating from 1 to 5, or 0 for no selection.' },
      { name: 'defaultValue', type: 'number', default: '0', description: 'Initial rating.' },
      { name: 'onChange', type: '(value: number) => void', description: 'Receives the selected score.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Block changes and hover previews.' },
      { name: 'readOnly', type: 'boolean', default: 'false', description: 'Show the score without hover previews or edits.' },
    ],
    notes: 'Hover previews a score. Click or tap to select it. Click the current score, or press Backspace, Delete or 0, to clear it. Arrow keys move the native radio selection. Only a selected score is submitted with the form.',
  },
};
