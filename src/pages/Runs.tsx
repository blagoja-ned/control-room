import type { ChangeEvent, CSSProperties } from "react";
import { Link, useSearchParams } from "react-router";
import { Page } from "../components/Page";
import { Result } from "../components/Result";
import { Empty, SnapshotGate } from "../components/states";
import { Skyline } from "../components/Skyline";
import { SubjectLink } from "../components/SubjectLink";
import { formatDuration, formatTime } from "../data/format";
import { applyView, DEFAULT_VIEW, readView, ROWS, writeView, type RunsView } from "../data/runs";
import { planStepOf, RUN_KINDS, RUN_RESULTS, type Snapshot } from "../data/snapshot";

const SORT_LABELS = { start: "Start time", duration: "Length" } as const;
const DIR_LABELS = {
  start: { desc: "Newest first", asc: "Oldest first" },
  duration: { desc: "Longest first", asc: "Shortest first" },
} as const;

function sameView(a: RunsView, b: RunsView): boolean {
  return a.kind === b.kind && a.result === b.result && a.sort === b.sort && a.dir === b.dir;
}

function Controls({ view, onChange }: { view: RunsView; onChange: (next: RunsView) => void }) {
  // Each select changes one field of the view; "" stands for "every" in the two filters.
  const set =
    <K extends keyof RunsView>(key: K) =>
    (event: ChangeEvent<HTMLSelectElement>) =>
      onChange({ ...view, rows: ROWS, [key]: event.target.value === "" ? null : event.target.value });
  return (
    <form className="controls" aria-label="Filter and sort the runs" onSubmit={(e) => e.preventDefault()}>
      <label>
        Kind{" "}
        <select value={view.kind ?? ""} onChange={set("kind")}>
          <option value="">every kind</option>
          {RUN_KINDS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      </label>
      <label>
        Result{" "}
        <select value={view.result ?? ""} onChange={set("result")}>
          <option value="">every result</option>
          {RUN_RESULTS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </label>
      <label>
        Sort by{" "}
        <select value={view.sort} onChange={set("sort")}>
          {Object.entries(SORT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Order{" "}
        <select value={view.dir} onChange={set("dir")}>
          {Object.entries(DIR_LABELS[view.sort]).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {!sameView(view, DEFAULT_VIEW) && <Link to="/runs">Clear filters and sort</Link>}
    </form>
  );
}

function RunsBody({ snapshot }: { snapshot: Snapshot }) {
  const [params, setParams] = useSearchParams();
  const view = readView(params);
  const total = snapshot.runs.length;
  if (total === 0) return <Empty>No runs in this snapshot.</Empty>;
  const shown = applyView(snapshot.runs, view);
  const drawn = shown.slice(0, view.rows);
  const more = drawn.length < shown.length;
  const longest = Math.max(1, ...snapshot.runs.map((r) => r.duration_s ?? 0));
  return (
    <>
      <Skyline runs={snapshot.runs} lit={shown.length === total ? undefined : new Set(shown.map((r) => r.run_id))} />
      <Controls view={view} onChange={(next) => setParams(writeView(next), { preventScrollReset: true })} />
      <p aria-live="polite">
        {shown.length === total
          ? `Showing ${drawn.length} of ${total} runs.`
          : `Showing ${drawn.length} of ${shown.length} matching runs, out of ${total}.`}
      </p>
      {shown.length === 0 ? (
        <Empty>No run matches these filters.</Empty>
      ) : (
        <table>
          <caption className="visually-hidden">
            Runs, sorted by {SORT_LABELS[view.sort].toLowerCase()}, {DIR_LABELS[view.sort][view.dir].toLowerCase()}
          </caption>
          <thead>
            <tr>
              <th scope="col">Run</th>
              <th scope="col">Kind</th>
              <th scope="col">Step</th>
              <th scope="col">Started</th>
              <th scope="col">Result</th>
              <th scope="col">Length</th>
            </tr>
          </thead>
          <tbody>
            {drawn.map((r) => (
              <tr key={r.run_id}>
                <th scope="row">
                  <SubjectLink to={`/runs/${r.run_id}`}>{r.run_id}</SubjectLink>
                </th>
                <td data-label="Kind">{r.kind}</td>
                <td data-label="Step">
                  {r.step_id === null ? (
                    "none"
                  ) : planStepOf(snapshot, r) ? (
                    <Link to={`/plan/${r.step_id}`}>{r.step_id}</Link>
                  ) : (
                    r.step_id
                  )}
                </td>
                <td data-label="Started">{formatTime(r.start)}</td>
                <td data-label="Result">
                  <Result run={r} />
                </td>
                <td data-label="Length">
                  <span className="length" style={{ "--share": (r.duration_s ?? 0) / longest } as CSSProperties}>
                    {formatDuration(r.duration_s)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {shown.length > ROWS && (
        // At the end it stays, switched off, so the keyboard's focus is not lost with it.
        <button
          type="button"
          aria-disabled={!more}
          onClick={() =>
            more &&
            setParams(writeView({ ...view, rows: view.rows + ROWS }), { preventScrollReset: true, replace: true })
          }
        >
          {more ? `Show ${Math.min(ROWS, shown.length - drawn.length)} more` : "All of them are shown"}
        </button>
      )}
    </>
  );
}

export function Runs() {
  return (
    <Page title="Runs">
      <SnapshotGate>{(snapshot) => <RunsBody snapshot={snapshot} />}</SnapshotGate>
    </Page>
  );
}
