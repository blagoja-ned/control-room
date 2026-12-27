import { useMemo, useState } from "react";
import { Link } from "react-router";
import { CORE, dayLabels, flowCurve, nameLines, partPlaces, runMarks, type RunMark } from "../../data/core";
import { formatDuration, formatMoment, formatTime } from "../../data/format";
import type { PartGraph } from "../../data/graph";
import { runWork } from "../../data/names";
import type { Run, Snapshot, UsageWindow } from "../../data/snapshot";
import { KIND_LABELS, partAbout, STATE_LABELS } from "../../data/words";
import { ResultKey } from "../Result";
import { ReplayBar } from "./ReplayBar";
import { useFirstVisit } from "./useFirstVisit";
import { useReplay } from "./useReplay";

// The Overview's picture of the whole system, drawn from the snapshot alone: its parts and data flows in the
// middle, the usage windows round the readout, every recorded run on the outside. It is for the eye: the drawing is
// hidden from screen readers and takes no Tab stop, because the page says all of it in text beside and below it.

const VIEW = `-60 12 ${CORE.size + 120} ${CORE.size - 24}`; // room for the day labels at the sides

function UsageArc({ radius, window, name }: { radius: number; window: UsageWindow; name: string }) {
  return (
    <g className="core-usage" data-near={window.pct >= 90}>
      <circle cx={CORE.centre} cy={CORE.centre} r={radius} className="core-usage-track" />
      <circle
        cx={CORE.centre}
        cy={CORE.centre}
        r={radius}
        pathLength={100}
        strokeDasharray={`${window.pct} 100`}
        transform={`rotate(-90 ${CORE.centre} ${CORE.centre})`}
        className="core-usage-fill"
      />
      <title>{`${name}: ${window.pct}% used`}</title>
    </g>
  );
}

function RunRing({ marks, count, onHover }: { marks: RunMark[]; count: number; onHover: (run: Run | null) => void }) {
  return (
    <g className="core-runs" onMouseLeave={() => onHover(null)}>
      {marks.map((m, i) => (
        <Link
          key={m.run.run_id}
          to={`/runs/${m.run.run_id}`}
          tabIndex={-1}
          viewTransition
          onMouseEnter={() => onHover(m.run)}
          className="core-run"
          data-result={m.run.result}
          data-later={i >= count}
          data-now={i === count - 1}
          style={{ animationDelay: `${i * 4}ms` }}
        >
          <line x1={m.from.x} y1={m.from.y} x2={m.to.x} y2={m.to.y} className="core-run-hit" />
          <line x1={m.from.x} y1={m.from.y} x2={m.to.x} y2={m.to.y} className="core-run-mark" />
        </Link>
      ))}
    </g>
  );
}

/** The words in the middle: the part or run looked at, else the state of the whole. */
function Readout({ snapshot, graph, part, run }: { snapshot: Snapshot; graph: PartGraph; part?: string; run?: Run }) {
  const node = graph.nodes.find((n) => n.id === part);
  if (node) {
    return (
      <>
        <strong>{node.name}</strong>
        <span className="health" data-state={node.state}>
          {STATE_LABELS[node.state]}
        </span>
        <span className="core-more">{partAbout(node.id)}</span>
      </>
    );
  }
  if (run) {
    return (
      <>
        <strong className="core-work">{runWork(run)}</strong>
        <span>
          {run.step_id !== null && `${KIND_LABELS[run.kind]}, `}
          {formatDuration(run.duration_s)}
        </span>
        <span>{formatMoment(run.start)}</span>
      </>
    );
  }
  const ok = snapshot.parts.filter((p) => p.state === "ok").length;
  const unmeasured = snapshot.parts.filter((p) => p.state === "unknown").length;
  return (
    <>
      <strong className="core-figure">
        {ok}
        <small>/{snapshot.parts.length}</small>
      </strong>
      <span>parts are working</span>
      {unmeasured > 0 && <span className="core-more">{unmeasured} not measured</span>}
    </>
  );
}

export function LivingCore({
  snapshot,
  graph,
  active,
  onActive,
}: {
  snapshot: Snapshot;
  graph: PartGraph;
  /** The part looked at, here or in the list beside the drawing. */
  active: string | null;
  onActive: (part: string | null) => void;
}) {
  const marks = useMemo(() => runMarks(snapshot.runs), [snapshot]);
  const places = useMemo(() => partPlaces(graph), [graph]);
  const replay = useReplay(marks.length);
  const [hovered, setHovered] = useState<Run | null>(null);
  const first = useFirstVisit();

  const placeOf = new Map(places.map((p) => [p.id, p]));
  const linked = new Set(
    graph.edges.filter((e) => e.source === active || e.target === active).flatMap((e) => [e.source, e.target]),
  );
  const now = marks.at(replay.count - 1)?.run;
  const run = hovered ?? (replay.inPast ? now : undefined);

  return (
    <figure className="core" data-first={first} data-looking={active !== null}>
      <div className="core-drawing" aria-hidden="true">
        <svg viewBox={VIEW}>
          {snapshot.usage && (
            <>
              <UsageArc radius={CORE.usage[0]} window={snapshot.usage.five_hour} name="Five-hour limit" />
              <UsageArc radius={CORE.usage[1]} window={snapshot.usage.seven_day} name="Weekly limit" />
            </>
          )}
          <circle cx={CORE.centre} cy={CORE.centre} r={CORE.parts} className="core-orbit" />
          <circle cx={CORE.centre} cy={CORE.centre} r={CORE.runs - 6} className="core-orbit" />
          {graph.edges.map((e) => {
            const on = active === e.source || active === e.target;
            const curve = flowCurve(placeOf.get(e.source)!, placeOf.get(e.target)!);
            return (
              <g key={e.id} className="core-flow" data-on={on}>
                <path d={curve} className="core-flow-line" />
                <path d={curve} pathLength={100} className="core-flow-light" />
              </g>
            );
          })}
          <RunRing marks={marks} count={replay.count} onHover={setHovered} />
          {dayLabels(marks).map((l) => (
            <text key={l.day} x={l.at.x} y={l.at.y} textAnchor={l.anchor} dominantBaseline="middle" className="core-day">
              {l.text}
            </text>
          ))}
          {graph.nodes.map((n) => {
            const { at } = placeOf.get(n.id)!;
            return (
              <Link
                key={n.id}
                to={`/parts/${n.id}`}
                tabIndex={-1}
                viewTransition
                className="core-part"
                data-state={n.state}
                data-dim={active !== null && active !== n.id && !linked.has(n.id)}
                onMouseEnter={() => onActive(n.id)}
                onMouseLeave={() => onActive(null)}
              >
                <circle cx={at.x} cy={at.y} r={24} className="core-part-hit" />
                <circle cx={at.x} cy={at.y} r={n.id === active ? 15 : 11} className="core-part-ring" />
                <circle cx={at.x} cy={at.y} r={5} className="core-part-dot" />
                <text x={at.x} y={at.y + 31} textAnchor="middle">
                  {nameLines(n.name).map((line, i) => (
                    <tspan key={line} x={at.x} dy={i === 0 ? 0 : 17}>
                      {line}
                    </tspan>
                  ))}
                </text>
              </Link>
            );
          })}
        </svg>
        <p className="core-readout">
          <Readout snapshot={snapshot} graph={graph} part={active ?? undefined} run={run} />
        </p>
      </div>
      {marks.length > 1 && now && (
        <ReplayBar replay={replay} total={marks.length} moment={formatTime(now.start)} />
      )}
      <figcaption>
        In the middle, the system's parts, with a line between two that work together. Around them, one mark for each
        run (one work session of the AI agent): the longer the run, the longer its mark. Replay lights the runs one
        after the other, in the order they happened; the orange mark is the run the slider stands on.
        <ResultKey runs={snapshot.runs} />
      </figcaption>
    </figure>
  );
}
