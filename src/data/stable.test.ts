import { describe, expect, it } from "vitest";
import recorded from "../mocks/snapshot.json";
import { buildGraph, GAP_X, NODE_HEIGHT, NODE_WIDTH, type PartGraph } from "./graph";
import { layoutGraph } from "./layout";
import { parseSnapshot, type Edge, type Part, type Snapshot } from "./snapshot";
import { keepPlaces, keptIds, sameShape } from "./stable";

// Plan NC1p3's check: two snapshots in a row; the parts that did not change keep their places, only what changed
// moves, and nothing overlaps.

const first: Snapshot = parseSnapshot(recorded);

function part(id: string): Part {
  return { id, name: `Part ${id}`, kind: "service", state: "ok", read_at: null };
}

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

function at(graph: PartGraph, id: string): [number, number] {
  const n = graph.nodes.find((m) => m.id === id)!;
  return [n.x, n.y];
}

/** The second snapshot: two health changes, a new part that sends to `backups`, and `tests` gone. */
function secondSnapshot(): Snapshot {
  const parts = first.parts
    .filter((p) => p.id !== "tests")
    .map((p): Part => {
      if (p.id === "broker-link") return { ...p, state: "down" };
      return p.id === "runner" ? { ...p, state: "warning" } : p;
    });
  const edges: Edge[] = [...first.edges.filter((e) => e.from !== "tests"), { from: "restore-check", to: "backups" }];
  return { ...first, parts: [...parts, part("restore-check")], edges };
}

describe("two snapshots in a row", () => {
  it("keeps every unchanged part where it was; only the changed ones move, and none overlap", async () => {
    const before = await layoutGraph(buildGraph(first));
    const fresh = await layoutGraph(buildGraph(secondSnapshot()));
    const after = keepPlaces(before, fresh);

    // knowledge-store lost a flow (tests is gone) and backups got one: they may move; restore-check is new
    const kept = keptIds(before, fresh);
    expect([...kept].sort()).toEqual(
      ["backup-copy", "broker-link", "owner-channel", "runner", "usage-guard"].sort(),
    );
    for (const id of kept) expect(at(after, id)).toEqual(at(before, id));
    // a health change alone moves nothing, and the new health is what is drawn
    expect(after.nodes.find((n) => n.id === "broker-link")!.state).toBe("down");

    expect(after.nodes.map((n) => n.id)).toEqual(fresh.nodes.map((n) => n.id));
    // the same flows; their routes were made for other places, so they are gone
    expect(after.edges).toEqual(fresh.edges.map((e) => ({ ...e, route: undefined })));
    for (const n of after.nodes) expect(Number.isInteger(n.x) && Number.isInteger(n.y)).toBe(true);
    expect(overlaps(after)).toEqual([]);
  });

  it("without the kept places, the same two snapshots would move unchanged parts (the test can fail)", async () => {
    const before = await layoutGraph(buildGraph(first));
    const fresh = await layoutGraph(buildGraph(secondSnapshot()));
    const movedAlone = [...keptIds(before, fresh)].filter((id) => at(fresh, id).join() !== at(before, id).join());
    expect(movedAlone.length).toBeGreaterThan(0);
  });

  it("puts a new part next to the parts it is joined to, as they were shifted", () => {
    const g = (ids: string[], edges: [string, string][]): PartGraph =>
      buildGraph({ ...first, parts: ids.map(part), edges: edges.map(([from, to]) => ({ from, to })) });
    const before = g(["aa", "bb"], [["aa", "bb"]]);
    const shifted = (graph: PartGraph, dx: number): PartGraph => ({
      ...graph,
      nodes: graph.nodes.map((n) => ({ ...n, x: n.x + dx })),
    });
    // the fresh layout put everything 500 to the right; cc hangs under bb
    const fresh = shifted(g(["aa", "bb", "cc"], [["aa", "bb"], ["bb", "cc"]]), 500);
    const after = keepPlaces(before, fresh);
    expect(at(after, "aa")).toEqual(at(before, "aa"));
    // bb got a flow out, so it moves: shifted back as its kept neighbour aa was; cc, with no kept neighbour, as all
    // kept parts were
    expect(at(after, "bb")).toEqual([at(fresh, "bb")[0] - 500, at(fresh, "bb")[1]]);
    expect(at(after, "cc")).toEqual([at(fresh, "cc")[0] - 500, at(fresh, "cc")[1]]);
    expect(overlaps(after)).toEqual([]);
  });

  it("moves a changed part to the right until it overlaps no part already placed", () => {
    const g = (ids: string[], edges: [string, string][]): PartGraph =>
      buildGraph({ ...first, parts: ids.map(part), edges: edges.map(([from, to]) => ({ from, to })) });
    const before = g(["aa", "bb"], []);
    // one place is a part and its gap wide. fresh: aa 0, zz 1, bb 2; the kept parts were shifted by 0 and -1, so zz
    // first lands at a half, on aa and
    // bb, and steps right twice
    const fresh = g(["aa", "zz", "bb"], []);
    const after = keepPlaces(before, fresh);
    expect(at(after, "aa")).toEqual(at(before, "aa"));
    expect(at(after, "bb")).toEqual(at(before, "bb"));
    expect(at(after, "zz")).toEqual([2.5 * (NODE_WIDTH + GAP_X), at(fresh, "zz")[1]]);
    expect(overlaps(after)).toEqual([]);
  });

  it("is the fresh layout when there is no map before, or no part in common", () => {
    const fresh = buildGraph(first);
    expect(keepPlaces(undefined, fresh)).toBe(fresh);
    const other = buildGraph({ ...first, parts: [part("aa")], edges: [] });
    expect(keepPlaces(other, fresh)).toBe(fresh);
  });

  it("calls a snapshot the same shape when only health or names changed", () => {
    const before = buildGraph(first);
    const renamed = buildGraph({
      ...first,
      parts: first.parts.map((p) => ({ ...p, name: `${p.name}!`, state: "down" as const })),
    });
    expect(sameShape(before, renamed)).toBe(true);
    expect(sameShape(before, buildGraph(secondSnapshot()))).toBe(false);
    // the same parts with one flow turned round is another shape
    const turned = buildGraph({
      ...first,
      edges: first.edges.map((e, i) => (i === 0 ? { from: e.to, to: e.from } : e)),
    });
    expect(sameShape(before, turned)).toBe(false);
    // one part more is another shape even if the others keep their flows
    expect(sameShape(before, buildGraph({ ...first, parts: [...first.parts, part("zz")] }))).toBe(false);
  });

  it("gives the same places for the same two graphs every time", async () => {
    const before = await layoutGraph(buildGraph(first));
    const one = keepPlaces(before, await layoutGraph(buildGraph(secondSnapshot())));
    const two = keepPlaces(before, await layoutGraph(buildGraph(secondSnapshot())));
    expect(two).toEqual(one);
  });
});
