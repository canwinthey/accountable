export interface SortState {
  id: string;
  desc: boolean;
}

/** URL form: "name" for ascending, "-name" for descending. No value means the default sort. */
export function parseSort(param: string | null, fallback: SortState | null): SortState | null {
  if (!param) return fallback;
  return param.startsWith("-") ? { id: param.slice(1), desc: true } : { id: param, desc: false };
}

export function serializeSort(sort: SortState): string {
  return `${sort.desc ? "-" : ""}${sort.id}`;
}

/**
 * Click on a heading: ascending, then descending, then back to the default.
 * Returns the new URL value, or null to clear it (default sort).
 */
export function nextSortParam(current: SortState | null, columnId: string): string | null {
  if (!current || current.id !== columnId) return serializeSort({ id: columnId, desc: false });
  if (!current.desc) return serializeSort({ id: columnId, desc: true });
  return null;
}

/** Case-insensitive match of the query against any of the texts. An empty query matches everything. */
export function matchesSearch(texts: string[], query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return texts.some((text) => text.toLowerCase().includes(needle));
}
