import { NODE_HEIGHT, NODE_WIDTH, type MapNode, type PartGraph } from "./graph";

// Stable places on the architecture map between snapshots. The system sends a new snapshot
// several times a day; most only change a part's health. A part whose flows are the same as on the map drawn
// before keeps its place there, so the reader's picture of the map holds; only a new part, or one whose flows
// changed, takes a new place, near its neighbours and clear of every part already placed.

const GAP_X = 40;

/** A part's flows, in and out, as one text; two parts with the same text have the same neighbours. */
function flowsKey(graph: PartGraph): Map<string, string> {
  const ins = new Map<string, string[]>(graph.nodes.map((n) => [n.id, []]));
  const outs = new Map<string, string[]>(graph.nodes.map((n) => [n.id, []]));
  for (const e of graph.edges) {
    outs.get(e.source)?.push(e.target);
    ins.get(e.target)?.push(e.source);
  }
  return new Map(
    graph.nodes.map((n) => [n.id, `${[...ins.get(n.id)!].sort().join(",")}|${[...outs.get(n.id)!].sort().join(",")}`]),
  );
}

/** The ids of the parts of `next` that keep their place: in `previous` too, with the same flows in and out. */
export function keptIds(previous: PartGraph, next: PartGraph): Set<string> {
  const before = flowsKey(previous);
  const now = flowsKey(next);
  return new Set(next.nodes.filter((n) => before.has(n.id) && before.get(n.id) === now.get(n.id)).map((n) => n.id));
}

/** True when `next` has the same parts and flows as `previous` (health and names may differ): no new layout. */
export function sameShape(previous: PartGraph, next: PartGraph): boolean {
  return previous.nodes.length === next.nodes.length && keptIds(previous, next).size === next.nodes.length;
}

function overlapsAny(x: number, y: number, placed: MapNode[]): boolean {
  return placed.some((p) => Math.abs(p.x - x) < NODE_WIDTH && Math.abs(p.y - y) < NODE_HEIGHT);
}

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/**
 * `fresh` (the new snapshot's graph, laid out on its own) with the places of `previous` kept where they can be.
 * A kept part takes its old place. A part that moves takes its fresh place, shifted as its kept neighbours were
 * (or, with none, as all kept parts were on average), then to the right until it overlaps no part already placed.
 * Parts are placed in the snapshot's order, so the same two graphs always give the same places.
 */
export function keepPlaces(previous: PartGraph | undefined, fresh: PartGraph): PartGraph {
  if (!previous) return fresh;
  const kept = keptIds(previous, fresh);
  if (kept.size === 0) return fresh;
  const old = new Map(previous.nodes.map((n) => [n.id, n]));
  const freshAt = new Map(fresh.nodes.map((n) => [n.id, n]));
  const shiftOf = (id: string): [number, number] => [
    old.get(id)!.x - freshAt.get(id)!.x,
    old.get(id)!.y - freshAt.get(id)!.y,
  ];
  const allShifts = [...kept].map(shiftOf);

  const placed: MapNode[] = fresh.nodes
    .filter((n) => kept.has(n.id))
    .map((n) => ({ ...n, x: old.get(n.id)!.x, y: old.get(n.id)!.y }));
  const byId = new Map(placed.map((n) => [n.id, n]));
  for (const n of fresh.nodes) {
    if (kept.has(n.id)) continue;
    const near = fresh.edges
      .flatMap((e) => (e.source === n.id ? [e.target] : e.target === n.id ? [e.source] : []))
      .filter((id) => kept.has(id));
    const shifts = near.length > 0 ? near.map(shiftOf) : allShifts;
    let x = Math.round(n.x + mean(shifts.map((s) => s[0])));
    const y = Math.round(n.y + mean(shifts.map((s) => s[1])));
    while (overlapsAny(x, y, placed)) x += NODE_WIDTH + GAP_X;
    const moved = { ...n, x, y };
    placed.push(moved);
    byId.set(n.id, moved);
  }
  // A route fits only the places it was made for: the old ones hold when no part moved, else none does.
  const routes = kept.size === fresh.nodes.length ? new Map(previous.edges.map((e) => [e.id, e.route])) : undefined;
  return {
    ...fresh,
    nodes: fresh.nodes.map((n) => byId.get(n.id)!),
    edges: fresh.edges.map((e) => ({ ...e, route: routes?.get(e.id) })),
  };
}
