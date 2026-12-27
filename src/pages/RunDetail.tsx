import { Link, useParams } from "react-router";
import { Page } from "../components/Page";
import { Result } from "../components/Result";
import { Skyline } from "../components/Skyline";
import { Empty, SnapshotGate } from "../components/states";
import { formatDuration, formatTime, startOfRunId } from "../data/format";
import { runWork } from "../data/names";
import { planStepOf, type Snapshot } from "../data/snapshot";
import { KIND_LABELS, STATUS_LABELS } from "../data/words";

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
        <dt>Worked on</dt>
        <dd>
          {run.step_id === null ? (
            "no step recorded: the record of this run does not say what it worked on"
          ) : step !== null ? (
            <>
              <Link to={`/plan/${step.step_id}`}>{runWork(run)}</Link>{" "}
              <span className="muted">(this step is now: {STATUS_LABELS[step.status].toLowerCase()})</span>
            </>
          ) : (
            <>
              {runWork(run)} <span className="muted">(finished since, and no longer in the plan)</span>
            </>
          )}
        </dd>
        {run.step_id !== null && (
          <>
            <dt>Kind of run</dt>
            <dd>{KIND_LABELS[run.kind]}</dd>
          </>
        )}
        <dt>Started</dt>
        <dd>{formatTime(run.start)}</dd>
        <dt>Ended</dt>
        <dd>{run.end === null ? "still running" : formatTime(run.end)}</dd>
        <dt>Length</dt>
        <dd>{formatDuration(run.duration_s)}</dd>
        <dt>How it ended</dt>
        <dd>
          <Result run={run} />
        </dd>
      </dl>
      <p>
        <Link to="/runs">All runs</Link>
      </p>
      <p className="small-print">
        In the system’s own records: run {run.run_id}
        {run.step_id !== null && `, step ${run.step_id}`}.
      </p>
    </>
  );
}

export function RunDetail() {
  const runId = useParams().runId ?? "";
  // Only a run id's own form is read for the heading; any other text in the address is not shown.
  const start = startOfRunId(runId);
  const title = start === null ? "Run" : `Run of ${formatTime(start)}`;
  return (
    <Page title={title} lead="One work session of the AI agent: what it worked on, how long it took and how it ended." detail>
      <SnapshotGate>{(snapshot) => <RunBody snapshot={snapshot} runId={runId} />}</SnapshotGate>
    </Page>
  );
}
