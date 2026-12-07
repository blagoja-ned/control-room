import { Link } from "react-router";
import { Empty, SnapshotGate } from "../components/states";
import { formatDuration, formatTime } from "../data/format";
import {
  PART_STATES,
  STEP_STATUSES,
  type Part,
  type PlanStep,
  type Run,
  type Snapshot,
  type UsageWindow,
} from "../data/snapshot";

const LATEST_RUNS = 5;

function countBy<T, K extends string>(items: T[], keys: readonly K[], keyOf: (item: T) => K): Record<K, number> {
  const counts = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
  for (const item of items) counts[keyOf(item)] += 1;
  return counts;
}

function Parts({ parts }: { parts: Part[] }) {
  if (parts.length === 0) return <Empty>No parts in this snapshot.</Empty>;
  const counts = countBy(parts, PART_STATES, (p) => p.state);
  return (
    <>
      <p>
        {PART_STATES.map((s) => `${counts[s]} ${s}`).join(" · ")}
      </p>
      <ul className="parts">
        {parts.map((p) => (
          <li key={p.id} data-state={p.state}>
            <Link to={`/parts/${p.id}`}>{p.name}</Link> <span className="muted">({p.kind})</span>:{" "}
            <span className="health">{p.state}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Window({ label, window }: { label: string; window: UsageWindow }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>
        <meter min={0} max={100} low={90} high={95} optimum={0} value={window.pct} aria-label={`${label} used`} />{" "}
        {window.pct}% used, resets {formatTime(window.resets_at)}
      </dd>
    </>
  );
}

function UsageLimit({ usage }: { usage: Snapshot["usage"] }) {
  if (usage === null) return <Empty>No usage reading in this snapshot.</Empty>;
  return (
    <dl className="usage">
      <Window label="5-hour window" window={usage.five_hour} />
      <Window label="7-day window" window={usage.seven_day} />
    </dl>
  );
}

function LatestRuns({ runs }: { runs: Run[] }) {
  if (runs.length === 0) return <Empty>No runs in this snapshot.</Empty>;
  const latest = [...runs].sort((a, b) => b.start.localeCompare(a.start)).slice(0, LATEST_RUNS);
  return (
    <table>
      <caption className="visually-hidden">The {latest.length} latest runs, newest first</caption>
      <thead>
        <tr>
          <th scope="col">Run</th>
          <th scope="col">Kind</th>
          <th scope="col">Step</th>
          <th scope="col">Result</th>
          <th scope="col">Length</th>
        </tr>
      </thead>
      <tbody>
        {latest.map((r) => (
          <tr key={r.run_id}>
            <th scope="row">
              <Link to={`/runs/${r.run_id}`}>{r.run_id}</Link>
            </th>
            <td>{r.kind}</td>
            <td>{r.step_id ?? "none"}</td>
            <td>{r.result}</td>
            <td>{formatDuration(r.duration_s)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PlanCounts({ plan }: { plan: PlanStep[] }) {
  if (plan.length === 0) return <Empty>No plan steps in this snapshot.</Empty>;
  const counts = countBy(plan, STEP_STATUSES, (s) => s.status);
  return (
    <ul className="counts">
      {STEP_STATUSES.map((s) => (
        <li key={s}>
          {s}: {counts[s]}
        </li>
      ))}
    </ul>
  );
}

export function OverviewBody({ snapshot }: { snapshot: Snapshot }) {
  return (
    <>
      <p className="muted">Snapshot taken {formatTime(snapshot.as_of)}.</p>
      <section aria-labelledby="parts-title">
        <h2 id="parts-title">Parts</h2>
        <Parts parts={snapshot.parts} />
      </section>
      <section aria-labelledby="usage-title">
        <h2 id="usage-title">Usage limit</h2>
        <UsageLimit usage={snapshot.usage} />
      </section>
      <section aria-labelledby="runs-title">
        <h2 id="runs-title">Latest runs</h2>
        <LatestRuns runs={snapshot.runs} />
        <p>
          <Link to="/runs">All runs</Link>
        </p>
      </section>
      <section aria-labelledby="plan-title">
        <h2 id="plan-title">Plan</h2>
        <PlanCounts plan={snapshot.plan} />
        <p>
          <Link to="/plan">The whole plan</Link>
        </p>
      </section>
    </>
  );
}

export function Overview() {
  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title">Overview</h1>
      <SnapshotGate>{(snapshot) => <OverviewBody snapshot={snapshot} />}</SnapshotGate>
    </section>
  );
}
