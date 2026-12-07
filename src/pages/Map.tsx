import "@xyflow/react/dist/style.css";
import { Background, Controls, Handle, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Empty, Loading, SnapshotGate } from "../components/states";
import { buildGraph, NODE_HEIGHT, NODE_WIDTH, type MapNode, type PartGraph } from "../data/graph";
import { layoutGraph } from "../data/layout";
import { keepPlaces, sameShape } from "../data/stable";
import { PART_STATES, type Snapshot } from "../data/snapshot";

// The architecture map (plans NC1p1 to NC1p3): the parts and their data flows from the snapshot, placed by ELK's
// layered layout (part 2; part 1's fixed grid of layers if the layout fails), each part coloured by its health and
// its state also written out; a part keeps its place when a new snapshot leaves its flows as they were (part 3).
// A click on a part opens its page. The list below the map says the same in text, for
// a screen reader and for anyone who prefers it; it shows at once, while the layout is still being made.

type PartData = Pick<MapNode, "name" | "kind" | "state">;
type PartFlowNode = Node<PartData, "part">;

export function partLabel(n: PartData): string {
  return `${n.name}: ${n.kind}, ${n.state}`;
}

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

export function toFlow(graph: PartGraph): { nodes: PartFlowNode[]; edges: Edge[] } {
  const nodes = graph.nodes.map(
    (n): PartFlowNode => ({
      id: n.id,
      type: "part",
      position: { x: n.x, y: n.y },
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      data: { name: n.name, kind: n.kind, state: n.state },
      ariaLabel: partLabel(n),
    }),
  );
  const edges = graph.edges.map((e): Edge => ({ id: e.id, source: e.source, target: e.target }));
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

function MapCanvas({ graph }: { graph: PartGraph }) {
  const navigate = useNavigate();
  const flow = useMemo(() => toFlow(graph), [graph]);
  return (
    <div className="map-canvas" data-testid="map-canvas">
      <ReactFlow
        nodes={flow.nodes}
        edges={flow.edges}
        nodeTypes={nodeTypes}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        onNodeClick={(_, node) => void navigate(`/parts/${node.id}`)}
        fitView
        minZoom={0.3}
        maxZoom={2}
      >
        <Background />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}

function MapBody({ snapshot }: { snapshot: Snapshot }) {
  const graph = useMemo(() => buildGraph(snapshot), [snapshot]);
  const { placed, previous } = useLayout(graph);
  const shown = placed.status === "pending" ? previous : placed.graph;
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
      {shown && <MapCanvas graph={shown} />}
      <h2 id="map-list-title">The parts in text</h2>
      <PartList graph={graph} />
    </>
  );
}

export function PartsMap() {
  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title">Map</h1>
      <SnapshotGate>{(snapshot) => <MapBody snapshot={snapshot} />}</SnapshotGate>
    </section>
  );
}
