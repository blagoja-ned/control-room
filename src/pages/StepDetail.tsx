import { Link, useParams } from "react-router";
import { Page } from "../components/Page";
import { Empty, SnapshotGate } from "../components/states";
import { formatTime } from "../data/format";
import { ancestorsOf, buildTree, findNode, statusText } from "../data/plan";
import { STEP_ID_RE, type Snapshot } from "../data/snapshot";
import { ProgressBar, StepLabel } from "./Plan";

function StepBody({ snapshot, stepId }: { snapshot: Snapshot; stepId: string }) {
  const node = findNode(buildTree(snapshot.plan), stepId);
  if (node === null) {
    return (
      <Empty>
        No step with this id is in the plan; a finished step leaves the plan for the system's history.{" "}
        <Link to="/plan">See the whole plan</Link>.
      </Empty>
    );
  }
  const { step } = node;
  const above = ancestorsOf(snapshot.plan, stepId);
  const runs = snapshot.runs.filter((r) => r.step_id === stepId).sort((a, b) => b.start.localeCompare(a.start));
  return (
    <>
      {step.title !== null && <p className="step-title">{step.title}</p>}
      <dl className="details">
        <dt>Status</dt>
        <dd>
          <span className="step-status" data-status={step.status}>
            {statusText(step)}
          </span>
        </dd>
        <dt>Part of</dt>
        <dd>
          {above.length === 0 ? (
            "none (a milestone)"
          ) : (
            <nav aria-label="Steps above this one">
              {above.map((s, i) => (
                <span key={s.step_id}>
                  {i > 0 && " › "}
                  <Link to={`/plan/${s.step_id}`}>{s.step_id}</Link>
                </span>
              ))}
            </nav>
          )}
        </dd>
        {node.children.length > 0 && (
          <>
            <dt>Progress</dt>
            <dd>
              <ProgressBar node={node} />
            </dd>
          </>
        )}
      </dl>
      <h2>Steps below it</h2>
      {node.children.length === 0 ? (
        <Empty>No steps below this one.</Empty>
      ) : (
        <ul>
          {node.children.map((c) => (
            <li key={c.step.step_id}>
              <StepLabel step={c.step} />
            </li>
          ))}
        </ul>
      )}
      <h2>Runs on this step</h2>
      {runs.length === 0 ? (
        <Empty>No run in this snapshot worked on this step.</Empty>
      ) : (
        <ul>
          {runs.map((r) => (
            <li key={r.run_id}>
              <Link to={`/runs/${r.run_id}`}>{r.run_id}</Link> {r.kind}, {r.result}{" "}
              <span className="muted">(started {formatTime(r.start)})</span>
            </li>
          ))}
        </ul>
      )}
      <p>
        <Link to="/plan">The whole plan</Link>
      </p>
    </>
  );
}

export function StepDetail() {
  const stepId = useParams().stepId ?? "";
  // Only a step id's own form is repeated in the heading; any other text in the address is not shown.
  const title = STEP_ID_RE.test(stepId) ? `Step ${stepId}` : "Step";
  return (
    <Page title={title} className="detail">
      <SnapshotGate>{(snapshot) => <StepBody snapshot={snapshot} stepId={stepId} />}</SnapshotGate>
    </Page>
  );
}
