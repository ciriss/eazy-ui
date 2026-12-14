import { useId, type ElementType, type ReactNode } from 'react';

export type Space = 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12;
export type TextSize = 'body' | 'small' | 'meta' | 'micro';
export type TextTone = 'primary' | 'secondary' | 'muted' | 'subtle' | 'accent' | 'success' | 'warning' | 'danger';
export type TextWeight = 'regular' | 'medium' | 'semibold';
export type PageWidth = 'narrow' | 'medium' | 'wide';
export type GridColumns = 1 | 2 | 3 | 4;
export type SurfacePadding = 'compact' | 'comfortable';
export type SurfaceTone = 'panel' | 'inset';

const GAP: Record<Space, string> = { 1: 'gap-1', 2: 'gap-2', 3: 'gap-3', 4: 'gap-4', 5: 'gap-5', 6: 'gap-6', 8: 'gap-8', 10: 'gap-10', 12: 'gap-12' };

const SIZE: Record<TextSize, string> = {
  body: 'text-[length:var(--t-body)] leading-6',
  small: 'text-[length:var(--t-small)] leading-5',
  meta: 'text-[length:var(--t-meta)] leading-5',
  micro: 'text-[length:var(--t-micro)] leading-4',
};

const TONE: Record<TextTone, string> = {
  primary: 'text-[var(--ink-1)]',
  secondary: 'text-[var(--ink-2)]',
  muted: 'text-[var(--ink-3)]',
  subtle: 'text-[var(--ink-4)]',
  accent: 'text-[var(--accent-ink)]',
  success: 'text-[var(--success-ink)]',
  warning: 'text-[var(--warning-ink)]',
  danger: 'text-[var(--danger-ink)]',
};

const WEIGHT: Record<TextWeight, string> = { regular: 'font-normal', medium: 'font-medium', semibold: 'font-semibold' };

const WIDTH: Record<PageWidth, string> = { narrow: 'max-w-[640px]', medium: 'max-w-[960px]', wide: 'max-w-[1240px]' };

const COLUMNS: Record<GridColumns, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
};

const SURFACE: Record<SurfaceTone, Record<SurfacePadding, string>> = {
  panel: {
    compact: 'panel rounded-[var(--r-md)] p-3',
    comfortable: 'panel rounded-[var(--r-lg)] p-4 sm:p-6',
  },
  inset: {
    compact: 'well rounded-[var(--r-sm)] p-3',
    comfortable: 'well rounded-[var(--r-md)] p-4',
  },
};

export interface TextProps {
  children: ReactNode;
  size?: 'body' | 'small' | 'meta' | 'micro';
  tone?: 'primary' | 'secondary' | 'muted' | 'subtle' | 'accent' | 'success' | 'warning' | 'danger';
  weight?: 'regular' | 'medium' | 'semibold';
  mono?: boolean;
  truncate?: boolean;
  as?: 'p' | 'span' | 'div' | 'dt' | 'dd' | 'li' | 'time' | 'label';
  /** Machine-readable value when `as` is `time`. */
  dateTime?: string;
}

export function Text({ children, size = 'body', tone = 'primary', weight = 'regular', mono = false, truncate = false, as = 'p', dateTime }: TextProps) {
  const Element = as as ElementType;
  return (
    <Element
      dateTime={dateTime}
      className={`m-0 tabular-nums ${SIZE[size]} ${TONE[tone]} ${WEIGHT[weight]} ${mono ? 'font-mono' : ''} ${truncate ? 'min-w-0 truncate' : 'break-words'}`}
    >
      {children}
    </Element>
  );
}

export interface HeadingProps {
  level: 1 | 2 | 3;
  children: ReactNode;
  id?: string;
}

const HEADING: Record<HeadingProps['level'], string> = {
  1: 'text-[length:var(--t-title)] leading-tight font-semibold tracking-[-0.04em] sm:text-[length:var(--t-display)]',
  2: 'text-[length:var(--t-subtitle)] leading-6 font-semibold tracking-tight',
  3: 'text-[length:var(--t-body)] leading-6 font-semibold',
};

export function Heading({ level, children, id }: HeadingProps) {
  const Element = `h${level}` as const;
  return (
    <Element id={id} className={`m-0 text-[var(--ink-1)] text-balance break-words ${HEADING[level]}`}>
      {children}
    </Element>
  );
}

export interface StackProps {
  children: ReactNode;
  gap?: 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12;
  direction?: 'vertical' | 'horizontal';
  align?: 'start' | 'center' | 'baseline' | 'stretch';
  justify?: 'start' | 'between' | 'end';
  wrap?: boolean;
  as?: 'div' | 'ul' | 'ol' | 'section' | 'article' | 'form';
}

const STACK_ALIGN = {
  start: 'items-start',
  center: 'items-center',
  baseline: 'items-baseline',
  stretch: 'items-stretch',
} as const;
const STACK_JUSTIFY = {
  start: 'justify-start',
  between: 'justify-between',
  end: 'justify-end',
} as const;

export function Stack({
  children,
  gap,
  direction = 'vertical',
  align,
  justify,
  wrap,
  as = 'div',
}: StackProps) {
  const Element = as as ElementType;
  const resolvedGap = gap ?? (direction === 'horizontal' ? 2 : 4);
  const resolvedWrap = wrap ?? direction === 'horizontal';
  const dirClass =
    direction === 'horizontal'
      ? `flex-row ${resolvedWrap ? 'flex-wrap' : 'flex-nowrap'} ${STACK_ALIGN[align ?? 'center']} ${STACK_JUSTIFY[justify ?? 'start']}`
      : `flex-col${align ? ` ${STACK_ALIGN[align]}` : ''}${justify ? ` ${STACK_JUSTIFY[justify]}` : ''}`;
  return (
    <Element className={`m-0 flex min-w-0 list-none p-0 ${dirClass} ${GAP[resolvedGap]}`}>
      {children}
    </Element>
  );
}

export interface InlineProps {
  children: ReactNode;
  gap?: Space;
  align?: 'start' | 'center' | 'baseline';
  justify?: 'start' | 'between' | 'end';
  wrap?: boolean;
}

const ALIGN = { start: 'items-start', center: 'items-center', baseline: 'items-baseline' } as const;
const JUSTIFY = { start: 'justify-start', between: 'justify-between', end: 'justify-end' } as const;

export function Inline({ children, gap = 2, align = 'center', justify = 'start', wrap = true }: InlineProps) {
  return <div className={`flex min-w-0 ${wrap ? 'flex-wrap' : 'flex-nowrap'} ${GAP[gap]} ${ALIGN[align]} ${JUSTIFY[justify]}`}>{children}</div>;
}

export interface GridProps {
  children: ReactNode;
  columns: 1 | 2 | 3 | 4;
  gap?: 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12;
}

export function Grid({ children, columns, gap = 4 }: GridProps) {
  return <div className={`grid min-w-0 ${COLUMNS[columns]} ${GAP[gap]} [&>*]:min-w-0`}>{children}</div>;
}

export interface SurfaceProps {
  children: ReactNode;
  tone?: 'panel' | 'inset';
  padding?: 'compact' | 'comfortable';
  as?: 'div' | 'section' | 'article' | 'aside';
  label?: string;
}

export function Surface({ children, tone = 'panel', padding = 'compact', as = 'div', label }: SurfaceProps) {
  const Element = as as ElementType;
  return (
    <Element aria-label={label} className={`min-w-0 ${SURFACE[tone][padding]}`}>
      {children}
    </Element>
  );
}

export interface PageProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  width?: 'narrow' | 'medium' | 'wide';
  children: ReactNode;
}

export function Page({ title, description, actions, width = 'medium', children }: PageProps) {
  return (
    <main className={`mx-auto flex w-full min-w-0 flex-col gap-8 px-4 py-6 sm:px-6 sm:py-8 ${WIDTH[width]}`}>
      <header className="flex min-w-0 flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <Heading level={1}>{title}</Heading>
          {description ? <Text as="div" tone="muted">{description}</Text> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
      {children}
    </main>
  );
}

export interface SectionProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  level?: 2 | 3;
  children: ReactNode;
}

export function Section({ title, description, actions, level = 2, children }: SectionProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <Heading level={level} id={id}>
            {title}
          </Heading>
          {description ? <Text as="div" size="small" tone="muted">{description}</Text> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

export interface KeyValueItem {
  label: string;
  value: ReactNode;
}

export interface KeyValueProps {
  items: readonly KeyValueItem[];
  layout?: 'rows' | 'columns';
}

export function KeyValue({ items, layout = 'rows' }: KeyValueProps) {
  if (layout === 'columns') {
    return (
      <dl className="m-0 grid min-w-0 grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        {items.map((item) => (
          <div key={item.label} className="flex min-w-0 flex-col gap-1">
            <dt className="text-[length:var(--t-meta)] leading-5 text-[var(--ink-3)]">{item.label}</dt>
            <dd className="m-0 break-words text-[length:var(--t-subtitle)] font-semibold leading-6 tracking-tight tabular-nums text-[var(--ink-1)]">{item.value}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <dl className="m-0 flex min-w-0 flex-col divide-y divide-[var(--line)]">
      {items.map((item) => (
        <div key={item.label} className="flex min-w-0 items-baseline justify-between gap-4 py-2">
          <dt className="shrink-0 text-[length:var(--t-small)] leading-5 text-[var(--ink-3)]">{item.label}</dt>
          <dd className="m-0 min-w-0 break-words text-right text-[length:var(--t-small)] leading-5 tabular-nums text-[var(--ink-1)]">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
