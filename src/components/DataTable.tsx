import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useForcedState } from '../context/ForcedStateContext';
import { motion } from 'motion/react';
import { ArrowDown, ArrowsDownUp, ArrowUp } from '@phosphor-icons/react';
import { useStudioReducedMotion } from '../context/MotionPreferenceContext';
import { Pagination } from './Pagination';
import { Checkbox } from './SelectionControls';

export interface DataColumn<Row> {
  id: string;
  header: string;
  cell: (row: Row) => ReactNode;
  sortValue?: (row: Row) => string | number;
  align?: 'left' | 'right';
  className?: string;
}

export interface DataTableProps<Row extends { id: string }> {
  data: Row[];
  columns: Array<DataColumn<Row>>;
  caption: string;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  pageSize?: number;
}

type SortState = { columnId: string; direction: 'ascending' | 'descending' } | null;

const springTransition = { type: 'spring' as const, stiffness: 520, damping: 38, mass: 0.6 };

/** Sortable, selectable data table with FLIP row reordering, smooth state
 *  transitions and empty/loading/paged states. */
export function DataTable<Row extends { id: string }>({
  data,
  columns,
  caption,
  selectable = false,
  selectedIds: controlledSelectedIds,
  onSelectionChange,
  pageSize,
}: DataTableProps<Row>) {
  const emptyMessage = 'No rows to display.';
  const forcedState = useForcedState();
  const reducedMotion = useStudioReducedMotion();
  const [sort, setSort] = useState<SortState>(null);
  const [page, setPage] = useState(1);
  const [internalSelectedIds, setInternalSelectedIds] = useState<string[]>([]);
  const selectedIds = controlledSelectedIds ?? internalSelectedIds;
  const isDisabled = forcedState === 'disabled';
  const isLoading = forcedState === 'loading';

  const sortedData = useMemo(() => {
    if (!sort) return data;
    const column = columns.find((item) => item.id === sort.columnId);
    if (!column?.sortValue) return data;
    const direction = sort.direction === 'ascending' ? 1 : -1;
    return [...data].sort((a, b) => {
      const left = column.sortValue?.(a) ?? '';
      const right = column.sortValue?.(b) ?? '';
      const result =
        typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left).localeCompare(String(right));
      return result * direction;
    });
  }, [columns, data, sort]);

  const totalPages = pageSize ? Math.max(1, Math.ceil(sortedData.length / pageSize)) : 1;
  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);
  const visibleData = pageSize
    ? sortedData.slice((page - 1) * pageSize, page * pageSize)
    : sortedData;

  const setSelected = (next: string[]) => {
    setInternalSelectedIds(next);
    onSelectionChange?.(next);
  };
  const visibleIds = visibleData.map((row) => row.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
  const someVisibleSelected = visibleIds.some((id) => selectedIds.includes(id));

  const toggleSort = (columnId: string) => {
    setPage(1);
    setSort((current) => {
      if (current?.columnId !== columnId) return { columnId, direction: 'ascending' };
      if (current.direction === 'ascending') return { columnId, direction: 'descending' };
      return null;
    });
  };

  return (
    <div
      data-state={forcedState}
      aria-busy={isLoading || undefined}
      className={`panel w-full min-w-0 max-w-full overflow-hidden rounded-[var(--r-lg)] transition-[transform,opacity] duration-[var(--dur-base)] ease-[var(--ease-out)] ${
        forcedState === 'active' ? 'scale-[0.995]' : ''
      } ${isDisabled ? 'opacity-[var(--opacity-disabled)]' : ''}`}
    >
      <div className="data-table-scroll overflow-x-auto">
        <table className="w-full min-w-[540px] border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-[var(--line)] bg-[var(--bg-surface)]/65">
              {selectable ? (
                <th className="w-11 px-4 py-3" scope="col">
                  <Checkbox
                    className="table-check"
                    label="Select visible rows"
                    checked={allVisibleSelected}
                    indeterminate={someVisibleSelected && !allVisibleSelected}
                    disabled={!visibleIds.length}
                    onChange={() => {
                      const next = allVisibleSelected
                        ? selectedIds.filter((id) => !visibleIds.includes(id))
                        : Array.from(new Set([...selectedIds, ...visibleIds]));
                      setSelected(next);
                    }}
                  />
                </th>
              ) : null}
              {columns.map((column, index) => {
                const sorted = sort?.columnId === column.id ? sort.direction : undefined;
                return (
                  <th
                    key={column.id}
                    scope="col"
                    aria-sort={sorted}
                    className={`px-4 py-3 text-[length:var(--t-meta)] font-medium text-[var(--ink-3)] ${
                      column.align === 'right' ? 'text-right' : ''
                    } ${column.className ?? ''}`}
                  >
                    {column.sortValue ? (
                      <button
                        type="button"
                        disabled={isDisabled || isLoading}
                        data-forced-state={
                          index === 0 && forcedState === 'focus-visible' ? 'focus-visible' : undefined
                        }
                        onClick={() => toggleSort(column.id)}
                        className={`focus-ring -mx-1 inline-flex items-center gap-1.5 rounded px-1 py-1.5 transition-[color,background-color] duration-[var(--dur-base)] ease-[var(--ease-out)] hover:text-[var(--ink-1)] sm:py-1 ${
                          column.align === 'right' ? 'flex-row-reverse' : ''
                        }`}
                      >
                        {column.header}
                        <span className="relative inline-flex h-3 w-3 items-center justify-center overflow-hidden">
                          <motion.span
                            className="absolute"
                            initial={false}
                            animate={{
                              y: sorted === 'ascending' ? 0 : sorted === 'descending' ? -12 : 0,
                              opacity: sorted ? 1 : 0,
                              scale: sorted ? 1 : 0.7,
                            }}
                            transition={reducedMotion ? { duration: 0 } : springTransition}
                          >
                            <ArrowUp size={11} weight="bold" />
                          </motion.span>
                          <motion.span
                            className="absolute"
                            initial={false}
                            animate={{
                              y: sorted === 'descending' ? 0 : sorted === 'ascending' ? 12 : 0,
                              opacity: sorted ? 1 : 0,
                              scale: sorted ? 1 : 0.7,
                            }}
                            transition={reducedMotion ? { duration: 0 } : springTransition}
                          >
                            <ArrowDown size={11} weight="bold" />
                          </motion.span>
                          <motion.span
                            className="absolute"
                            initial={false}
                            animate={{
                              opacity: sorted ? 0 : 1,
                              scale: sorted ? 0.7 : 1,
                            }}
                            transition={reducedMotion ? { duration: 0 } : springTransition}
                          >
                            <ArrowsDownUp size={11} className="text-[var(--ink-4)]" />
                          </motion.span>
                        </span>
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? Array.from({ length: Math.min(pageSize ?? 4, 5) }, (_, rowIndex) => (
                  <tr key={`loading-${rowIndex}`} className="border-b border-[var(--line-soft)] last:border-b-0">
                    {selectable ? <td className="px-4 py-4"><div className="h-4 w-4 rounded bg-[var(--bg-raised)]" /></td> : null}
                    {columns.map((column) => (
                      <td key={column.id} className="px-4 py-4">
                        <div className="skeleton-sweep h-3 w-4/5 rounded bg-[var(--bg-surface)]" />
                      </td>
                    ))}
                  </tr>
                ))
              : visibleData.map((row, rowIndex) => {
                  const selected = selectedIds.includes(row.id);
                  return (
                    <motion.tr
                      key={row.id}
                      layout={!reducedMotion}
                      aria-selected={selectable ? selected : undefined}
                      initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={
                        reducedMotion
                          ? { duration: 0 }
                          : {
                              layout: springTransition,
                              opacity: { duration: 0.18 },
                              y: { duration: 0.15, delay: Math.min(rowIndex, 6) * 0.012 },
                            }
                      }
                      className={`group relative border-b border-[var(--line-soft)] transition-[background-color] duration-[var(--dur-base)] ease-[var(--ease-out)] last:border-b-0 ${
                        selected
                          ? 'bg-[var(--accent-tint)]'
                          : rowIndex === 0 && forcedState === 'hover'
                            ? 'bg-[var(--bg-surface)]/70'
                            : 'hover:bg-[var(--bg-surface)]/55'
                      } ${forcedState === 'active' && rowIndex === 0 ? 'scale-[0.995]' : ''}`}
                    >
                      {selectable ? (
                        <td className="relative px-4 py-3.5">
                          <motion.span
                            aria-hidden="true"
                            className="pointer-events-none absolute left-0 top-0 h-full w-[2px] bg-[var(--accent)]"
                            initial={{ scaleY: 0 }}
                            animate={{ scaleY: selected ? 1 : 0 }}
                            transition={reducedMotion ? { duration: 0 } : springTransition}
                          />
                          <Checkbox
                            className="table-check"
                            label={`Select row ${row.id}`}
                            checked={selected}
                            onChange={(checked) => setSelected(
                              checked ? [...selectedIds, row.id] : selectedIds.filter((id) => id !== row.id),
                            )}
                          />
                        </td>
                      ) : null}
                      {columns.map((column) => (
                        <td
                          key={column.id}
                          className={`px-4 py-3 text-[length:var(--t-small)] text-[var(--ink-2)] transition-colors duration-[var(--dur-base)] ${
                            column.align === 'right' ? 'text-right' : ''
                          } ${column.className ?? ''}`}
                        >
                          {column.cell(row)}
                        </td>
                      ))}
                    </motion.tr>
                  );
                })}
            {!isLoading && visibleData.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (selectable ? 1 : 0)}
                  className="px-4 py-12 text-center text-[length:var(--t-small)] text-[var(--ink-3)] transition-opacity duration-[var(--dur-base)]"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {pageSize && sortedData.length > pageSize ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] px-4 py-3">
          <span className="text-[length:var(--t-meta)] tabular-nums text-[var(--ink-3)]">
            {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, sortedData.length)} of {sortedData.length}
          </span>
          <Pagination
            page={page}
            totalPages={totalPages}
            onChange={setPage}
            ariaLabel={`${caption} pages`}
          />
        </div>
      ) : null}
    </div>
  );
}
