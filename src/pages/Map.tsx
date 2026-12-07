import "@xyflow/react/dist/style.css";
import { Background, Controls, Handle, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import { useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { Empty, SnapshotGate } from "../components/states";
import { buildGraph, NODE_HEIGHT, NODE_WIDTH, type MapNode, type PartGraph } from "../data/graph";
import { PART_STATES, type Snapshot } from "../data/snapshot";

// The architecture map, part 1 (plan NC1p1): the parts and their data flows from the snapshot, on a fixed grid of
// layers, each part coloured by its health and its state also written out. A click on a part opens its page.
// The list below the map says the same in text, for a screen reader and for anyone who prefers it.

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

function MapBody({ snapshot }: { snapshot: Snapshot }) {
  const navigate = useNavigate();
  const graph = useMemo(() => buildGraph(snapshot), [snapshot]);
  const flow = useMemo(() => toFlow(graph), [graph]);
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
