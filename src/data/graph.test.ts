import { describe, expect, it } from "vitest";
import recorded from "../mocks/snapshot.json";
import { buildGraph, neighbours, NODE_HEIGHT, NODE_WIDTH, type PartGraph } from "./graph";
import { parseSnapshot, type Edge, type Part, type Snapshot } from "./snapshot";

const fixture: Snapshot = parseSnapshot(recorded);

function part(id: string, state: Part["state"] = "ok"): Part {
  return { id, name: `Part ${id.replace(/-/g, " ")}`, kind: "service", state, read_at: null };
}

function snap(ids: string[], edges: [string, string][]): Snapshot {
  return {
    ...fixture,
    parts: ids.map((id) => part(id)),
    edges: edges.map(([from, to]): Edge => ({ from, to })),
  };
}

function layerOf(graph: PartGraph): Record<string, number> {
  return Object.fromEntries(graph.nodes.map((n) => [n.id, n.layer]));
}

function overlap(graph: PartGraph): boolean {
  const ns = graph.nodes;
  for (let i = 0; i < ns.length; i++)
    for (let j = i + 1; j < ns.length; j++) {
      const a = ns[i];
      const b = ns[j];
      if (Math.abs(a.x - b.x) < NODE_WIDTH && Math.abs(a.y - b.y) < NODE_HEIGHT) return true;
    }
  return false;
}

describe("the map's graph from the recorded snapshot", () => {
  const graph = buildGraph(fixture);

  it("has one node per part, in the snapshot's order, with its name, kind and health", () => {
    expect(graph.nodes.map((n) => n.id)).toEqual(fixture.parts.map((p) => p.id));
    for (const [i, n] of graph.nodes.entries()) {
      const p = fixture.parts[i];
      expect([n.name, n.kind, n.state]).toEqual([p.name, p.kind, p.state]);
    }
  });

  it("has one edge per flow of the snapshot, none left off", () => {
    expect(graph.skipped).toBe(0);
    expect(graph.edges.map((e) => [e.source, e.target])).toEqual(fixture.edges.map((e) => [e.from, e.to]));
    expect(new Set(graph.edges.map((e) => e.id)).size).toBe(graph.edges.length);
  });

  it("puts every flow from a layer to a later one", () => {
    const layer = layerOf(graph);
    for (const e of graph.edges) expect(layer[e.target]).toBeGreaterThan(layer[e.source]);
  });

  it("puts the fixture's parts in their layers (longest chain of flows into each)", () => {
    expect(layerOf(graph)).toEqual({
      runner: 0,
      tests: 0,
      backups: 1,
      "backup-copy": 0,
      "owner-channel": 1,
      "usage-guard": 1,
      "broker-link": 2,
      "knowledge-store": 2,
    });
  });

  it("places no two parts on top of each other", () => {
    expect(overlap(graph)).toBe(false);
  });

  it("names each part's neighbours both ways", () => {
    const runner = neighbours(graph, "runner");
    expect(runner.sendsTo.map((n) => n.id)).toEqual(["usage-guard", "knowledge-store", "broker-link", "owner-channel"]);
    expect(runner.getsFrom).toEqual([]);
    const broker = neighbours(graph, "broker-link");
    expect(broker.getsFrom.map((n) => n.id)).toEqual(["runner", "owner-channel"]);
    expect(broker.sendsTo).toEqual([]);
  });
});

describe("the map's graph from other snapshots", () => {
  it("is empty for a snapshot without parts", () => {
    const graph = buildGraph(snap([], [["aa", "bb"]]));
    expect(graph.nodes).toEqual([]);
    expect(graph.edges).toEqual([]);
    expect(graph.skipped).toBe(1);
  });

  it("leaves off a repeated flow, a flow to itself and a flow to a part not in the snapshot", () => {
    const graph = buildGraph(
      snap(
        ["aa", "bb"],
        [
          ["aa", "bb"],
          ["aa", "bb"],
          ["aa", "aa"],
          ["aa", "zz"],
          ["zz", "bb"],
        ],
      ),
    );
    expect(graph.edges.map((e) => e.id)).toEqual(["aa->bb"]);
    expect(graph.skipped).toBe(4);
  });

  it("takes the longest chain, not the shortest, for a part's layer", () => {
    // aa -> bb -> cc and aa -> cc: cc is below bb, not beside it
    const graph = buildGraph(snap(["aa", "bb", "cc"], [["aa", "cc"], ["aa", "bb"], ["bb", "cc"]]));
    expect(layerOf(graph)).toEqual({ aa: 0, bb: 1, cc: 2 });
  });

  it("ends for a loop, and the loop's flows still drawn", () => {
    const graph = buildGraph(snap(["aa", "bb", "cc"], [["aa", "bb"], ["bb", "cc"], ["cc", "aa"]]));
    expect(graph.edges).toHaveLength(3);
    expect(graph.skipped).toBe(0);
    const layer = layerOf(graph);
    expect(new Set(Object.values(layer)).size).toBe(3); // a chain of three, one flow of the loop not counted
    expect(overlap(graph)).toBe(false);
  });

  it("gives the same graph for the same snapshot", () => {
    const s = snap(["aa", "bb", "cc", "dd"], [["cc", "aa"], ["aa", "cc"], ["dd", "bb"]]);
    expect(buildGraph(s)).toEqual(buildGraph(structuredClone(s)));
  });

  it("places a wide layer without overlap, each layer centred under the widest", () => {
    const ids = ["root", "aa", "bb", "cc", "dd", "ee"];
    const graph = buildGraph(snap(ids, ids.slice(1).map((id): [string, string] => ["root", id])));
    expect(overlap(graph)).toBe(false);
    const row = graph.nodes.filter((n) => n.layer === 1);
    expect(row.map((n) => n.order)).toEqual([0, 1, 2, 3, 4]);
    const root = graph.nodes[0];
    const mid = (row[0].x + row[row.length - 1].x) / 2;
    expect(root.x).toBe(mid);
    expect(root.y).toBeLessThan(row[0].y);
  });

  it("does not run out of stack on a long chain", () => {
    const ids = Array.from({ length: 500 }, (_, i) => `p${"abcdefghij"[i % 10]}${"abcdefghijklmnopqrstuvwxy"[Math.floor(i / 10) % 25]}${"abcd"[Math.floor(i / 250)]}`);
    expect(new Set(ids).size).toBe(500);
    const chain = ids.slice(1).map((id, i): [string, string] => [ids[i], id]);
    const graph = buildGraph(snap(ids, chain));
    expect(graph.nodes[499].layer).toBe(499);
  });
});
