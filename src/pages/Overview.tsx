import { useMemo, useState } from "react";
import { Link } from "react-router";
import { LivingCore } from "../components/core/LivingCore";
import { Page } from "../components/Page";
import { Result } from "../components/Result";
import { Empty, SnapshotGate } from "../components/states";
import { SubjectLink } from "../components/SubjectLink";
import { formatDuration, formatTime } from "../data/format";
import { buildGraph } from "../data/graph";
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

function Parts({
  parts,
  active,
  onActive,
}: {
  parts: Part[];
  active: string | null;
  onActive: (part: string | null) => void;
}) {
  if (parts.length === 0) return <Empty>No parts in this snapshot.</Empty>;
  const counts = countBy(parts, PART_STATES, (p) => p.state);
  return (
    <>
      <p>{PART_STATES.map((s) => `${counts[s]} ${s}`).join(" · ")}</p>
      {/* Looking at a part here, by mouse or by keyboard, lights it and its flows in the drawing beside the list. */}
      <ul className="parts part-rows">
        {parts.map((p) => (
          <li
            key={p.id}
            data-state={p.state}
            data-active={p.id === active}
            onMouseEnter={() => onActive(p.id)}
            onMouseLeave={() => onActive(null)}
            onFocus={() => onActive(p.id)}
            onBlur={() => onActive(null)}
          >
            <SubjectLink to={`/parts/${p.id}`}>{p.name}</SubjectLink> <span className="muted">{p.kind}</span>{" "}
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
        <meter min={0} max={100} low={90} high={95} optimum={0} value={window.pct} aria-label={`${label} used`} />
        <span>
          <strong className="figure">{window.pct}%</strong> used, resets {formatTime(window.resets_at)}
        </span>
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
              <SubjectLink to={`/runs/${r.run_id}`}>{r.run_id}</SubjectLink>
            </th>
            <td data-label="Kind">{r.kind}</td>
            <td data-label="Step">{r.step_id ?? "none"}</td>
            <td data-label="Result">
              <Result run={r} />
            </td>
            <td data-label="Length">{formatDuration(r.duration_s)}</td>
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
    <>
      <div className="plan-bar" aria-hidden="true">
        {STEP_STATUSES.map((s) => (
          <span key={s} data-status={s} style={{ flexGrow: counts[s] }} />
        ))}
      </div>
      <ul className="counts">
        {STEP_STATUSES.map((s) => (
          <li key={s} data-status={s}>
            {s}: {counts[s]}
          </li>
        ))}
      </ul>
    </>
  );
}

/** The system in one sentence, set large. */
function Statement({ snapshot }: { snapshot: Snapshot }) {
  const { runs, plan } = snapshot;
  const done = plan.filter((s) => s.status === "done").length;
  return (
    <p className="statement">
      <strong>{runs.length}</strong> recorded {runs.length === 1 ? "run" : "runs"}.{" "}
      <strong>{done}</strong> of {plan.length} plan steps done.
    </p>
  );
}

function OverviewBody({ snapshot }: { snapshot: Snapshot }) {
  const graph = useMemo(() => buildGraph(snapshot), [snapshot]);
  const [active, setActive] = useState<string | null>(null);
  return (
    <>
      <div className="hero">
        {graph.nodes.length > 0 && (
          <LivingCore snapshot={snapshot} graph={graph} active={active} onActive={setActive} />
        )}
        <div className="hero-words">
          <Statement snapshot={snapshot} />
          <section aria-labelledby="parts-title" className="panel">
            <h2 id="parts-title">Parts</h2>
            <Parts parts={snapshot.parts} active={active} onActive={setActive} />
            <p>
              <Link to="/map">How they fit together</Link>
            </p>
          </section>
        </div>
      </div>
      <div className="pair">
        <section aria-labelledby="usage-title" className="panel rise">
          <h2 id="usage-title">Usage limit</h2>
          <UsageLimit usage={snapshot.usage} />
        </section>
        <section aria-labelledby="plan-title" className="panel rise">
          <h2 id="plan-title">Plan</h2>
          <PlanCounts plan={snapshot.plan} />
          <p>
            <Link to="/plan">The whole plan</Link>
          </p>
        </section>
      </div>
      <section aria-labelledby="runs-title" className="panel rise">
        <h2 id="runs-title">Latest runs</h2>
        <LatestRuns runs={snapshot.runs} />
        <p>
          <Link to="/runs">All runs</Link>
        </p>
      </section>
    </>
  );
}

export function Overview() {
  return (
    <Page title="Overview">
      <SnapshotGate>{(snapshot) => <OverviewBody snapshot={snapshot} />}</SnapshotGate>
    </Page>
  );
}
