import { describe, expect, it } from "vitest";
import recorded from "../mocks/snapshot.json";
import { CORE, dayLabels, flowCurve, nameLines, partPlaces, polar, runMarks } from "./core";
import { buildGraph, type Point } from "./graph";
import { parseSnapshot, type Run } from "./snapshot";

const snapshot = parseSnapshot(recorded);

function fromCentre(p: Point): number {
  return Math.hypot(p.x - CORE.centre, p.y - CORE.centre);
}

function run(start: string, duration_s: number | null): Run {
  return { run_id: start.replace(/[-:]/g, ""), step_id: "NA1", kind: "work", start, end: null, duration_s, result: "done" };
}

describe("the runs' ring", () => {
  const marks = runMarks([...snapshot.runs].reverse());

  it("has one mark for each run, oldest first, once round the circle", () => {
    expect(marks).toHaveLength(snapshot.runs.length);
    const starts = marks.map((m) => m.run.start);
    expect(starts).toEqual([...starts].sort());
    expect(marks[0].angle).toBeGreaterThan(0);
    expect(marks.at(-1)!.angle).toBeLessThan(360);
  });

  it("draws a longer run as a longer mark, inside the ring's bounds", () => {
    const length = (m: (typeof marks)[number]) => fromCentre(m.to) - fromCentre(m.from);
    const byDuration = [...marks].sort((a, b) => a.run.duration_s! - b.run.duration_s!);
    expect(length(byDuration.at(-1)!)).toBeCloseTo(CORE.longest, 0);
    for (const m of marks) expect(length(m)).toBeGreaterThan(CORE.shortest - 0.05);
    const [none] = runMarks([run("2026-12-01T00:00:00Z", 0), run("2026-12-01T01:00:00Z", 900)]);
    expect(length(none)).toBeCloseTo(CORE.shortest, 0);
    expect(length(byDuration[150])).toBeGreaterThan(length(byDuration[50]));
  });

  it("stands for no runs, one run, and a run that is still going", () => {
    expect(runMarks([])).toEqual([]);
    const [only] = runMarks([run("2026-12-01T00:00:00Z", null)]);
    expect([only.angle, only.to.x, only.to.y].every(Number.isFinite)).toBe(true);
    expect(fromCentre(only.to) - fromCentre(only.from)).toBeCloseTo(CORE.shortest, 0);
  });

  it("labels a day at its first run, and leaves out a day too short for its label", () => {
    const day = (date: string, n: number) =>
      Array.from({ length: n }, (_, i) => run(`${date}T08:${String(i).padStart(2, "0")}:00Z`, 60));
    // one run only on 30 November: the label there is the busy 4 December's
    const known = runMarks([...day("2026-11-29", 40), ...day("2026-11-30", 1), ...day("2026-12-04", 40), ...day("2026-12-05", 40)]);
    expect(dayLabels(known).map((l) => l.text)).toEqual(["29 Nov", "4 Dec", "5 Dec"]);
    // the recorded runs: labels far enough apart, each a day that has runs, the newest day among them
    const labels = dayLabels(marks);
    expect(labels.at(-1)!.day).toBe(marks.at(-1)!.run.start.slice(0, 10));
    const angles = labels.map((l) => marks.find((m) => m.run.start.startsWith(l.day))!.angle);
    for (let i = 1; i < angles.length; i++) expect(angles[i] - angles[i - 1]).toBeGreaterThanOrEqual(9);
  });
});

describe("the parts' ring", () => {
  const graph = buildGraph(snapshot);
  const places = partPlaces(graph);

  it("puts every part on the ring, each at its own place", () => {
    expect(places.map((p) => p.id)).toEqual(graph.nodes.map((n) => n.id));
    for (const p of places) expect(fromCentre(p.at)).toBeCloseTo(CORE.parts, 0);
    expect(new Set(places.map((p) => `${p.at.x},${p.at.y}`)).size).toBe(places.length);
  });

  it("bends every flow round the centre, whatever two parts it joins", () => {
    for (const a of places) {
      for (const b of places.filter((p) => p !== a)) {
        const [ax, ay, cx, cy, bx, by] = flowCurve(a, b).match(/-?[\d.]+/g)!.map(Number);
        const middle = { x: ax / 4 + cx / 2 + bx / 4, y: ay / 4 + cy / 2 + by / 4 };
        expect(fromCentre(middle)).toBeCloseTo(CORE.flows, 0);
      }
    }
  });
});

describe("small helpers", () => {
  it("measures angles clockwise from the top", () => {
    expect(polar(100, 0)).toEqual({ x: CORE.centre, y: CORE.centre - 100 });
    expect(polar(100, 90)).toEqual({ x: CORE.centre + 100, y: CORE.centre });
  });

  it("breaks a long name near its middle", () => {
    expect(nameLines("Backups")).toEqual(["Backups"]);
    expect(nameLines("Off-site backup copy")).toEqual(["Off-site", "backup copy"]);
    expect(nameLines("Knowledgestoreofparts")).toEqual(["Knowledgestoreofparts"]);
  });
});
