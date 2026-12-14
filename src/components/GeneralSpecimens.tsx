import { useState } from 'react';
import {
  Bell,
  FileText,
  Folder,
  Globe,
  Keyboard,
} from '@phosphor-icons/react';
import type { InteractiveState } from '../types/studio';
import { Avatar } from './Avatar';
import { Badge } from './Badge';
import { Accordion } from './Accordion';
import { DataTable, type DataColumn } from './DataTable';
import { InlineAlert, type AlertTone } from './InlineAlert';
import { Pagination } from './Pagination';
import { ProgressBar } from './Progress';
import { SegmentedControl } from './SegmentedControl';
import { SelectField } from './SelectField';
import { Checkbox, RadioGroup } from './SelectionControls';
import { Tabs, type TabItem } from './Tabs';
import { TactileButton } from './TactileButton';
import { TextField } from './TextField';
import { Tooltip } from './Tooltip';

interface SpecimenProps {
  forcedState: InteractiveState;
}

export function TextFieldSpecimen({ }: SpecimenProps) {
  const [name, setName] = useState('Orbit Studio');
  return (
    <div className="panel w-full max-w-[440px] rounded-[var(--r-lg)] p-5 sm:p-6">
      <TextField
        label="Workspace name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        onClear={() => setName('')}
        leadingIcon={<Folder size={16} />}
        placeholder="Name your workspace"
        maxLength={40}
        clearable
      />
      <div className="mt-5 flex items-center justify-between border-t border-[var(--line)] pt-4 text-[length:var(--t-meta)]">
        <span className="text-[var(--ink-3)]">Workspace URL</span>
        <span className="max-w-[60%] truncate font-medium text-[var(--accent-ink)]">
          eazy.app/{name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'untitled'}
        </span>
      </div>
    </div>
  );
}

export function SelectFieldSpecimen({ }: SpecimenProps) {
  const [region, setRegion] = useState('singapore');
  return (
    <div className="panel w-full max-w-[420px] rounded-[var(--r-lg)] p-5 sm:p-6">
      <SelectField
        label="Storage region"
        value={region}
        onChange={(event) => setRegion(event.target.value)}
        leadingIcon={<Globe size={16} />}
        description="Applies to new files only."
        options={[
          { value: 'singapore', label: 'Singapore · ap-southeast-1' },
          { value: 'frankfurt', label: 'Frankfurt · eu-central-1' },
          { value: 'oregon', label: 'Oregon · us-west-2' },
          { value: 'sydney', label: 'Sydney · ap-southeast-2', disabled: true },
        ]}
      />
    </div>
  );
}

export function SelectionControlsSpecimen({ }: SpecimenProps) {
  const [updates, setUpdates] = useState(true);
  const [digest, setDigest] = useState(false);
  const [plan, setPlan] = useState('studio');
  return (
    <div className="panel grid w-full max-w-[580px] gap-6 rounded-[var(--r-xl)] p-5 sm:grid-cols-2 sm:p-6">
      <div>
        <h3 className="mb-2 text-[length:var(--t-small)] font-medium text-[var(--ink-2)]">Email notifications</h3>
        <Checkbox
          label="Product updates"
          checked={updates}
          onChange={setUpdates}
        />
        <Checkbox
          label="Weekly digest"
          checked={digest}
          onChange={setDigest}
        />
      </div>
      <RadioGroup
        label="Workspace plan"
        value={plan}
        onChange={setPlan}
        options={[
          { value: 'personal', label: 'Personal' },
          { value: 'studio', label: 'Studio' },
          { value: 'enterprise', label: 'Enterprise' },
        ]}
      />
    </div>
  );
}

const TAB_ITEMS: TabItem[] = [
  { label: 'Charts', tokens: ['viz-1', 'viz-2', 'viz-3', 'viz-4', 'viz-5'] },
  { label: 'Surfaces', tokens: ['bg-shell', 'bg-stage', 'bg-panel', 'bg-raised', 'bg-hover'] },
  { label: 'Text', tokens: ['ink-1', 'ink-2', 'ink-3', 'ink-4', 'accent-ink'] },
].map(({ label, tokens }) => ({
  label,
  value: label,
  content: (
    <ul className="m-0 grid list-none grid-cols-5 gap-1.5 p-0 sm:gap-2.5">
      {tokens.map((token) => (
        <li key={token} className="flex min-w-0 flex-col gap-2">
          <span
            aria-hidden="true"
            className="aspect-square rounded-[var(--r-sm)] shadow-[inset_0_0_0_1px_var(--line-strong)]"
            style={{ backgroundColor: `var(--${token})` }}
          />
          <code className="text-center text-[length:var(--t-micro)] leading-snug text-[var(--ink-3)] [overflow-wrap:anywhere]">{token}</code>
        </li>
      ))}
    </ul>
  ),
}));

export function TabsSpecimen({ }: SpecimenProps) {
  const [tab, setTab] = useState(TAB_ITEMS[0].value);
  return (
    <div className="panel w-full max-w-[520px] rounded-[var(--r-lg)] px-4 pt-3 sm:px-6">
      <Tabs items={TAB_ITEMS} value={tab} onChange={setTab} ariaLabel="Color tokens" />
    </div>
  );
}

export function TooltipSpecimen({ preview }: SpecimenProps & { preview?: boolean }) {
  const [shortcutsVisible, setShortcutsVisible] = useState(false);
  const hint = shortcutsVisible ? 'Hide shortcuts' : 'Search and navigation keys';
  return (
    <div className="relative flex min-h-32 w-full flex-col items-center justify-center">
      {preview && <span className="tooltip-surface mb-2" aria-hidden="true">{hint}</span>}
      <Tooltip content={hint}>
        <TactileButton
          aria-label="Keyboard shortcuts"
          leadingIcon={<Keyboard size={18} aria-hidden="true" />}
          onClick={() => setShortcutsVisible((visible) => !visible)}
          aria-expanded={shortcutsVisible}
        >
          Shortcuts
        </TactileButton>
      </Tooltip>
      {shortcutsVisible && (
        <div role="status" className="absolute top-[calc(50%+36px)] flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[length:var(--t-meta)] text-[var(--ink-3)]">
          <span><kbd className="kbd mr-1.5">⌘K</kbd>Search</span>
          <span><kbd className="kbd mr-1.5">[ ]</kbd>Navigate</span>
          <span><kbd className="kbd mr-1.5">Esc</kbd>Close</span>
        </div>
      )}
    </div>
  );
}

export function AccordionSpecimen({ }: SpecimenProps) {
  return (
    <div className="w-full max-w-[560px]">
      <Accordion
        defaultOpenIds={['install']}
        items={[
          {
            id: 'install',
            title: 'Start the studio',
            content: <code className="block rounded-[var(--r-inset)] bg-[var(--bg-sunken)] px-3 py-2 font-mono text-[var(--accent-ink)]">npm run dev</code>,
          },
          {
            id: 'theme',
            title: 'Customize the theme',
            content: 'Edit the color, radius and motion variables in src/styles/tokens.css.',
          },
          {
            id: 'keyboard',
            title: 'Keyboard support',
            content: 'Use ↑ and ↓ to move between headings. Press Enter or Space to toggle a section.',
          },
        ]}
      />
    </div>
  );
}

interface ProjectRow {
  id: string;
  name: string;
  owner: string;
  status: 'Ready' | 'Review' | 'Draft';
  updated: string;
  order: number;
}

const PROJECT_ROWS: ProjectRow[] = [
  { id: 'tokens', name: 'Design tokens', owner: 'Lin', status: 'Ready', updated: 'May 24', order: 6 },
  { id: 'forms', name: 'Form controls', owner: 'Maya', status: 'Ready', updated: 'May 22', order: 5 },
  { id: 'navigation', name: 'Navigation', owner: 'Noah', status: 'Review', updated: 'May 19', order: 4 },
  { id: 'data', name: 'Data display', owner: 'Lin', status: 'Review', updated: 'May 16', order: 3 },
  { id: 'feedback', name: 'Feedback states', owner: 'Maya', status: 'Draft', updated: 'May 11', order: 2 },
  { id: 'motion', name: 'Motion presets', owner: 'Noah', status: 'Draft', updated: 'May 08', order: 1 },
  { id: 'icons', name: 'Iconography', owner: 'Lin', status: 'Ready', updated: 'May 03', order: 0 },
];

const PROJECT_COLUMNS: Array<DataColumn<ProjectRow>> = [
  {
    id: 'name',
    header: 'Collection',
    sortValue: (row) => row.name,
    cell: (row) => <span className="inline-flex items-center gap-2 font-medium text-[var(--ink-1)]"><FileText size={14} className="text-[var(--ink-4)]" />{row.name}</span>,
  },
  { id: 'owner', header: 'Owner', sortValue: (row) => row.owner, cell: (row) => <span className="inline-flex items-center gap-2"><Avatar size={24} name={row.owner} decorative />{row.owner}</span> },
  {
    id: 'status',
    header: 'Status',
    sortValue: (row) => row.status,
    cell: (row) => (
      <Badge tone={row.status === 'Ready' ? 'success' : row.status === 'Review' ? 'warning' : 'neutral'} dot>
        {row.status}
      </Badge>
    ),
  },
  { id: 'updated', header: 'Updated', sortValue: (row) => row.order, cell: (row) => <span className="whitespace-nowrap tabular-nums text-[length:var(--t-meta)] text-[var(--ink-3)]">{row.updated}</span> },
];

export function DataTableSpecimen({ }: SpecimenProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(['forms']);
  return (
    <div className="w-full max-w-[680px]">
      <DataTable
        data={PROJECT_ROWS}
        columns={PROJECT_COLUMNS}
        caption="Component collections"
        selectable
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        pageSize={5}
      />
    </div>
  );
}

export function PaginationSpecimen({ }: SpecimenProps) {
  const [page, setPage] = useState(4);
  const start = (page - 1) * 10 + 1;
  return (
    <div className="panel flex w-full max-w-[470px] flex-col items-center rounded-[var(--r-xl)] px-4 py-7 sm:px-6">
      <p className="mb-4 mt-0 text-[length:var(--t-meta)] text-[var(--ink-3)]">Items {start}–{start + 9} of 120</p>
      <Pagination page={page} totalPages={12} onChange={setPage} />
      <p role="status" className="sr-only" aria-live="polite">Page {page} of 12</p>
    </div>
  );
}

const ALERT_COPY: Record<AlertTone, { title: string; body: string }> = {
  info: { title: 'Project defaults updated', body: 'New projects now use shared tokens.' },
  success: { title: 'Changes saved', body: '' },
  warning: { title: 'Storage almost full', body: 'Remove unused files before uploading more.' },
  danger: { title: 'Could not save changes', body: 'Check your connection and retry.' },
};

export function InlineAlertSpecimen({ }: SpecimenProps) {
  const [tone, setTone] = useState<AlertTone>('info');
  const [dismissed, setDismissed] = useState(false);
  const copy = ALERT_COPY[tone];
  return (
    <div className="flex w-full max-w-[520px] flex-col items-center gap-5">
      {dismissed ? (
        <TactileButton variant="secondary" onClick={() => setDismissed(false)} leadingIcon={<Bell size={14} />}>Restore notification</TactileButton>
      ) : (
        <InlineAlert
          title={copy.title}
          tone={tone}
          actionLabel={tone === 'danger' ? 'Retry' : undefined}
          onAction={() => setTone('success')}
          onDismiss={() => setDismissed(true)}
        >
          {copy.body}
        </InlineAlert>
      )}
      <SegmentedControl<AlertTone>
        ariaLabel="Alert tone"
        size="sm"
        mono={false}
        value={tone}
        onChange={(next) => { setTone(next); setDismissed(false); }}
        options={[
          { value: 'info', label: 'Info' },
          { value: 'success', label: 'Success' },
          { value: 'warning', label: 'Warning' },
          { value: 'danger', label: 'Danger' },
        ]}
      />
    </div>
  );
}

export function ProgressSpecimen({ }: SpecimenProps) {
  const [variant, setVariant] = useState<'bar' | 'circle'>('bar');
  return (
    <div className="flex w-full max-w-[400px] flex-col items-center gap-4">
      <div className="panel flex min-h-28 w-full items-center justify-center gap-4 rounded-[var(--r-lg)] p-6">
        <ProgressBar value={64} label="Uploading assets" variant={variant} />
        {variant === 'circle' && <span className="text-[length:var(--t-small)] text-[var(--ink-2)]">Uploading assets</span>}
      </div>
      <SegmentedControl<'bar' | 'circle'>
        ariaLabel="Progress shape"
        size="sm"
        value={variant}
        onChange={setVariant}
        options={[
          { value: 'bar', label: 'Bar' },
          { value: 'circle', label: 'Circle' },
        ]}
      />
    </div>
  );
}
