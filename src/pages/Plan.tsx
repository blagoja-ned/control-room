import { Link, useSearchParams } from "react-router";
import { Page } from "../components/Page";
import { PlanMosaic } from "../components/PlanMosaic";
import { Empty, SnapshotGate } from "../components/states";
import { planNames } from "../data/names";
import {
  buildTree,
  byTopic,
  countMatching,
  filterTree,
  matchesFilter,
  PLAN_FILTERS,
  progressOf,
  readFilter,
  statusText,
  writeFilter,
  type PlanFilter,
  type ShownNode,
} from "../data/plan";
import type { PlanStep, Snapshot } from "../data/snapshot";

const FILTER_LABELS: Record<PlanFilter, string> = {
  open: "not started or in progress",
  waiting: "waiting",
  done: "done",
};

export function StepLabel({ step, name }: { step: PlanStep; name: string }) {
  return (
    <>
      <Link to={`/plan/${step.step_id}`}>{name}</Link>{" "}
      <span className="step-status" data-status={step.status}>
        {statusText(step)}
      </span>
    </>
  );
}

export function ProgressBar({ steps, label }: { steps: PlanStep[]; label: string }) {
  const { done, total } = progressOf(steps);
  return (
    <span className="progress">
      <progress max={total} value={done} aria-label={`${label}: progress`} /> {done} of {total}{" "}
      {total === 1 ? "step" : "steps"} done
    </span>
  );
}

/** One cell for each step of a topic, in its status' colour: the topic's shape at a glance. */
function StepCells({ steps }: { steps: PlanStep[] }) {
  return (
    <span className="cells" aria-hidden="true">
      {steps.map((s) => (
        <span key={s.step_id} data-status={s.status} />
      ))}
    </span>
  );
}

function Branch({ nodes, names, label }: { nodes: ShownNode[]; names: Map<string, string>; label?: string }) {
  return (
    <ul aria-label={label}>
      {nodes.map((n) => (
        <li key={n.step.step_id} data-matches={n.matches} className={n.matches ? undefined : "muted"}>
          <StepLabel step={n.step} name={names.get(n.step.step_id)!} />
          {n.children.length > 0 && <Branch nodes={n.children} names={names} />}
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
  const names = planNames(snapshot.plan);
  const topics = byTopic(buildTree(snapshot.plan))
    .map((t) => ({ ...t, shown: filterTree(t.roots, filter) }))
    .filter((t) => t.shown.length > 0);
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
      <p aria-live="polite">
        Showing {count} of {total} steps
        {filter !== null && count > 0 && "; the larger steps they belong to are shown dimmed"}.
      </p>
      {topics.length === 0 ? (
        <Empty>No step matches this filter.</Empty>
      ) : (
        <ul className="plan-tree" aria-label="Topics of the plan">
          {topics.map(({ topic, steps, shown }) => (
            <li key={topic.name} className="milestone">
              <h2>{topic.name}</h2>
              <p>{topic.about}</p>
              <ProgressBar steps={steps} label={topic.name} />
              <StepCells steps={steps} />
              {/* a new filter makes a new element, so it starts open or closed as the filter asks */}
              <details key={filter ?? "all"} open={filter !== null}>
                <summary>{filter === null ? "See its steps" : `Its steps: ${FILTER_LABELS[filter]}`}</summary>
                <Branch nodes={shown} names={names} label={`Steps: ${topic.name}`} />
              </details>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function Plan() {
  return (
    <Page
      title="Plan"
      lead="The agent does not choose its work freely: it follows this written plan. The page groups the plan’s steps by topic and shows what is done and what still waits."
    >
      <SnapshotGate>{(snapshot) => <PlanBody snapshot={snapshot} />}</SnapshotGate>
    </Page>
  );
}
