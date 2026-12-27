import type { ElkNode } from "elkjs/lib/elk-api";
import { GAP_X, NODE_HEIGHT, NODE_WIDTH, type MapEdge, type MapNode, type PartGraph } from "./graph";

// The architecture map's automatic layout with ELK's layered algorithm.
// The graph stays as `buildGraph` made it (nodes, edges, layers, the count of flows left off); each node's x
// and y are replaced by ELK's, and each edge gets the route ELK found for it round the other parts. ELK (elkjs, about 1.6 MB) is loaded on first use, so it is a chunk of its own and
// the other pages never fetch it.

/** ELK's options: flows point down, the same gaps as the simple grid of graph.ts, and the snapshot's order kept where it can be. */
export const LAYOUT_OPTIONS: Record<string, string> = {
  "elk.algorithm": "layered",
  "elk.direction": "DOWN",
  "elk.spacing.nodeNode": String(GAP_X),
  "elk.spacing.edgeNode": "24", // room for a wide bend beside a part
  "elk.layered.spacing.edgeNodeBetweenLayers": "24",
  "elk.layered.spacing.nodeNodeBetweenLayers": "80",
  "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
  "elk.randomSeed": "1",
};

/** What the layout needs of ELK: its `layout` call. Tests pass their own to make it fail on purpose. */
export interface Layouter {
  layout(graph: ElkNode): Promise<ElkNode>;
}

let shared: Promise<Layouter> | undefined;

/** One ELK for the whole app, loaded on first use; a failed load is forgotten, so a later call tries again. */
export function loadElk(): Promise<Layouter> {
  shared ??= import("elkjs/lib/elk.bundled.js").then(
    (m) => new m.default(),
    (error: unknown) => {
      shared = undefined;
      throw error;
    },
  );
  return shared;
}

export class LayoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LayoutError";
  }
}

export function toElk(graph: PartGraph): ElkNode {
  return {
    id: "map",
    layoutOptions: LAYOUT_OPTIONS,
    children: graph.nodes.map((n) => ({ id: n.id, width: NODE_WIDTH, height: NODE_HEIGHT })),
    edges: graph.edges.map((e) => ({ id: e.id, sources: [e.source], targets: [e.target] })),
  };
}

/**
 * The graph with ELK's positions. It rejects with a LayoutError when ELK's answer leaves a node out or gives a
 * position that is not a finite number, so the page never draws half a layout; the page then keeps the simple grid.
 */
export async function layoutGraph(graph: PartGraph, elk?: Layouter): Promise<PartGraph> {
  if (graph.nodes.length === 0) return graph;
  const result = await (elk ?? (await loadElk())).layout(toElk(graph));
  const placed = new Map((result.children ?? []).map((c) => [c.id, c]));
  const nodes = graph.nodes.map((n): MapNode => {
    const c = placed.get(n.id);
    if (!c) throw new LayoutError(`the layout left out the part ${n.id}`);
    const { x, y } = c;
    if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y))
      throw new LayoutError(`the layout gave no position for the part ${n.id}`);
    return { ...n, x: Math.round(x), y: Math.round(y) };
  });
  const sections = new Map((result.edges ?? []).map((e) => [e.id, e.sections?.[0]]));
  const edges = graph.edges.map((e): MapEdge => {
    const s = sections.get(e.id);
    return s ? { ...e, route: [s.startPoint, ...(s.bendPoints ?? []), s.endPoint] } : e;
  });
  return { ...graph, nodes, edges };
}
