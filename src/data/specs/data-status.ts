import type { PrimitiveSpec } from '../../types/studio';

type GroupId =
  'stat-card'
  |   'trend-chart'
  |   'usage-meter'
  |   'notification-stack';

export const DATA_STATUS_SPECS: Record<GroupId, PrimitiveSpec> = {
  'stat-card': {
    props: [
      {
        name: 'label',
        type: 'string',
        description: 'What the number measures; rendered as the mono caption above the value.',
      },
      {
        name: 'unit',
        type: 'string',
        description: 'Unit shown after the number and in the sparkline readout.',
      },
      {
        name: 'ranges',
        type: 'StatCardRange[]',
        description:
          'Windows the card switches between; each range carries its value, series and point labels. Ranges stay internally consistent, so the delta is computed from the drawn series.',
      },
      {
        name: 'range',
        type: 'string',
        description: 'Controlled range id; leave out to let the card own the selection.',
      },
      {
        name: 'onRangeChange',
        type: '(id: string) => void',
        description: 'Called when a range is picked with the pointer or the arrow keys.',
      },
      {
        name: 'lowerIsBetter',
        type: 'boolean',
        default: 'true',
        description: 'Flips which direction of change reads as good.',
      },
      {
        name: 'format',
        type: '(value: number) => string',
        description: 'Formats the rolling value and the sparkline readout.',
      },
      {
        name: 'source',
        type: 'string',
        description: 'Quiet provenance line in the card foot.',
      },
    ],
    notes:
      'A tabular value that rolls 0 → target in 240ms, one delta signal and a smooth sparkline. The window switch is a radiogroup with roving focus (arrow keys, Home, End); the sparkline is a focusable group where arrow keys step the readout and Escape clears it. The value rolls with a short rAF tween and snaps when reduced motion is on. Loading swaps the value and chart for sized skeleton rows while keeping the card height; disabled dims the card and drops it out of the tab order.',
  },
  'trend-chart': {
    props: [
      {
        name: 'label',
        type: 'string',
        default: 'Credits per day',
        description: 'Accessible name and caption of the chart.',
      },
      {
        name: 'labels',
        type: 'string[]',
        description: 'One label per point; the first, middle and last are drawn on the time axis.',
      },
      {
        name: 'series',
        type: 'TrendSeries[]',
        description:
          'Drawn series. A null value leaves a real gap; a series marked previous is drawn as the dashed reference line or the faint bar group.',
      },
      {
        name: 'variant',
        type: "'line' | 'area' | 'bar'",
        description: 'Controlled drawing; leave out to let the chart own it.',
      },
      {
        name: 'defaultVariant',
        type: "'line' | 'area' | 'bar'",
        default: 'area',
        description: 'Starting drawing when uncontrolled.',
      },
      {
        name: 'onVariantChange',
        type: '(variant: TrendVariant) => void',
        description: 'Called when a drawing is picked with the pointer or the arrow keys.',
      },
      {
        name: 'format',
        type: '(value: number) => string',
        description: 'Formats tooltip, axis and summary values; defaults to a compact 1.2k form.',
      },
      {
        name: 'height',
        type: 'number',
        default: '168',
        description: 'Height of the plot box in pixels.',
      },
    ],
    notes:
      'One dataset, three drawings: line, area and bars share the same scale and the same previous-period ghost. The SVG plot uses monotone curves, fixed-width strokes and a masked dot pattern during the reveal. Pointer move and drag scrub the nearest point; the plot is one focusable stop where arrow keys step the index, Home and End jump to the ends and Escape closes the tooltip. A polite live region mirrors the readout, and the comparison switch appears when previous values are available. The replay button restarts the drawing. Reduced motion skips the reveal and hides replay.',
  },
  'usage-meter': {
    props: [
      {
        name: 'title',
        type: 'string',
        description: 'Card title; normally the workspace name.',
      },
      {
        name: 'plan',
        type: 'string',
        description: 'Plan name shown in front of the reset line.',
      },
      {
        name: 'total',
        type: 'number',
        description: 'Credits included in the plan; both the ring and the stacked meter use this allowance.',
      },
      {
        name: 'used',
        type: 'UsageCategory[]',
        description:
          'What the credits went into in the shown period, one part per category. Parts take the viz palette in order and can be overridden with a color token.',
      },
      {
        name: 'limits',
        type: 'UsageLimit[]',
        default: '[]',
        description:
          'Secondary meters below the main bar. A missing or null total renders as an unlimited striped track.',
      },
      {
        name: 'daily',
        type: 'UsageDay[]',
        default: '[]',
        description: 'Daily usage for the sparkline; null days are drawn as flat stubs.',
      },
      {
        name: 'periods',
        type: 'UsagePeriodOption[]',
        default: '[]',
        description: 'The switch appears with multiple periods and an onPeriodChange handler.',
      },
      {
        name: 'period',
        type: 'string',
        description: 'Controlled period id; pass the matching used and daily data with it.',
      },
      {
        name: 'onPeriodChange',
        type: '(id: string) => void',
        description: 'Called when a period is picked with the pointer or the arrow keys.',
      },
      {
        name: 'resetLabel',
        type: 'string',
        description: 'Quiet reset line next to the plan name.',
      },
      {
        name: 'warnAt',
        type: 'number',
        default: '0.8',
        description: 'Share (0–1) from which the meter, the limit bars and the copy warn.',
      },
      {
        name: 'unit',
        type: 'string',
        default: 'credits',
        description: 'Unit of the main meter.',
      },
      {
        name: 'onAction',
        type: '(level: UsageLevel) => void',
        description: 'Called by the action button with the current level: ok, warn or limit.',
      },
    ],
    notes:
      'The ring and stacked bar show used credits against the plan. Select a legend item to pin a category, or step through the bar with the arrow keys. Escape clears the selection. The daily chart and plan meters show the breakdown. The indigo accent marks the active day; the warning and danger signals are always carried by text as well, never by color alone. Period switching is a radiogroup with roving focus. Loading replaces the meter with sized skeleton rows and disables the controls; disabled keeps the numbers readable but removes pointer and keyboard access. Reduced motion displays the final ring immediately.',
  },
  'notification-stack': {
    props: [
      {
        name: 'notices',
        type: 'Notice[]',
        default: 'DEFAULT_NOTICES',
        description:
          'The deck from front to back. Each notice is id, tone, badge, title, text, optional action and pattern.',
      },
      {
        name: 'onDismiss',
        type: '(notice: Notice) => void',
        description: 'Called after the front notice has been dismissed.',
      },
      {
        name: 'label',
        type: 'string',
        default: 'Notices',
        description: 'Caption of the deck rail; an empty string hides the rail.',
      },
      {
        name: 'className',
        type: 'string',
        default: "''",
        description: 'Extra classes on the stack root.',
      },
    ],
    notes:
      'Notice cards stacked in a tray: the front card sets the deck height and the cards behind are clipped to it, each peeking by one hairline step. Dismissing the front card slides it out and the next rises into place; Escape dismisses the front notice from anywhere inside the deck. Only the front card is reachable by Tab and the accessibility tree, and behind cards are inert. Dismissal is announced in a polite live region. Loading prepares a skeleton deck with the same footprint; reduced motion removes the slide and the height transition. The demo stage can restore a dismissed deck.',
  },
};
