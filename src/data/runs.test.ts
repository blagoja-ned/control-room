import { describe, expect, it } from "vitest";
import { applyView, countedRuns, DEFAULT_VIEW, readView, ROWS, writeView, type RunsView } from "./runs";
import type { Run } from "./snapshot";

function run(id: string, over: Partial<Run> = {}): Run {
  // id is HHMMSS of 2026-12-07; start follows it
  const start = `2026-12-07T${id.slice(0, 2)}:${id.slice(2, 4)}:${id.slice(4, 6)}Z`;
  return { run_id: `20261207T${id}Z`, step_id: "NC1i", kind: "work", start, end: null, duration_s: null, result: "done", ...over };
}

const runs: Run[] = [
  run("080000", { kind: "work", duration_s: 300, end: "2026-12-07T08:05:00Z" }),
  run("090000", { kind: "check", duration_s: 60, end: "2026-12-07T09:01:00Z", result: "stopped" }),
  run("070000", { kind: "work", duration_s: 900, end: "2026-12-07T07:15:00Z", step_id: null, result: "no step" }),
  run("100000", { kind: "review" }), // still running: no length
  run("060000", { kind: "check", duration_s: 300, end: "2026-12-07T06:05:00Z" }),
];

const ids = (rs: Run[]) => rs.map((r) => r.run_id.slice(9, 15));

describe("the runs view", () => {
  it("shows every run, newest first, by default", () => {
    expect(ids(applyView(runs, DEFAULT_VIEW))).toEqual(["100000", "090000", "080000", "070000", "060000"]);
  });

  it("sorts by start time oldest first", () => {
    expect(ids(applyView(runs, { ...DEFAULT_VIEW, dir: "asc" }))).toEqual(["060000", "070000", "080000", "090000", "100000"]);
  });

  it("sorts by length, ties by run id, a running run last in both directions", () => {
    const longest = applyView(runs, { ...DEFAULT_VIEW, sort: "duration" });
    expect(ids(longest)).toEqual(["070000", "080000", "060000", "090000", "100000"]);
    const shortest = applyView(runs, { ...DEFAULT_VIEW, sort: "duration", dir: "asc" });
    expect(ids(shortest)).toEqual(["090000", "060000", "080000", "070000", "100000"]);
  });

  it("filters by kind, by result, and by both", () => {
    expect(ids(applyView(runs, { ...DEFAULT_VIEW, kind: "check" }))).toEqual(["090000", "060000"]);
    expect(ids(applyView(runs, { ...DEFAULT_VIEW, result: "no step" }))).toEqual(["070000"]);
    expect(ids(applyView(runs, { ...DEFAULT_VIEW, kind: "check", result: "done" }))).toEqual(["060000"]);
    expect(applyView(runs, { ...DEFAULT_VIEW, kind: "answer" })).toEqual([]);
  });

  it("counts every run, or only those with a recorded step", () => {
    expect(countedRuns(runs, true)).toBe(runs);
    expect(ids(countedRuns(runs, false))).toEqual(["080000", "090000", "100000", "060000"]);
  });

  it("leaves the snapshot's own list as it was", () => {
    const before = ids(runs);
    applyView(runs, { ...DEFAULT_VIEW, sort: "duration", dir: "asc" });
    expect(ids(runs)).toEqual(before);
  });
});

describe("the view in the URL", () => {
  it("reads the parameters it knows", () => {
    const view = readView(new URLSearchParams("kind=check&result=no+step&sort=duration&dir=asc"));
    expect(view).toEqual<RunsView>({ kind: "check", result: "no step", noStep: true, sort: "duration", dir: "asc", rows: ROWS });
  });

  it("reads the rows as whole pages, and nonsense as one page", () => {
    const rows = ["100", "101", "0", "-5", "1e9", "ten", ""].map((v) => readView(new URLSearchParams({ rows: v })).rows);
    expect(rows).toEqual([100, 150, 50, 50, 50, 50, 50]);
  });

  it("reads a missing or unknown value as the default", () => {
    expect(readView(new URLSearchParams(""))).toEqual(DEFAULT_VIEW);
    expect(readView(new URLSearchParams("kind=Work&result=<b>&sort=name&dir=up&x=1"))).toEqual(DEFAULT_VIEW);
  });

  it("reads the tick box as off only from its own word", () => {
    expect(readView(new URLSearchParams("nostep=hide")).noStep).toBe(false);
    for (const v of ["", "nostep=", "nostep=0", "nostep=Hide"]) expect(readView(new URLSearchParams(v)).noStep).toBe(true);
  });

  it("writes only what differs from the default, and reads back what it wrote", () => {
    expect(writeView(DEFAULT_VIEW).toString()).toBe("");
    const view: RunsView = { kind: "review", result: "no step", noStep: false, sort: "duration", dir: "asc", rows: 150 };
    expect(writeView(view).toString()).toBe("kind=review&result=no+step&nostep=hide&sort=duration&dir=asc&rows=150");
    expect(readView(writeView(view))).toEqual(view);
  });
});
