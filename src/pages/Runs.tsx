import { useMemo, type ChangeEvent, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router";
import { Page } from "../components/Page";
import { Result } from "../components/Result";
import { Empty, SnapshotGate } from "../components/states";
import { Skyline } from "../components/Skyline";
import { SubjectLink } from "../components/SubjectLink";
import { formatDuration, formatMoment } from "../data/format";
import { runWork } from "../data/names";
import { applyView, countedRuns, DEFAULT_VIEW, readView, ROWS, writeView, type RunsView } from "../data/runs";
import { planStepOf, RUN_KINDS, RUN_RESULTS, type Snapshot } from "../data/snapshot";
import { KIND_LABELS, RESULT_LABELS } from "../data/words";

const SORT_LABELS = { start: "Start time", duration: "Length" } as const;
const DIR_LABELS = {
  start: { desc: "Newest first", asc: "Oldest first" },
  duration: { desc: "Longest first", asc: "Shortest first" },
} as const;

function sameView(a: RunsView, b: RunsView): boolean {
  return (
    a.kind === b.kind && a.result === b.result && a.noStep === b.noStep && a.sort === b.sort && a.dir === b.dir
  );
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
        Kind of run{" "}
        <select value={view.kind ?? ""} onChange={set("kind")}>
          <option value="">every kind</option>
          {RUN_KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABELS[k]}
            </option>
          ))}
        </select>
      </label>
      <label>
        How it ended{" "}
        <select value={view.result ?? ""} onChange={set("result")}>
          <option value="">every way</option>
          {RUN_RESULTS.map((r) => (
            <option key={r} value={r}>
              {RESULT_LABELS[r]}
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
      <label className="tick">
        <input
          type="checkbox"
          checked={view.noStep}
          onChange={(event) => onChange({ ...view, rows: ROWS, noStep: event.target.checked })}
        />
        Show runs with no step recorded
      </label>
      {!sameView(view, DEFAULT_VIEW) && <Link to="/runs">Clear filters and sort</Link>}
    </form>
  );
}

function RunsBody({ snapshot }: { snapshot: Snapshot }) {
  const [params, setParams] = useSearchParams();
  const view = readView(params);
  // The same list between two drawings, so the memoized skyline is not drawn again when only the rows grow.
  const counted = useMemo(() => countedRuns(snapshot.runs, view.noStep), [snapshot.runs, view.noStep]);
  const total = counted.length;
  const hidden = snapshot.runs.length - total;
  if (snapshot.runs.length === 0) return <Empty>No runs in this snapshot.</Empty>;
  const shown = applyView(counted, view);
  const drawn = shown.slice(0, view.rows);
  const more = drawn.length < shown.length;
  const longest = Math.max(1, ...counted.map((r) => r.duration_s ?? 0));
  return (
    <>
      {total > 0 && (
        <Skyline runs={counted} lit={shown.length === total ? undefined : new Set(shown.map((r) => r.run_id))} />
      )}
      <Controls view={view} onChange={(next) => setParams(writeView(next), { preventScrollReset: true })} />
      {view.noStep && (view.result === null || view.result === "no step") ? (
        <p className="muted">
          “No step recorded” means that the record does not say what the run worked on or how it ended. Some of these runs
          worked on the plan all the same, others answered a message from the owner.
        </p>
      ) : null}
      <p aria-live="polite">
        {shown.length === total
          ? `Showing ${drawn.length} of ${total} runs.`
          : `Showing ${drawn.length} of ${shown.length} matching runs, out of ${total}.`}
        {hidden > 0 && ` Hidden: ${hidden} with no step recorded.`}
      </p>
      {shown.length === 0 ? (
        <Empty>
          {applyView(snapshot.runs, view).length > 0
            ? "The runs left here have no step recorded, and those are hidden. Tick the box above to show them."
            : "No run matches these filters."}
        </Empty>
      ) : (
        <table>
          <caption className="visually-hidden">
            Runs, sorted by {SORT_LABELS[view.sort].toLowerCase()}, {DIR_LABELS[view.sort][view.dir].toLowerCase()}
          </caption>
          <thead>
            <tr>
              <th scope="col">Started (UTC)</th>
              <th scope="col">Worked on</th>
              <th scope="col">How it ended</th>
              <th scope="col">Length</th>
            </tr>
          </thead>
          <tbody>
            {drawn.map((r) => (
              <tr key={r.run_id}>
                <th scope="row">
                  <SubjectLink to={`/runs/${r.run_id}`}>{formatMoment(r.start)}</SubjectLink>
                </th>
                <td data-label="Worked on" className="wide">
                  {planStepOf(snapshot, r) ? <Link to={`/plan/${r.step_id}`}>{runWork(r)}</Link> : runWork(r)}
                  {r.step_id !== null && <span className="muted run-kind">{KIND_LABELS[r.kind]}</span>}
                </td>
                <td data-label="How it ended">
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
    <Page
      title="Runs"
      lead="A run is one work session of the AI agent. This page lists the latest ones, so you can see when the agent worked, on what, for how long, and how each run ended."
    >
      <SnapshotGate>{(snapshot) => <RunsBody snapshot={snapshot} />}</SnapshotGate>
    </Page>
  );
}
