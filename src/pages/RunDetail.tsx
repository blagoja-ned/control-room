import { Link, useParams } from "react-router";
import { Page } from "../components/Page";
import { Result } from "../components/Result";
import { Skyline } from "../components/Skyline";
import { Empty, SnapshotGate } from "../components/states";
import { formatDuration, formatTime } from "../data/format";
import { planStepOf, RUN_ID_RE, type Snapshot } from "../data/snapshot";

function RunBody({ snapshot, runId }: { snapshot: Snapshot; runId: string }) {
  const run = snapshot.runs.find((r) => r.run_id === runId);
  if (run === undefined) {
    return (
      <Empty>
        No run with this id is in the snapshot. <Link to="/runs">See all runs</Link>.
      </Empty>
    );
  }
  const step = planStepOf(snapshot, run);
  return (
    <>
      <Skyline runs={snapshot.runs} current={runId} />
      <dl className="details">
        <dt>Kind</dt>
        <dd>{run.kind}</dd>
        <dt>Step</dt>
        <dd>
          {run.step_id === null ? (
            "none (the run found no step to do)"
          ) : step !== null ? (
            <>
              <Link to={`/plan/${step.step_id}`}>{step.step_id}</Link>
              {step.title !== null && `: ${step.title}`} <span className="muted">({step.status})</span>
            </>
          ) : (
            <>
              {run.step_id} <span className="muted">(no longer in the plan)</span>
            </>
          )}
        </dd>
        <dt>Started</dt>
        <dd>{formatTime(run.start)}</dd>
        <dt>Ended</dt>
        <dd>{run.end === null ? "still running" : formatTime(run.end)}</dd>
        <dt>Length</dt>
        <dd>{formatDuration(run.duration_s)}</dd>
        <dt>Result</dt>
        <dd>
          <Result run={run} />
        </dd>
      </dl>
      <p>
        <Link to="/runs">All runs</Link>
      </p>
    </>
  );
}

export function RunDetail() {
  const runId = useParams().runId ?? "";
  // Only a run id's own form is repeated in the heading; any other text in the address is not shown.
  const title = RUN_ID_RE.test(runId) ? `Run ${runId}` : "Run";
  return (
    <Page title={title} detail>
      <SnapshotGate>{(snapshot) => <RunBody snapshot={snapshot} runId={runId} />}</SnapshotGate>
    </Page>
  );
}
