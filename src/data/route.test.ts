import { describe, expect, it } from "vitest";
import recorded from "../mocks/snapshot.json";
import { buildGraph, NODE_HEIGHT, NODE_WIDTH, type Point } from "./graph";
import { layoutGraph } from "./layout";
import { routePath } from "./route";
import { parseSnapshot } from "./snapshot";
import { keepPlaces } from "./stable";

/** Points along a path of routePath's: its M, L and Q commands, each stretch in 40 steps. */
function pointsOn(path: string): Point[] {
  const out: Point[] = [];
  let at: Point = { x: 0, y: 0 };
  for (const [, command, numbers] of path.matchAll(/([MLQ]) ([^MLQ]+)/g)) {
    const n = numbers.trim().split(" ").map(Number);
    const end = { x: n[n.length - 2], y: n[n.length - 1] };
    const bend = command === "Q" ? { x: n[0], y: n[1] } : { x: (at.x + end.x) / 2, y: (at.y + end.y) / 2 };
    if (command === "M") out.push(end);
    else
      for (let t = 0.025; t <= 1.0001; t += 0.025)
        out.push({
          x: (1 - t) ** 2 * at.x + 2 * (1 - t) * t * bend.x + t ** 2 * end.x,
          y: (1 - t) ** 2 * at.y + 2 * (1 - t) * t * bend.y + t ** 2 * end.y,
        });
    at = end;
  }
  return out;
}

describe("routePath", () => {
  it("rounds a corner and goes straight without one", () => {
    expect(routePath([{ x: 0, y: 0 }, { x: 0, y: 50 }])).toBe("M 0 0 L 0 50");
    expect(routePath([{ x: 0, y: 0 }, { x: 0, y: 50 }, { x: 80, y: 50 }], 10)).toBe("M 0 0 L 0 40 Q 0 50 10 50 L 80 50");
  });

  it("stands for short stretches, a repeated point and no points", () => {
    expect(routePath([{ x: 0, y: 0 }, { x: 0, y: 4 }, { x: 4, y: 4 }], 10)).toBe("M 0 0 L 0 2 Q 0 4 2 4 L 4 4");
    expect(routePath([{ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 1 }])).not.toContain("NaN");
    expect(routePath([])).toBe("");
  });
});

describe("the layout's routes", () => {
  it("lead every flow of the recorded map round the parts it does not join", async () => {
    const graph = await layoutGraph(buildGraph(parseSnapshot(recorded)));
    for (const e of graph.edges) {
      expect(e.route!.length).toBeGreaterThanOrEqual(2);
      for (const n of graph.nodes.filter((p) => p.id !== e.source && p.id !== e.target)) {
        for (let i = 1; i < e.route!.length; i++) {
          const [a, b] = [e.route![i - 1], e.route![i]];
          for (let t = 0; t <= 1; t += 0.05) {
            const x = a.x + (b.x - a.x) * t;
            const y = a.y + (b.y - a.y) * t;
            const inside = x > n.x && x < n.x + NODE_WIDTH && y > n.y && y < n.y + NODE_HEIGHT;
            expect(inside, `${e.id} runs under ${n.id}`).toBe(false);
          }
        }
      }
    }
  });

  it("stay clear of those parts when drawn, with their bends cut round", async () => {
    const graph = await layoutGraph(buildGraph(parseSnapshot(recorded)));
    let bends = 0;
    for (const e of graph.edges) {
      const drawn = pointsOn(routePath(e.route!));
      bends += e.route!.length - 2;
      for (const n of graph.nodes.filter((p) => p.id !== e.source && p.id !== e.target)) {
        const under = drawn.filter(
          (p) => p.x > n.x && p.x < n.x + NODE_WIDTH && p.y > n.y && p.y < n.y + NODE_HEIGHT,
        );
        expect(under, `${e.id} is drawn under ${n.id}`).toEqual([]);
      }
    }
    expect(bends).toBeGreaterThan(0);
  });

  it("stay while no part moves, and are dropped when one does", async () => {
    const snapshot = parseSnapshot(recorded);
    const drawn = await layoutGraph(buildGraph(snapshot));
    expect(keepPlaces(drawn, buildGraph(snapshot)).edges).toEqual(drawn.edges);
    const without = buildGraph({ ...snapshot, parts: snapshot.parts.filter((p) => p.id !== "tests") });
    expect(keepPlaces(drawn, await layoutGraph(without)).edges.every((e) => e.route === undefined)).toBe(true);
  });
});
