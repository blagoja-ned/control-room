import { useMemo, useState } from "react";
import { Link } from "react-router";
import { LivingCore } from "../components/core/LivingCore";
import { Page } from "../components/Page";
import { Result } from "../components/Result";
import { Empty, SnapshotGate } from "../components/states";
import { SubjectLink } from "../components/SubjectLink";
import { dayText } from "../data/core";
import { formatDuration, formatMoment, formatTime } from "../data/format";
import { buildGraph } from "../data/graph";
import { runWork } from "../data/names";
import {
  PART_STATES,
  STEP_STATUSES,
  type Part,
  type PlanStep,
  type Run,
  type Snapshot,
  type UsageWindow,
} from "../data/snapshot";
import { partAbout, STATE_LABELS, STATUS_LABELS } from "../data/words";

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
      <p>
        The programs the system is made of:{" "}
        {PART_STATES.filter((s) => counts[s] > 0)
          .map((s) => `${counts[s]} ${STATE_LABELS[s]}`)
          .join(", ")}
        .{counts.unknown > 0 && " Not measured means that this site gets no reading for the part, not that it failed."}
      </p>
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
            <SubjectLink to={`/parts/${p.id}`}>{p.name}</SubjectLink>{" "}
            <span className="health">{STATE_LABELS[p.state]}</span>{" "}
            <span className="muted part-about">{partAbout(p.id)}</span>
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
        <span className="reading">
          <strong className="figure">{window.pct}%</strong>{" "}
          <span>used; counts from zero again on {formatTime(window.resets_at)}</span>
        </span>
      </dd>
    </>
  );
}

function UsageLimit({ usage }: { usage: Snapshot["usage"] }) {
  if (usage === null) return <Empty>No usage reading in this snapshot.</Empty>;
  return (
    <>
      <p>The AI subscription allows a certain amount of work in five hours and in a week. This much was used when the data was recorded:</p>
      <dl className="usage">
        <Window label="Five-hour limit" window={usage.five_hour} />
        <Window label="Weekly limit" window={usage.seven_day} />
      </dl>
    </>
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
          <th scope="col">Started (UTC)</th>
          <th scope="col">Worked on</th>
          <th scope="col">How it ended</th>
          <th scope="col">Length</th>
        </tr>
      </thead>
      <tbody>
        {latest.map((r) => (
          <tr key={r.run_id}>
            <th scope="row">
              <SubjectLink to={`/runs/${r.run_id}`}>{formatMoment(r.start)}</SubjectLink>
            </th>
            <td data-label="Worked on" className="wide">
              {runWork(r)}
            </td>
            <td data-label="How it ended">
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
        {STEP_STATUSES.filter((s) => counts[s] > 0).map((s) => (
          <span key={s} data-status={s} style={{ flexGrow: counts[s] }} />
        ))}
      </div>
      <ul className="counts">
        {STEP_STATUSES.map((s) => (
          <li key={s} data-status={s}>
            {STATUS_LABELS[s]}: {counts[s]}
          </li>
        ))}
      </ul>
    </>
  );
}

/** What was done, in one sentence, set large. */
function Statement({ snapshot }: { snapshot: Snapshot }) {
  const { runs, plan } = snapshot;
  const done = plan.filter((s) => s.status === "done").length;
  const first = runs.reduce((min, r) => (r.start < min ? r.start : min), runs[0]?.start ?? "");
  return (
    <p className="statement">
      <strong>{done}</strong> of the {plan.length} steps in its plan are done.
      {runs.length > 0 && (
        <>
          {" "}
          The latest <strong>{runs.length}</strong> work sessions go back to {dayText(first)}.
        </>
      )}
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
          <p>The agent works through a written plan, one step at a time. A waiting step waits for
            the owner, for a date, for another step or for its turn.</p>
          <PlanCounts plan={snapshot.plan} />
          <p>
            <Link to="/plan">The whole plan</Link>
          </p>
        </section>
      </div>
      <section aria-labelledby="runs-title" className="panel rise">
        <h2 id="runs-title">Latest runs</h2>
        <p>A run is one work session of the AI agent.</p>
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
    <Page
      title="Overview"
      lead="Control Room shows an AI agent system that builds software and businesses. It works by itself through a written plan, checks its own work, and asks its owner before anything important. This page shows how it is doing."
    >
      <SnapshotGate>{(snapshot) => <OverviewBody snapshot={snapshot} />}</SnapshotGate>
    </Page>
  );
}
