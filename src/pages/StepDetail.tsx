import { Link, useParams } from "react-router";
import { Page } from "../components/Page";
import { Empty, SnapshotGate } from "../components/states";
import { formatDuration, formatTime } from "../data/format";
import { planNames, stepHeading, topicOf } from "../data/names";
import { ancestorsOf, buildTree, findNode, statusText, stepsBelow } from "../data/plan";
import { STEP_ID_RE, type Snapshot } from "../data/snapshot";
import { KIND_LABELS } from "../data/words";
import { Result } from "../components/Result";
import { ProgressBar, StepLabel } from "./Plan";

function StepBody({ snapshot, stepId }: { snapshot: Snapshot; stepId: string }) {
  const node = findNode(buildTree(snapshot.plan), stepId);
  if (node === null) {
    return (
      <Empty>
        No step with this id is in the plan; a finished step leaves the plan for the system’s history.{" "}
        <Link to="/plan">See the whole plan</Link>.
      </Empty>
    );
  }
  const { step } = node;
  const names = planNames(snapshot.plan);
  const topic = topicOf(stepId);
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
        <dt>Topic</dt>
        <dd>
          {topic.name} <span className="muted">({topic.about})</span>
        </dd>
        <dt>Part of</dt>
        <dd>
          {above.length === 0 ? (
            "no larger step: it stands directly under its topic"
          ) : (
            <nav aria-label="Steps above this one">
              {above.map((s, i) => (
                <span key={s.step_id}>
                  {i > 0 && " › "}
                  <Link to={`/plan/${s.step_id}`}>{names.get(s.step_id)}</Link>
                </span>
              ))}
            </nav>
          )}
        </dd>
        {node.children.length > 0 && (
          <>
            <dt>Smaller steps</dt>
            <dd>
              <ProgressBar steps={stepsBelow(node)} label={names.get(stepId)!} />
            </dd>
          </>
        )}
      </dl>
      <h2>Smaller steps in it</h2>
      {node.children.length === 0 ? (
        <Empty>This step has no smaller steps.</Empty>
      ) : (
        <ul>
          {node.children.map((c) => (
            <li key={c.step.step_id}>
              <StepLabel step={c.step} name={names.get(c.step.step_id)!} />
            </li>
          ))}
        </ul>
      )}
      <h2>Runs on this step</h2>
      {runs.length === 0 ? (
        <Empty>None of the recorded runs worked on this step.</Empty>
      ) : (
        <ul>
          {runs.map((r) => (
            <li key={r.run_id}>
              <Link to={`/runs/${r.run_id}`}>{formatTime(r.start)}</Link>: {KIND_LABELS[r.kind].toLowerCase()},{" "}
              {formatDuration(r.duration_s)} <Result run={r} />
            </li>
          ))}
        </ul>
      )}
      <p>
        <Link to="/plan">The whole plan</Link>
      </p>
      <p className="small-print">In the system’s own plan: step {stepId}.</p>
    </>
  );
}

export function StepDetail() {
  const stepId = useParams().stepId ?? "";
  // Only a step id's own form is read for the heading; any other text in the address is not shown.
  const title = STEP_ID_RE.test(stepId) ? stepHeading(stepId) : "Step";
  return (
    <Page title={title} lead="One step of the plan: how it stands, what belongs to it, and the runs that worked on it." detail>
      <SnapshotGate>{(snapshot) => <StepBody snapshot={snapshot} stepId={stepId} />}</SnapshotGate>
    </Page>
  );
}
