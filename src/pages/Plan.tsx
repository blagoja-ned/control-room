import { Link, useSearchParams } from "react-router";
import { Page } from "../components/Page";
import { PlanMosaic } from "../components/PlanMosaic";
import { Empty, SnapshotGate } from "../components/states";
import {
  buildTree,
  countMatching,
  filterTree,
  matchesFilter,
  PLAN_FILTERS,
  progressOf,
  readFilter,
  statusText,
  stepsBelow,
  writeFilter,
  type PlanFilter,
  type PlanNode,
  type ShownNode,
} from "../data/plan";
import type { PlanStep, Snapshot } from "../data/snapshot";

const FILTER_LABELS: Record<PlanFilter, string> = {
  open: "open and in work",
  waiting: "waiting",
  done: "done",
};

export function StepLabel({ step }: { step: PlanStep }) {
  return (
    <>
      <Link to={`/plan/${step.step_id}`}>{step.step_id}</Link>
      {step.title !== null && `: ${step.title}`}{" "}
      <span className="step-status" data-status={step.status}>
        {statusText(step)}
      </span>
    </>
  );
}

export function ProgressBar({ node }: { node: PlanNode }) {
  const { done, total } = progressOf(node);
  return (
    <span className="progress">
      <progress max={total} value={done} aria-label={`${node.step.step_id} progress`} /> {done} of {total} done
    </span>
  );
}

/** One cell for each step below a milestone, in its status' colour: the milestone's shape at a glance. */
function StepCells({ node }: { node: PlanNode }) {
  return (
    <span className="cells" aria-hidden="true">
      {stepsBelow(node).map((s) => (
        <span key={s.step_id} data-status={s.status} />
      ))}
    </span>
  );
}

function Branch({ nodes }: { nodes: ShownNode[] }) {
  return (
    <ul>
      {nodes.map((n) => (
        <li key={n.step.step_id} data-matches={n.matches} className={n.matches ? undefined : "muted"}>
          <StepLabel step={n.step} />
          {n.children.length > 0 && <Branch nodes={n.children} />}
        </li>
      ))}
    </ul>
  );
}

function PlanBody({ snapshot }: { snapshot: Snapshot }) {
  const [params, setParams] = useSearchParams();
  const filter = readFilter(params);
  const total = snapshot.plan.length;
  if (total === 0) return <Empty>No plan steps in this snapshot.</Empty>;
  const tree = buildTree(snapshot.plan);
  const progress = new Map(tree.map((n) => [n.step.step_id, n]));
  const shown = filterTree(tree, filter);
  const count = countMatching(snapshot.plan, filter);
  return (
    <>
      <PlanMosaic plan={snapshot.plan} lit={filter === null ? undefined : (s) => matchesFilter(s, filter)} />
      <form className="controls" aria-label="Filter the plan" onSubmit={(e) => e.preventDefault()}>
        <label>
          Show{" "}
          <select
            value={filter ?? ""}
            onChange={(e) => setParams(writeFilter(e.target.value === "" ? null : (e.target.value as PlanFilter)), {
                preventScrollReset: true,
              })}
          >
            <option value="">every step</option>
            {PLAN_FILTERS.map((f) => (
              <option key={f} value={f}>
                {FILTER_LABELS[f]}
              </option>
            ))}
          </select>
        </label>
        {filter !== null && <Link to="/plan">Show every step</Link>}
      </form>
      <p className="lead">
        The system names its steps by short ids. A title appears only where it was cleared for this
        public page. A milestone's bar counts the steps below it; its own status stands beside its name.
      </p>
      <p aria-live="polite">
        Showing {count} of {total} steps
        {filter !== null && count > 0 && "; the steps above them are shown dimmed, for their place in the plan"}.
      </p>
      {shown.length === 0 ? (
        <Empty>No step matches this filter.</Empty>
      ) : (
        <ul className="plan-tree" aria-label="Milestones">
          {shown.map((m) => {
            const whole = progress.get(m.step.step_id)!; // with every step below it, whatever the filter shows
            return (
              <li key={m.step.step_id} data-matches={m.matches} className="milestone">
                <span className={m.matches ? "milestone-name" : "milestone-name muted"}>
                  <StepLabel step={m.step} />
                </span>{" "}
                {whole.children.length > 0 && (
                  <>
                    <ProgressBar node={whole} />
                    <StepCells node={whole} />
                  </>
                )}
                {m.children.length > 0 && <Branch nodes={m.children} />}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export function Plan() {
  return (
    <Page title="Plan">
      <SnapshotGate>{(snapshot) => <PlanBody snapshot={snapshot} />}</SnapshotGate>
    </Page>
  );
}
