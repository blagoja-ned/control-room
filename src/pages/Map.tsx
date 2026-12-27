import "@xyflow/react/dist/style.css";
import { Background, Controls, Handle, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { useEffect, useId, useMemo, useState, type FocusEvent, type KeyboardEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Page } from "../components/Page";
import { Empty, Loading, SnapshotGate } from "../components/states";
import { buildGraph, NODE_HEIGHT, NODE_WIDTH, type MapNode, type PartGraph } from "../data/graph";
import { layoutGraph } from "../data/layout";
import { flowMarks, flowSay, flowsOnMap, readFlowView, writeFlowView, type FlowMarks, type FlowOnMap, type FlowView } from "../data/flows";
import { cursorFor, focusCursor, isMapKey, moveCursor, partNodeLabel, type Cursor } from "../data/mapKeys";
import { keepPlaces, sameShape } from "../data/stable";
import { PART_STATES, type Snapshot } from "../data/snapshot";

// The architecture map (plans NC1p1 to NC1p3): the parts and their data flows from the snapshot, placed by ELK's
// layered layout (part 2; part 1's fixed grid of layers if the layout fails), each part coloured by its health and
// its state also written out; a part keeps its place when a new snapshot leaves its flows as they were (part 3).
// A click on a part opens its page; so does Enter, and the arrow keys follow the flows (part 4, src/data/mapKeys.ts).
// A named flow can be picked and walked step by step; the map marks its arrows and parts (part 5, src/data/flows.ts).
// The list below the map says the same in text, for
// a screen reader and for anyone who prefers it; it shows at once, while the layout is still being made.

type PartData = Pick<MapNode, "name" | "kind" | "state">;
type PartFlowNode = Node<PartData, "part">;

function PartNode({ data }: NodeProps<PartFlowNode>) {
  return (
    <div className="map-node" data-state={data.state}>
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <span className="map-node-name">{data.name}</span>
      <span className="map-node-meta">
        {data.kind} · <span className="health">{data.state}</span>
      </span>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </div>
  );
}

const nodeTypes = { part: PartNode };

/**
 * React Flow's input. Each part is a link named in words (`partNodeLabel`); only `active` is a Tab stop (the others
 * are reached with the arrow keys), and each is described by the map's keyboard help (`helpId`). With a flow
 * picked (`marks`), each part and arrow carries a class that says whether the flow is at it now, has passed it, or
 * does not touch it; the current arrow moves.
 */
export function toFlow(
  graph: PartGraph,
  active?: string,
  helpId?: string,
  marks?: FlowMarks,
): { nodes: PartFlowNode[]; edges: Edge[] } {
  const names = new Map(graph.nodes.map((n) => [n.id, n.name]));
  const nodes = graph.nodes.map(
    (n): PartFlowNode => ({
      id: n.id,
      type: "part",
      position: { x: n.x, y: n.y },
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      data: { name: n.name, kind: n.kind, state: n.state },
      ...(marks && { className: `flow-${marks.nodes.get(n.id) ?? "other"}` }),
      ariaLabel: partNodeLabel(graph, n),
      ariaRole: "link",
      domAttributes: {
        tabIndex: n.id === active ? 0 : -1,
        "aria-roledescription": undefined,
        "aria-describedby": helpId,
      },
    }),
  );
  const edges = graph.edges.map(
    (e): Edge => ({
      id: e.id,
      source: e.source,
      target: e.target,
      ...(marks && {
        className: `flow-${marks.edges.get(e.id) ?? "other"}`,
        animated: marks.edges.get(e.id) === "current",
      }),
      ariaLabel: `flow from ${names.get(e.source)} to ${names.get(e.target)}`,
    }),
  );
  return { nodes, edges };
}

function PartList({ graph }: { graph: PartGraph }) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  return (
    <ul className="parts map-list" aria-labelledby="map-list-title">
      {graph.nodes.map((n) => {
        const to = graph.edges.filter((e) => e.source === n.id).map((e) => byId.get(e.target)!.name);
        return (
          <li key={n.id} data-state={n.state}>
            <Link to={`/parts/${n.id}`}>{n.name}</Link> <span className="muted">({n.kind})</span>:{" "}
            <span className="health">{n.state}</span>
            {to.length > 0 ? `; sends to ${to.join(", ")}` : "; sends to no other part"}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The flow picker (part 5): a flow is chosen from a list and walked with Previous and Next; the choice and the step
 * live in the address (`?flow=..&step=..`), so a step can be linked to and the Back button goes back a step. The
 * steps are also listed in text, the current one marked, and each new step is said in a polite live region.
 */
function FlowPicker({
  graph,
  shown,
  missing,
  view,
  onChange,
}: {
  graph: PartGraph;
  shown: FlowOnMap[];
  missing: number;
  view: FlowView | null;
  onChange: (next: { flow: string; step: number } | null) => void;
}) {
  const names = new Map(graph.nodes.map((n) => [n.id, n.name]));
  const selectId = useId();
  if (shown.length === 0 && missing === 0) return null;
  return (
    <div className="map-flows">
      <h2 id="map-flows-title">Flows</h2>
      {shown.length > 0 && (
        <p>
          <label htmlFor={selectId}>Show a flow </label>
          <select
            id={selectId}
            value={view?.flow.id ?? ""}
            onChange={(e) => onChange(e.target.value ? { flow: e.target.value, step: 1 } : null)}
          >
            <option value="">none</option>
            {shown.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>{" "}
          {view && (
            <>
              <button
                type="button"
                disabled={view.step <= 1}
                onClick={() => onChange({ flow: view.flow.id, step: view.step - 1 })}
              >
                Previous step
              </button>{" "}
              <button
                type="button"
                disabled={view.step >= view.flow.steps.length}
                onClick={() => onChange({ flow: view.flow.id, step: view.step + 1 })}
              >
                Next step
              </button>
            </>
          )}
        </p>
      )}
      {missing > 0 && (
        <p className="muted">
          {missing} {missing === 1 ? "flow is" : "flows are"} not offered: a step's arrow is not on this map.
        </p>
      )}
      <p aria-live="polite" data-testid="flow-said">
        {view ? flowSay(graph, view) : ""}
      </p>
      {view && (
        <ol className="map-flow-steps" aria-label={`Steps of the flow: ${view.flow.name}`}>
          {view.flow.steps.map((s, i) => (
            <li
              key={i}
              aria-current={i + 1 === view.step ? "step" : undefined}
              className={i + 1 < view.step ? "flow-done" : i + 1 === view.step ? "flow-current" : undefined}
            >
              {names.get(s.from)} to {names.get(s.to)}: {s.says}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

type Placed = { status: "pending" } | { status: "done" | "failed"; graph: PartGraph };
type Made = { from: PartGraph; placed: Placed };

/**
 * The graph with ELK's positions once they are made; on a failure, the graph with part 1's grid. Part 3 (plan
 * NC1p3): the places of the last map ELK made are kept for every part whose flows did not change. A new snapshot
 * with the same parts and flows (only health or names changed) needs no new layout at all; one with other parts or
 * flows is laid out again and its unchanged parts put back where they were. `previous` is that last map, drawn
 * while the new one is being made.
 */
function useLayout(graph: PartGraph): { placed: Placed; previous?: PartGraph } {
  const [made, setMade] = useState<Made | null>(null);
  const lastDone = made?.placed.status === "done" ? made.placed.graph : undefined;
  const reused = useMemo(
    () =>
      made && made.from !== graph && lastDone && sameShape(lastDone, graph) ? keepPlaces(lastDone, graph) : undefined,
    [made, lastDone, graph],
  );
  const needsLayout = reused === undefined;
  useEffect(() => {
    if (!needsLayout) return;
    let live = true;
    layoutGraph(graph).then(
      (laidOut) =>
        live &&
        setMade((m) => ({
          from: graph,
          placed: {
            status: "done",
            graph: keepPlaces(m?.placed.status === "done" ? m.placed.graph : undefined, laidOut),
          },
        })),
      () => live && setMade({ from: graph, placed: { status: "failed", graph } }),
    );
    return () => {
      live = false;
    };
  }, [graph, needsLayout]);
  if (reused) return { placed: { status: "done", graph: reused } };
  // a layout made for an older graph is never drawn as the newer one's
  if (made && made.from === graph) return { placed: made.placed };
  return { placed: { status: "pending" }, previous: lastDone };
}

/** The part a key or focus event came from: React Flow's wrapper of a part, which is what takes the focus. */
function partIdOf(target: EventTarget): string | undefined {
  return target instanceof HTMLElement && target.classList.contains("react-flow__node") ? target.dataset.id : undefined;
}

function MapCanvas({ graph, marks }: { graph: PartGraph; marks?: FlowMarks }) {
  const navigate = useNavigate();
  const helpId = useId();
  // the cursor as last set; `cursorFor` fits it to the graph drawn now (a part that left the map gives way)
  const [kept, setKept] = useState<Cursor>();
  const [said, setSaid] = useState("");
  const cursor = useMemo(() => cursorFor(graph, kept), [graph, kept]);
  const active = cursor?.active;
  const flow = useMemo(() => toFlow(graph, active, helpId, marks), [graph, active, helpId, marks]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const id = partIdOf(e.target);
    if (id === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Enter") {
      e.preventDefault();
      void navigate(`/parts/${id}`);
      return;
    }
    if (!isMapKey(e.key)) return;
    const from = focusCursor(graph, kept, id);
    if (!from) return;
    e.preventDefault(); // the arrow keys move the focus, not the page
    const move = moveCursor(graph, from, e.key);
    setKept(move.cursor);
    setSaid(move.say);
    if (move.cursor.active !== id) {
      const canvas = e.currentTarget;
      const parts = [...canvas.querySelectorAll<HTMLElement>(".react-flow__node")];
      parts.find((el) => el.dataset.id === move.cursor.active)?.focus();
    }
  };
  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    const id = partIdOf(e.target);
    // an update function, so the focus a key's move causes keeps that move's group
    if (id !== undefined) setKept((k) => focusCursor(graph, k, id));
  };

  return (
    <>
      <p id={helpId} className="muted map-keys-help">
        With the keyboard: Tab goes to one part of the map; the Down arrow follows a flow to a part it sends to, the
        Up arrow to a part that sends to it; the Left and Right arrows go to the other parts of that same step; Home
        and End go to the first and last part; Enter opens the part.
      </p>
      <p className="visually-hidden" aria-live="polite" data-testid="map-said">
        {said}
      </p>
      <div className="map-canvas" data-testid="map-canvas" onKeyDown={onKeyDown} onFocus={onFocus}>
        <ReactFlow
          aria-label="Map of the parts"
          nodes={flow.nodes}
          edges={flow.edges}
          nodeTypes={nodeTypes}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          edgesFocusable={false}
          onNodeClick={(_, node) => void navigate(`/parts/${node.id}`)}
          fitView
          minZoom={0.3}
          maxZoom={2}
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </>
  );
}

function MapBody({ snapshot }: { snapshot: Snapshot }) {
  const graph = useMemo(() => buildGraph(snapshot), [snapshot]);
  const { placed, previous } = useLayout(graph);
  const shown = placed.status === "pending" ? previous : placed.graph;
  const [params, setParams] = useSearchParams();
  const flows = useMemo(() => flowsOnMap(graph), [graph]);
  const view = readFlowView(params, flows.shown);
  // a flow object is the same while the graph is (flowsOnMap is memoized), so the marks change only with a step
  const flowOn = view?.flow;
  const step = view?.step ?? 0;
  const marks = useMemo(() => (flowOn ? flowMarks(graph, { flow: flowOn, step }) : undefined), [graph, flowOn, step]);
  if (graph.nodes.length === 0) return <Empty>No parts in this snapshot.</Empty>;
  return (
    <>
      <p className="map-legend">
        Health:{" "}
        {PART_STATES.map((s) => (
          <span key={s} className="map-key" data-state={s}>
            {s}
          </span>
        ))}
        . An arrow is a flow of data, from the part that sends to the part that gets it.
      </p>
      {graph.skipped > 0 && (
        <p className="muted">
          {graph.skipped} {graph.skipped === 1 ? "flow" : "flows"} of the snapshot not drawn (a repeat, a part to
          itself, or an end that is not a part).
        </p>
      )}
      {placed.status === "pending" &&
        (previous ? (
          <p role="status" className="muted">
            Placing the parts that changed; the map below is the one drawn before.
          </p>
        ) : (
          <Loading what="the map's layout" />
        ))}
      {placed.status === "failed" && (
        <p role="status" className="state state-stale">
          The automatic layout could not be made, so the parts are shown on a simple grid of layers.
        </p>
      )}
      {/* one place in the tree for the canvas, so a new layout moves the parts without redrawing the canvas */}
      <FlowPicker
        graph={graph}
        shown={flows.shown}
        missing={flows.missing}
        view={view}
        onChange={(next) => setParams(writeFlowView(params, next), { preventScrollReset: true })}
      />
      {shown && <MapCanvas graph={shown} marks={marks} />}
      <h2 id="map-list-title">The parts in text</h2>
      <PartList graph={graph} />
    </>
  );
}

export function PartsMap() {
  return (
    <Page title="Map">
      <SnapshotGate>{(snapshot) => <MapBody snapshot={snapshot} />}</SnapshotGate>
    </Page>
  );
}
