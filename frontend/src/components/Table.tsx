import {
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { useMemo, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { matchesSearch, nextSortParam, parseSort, type SortState } from "../lib/table";

/** Numbers compare as numbers. Text compares ignoring case, with digits in order. Dates sort as ISO text. */
function compareValues(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "en", { sensitivity: "base", numeric: true });
}

export interface Column<T> {
  id: string;
  header: string;
  /** Value used to sort: a number, a date text or a stage index, never a formatted label. */
  sortValue: (row: T) => string | number;
  cell: (row: T) => ReactNode;
  /** Texts the search box looks at. Leave out for columns that are not searched. */
  search?: (row: T) => string;
  numeric?: boolean;
}

interface TableProps<T> {
  label: string;
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => number;
  defaultSort: SortState;
  searchPlaceholder: string;
  actions?: (row: T) => ReactNode;
  /** Extra filter applied before search, for example the contact status. */
  filter?: (row: T) => boolean;
  toolbar?: ReactNode;
  emptyMessage: string;
}

/**
 * Table with search and click-to-sort headings. Search text and sort live in the page address (T7).
 */
export function Table<T>({
  label,
  rows,
  columns,
  rowKey,
  defaultSort,
  searchPlaceholder,
  actions,
  filter,
  toolbar,
  emptyMessage,
}: TableProps<T>) {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const sort = parseSort(params.get("sort"), defaultSort) ?? defaultSort;

  const visible = useMemo(
    () =>
      rows
        .filter((row) => (filter ? filter(row) : true))
        .filter((row) => matchesSearch(columns.map((c) => c.search?.(row) ?? "").filter(Boolean), query)),
    [rows, columns, filter, query],
  );

  const defs = useMemo<ColumnDef<T>[]>(
    () =>
      columns.map((c) => ({
        id: c.id,
        header: c.header,
        accessorFn: c.sortValue,
        sortingFn: (a, b, columnId) => compareValues(a.getValue(columnId), b.getValue(columnId)),
      })),
    [columns],
  );
  // Must be a stable reference. TanStack Table memoizes the sorted rows on this array; a new array on
  // every render re-sorts, which queues a page-index reset (a state update), which renders again: an
  // endless synchronous render loop that froze the page when the first re-render happened.
  const sorting = useMemo<SortingState>(() => [{ id: sort.id, desc: sort.desc }], [sort.id, sort.desc]);
  const table = useReactTable({
    data: visible,
    columns: defs,
    state: { sorting },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    // No pagination here, so never queue page-index resets.
    autoResetPageIndex: false,
    enableSortingRemoval: false,
    getRowId: (row) => String(rowKey(row)),
  });

  function update(name: string, value: string | null) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );
  }

  const byId = new Map(columns.map((c) => [c.id, c]));
  const sortedRows = table.getRowModel().rows;
  const emptyAll = rows.length === 0;

  return (
    <>
      <div className="toolbar">
        <input
          className="search"
          type="search"
          aria-label={`Search ${label}`}
          placeholder={searchPlaceholder}
          value={query}
          onChange={(event) => update("q", event.target.value)}
        />
        {toolbar}
      </div>
      <div className="panel table-wrap">
        <table className="data" aria-label={label}>
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort.id === c.id;
                return (
                  <th
                    key={c.id}
                    className={c.numeric ? "num" : undefined}
                    aria-sort={active ? (sort.desc ? "descending" : "ascending") : "none"}
                  >
                    <button type="button" onClick={() => update("sort", nextSortParam(sort, c.id) )}>
                      {c.header}
                      <span className="sort-arrow" aria-hidden="true">
                        {active ? (sort.desc ? "▼" : "▲") : ""}
                      </span>
                    </button>
                  </th>
                );
              })}
              {actions ? (
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {sortedRows.map((row) => (
              <tr key={row.id}>
                {columns.map((c) => (
                  <td key={c.id} className={c.numeric ? "num" : undefined}>
                    {byId.get(c.id)!.cell(row.original)}
                  </td>
                ))}
                {actions ? <td className="row-actions">{actions(row.original)}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
        {sortedRows.length === 0 ? (
          <p className="empty">
            {emptyAll ? (
              emptyMessage
            ) : (
              <>
                Nothing matches your search or filter.{" "}
                {query ? (
                  <button type="button" className="link-btn" onClick={() => update("q", null)}>
                    Clear search
                  </button>
                ) : null}
              </>
            )}
          </p>
        ) : null}
      </div>
    </>
  );
}
