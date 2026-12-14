import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useForcedState } from '../context/ForcedStateContext';

export interface BranchNode {
  id: string;
  label: string;
  text: string;
  children?: BranchNode[];
}

export interface BranchMapProps {
  root: BranchNode;
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  disabled?: boolean;
}

interface Slot {
  node: BranchNode;
  column: number;
  row: number;
  parent?: Slot;
  children: Slot[];
}

function arrange(root: BranchNode) {
  const slots = new Map<string, Slot>();
  let rows = 0;
  let columns = 0;
  function place(node: BranchNode, column: number, parent?: Slot): Slot {
    const slot: Slot = { node, column, row: 0, parent, children: [] };
    slots.set(node.id, slot);
    columns = Math.max(columns, column + 1);
    for (const child of node.children ?? []) {
      if (!slots.has(child.id)) slot.children.push(place(child, column + 1, slot));
    }
    const children = slot.children;
    slot.row = children.length ? (children[0].row + children[children.length - 1].row) / 2 : rows++;
    return slot;
  }
  const first = place(root, 0);
  return { first, slots, rows, columns };
}

export function BranchMap({ root, value, defaultValue, onChange, disabled }: BranchMapProps) {
  const forced = useForcedState();
  const off = disabled || forced === 'disabled' || (value !== undefined && !onChange);
  const loading = forced === 'loading';
  const [picked, setPicked] = useState(defaultValue ?? root.id);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const descriptionId = useId();
  const { first, slots, columns, rows } = useMemo(() => arrange(root), [root]);
  const selected = slots.get(value ?? picked) ?? first;
  const path = new Set<Slot>();
  for (let cursor: Slot | undefined = selected; cursor; cursor = cursor.parent) path.add(cursor);
  const ordered = [...slots.values()];
  function choose(slot: Slot) {
    if (slot === selected || off || loading) return;
    if (value === undefined) setPicked(slot.node.id);
    onChange?.(slot.node.id);
  }
  function navigate(event: KeyboardEvent, slot: Slot) {
    const peers = ordered.filter(item => item.column === slot.column);
    let next: Slot | undefined;
    switch (event.key) {
      case 'ArrowLeft': next = slot.parent; break;
      case 'ArrowRight': next = slot.children[0]; break;
      case 'ArrowUp': next = peers[peers.indexOf(slot) - 1]; break;
      case 'ArrowDown': next = peers[peers.indexOf(slot) + 1]; break;
      case 'Home': next = first; break;
      case 'End': next = ordered[ordered.length - 1]; break;
      default: return;
    }
    event.preventDefault();
    if (next) {
      buttons.current.get(next.node.id)?.focus();
      choose(next);
    }
  }

  return (
    <section className="panel control-group branch-map" aria-label="Conversation branches" data-state={forced}
      aria-busy={loading || undefined} aria-disabled={off || undefined}>
      <div className="branch-scroll">
        <div className="relative" style={{ minWidth: columns * 62, height: rows * 76 }}>
          <svg aria-hidden="true" className="absolute inset-0 size-full" viewBox={`0 0 ${columns * 100} ${rows * 76}`}
            preserveAspectRatio="none" fill="none">
            {ordered.map(slot => {
              if (!slot.parent) return null;
              const x = slot.column * 100;
              const y1 = slot.parent.row * 76 + 28, y2 = slot.row * 76 + 28;
              return <path key={slot.node.id} d={`M${x - 50} ${y1} C${x + 8} ${y1} ${x - 8} ${y2} ${x + 50} ${y2}`}
                stroke={path.has(slot) ? 'var(--accent-ink)' : 'var(--ink-4)'}
                opacity={path.has(slot) ? 1 : 0.46} strokeWidth={path.has(slot) ? 2 : 1.25} vectorEffect="non-scaling-stroke" />;
            })}
          </svg>
          {ordered.map(slot => (
            <button key={slot.node.id} type="button" className="branch-node focus-ring tactile-press"
              ref={node => { if (node) buttons.current.set(slot.node.id, node); else buttons.current.delete(slot.node.id); }}
              title={slot.node.label}
              style={{ left: `${(slot.column + 0.5) * 100 / columns}%`, top: slot.row * 76 + 7, width: `min(88px, ${100 / columns}% - 4px)` }}
              data-on-path={path.has(slot) || undefined}
              data-forced-state={selected === slot ? forced : undefined}
              aria-pressed={selected === slot}
              tabIndex={selected === slot ? 0 : -1}
              aria-describedby={slot === selected ? descriptionId : undefined}
              disabled={off || loading} onClick={() => choose(slot)} onKeyDown={e => navigate(e, slot)}>
              <span aria-hidden="true" />
              <span className="block truncate">{slot.node.label}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="mt-4 whitespace-pre-wrap leading-relaxed text-[var(--ink-2)] [overflow-wrap:anywhere]" id={descriptionId} aria-live="polite">
        {selected.node.text}
      </p>
    </section>
  );
}
