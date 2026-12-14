import type { PrimitiveSpec } from '../../types/studio';

type GroupId =
  | 'ascii-orb'
  | 'particle-text'
  | 'ascii-image'
  | 'blend-pad'
  | 'beat-grid'
  | 'edit-review'
  | 'branch-map'
  | 'model-duel'
  | 'ascii-wave'
  | 'aurora-veil'
  | 'contour-field'
  | 'lens-text'
  | 'depth-gallery'
  | 'foil-card'
  | 'flip-clock';

export const CREATIVE_SPECS: Record<GroupId, PrimitiveSpec> = {
  'ascii-orb': {
    props: [
      { name: 'variant', type: "'orb' | 'spectrum'", default: "'orb'", description: 'A rotating point cloud or a layered waveform.' },
      { name: 'state', type: "'idle' | 'listening' | 'thinking' | 'speaking'", default: "'idle'", description: 'Conversation state that sets the shape and speed.' },
      { name: 'level', type: 'number', description: 'Optional amplitude from 0 to 1.' },
      { name: 'paused', type: 'boolean', default: 'false', description: 'Draw a still frame without pointer motion.' },
      { name: 'label', type: 'string', description: 'Accessible description of the current state.' },
    ],
    notes: 'The dots follow the supplied level or a simulated speaking rhythm. The component never opens a microphone. Motion pauses offscreen and in reduced motion.',
  },
  'particle-text': {
    props: [
      { name: 'text', type: 'string', description: 'A short word or phrase to draw and announce.' },
      { name: 'paused', type: 'boolean', default: 'false', description: 'Keep the text still, including during updates.' },
    ],
    notes: 'Tap or move the pointer to scatter nearby squares. They settle back into the text. Reduced motion displays the finished word immediately.',
  },
  'ascii-image': {
    props: [
      { name: 'src', type: 'string', description: 'Readable image URL or a local object URL.' },
      { name: 'alt', type: 'string', description: 'Text alternative for the image.' },
      { name: 'columns', type: 'number', default: '512', description: 'Width in characters, from 16 to 512.' },
      { name: 'invert', type: 'boolean', default: 'false', description: 'Give darker pixels denser characters.' },
      { name: 'colorize', type: 'boolean', default: 'false', description: 'Use the source colors for dense dots. Character selection and clipboard output stay plain text.' },
      { name: 'reveal', type: 'boolean', default: 'false', description: 'Reveal the highlights first in previews above 128 columns. Skipped in reduced motion.' },
      { name: 'onTextChange', type: '(text: string) => void', description: 'Receives the generated lines, or an empty string while unavailable.' },
    ],
    notes: 'Up to 128 columns, the preview shows the characters directly. At higher densities it uses dots. Both previews preserve selectable ASCII text. Transparent pixels stay blank. Remote images must allow canvas access.',
  },
  'blend-pad': {
    props: [
      { name: 'labels', type: '[string, string, string, string]', description: 'Top left, top right, bottom left and bottom right.' },
      { name: 'value', type: '[number, number]', description: 'Controlled x and y from 0 to 100, measured from the lower left.' },
      { name: 'defaultValue', type: '[number, number]', default: '[50, 50]', description: 'Initial coordinates when uncontrolled.' },
      { name: 'onChange', type: '(point, weights) => void', description: 'New coordinates and percentages in label order.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Disable both axes.' },
    ],
    notes: 'The four weights use bilinear interpolation and sum to 100. Drag or use arrow keys to adjust either axis. Shift moves ten units at a time.',
  },
  'beat-grid': {
    props: [
      { name: 'value', type: 'BeatPattern', description: 'Controlled rows for kick, snare, hi-hat and tom.' },
      { name: 'defaultValue', type: 'BeatPattern', default: '[[], [], [], []]', description: 'Initial pattern when uncontrolled.' },
      { name: 'onChange', type: '(next: BeatPattern) => void', description: 'Receives the updated pattern.' },
      { name: 'tempo', type: 'number', default: '108', description: 'Playback speed in beats per minute, from 40 to 240.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Stop playback and block editing.' },
    ],
    notes: 'Each row contains active step indices from 0 to 7. Arrow keys move between pads. Space toggles a pad. Sound starts only after Play and stops on page hide or unmount.',
  },
  'edit-review': {
    props: [
      { name: 'title', type: 'string', description: 'Document name.' },
      { name: 'parts', type: '(string | { before: string, after: string })[]', description: 'Unchanged text interleaved with proposed edits.' },
      { name: 'value', type: "('accept' | 'reject')[]", description: 'Ordered controlled decisions.' },
      { name: 'onChange', type: '(decisions, text) => void', description: 'Receives the decisions and resulting draft.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Lock the current review.' },
    ],
    notes: 'Only the current change appears as a diff. The rest of the draft incorporates earlier decisions. Undo revisits the last choice. Replacing the draft clears local decisions.',
  },
  'branch-map': {
    props: [
      { name: 'root', type: 'BranchNode', description: 'Root with a unique id, label, text and optional children.' },
      { name: 'value', type: 'string', description: 'Controlled selected id.' },
      { name: 'defaultValue', type: 'string', default: 'root.id', description: 'Initial selected id.' },
      { name: 'onChange', type: '(id: string) => void', description: 'Receives the selected node id.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Disable selection.' },
    ],
    notes: 'Left and right follow the parent and first child. Up and down visit other replies at the same depth. Home and End move to the first and last nodes.',
  },
  'model-duel': {
    props: [
      { name: 'prompt', type: 'string', description: 'Question shared by the two answers.' },
      { name: 'answers', type: '[{ source, text }, { source, text }]', description: 'Two answers and their source names.' },
      { name: 'value', type: '0 | 1 | null', description: 'Controlled choice. Null hides the sources.' },
      { name: 'onChange', type: '(choice: 0 | 1 | null) => void', description: 'Receives the chosen position or null on reset.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Lock the comparison.' },
    ],
    notes: 'Answers stay in the supplied order. Choosing a response reveals both sources. Reset hides them again. Changing either answer resets an uncontrolled choice.',
  },
  'ascii-wave': {
    props: [
      { name: 'label', type: 'string', description: 'Accessible name for the drawing.' },
      { name: 'paused', type: 'boolean', default: 'false', description: 'Draw a still frame and ignore pointer movement.' },
    ],
    notes: 'Grains follow the slope of the wave and lift off the crest. Tap or move the pointer to bend the surface.',
  },
  'aurora-veil': {
    props: [
      { name: 'label', type: 'string', description: 'Accessible name for the drawing.' },
      { name: 'paused', type: 'boolean', default: 'false', description: 'Draw a still frame and ignore pointer movement.' },
    ],
    notes: 'Move the pointer or touch the canvas to shift the folds. Overlapping edges trace the shape of the curtain.',
  },
  'contour-field': {
    props: [
      { name: 'label', type: 'string', description: 'Accessible name for the drawing.' },
      { name: 'paused', type: 'boolean', default: 'false', description: 'Draw a still frame and ignore pointer movement.' },
    ],
    notes: 'Each line follows a slope. Moving the pointer lifts a local ridge.',
  },
  'lens-text': {
    props: [
      { name: 'text', type: 'string', description: 'The word to draw and announce.' },
      { name: 'paused', type: 'boolean', default: 'false', description: 'Draw a still frame and ignore pointer movement.' },
    ],
    notes: 'A moving lens magnifies the letters beneath it. Reduced motion keeps the lens still.',
  },
  'depth-gallery': {
    props: [
      { name: 'items', type: 'ReadonlyArray<{ src: string, label: string }>', description: 'Image URLs and accessible captions.' },
      { name: 'label', type: 'string', description: 'Name of this gallery.' },
      { name: 'defaultIndex', type: 'number', default: '0', description: 'Initial image, counted from zero.' },
      { name: 'onChange', type: '(index: number) => void', description: 'Receives the selected image index.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Lock the selection.' },
    ],
    notes: 'Click a side image, drag or press Left or Right to browse. Home and End select the first and last images.',
  },
  'foil-card': {
    props: [
      { name: 'title', type: 'string', description: 'Short title shown on both sides.' },
      { name: 'subtitle', type: 'string', description: 'Short label on the front.' },
      { name: 'details', type: 'string', description: 'Text revealed on the back.' },
      { name: 'disabled', type: 'boolean', default: 'false', description: 'Disable tilt and flipping.' },
    ],
    notes: 'Click or press Enter or Space to turn the card over. Reduced motion switches sides instantly.',
  },
  'flip-clock': {
    props: [
      { name: 'time', type: 'Date', description: 'Use a specific time instead of the local clock.' },
      { name: 'showSeconds', type: 'boolean', default: 'true', description: 'Include seconds.' },
    ],
    notes: 'Only changing digits turn. Reduced motion updates the time without a fold. The clock uses 24-hour local time.',
  },
};
