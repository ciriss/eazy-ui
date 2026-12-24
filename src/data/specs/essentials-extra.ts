import type { PrimitiveSpec } from '../../types/studio';

type GroupId =
  'badge'
  |   'avatar'
  |   'number-input'
  |   'tag-input'
  |   'skeleton'
  |   'spinner';

export const ESSENTIALS_EXTRA_SPECS: Record<GroupId, PrimitiveSpec> = {
  'badge': {
    props: [
      { name: 'children', type: 'ReactNode', description: 'The status word, one or two words.' },
      {
        name: 'tone',
        type: "'neutral' | 'accent' | 'success' | 'warning' | 'danger'",
        default: "'neutral'",
        description: 'Soft signal tint. Neutral for a kind or stage, not a live status.',
      },
      { name: 'size', type: "'sm' | 'md'", default: "'sm'", description: '20px or 22px tall.' },
      { name: 'dot', type: 'boolean', default: 'false', description: 'A leading dot in the tone ink.' },
      { name: 'live', type: 'boolean', default: 'false', description: 'Pulses the dot while a run is live.' },
      { name: 'icon', type: 'ReactNode', description: 'A small node before the label, painted in the tone ink.' },
      { name: 'count', type: 'number', description: 'Renders a count instead of children.' },
      { name: 'max', type: 'number', default: '99', description: 'Above it the count reads max+.' },
      { name: 'detail', type: 'ReactNode', description: 'Optional second mono line under the status word.' },
      { name: "'aria-label'", type: 'string', description: 'Accessible name when the visible label is a bare count.' },
      { name: 'aria-label', type: 'string', description: 'Accessible name for a short label or count.' },
    ],
    notes:
      'A badge is a label. Use live for an ongoing task, detail for a second line and max to cap a count.',
  },
  'avatar': {
    props: [
      { name: 'name', type: 'string', description: 'Initials, accessible name and tint all derive from it.' },
      { name: 'src', type: 'string', description: 'A picture URL; initials stay underneath as the fallback.' },
      { name: 'size', type: '20 | 24 | 32 | 40', default: '32', description: 'Width and height in pixels.' },
      { name: 'shape', type: "'circle' | 'square'", description: 'Circle for people; square for teams and agents.' },
      { name: 'status', type: "'online' | 'away' | 'busy'", description: 'A corner dot, appended to the accessible name.' },
      { name: 'kind', type: "'person' | 'agent'", default: "'person'", description: 'Agents draw a 3 by 3 pixel mark on a raised tile.' },
      { name: 'seed', type: 'string', description: 'Stable id for the tint and the pixel pattern.' },
      { name: 'working', type: 'boolean', default: 'false', description: 'Agent cells fade in a diagonal wave while it works.' },
      { name: 'AvatarGroup surface', type: 'string', default: "'var(--bg-panel)'", description: 'Background the group ring is painted against.' },
      { name: 'decorative', type: 'boolean', default: 'false', description: 'Hides the avatar from screen readers when the name is written next to it.' },
      { name: 'onClick', type: '() => void', description: 'Makes the avatar a button; keyboard activation matches pointer activation.' },
      { name: 'AvatarGroup max', type: 'number', default: '4', description: 'How many avatars show before the rest collapse into +N.' },
      { name: 'AvatarGroup total', type: 'number', description: 'How many there are in all when only a few are passed.' },
    ],
    notes:
      'Initials are whole characters: a leading emoji survives, suffixes such as III do not count as a word, and the first and last significant words give the monogram. The tint is hashed from seed so a rename keeps the color. Groups overlap by a negative inline gap and paint each ring in the surface color, so the stack stays legible on a panel, the stage or a media plate. Loading covers the mark with the shared track pulse; disabled grayscales and drops to 45%.',
  },
  'number-input': {
    props: [
      { name: 'label', type: 'string', description: 'Shown above the field and tied to the input.' },
      { name: 'value', type: 'number | null', description: 'Controlled value; null is an empty field.' },
      { name: 'defaultValue', type: 'number | null', default: 'null', description: 'Starting value when the field keeps its own.' },
      { name: 'onValueChange', type: '(value: number | null) => void', description: 'Called after a step and when typing is committed.' },
      { name: 'min', type: 'number', description: 'Lowest value; typing lower raises it to min.' },
      { name: 'max', type: 'number', description: 'Highest value; typing higher lowers it to max.' },
      { name: 'step', type: 'number', default: '1', description: 'What minus, plus and the arrow keys add or take away.' },
      { name: 'unit', type: 'string', description: 'Quiet text after the value, read with it in aria-valuetext.' },
      { name: 'hint', type: 'string', description: 'A quiet line under the field; the error takes its place.' },
      { name: 'error', type: 'string', description: 'Marks the field invalid and shows the message.' },
      { name: 'readOnly', type: 'boolean', default: 'false', description: 'Keeps the value readable while blocking typing and stepping.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Removes the field from the form and dims it.' },
      { name: 'name', type: 'string', description: 'Sends the plain number through a hidden input.' },
    ],
    notes:
      'The field is one joined control: a recessed value well inside a hairline frame, a mono unit label on its own hairline, and a divided 32px stepper ladder at the end. Minus and plus step once on pointer down, pause 380ms, then repeat every 70ms; the interval reads a ref of the last emitted value so a hold keeps moving. Typing is clamped to min and max, steps land on multiples of the step counted from min, and the display is Intl-formatted with tabular figures while aria-valuetext includes the unit. Loading makes the field read-only, turns the steppers inert and shows a 12px grain ring; disabled removes the input from the form.',
  },
  'tag-input': {
    props: [
      { name: 'label', type: 'string', description: 'Shown above the field and tied to the input.' },
      { name: 'value', type: 'string[]', description: 'Controlled chips.' },
      { name: 'defaultValue', type: 'string[]', default: '[]', description: 'Starting chips when the field keeps its own.' },
      { name: 'onChange', type: '(tags: string[]) => void', description: 'Called when a chip is added or removed.' },
      { name: 'validate', type: '(tag: string) => true | string', description: 'Checks a value before it becomes a chip.' },
      { name: 'normalize', type: '(tag: string) => string', description: 'Cleans a value first, for example lowercases an email.' },
      { name: 'splitOnSpace', type: 'boolean', default: 'false', description: 'Also split pasted text and typed spaces.' },
      { name: 'max', type: 'number', description: 'At most this many chips; the field shows the count.' },
      { name: 'avatar', type: 'boolean', default: 'false', description: 'A first-letter circle on every chip.' },
      { name: 'placeholder', type: 'string', default: "'Add a value'", description: 'Shown while there are no chips.' },
      { name: 'hint', type: 'string', description: 'A quiet line under the field.' },
      { name: 'error', type: 'string', description: 'Marks the field invalid from outside.' },
      { name: 'name', type: 'string', description: 'Sends the chips as hidden inputs.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Removes the input from the form and drops the chips to 45%.' },
    ],
    notes:
      'Enter or comma turns the draft into a chip; a paste with separators splits into several at once. A duplicate flashes the chip it repeats instead of adding a second copy, and every add or remove is announced in a polite live region. Backspace on an empty draft marks the last chip first and removes it on the second press; the remove buttons sit out of the Tab order and are reached with the arrow keys. Loading makes the field read-only while keeping the chips; disabled removes the input from the form.',
  },
  'skeleton': {
    props: [
      { name: 'width', type: 'number | string', default: "'100%'", description: 'px or any CSS length, never wider than the parent.' },
      { name: 'height', type: 'number | string', default: '12', description: 'The shape height.' },
      { name: 'radius', type: 'number | string', default: '6', description: 'Corner radius; 50% for an avatar, a token for a surface.' },
      { name: 'line', type: 'boolean | number | string', description: 'Centers the shape in a box as tall as the text line it replaces.' },
      { name: 'SkeletonLoading label', type: 'string', default: "'Loading'", description: 'What loads, for screen readers.' },
      { name: 'SkeletonLoading delay', type: 'number', default: '150', description: 'Milliseconds before the shapes appear, so a fast load never flashes gray.' },
    ],
    notes:
      'Shapes are aria-hidden; the single status and the aria-busy live on SkeletonLoading, which fades in after 150ms and can take the real layout class so skeleton rows sit in the same grid as the data. The dots pulse together and hold still with reduced motion. The line prop uses 1lh as its default box so a row keeps its height when the text lands. Disabled freezes the shape flat and leaves it in place.',
  },
  'spinner': {
    props: [
      { name: 'size', type: 'number', default: '14', description: 'Width and height in pixels.' },
      { name: 'label', type: 'string', description: 'Announced as a status when present; without it the mark is hidden from screen readers.' },
      { name: 'tone', type: "'current' | 'muted' | 'accent'", default: "'current'", description: 'Drawn in the surrounding text ink by default.' },
      { name: 'phases', type: 'string[]', description: 'Replaces the ring with a sequence of thinking steps.' },
      { name: 'done', type: 'boolean | string', description: 'Ends the sequence with an optional completion message.' },
      { name: 'variant', type: "'plain' | 'pill'", default: "'pill'", description: 'Framing for a sequence of steps.' },
    ],
    notes:
      'A ring of discrete grains in currentColor, opacity climbing around the circle, one turn every 750ms, linear. With a label the wrapper is role status with an aria-label; without one the whole mark is aria-hidden so the text next to it is not read twice. Loading shortens the turn to 620ms and keeps aria-busy on; disabled stops the rotation and fades the mark to 40% without announcing anything.',
  },
};
