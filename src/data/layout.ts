import type { ElkNode } from "elkjs/lib/elk-api";
import { NODE_HEIGHT, NODE_WIDTH, type MapNode, type PartGraph } from "./graph";

// The architecture map, part 2 (plan NC1p2, proposal section 4): the automatic layout with ELK's layered algorithm.
// The graph stays as `buildGraph` made it (nodes, edges, layers, the count of flows left off); only each node's
// x and y are replaced by ELK's. ELK (elkjs, about 1.6 MB) is loaded on first use, so it is a chunk of its own and
// the other pages never fetch it.

/** ELK's options: flows point down, the same gaps as part 1's grid, and the snapshot's order kept where it can be. */
export const LAYOUT_OPTIONS: Record<string, string> = {
  "elk.algorithm": "layered",
  "elk.direction": "DOWN",
  "elk.spacing.nodeNode": "40",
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
 * position that is not a finite number, so the page never draws half a layout; the page then keeps part 1's grid.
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
  return { ...graph, nodes };
}
