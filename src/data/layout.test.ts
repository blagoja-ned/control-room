import { describe, expect, it } from "vitest";
import recorded from "../mocks/snapshot.json";
import { buildGraph, NODE_HEIGHT, NODE_WIDTH, type PartGraph } from "./graph";
import { LAYOUT_OPTIONS, layoutGraph, LayoutError, loadElk, toElk, type Layouter } from "./layout";
import { parseSnapshot, type Edge, type Part, type Snapshot } from "./snapshot";

// Plan NC1p2's check: the layout of the fixture places every node and no two overlap.

const fixture: Snapshot = parseSnapshot(recorded);

function part(id: string): Part {
  return { id, name: `Part ${id}`, kind: "service", state: "ok", read_at: null };
}

function snap(ids: string[], edges: [string, string][]): Snapshot {
  return { ...fixture, parts: ids.map(part), edges: edges.map(([from, to]): Edge => ({ from, to })) };
}

/** Pairs of nodes whose boxes share any area (touching edges do not count). */
function overlaps(graph: PartGraph): string[] {
  const found: string[] = [];
  const ns = graph.nodes;
  for (let i = 0; i < ns.length; i++)
    for (let j = i + 1; j < ns.length; j++) {
      const [a, b] = [ns[i], ns[j]];
      if (Math.abs(a.x - b.x) < NODE_WIDTH && Math.abs(a.y - b.y) < NODE_HEIGHT) found.push(`${a.id}/${b.id}`);
    }
  return found;
}

function placedEverywhere(before: PartGraph, after: PartGraph) {
  expect(after.nodes.map((n) => n.id)).toEqual(before.nodes.map((n) => n.id));
  for (const n of after.nodes) {
    expect(Number.isFinite(n.x)).toBe(true);
    expect(Number.isFinite(n.y)).toBe(true);
  }
}

function positions(graph: PartGraph): Record<string, [number, number]> {
  return Object.fromEntries(graph.nodes.map((n) => [n.id, [n.x, n.y]]));
}

describe("the automatic layout of the recorded snapshot", () => {
  const graph = buildGraph(fixture);

  it("places every part and no two overlap", async () => {
    const laidOut = await layoutGraph(graph);
    placedEverywhere(graph, laidOut);
    expect(overlaps(laidOut)).toEqual([]);
  });

  it("is ELK's own placing, not the simple grid", async () => {
    const laidOut = await layoutGraph(graph);
    expect(positions(laidOut)).not.toEqual(positions(graph));
  });

  it("keeps the graph: the parts' data and layers, the flows and the count left off", async () => {
    const laidOut = await layoutGraph(graph);
    // the same flows, each now with a route
    expect(laidOut.edges.map(({ route, ...e }) => e)).toEqual(graph.edges);
    expect(laidOut.edges.every((e) => e.route !== undefined)).toBe(true);
    expect(laidOut.skipped).toBe(graph.skipped);
    expect(laidOut.nodes.map(({ x: _x, y: _y, ...rest }) => rest)).toEqual(
      graph.nodes.map(({ x: _x, y: _y, ...rest }) => rest),
    );
  });

  it("draws every flow pointing down (the fixture has no loop)", async () => {
    const laidOut = await layoutGraph(graph);
    const at = new Map(laidOut.nodes.map((n) => [n.id, n]));
    for (const e of laidOut.edges) expect(at.get(e.target)!.y).toBeGreaterThan(at.get(e.source)!.y);
  });

  it("gives the same places every time", async () => {
    const first = await layoutGraph(graph);
    const second = await layoutGraph(buildGraph(structuredClone(fixture)));
    expect(positions(second)).toEqual(positions(first));
  });
});

describe("the automatic layout of other snapshots", () => {
  it("places a loop and a wide, crossing graph without overlap", async () => {
    const loop = buildGraph(snap(["aa", "bb", "cc"], [["aa", "bb"], ["bb", "cc"], ["cc", "aa"]]));
    const ids = Array.from({ length: 24 }, (_, i) => `n${i}`);
    const crossing = buildGraph(
      snap(
        ids,
        ids.flatMap((id, i): [string, string][] => [
          [ids[Math.floor(i / 3)], id],
          [ids[(i * 7) % 24], ids[(i * 5 + 3) % 24]],
        ]),
      ),
    );
    for (const g of [loop, crossing]) {
      const laidOut = await layoutGraph(g);
      placedEverywhere(g, laidOut);
      expect(overlaps(laidOut)).toEqual([]);
    }
  });

  it("returns an empty graph as it is, without loading ELK", async () => {
    const never: Layouter = { layout: () => Promise.reject(new Error("must not be called")) };
    const empty = buildGraph(snap([], []));
    await expect(layoutGraph(empty, never)).resolves.toBe(empty);
  });

  it("hands ELK each part's size, each flow and the options", () => {
    const elkGraph = toElk(buildGraph(snap(["aa", "bb"], [["aa", "bb"]])));
    expect(elkGraph.layoutOptions).toBe(LAYOUT_OPTIONS);
    expect(elkGraph.children).toEqual([
      { id: "aa", width: NODE_WIDTH, height: NODE_HEIGHT },
      { id: "bb", width: NODE_WIDTH, height: NODE_HEIGHT },
    ]);
    expect(elkGraph.edges).toEqual([{ id: "aa->bb", sources: ["aa"], targets: ["bb"] }]);
  });

  it("loads one ELK for the whole app", async () => {
    expect(await loadElk()).toBe(await loadElk());
  });
});

describe("a layout that ELK did not finish", () => {
  const graph = buildGraph(snap(["aa", "bb"], [["aa", "bb"]]));
  const answering = (children: { id: string; x?: number; y?: number }[]): Layouter => ({
    layout: (g) => Promise.resolve({ ...g, children }),
  });

  it("is refused when a part is left out", async () => {
    await expect(layoutGraph(graph, answering([{ id: "aa", x: 0, y: 0 }]))).rejects.toThrow(
      new LayoutError("the layout left out the part bb"),
    );
  });

  it("is refused when a position is missing or not a finite number", async () => {
    for (const bad of [{ x: 0 }, { y: 0 }, { x: Number.NaN, y: 0 }, { x: 0, y: Number.POSITIVE_INFINITY }]) {
      await expect(
        layoutGraph(graph, answering([{ id: "aa", x: 0, y: 0 }, { id: "bb", ...bad }])),
      ).rejects.toBeInstanceOf(LayoutError);
    }
  });

  it("passes ELK's own failure on", async () => {
    const failing: Layouter = { layout: () => Promise.reject(new Error("elk broke")) };
    await expect(layoutGraph(graph, failing)).rejects.toThrow("elk broke");
  });
});
