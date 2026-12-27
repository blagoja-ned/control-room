// @vitest-environment node
import { describe, expect, it } from "vitest";
import { BRIGHT, Current, DIM, flowAt, glowOf, lightsOf, MOST_LIGHTS, strengthAt, TRAIL, type Light } from "./currents";
import type { Run } from "./snapshot";

function run(n: number, more: Partial<Run> = {}): Run {
  const start = `2026-12-07T07:00:${String(n % 60).padStart(2, "0")}Z`;
  return { run_id: `r${n}`, step_id: "NC1", kind: "work", start, end: start, duration_s: 100, result: "done", ...more };
}
const many = (n: number): Light[] => Array.from({ length: n }, (_, i) => ({ result: "done", share: i / n }));
const go = (c: Current, steps: number) => {
  for (let i = 0; i < steps; i++) c.step([]);
};

describe("the lights", () => {
  it("are the runs: one each, with its result and the root of its share of the longest", () => {
    const runs = [run(1, { duration_s: 400 }), run(2), run(3, { duration_s: null, end: null, result: "failed" })];
    expect(lightsOf(runs)).toEqual([
      { result: "done", share: 1 },
      { result: "done", share: 0.5 },
      { result: "failed", share: 0 },
    ]);
  });

  it("are the newest runs of a record too long to draw", () => {
    const lights = many(MOST_LIGHTS + 30);
    const drawn = new Current(lights, 800, 600).drifters.map((d) => d.light);
    expect(drawn).toEqual(lights.slice(30));
  });

  it("leave a trail that grows with the run's length and has an end", () => {
    const c = new Current([{ result: "done", share: 0 }, { result: "done", share: 1 }], 1e6, 1e6);
    for (const d of c.drifters) Object.assign(d, { age: 0, life: 1e9 });
    go(c, 400);
    expect(c.drifters.map((d) => d.trail.length / 2)).toEqual([6, TRAIL]);
  });

  it("spread over the whole window when it grows, also from nothing", () => {
    for (const [width, height] of [[300, 200], [0, 0]]) {
      const c = new Current(many(200), width, height);
      c.resize(1500, 1000);
      expect(c.drifters.filter((d) => d.x > 750).length).toBeGreaterThan(60);
      expect(c.drifters.filter((d) => d.y > 500).length).toBeGreaterThan(60);
      expect(c.drifters.every((d) => d.trail.length === 0)).toBe(true);
    }
  });

  it("stay on the window's surroundings, however long it runs, also after a resize", () => {
    const c = new Current(many(60), 1200, 800);
    go(c, 2000);
    c.resize(400, 700);
    go(c, 2000);
    for (const d of c.drifters) {
      expect(d.x).toBeGreaterThanOrEqual(-160);
      expect(d.x).toBeLessThanOrEqual(560);
      expect(d.y).toBeGreaterThanOrEqual(-160);
      expect(d.y).toBeLessThanOrEqual(860);
      expect(glowOf(d)).toBeGreaterThanOrEqual(0);
      expect(glowOf(d)).toBeLessThanOrEqual(1);
    }
  });

  it("make the same picture from the same start", () => {
    const [a, b] = [new Current(many(20), 900, 600), new Current(many(20), 900, 600)];
    go(a, 100);
    go(b, 100);
    expect(a.drifters).toEqual(b.drifters);
  });
});

describe("the current", () => {
  it("has no sources and no drains, so lights do not pile up", () => {
    const h = 0.01;
    const eddy = { x: 300, y: 200, radius: 150, speed: 40 };
    for (const [x, y] of [[10, 20], [310, 260], [700, 420]]) {
      const alongX = (flowAt(x + h, y, 5, [eddy])[0] - flowAt(x - h, y, 5, [eddy])[0]) / (2 * h);
      const alongY = (flowAt(x, y + h, 5, [eddy])[1] - flowAt(x, y - h, 5, [eddy])[1]) / (2 * h);
      expect(alongX + alongY).toBeCloseTo(0, 5);
    }
  });

  it("turns round an eddy at its given speed, one radius from the middle", () => {
    const eddy = { x: 0, y: 0, radius: 100, speed: 40 };
    const [with_, without] = [flowAt(100, 0, 0, [eddy]), flowAt(100, 0, 0, [])];
    expect(with_[0] - without[0]).toBeCloseTo(0);
    expect(with_[1] - without[1]).toBeCloseTo(40);
  });

  it("is dim on the left, where text stands, and bright on the free side", () => {
    expect(strengthAt(0)).toBe(DIM);
    expect(strengthAt(0.35)).toBe(DIM);
    expect(strengthAt(1)).toBeCloseTo(BRIGHT);
  });
});
