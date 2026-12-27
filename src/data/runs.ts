// The Runs list's view: which runs it shows and in what order, read from and written to the URL's search
// parameters, so a filtered and sorted list can be bookmarked, shared and restored with the browser's back button.
// A parameter with a value outside its list is read as absent (the page never fails on a hand-edited address).

import { RUN_KINDS, RUN_RESULTS, type Run, type RunKind, type RunResult } from "./snapshot";

export const SORT_KEYS = ["start", "duration"] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export const SORT_DIRS = ["desc", "asc"] as const;
export type SortDir = (typeof SORT_DIRS)[number];

export interface RunsView {
  kind: RunKind | null; // null: every kind
  result: RunResult | null; // null: every result
  noStep: boolean; // whether the runs without a recorded step are on the page at all
  sort: SortKey;
  dir: SortDir;
  rows: number; // how many rows of the list are drawn at most; a multiple of ROWS
}

/** The list grows by this many rows at a time: two hundred at once make a page of forty phone screens. */
export const ROWS = 50;

/** The view with no parameters: every run, newest first. */
export const DEFAULT_VIEW: RunsView = { kind: null, result: null, noStep: true, sort: "start", dir: "desc", rows: ROWS };

function pick<T extends string>(value: string | null, allowed: readonly T[]): T | null {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

function readRows(value: string | null): number {
  const n = value !== null && /^\d{1,5}$/.test(value) ? Number(value) : ROWS;
  return Math.max(1, Math.ceil(n / ROWS)) * ROWS;
}

/** Reads the view from the search parameters; a missing or unknown value takes the default. */
export function readView(params: URLSearchParams): RunsView {
  return {
    kind: pick(params.get("kind"), RUN_KINDS),
    result: pick(params.get("result"), RUN_RESULTS),
    noStep: params.get("nostep") !== "hide",
    sort: pick(params.get("sort"), SORT_KEYS) ?? DEFAULT_VIEW.sort,
    dir: pick(params.get("dir"), SORT_DIRS) ?? DEFAULT_VIEW.dir,
    rows: readRows(params.get("rows")),
  };
}

/** Writes the view as search parameters; a value equal to the default is left out, so the plain list has a plain URL. */
export function writeView(view: RunsView): URLSearchParams {
  const params = new URLSearchParams();
  if (view.kind !== null) params.set("kind", view.kind);
  if (view.result !== null) params.set("result", view.result);
  if (!view.noStep) params.set("nostep", "hide");
  if (view.sort !== DEFAULT_VIEW.sort) params.set("sort", view.sort);
  if (view.dir !== DEFAULT_VIEW.dir) params.set("dir", view.dir);
  if (view.rows !== DEFAULT_VIEW.rows) params.set("rows", String(view.rows));
  return params;
}

function compare(a: Run, b: Run, sort: SortKey): number {
  if (sort === "duration") {
    // A run still going has no length yet; it sorts after every finished run, in either direction (below).
    return (a.duration_s ?? 0) - (b.duration_s ?? 0);
  }
  return a.start.localeCompare(b.start); // the same fixed UTC form everywhere, so text order is time order
}

/** The runs the page counts and draws: all of them, or only those with a recorded step. */
export function countedRuns(runs: Run[], noStep: boolean): Run[] {
  return noStep ? runs : runs.filter((r) => r.step_id !== null);
}

/** The runs the view's kind and result leave, in its order; `runs` are the counted ones. Ties keep a fixed order (by run id, in the same direction). */
export function applyView(runs: readonly Run[], view: RunsView): Run[] {
  const sign = view.dir === "asc" ? 1 : -1;
  return runs
    .filter((r) => (view.kind === null || r.kind === view.kind) && (view.result === null || r.result === view.result))
    .sort((a, b) => {
      if (view.sort === "duration" && (a.duration_s === null) !== (b.duration_s === null)) {
        return a.duration_s === null ? 1 : -1;
      }
      return sign * (compare(a, b, view.sort) || a.run_id.localeCompare(b.run_id));
    });
}
