import type { PrimitiveSpec } from '../../types/studio';

type GroupId =
  | 'halftone-sky'
  | 'image-palette'
  | 'gradient-editor'
  | 'focal-point'
  | 'aspect-ratio-picker'
  | 'sketch-pad'
  | 'copy-button';

export const MEDIA_TOOLS_SPECS: Record<GroupId, PrimitiveSpec> = {
  'halftone-sky': {
    props: [
      { name: 'tone', type: '"day" | "twilight" | "ink"', default: 'day', description: 'Ink and background palette.' },
      { name: 'pitch', type: 'number', default: '2.8', description: 'Space between dots in CSS pixels, clamped to 1.5–9.' },
      { name: 'paused', type: 'boolean', default: 'false', description: 'Stop the cloud layer.' },
      { name: 'label', type: 'string', description: 'Accessible image name. Omit for decoration.' },
    ],
    notes: 'The cloud mask is independent of the text layer. Pause drift for a static surface. Decorative skies are hidden from screen readers.',
  },
  'image-palette': {
    props: [
      { name: 'src', type: 'string', description: 'Readable image URL or object URL.' },
      { name: 'alt', type: 'string', description: 'Description of the image.' },
      { name: 'count', type: 'number', default: '5', description: 'Maximum number of swatches, from one to eight.' },
      { name: 'onSelect', type: '(hex: string) => void', description: 'Called when a color is picked.' },
    ],
    notes: 'This reads a small local thumbnail. Remote images must allow canvas access. Transparent pixels do not contribute to the palette.',
  },
  'gradient-editor': {
    props: [
      { name: 'value', type: 'GradientValue', description: 'Controlled angle and colors.' },
      { name: 'defaultValue', type: 'GradientValue', description: 'Initial colors and angle in degrees.' },
      { name: 'onChange', type: '(next: GradientValue, css: string) => void', description: 'Receives the editable values and matching CSS.' },
      { name: 'disabled', type: 'boolean', description: 'Block editing and copying.' },
    ],
    notes: 'Adjust two to six evenly spaced stops. Each color is a three- or six-digit hex string. Invalid colors are ignored.',
  },
  'focal-point': {
    props: [
      { name: 'src', type: 'string', description: 'Image URL.' },
      { name: 'alt', type: 'string', description: 'Accessible image description.' },
      { name: 'value', type: '[number, number]', description: 'Controlled horizontal and vertical percentages.' },
      { name: 'defaultValue', type: '[number, number]', default: '[50, 50]', description: 'Initial point.' },
      { name: 'onChange', type: '(position: [number, number]) => void', description: 'Called with coordinates clamped to 0–100.' },
      { name: 'disabled', type: 'boolean', description: 'Lock the point.' },
    ],
    notes: 'The returned coordinates are CSS object-position percentages from the top left. The two sliders also support arrow keys and Shift for larger steps.',
  },
  'aspect-ratio-picker': {
    props: [
      { name: 'label', type: 'string', description: 'Name of the group.' },
      { name: 'options', type: 'readonly string[]', description: 'Ratios in width:height notation.' },
      { name: 'value', type: 'string', description: 'Controlled ratio.' },
      { name: 'defaultValue', type: 'string', description: 'Initial ratio. Defaults to the first option.' },
      { name: 'onChange', type: '(ratio: string) => void', description: 'Receives the selected ratio.' },
      { name: 'disabled', type: 'boolean', description: 'Block selection.' },
    ],
    notes: 'Each available ratio is a native radio option. Duplicates and nonpositive or malformed ratios are omitted.',
  },
  'sketch-pad': {
    props: [
      { name: 'label', type: 'string', description: 'Name of the drawing.' },
      { name: 'value', type: 'readonly string[]', description: 'Controlled SVG paths.' },
      { name: 'defaultValue', type: 'readonly string[]', description: 'Initial drawing.' },
      { name: 'onChange', type: '(paths: string[]) => void', description: 'Receives a new list of committed paths.' },
      { name: 'disabled', type: 'boolean', description: 'Disable drawing, undo and clear.' },
    ],
    notes: 'Paths use a 600 × 300 SVG view box. Space starts or finishes a stroke. Arrows move the pen, Shift accelerates, and Escape discards an unfinished stroke.',
  },
  'copy-button': {
    props: [
      { name: 'text', type: 'string', description: 'Original text, including line breaks.' },
      { name: 'label', type: 'string', default: 'Copy', description: 'Visible action and accessible name.' },
      { name: 'disabled', type: 'boolean', description: 'Block clipboard writes.' },
    ],
    notes: 'The Clipboard API must be available. Losing browser permission leaves the original content intact and allows another attempt.',
  },
};
