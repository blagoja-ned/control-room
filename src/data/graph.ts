import type { Part, PartKind, PartState, Snapshot } from "./snapshot";

// The architecture map's graph, built from the snapshot alone: one node per
// part, one edge per data flow between two parts that are both in the snapshot. Here the nodes stand on a fixed
// grid of layers (a flow points down, from a layer to a later one); the automatic layout with ELK replaces the
// positions (layout.ts), and the graph itself stays as built here.

export const NODE_WIDTH = 224;
export const NODE_HEIGHT = 64;
export const GAP_X = 64;
const GAP_Y = 80;

export interface Point {
  x: number;
  y: number;
}

export interface MapNode {
  id: string;
  name: string;
  kind: PartKind;
  state: PartState;
  layer: number; // 0 for a part no flow reaches; else one more than the deepest part that uses it
  order: number; // its place in its layer, in the snapshot's order
  x: number; // top-left corner
  y: number;
}

export interface MapEdge {
  id: string; // "<from>-><to>"
  source: string;
  target: string;
  /** The way the layout found for it round the other parts, from edge to edge; without one it is a plain curve. */
  route?: Point[];
}

export interface PartGraph {
  nodes: MapNode[];
  edges: MapEdge[];
  /** Edges of the snapshot left off the map: a repeat, a part to itself, or an end that is not a part. */
  skipped: number;
}

/** The edges the map draws, each once, in the snapshot's order, and how many were left off. */
function usableEdges(snapshot: Snapshot, ids: Set<string>): { edges: MapEdge[]; skipped: number } {
  const edges: MapEdge[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  for (const e of snapshot.edges) {
    const id = `${e.from}->${e.to}`;
    if (e.from === e.to || !ids.has(e.from) || !ids.has(e.to) || seen.has(id)) {
      skipped += 1;
      continue;
    }
    seen.add(id);
    edges.push({ id, source: e.from, target: e.to });
  }
  return { edges, skipped };
}

/**
 * Each part's layer: the longest chain of flows that ends at it. A flow that closes a loop (it points back to a
 * part on the chain being followed) does not count, so a loop never makes the layers grow without end; which flow
 * of a loop is left out depends only on the snapshot's order.
 */
function layers(parts: Part[], edges: MapEdge[]): Map<string, number> {
  const into = new Map<string, string[]>(parts.map((p) => [p.id, []]));
  for (const e of edges) into.get(e.target)!.push(e.source);
  const layer = new Map<string, number>();
  const onChain = new Set<string>();

  function depth(id: string): number {
    const known = layer.get(id);
    if (known !== undefined) return known;
    onChain.add(id);
    let d = 0;
    for (const from of into.get(id)!) {
      if (onChain.has(from)) continue; // closes a loop
      d = Math.max(d, depth(from) + 1);
    }
    onChain.delete(id);
    layer.set(id, d);
    return d;
  }

  for (const p of parts) depth(p.id);
  return layer;
}

export function buildGraph(snapshot: Snapshot): PartGraph {
  const ids = new Set(snapshot.parts.map((p) => p.id));
  const { edges, skipped } = usableEdges(snapshot, ids);
  const layerOf = layers(snapshot.parts, edges);

  const rows = new Map<number, Part[]>();
  for (const p of snapshot.parts) {
    const l = layerOf.get(p.id)!;
    rows.set(l, [...(rows.get(l) ?? []), p]);
  }
  const widest = Math.max(0, ...[...rows.values()].map((r) => r.length));
  const rowWidth = (n: number) => n * NODE_WIDTH + Math.max(0, n - 1) * GAP_X;

  const nodes: MapNode[] = snapshot.parts.map((p) => {
    const layer = layerOf.get(p.id)!;
    const row = rows.get(layer)!;
    const order = row.indexOf(p);
    // each layer centred under the widest one
    const offset = (rowWidth(widest) - rowWidth(row.length)) / 2;
    return {
      id: p.id,
      name: p.name,
      kind: p.kind,
      state: p.state,
      layer,
      order,
      x: offset + order * (NODE_WIDTH + GAP_X),
      y: layer * (NODE_HEIGHT + GAP_Y),
    };
  });
  return { nodes, edges, skipped };
}

/** The parts a part uses and is used by, by the map's edges, in the snapshot's order. */
export function neighbours(graph: PartGraph, partId: string): { sendsTo: MapNode[]; getsFrom: MapNode[] } {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const sendsTo = graph.edges.filter((e) => e.source === partId).map((e) => byId.get(e.target)!);
  const getsFrom = graph.edges.filter((e) => e.target === partId).map((e) => byId.get(e.source)!);
  return { sendsTo, getsFrom };
}
