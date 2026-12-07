import { describe, expect, it } from "vitest";
import recorded from "../mocks/snapshot.json";
import { parseSnapshot, planStepOf, SnapshotError, type Run, type Snapshot } from "./snapshot";

// A deep copy of the recorded fixture, to change one thing at a time.
function copy(): Record<string, any> {
  return JSON.parse(JSON.stringify(recorded));
}

function whereOf(value: unknown): string {
  try {
    parseSnapshot(value);
  } catch (e) {
    if (e instanceof SnapshotError) return e.where;
    throw e;
  }
  return "accepted";
}

describe("the recorded fixture", () => {
  it("is in the snapshot's form", () => {
    const snap: Snapshot = parseSnapshot(recorded);
    expect(snap.schema).toBe(1);
    expect(snap.runs.length).toBeGreaterThan(0);
    expect(snap.plan.length).toBeGreaterThan(0);
    expect(snap.parts.length).toBeGreaterThan(0);
  });

  it("has edges only between listed parts", () => {
    const snap = parseSnapshot(recorded);
    const ids = new Set(snap.parts.map((p) => p.id));
    for (const e of snap.edges) {
      expect(ids.has(e.from) && ids.has(e.to)).toBe(true);
    }
  });
});

describe("parseSnapshot refuses", () => {
  it("a field that is not on the list", () => {
    const s = copy();
    s.runs[0].prompt = "x";
    expect(whereOf(s)).toBe("runs[0]");
    const t = copy();
    t.owner = "x";
    expect(whereOf(t)).toBe("top");
    // a key that sorts after every listed one
    const u = copy();
    u.parts[0].zz = "x";
    expect(whereOf(u)).toBe("parts[0]");
  });

  it("a missing field", () => {
    const s = copy();
    delete s.plan[0].title;
    expect(whereOf(s)).toBe("plan[0]");
    // the key that sorts last
    const t = copy();
    delete t.plan[0].waiting;
    expect(whereOf(t)).toBe("plan[0]");
  });

  it("another schema", () => {
    const s = copy();
    s.schema = 2;
    expect(whereOf(s)).toBe("schema");
  });

  it("a value out of its set", () => {
    const s = copy();
    s.parts[0].state = "fine";
    expect(whereOf(s)).toBe("parts[0].state");
  });

  it("a title with characters outside the title filter", () => {
    for (const bad of ["see https://example.org", "mail a@b.co", "pay $5", "x".repeat(81), ""]) {
      const s = copy();
      s.plan[0].title = bad;
      expect(whereOf(s)).toBe("plan[0].title");
    }
  });

  it("a time or a run id out of form", () => {
    const s = copy();
    s.runs[0].start = "2026-12-07 07:00";
    expect(whereOf(s)).toBe("runs[0].start");
    const t = copy();
    t.runs[0].run_id = "run-1";
    expect(whereOf(t)).toBe("runs[0].run_id");
  });

  it("a duration that is negative or not whole", () => {
    for (const bad of [-1, 1.5, "60"]) {
      const s = copy();
      s.runs[0].duration_s = bad;
      expect(whereOf(s)).toBe("runs[0].duration_s");
    }
  });

  it("a duration that is not end minus start, or without its end", () => {
    const s = copy();
    const i = s.runs.findIndex((r: Run) => r.end !== null && r.duration_s !== null);
    s.runs[i].duration_s += 1;
    expect(whereOf(s)).toBe(`runs[${i}]: duration is not end minus start`);
    const t = copy();
    t.runs[i].end = null;
    expect(whereOf(t)).toBe(`runs[${i}]: duration and end`);
    const u = copy();
    u.runs[i].duration_s = null;
    expect(whereOf(u)).toBe(`runs[${i}]: duration and end`);
  });

  it("a result of no step with a step id, and a step id missing on a run that had one", () => {
    const s = copy();
    const i = s.runs.findIndex((r: Run) => r.step_id !== null);
    s.runs[i].result = "no step";
    expect(whereOf(s)).toBe(`runs[${i}]: result and step`);
    const t = copy();
    t.runs[i].step_id = null;
    t.runs[i].result = "done";
    expect(whereOf(t)).toBe(`runs[${i}]: result and step`);
  });

  it("a parent listed after its child, and a waiting flag on a step that is not waiting", () => {
    const s = copy();
    s.plan[0].parent_id = s.plan[s.plan.length - 1].step_id;
    expect(whereOf(s)).toBe("plan[0].parent_id: not listed before");
    const t = copy();
    const i = t.plan.findIndex((p: { status: string }) => p.status === "done");
    t.plan[i].waiting = "owner";
    expect(whereOf(t)).toBe(`plan[${i}].waiting: step is not waiting`);
  });

  it("a repeated step id", () => {
    const s = copy();
    s.plan.push({ ...s.plan[0], parent_id: null });
    expect(whereOf(s)).toBe(`plan[${s.plan.length - 1}].step_id: repeated`);
  });

  it("something that is not an object, and never repeats the bad value", () => {
    expect(whereOf(null)).toBe("top");
    expect(whereOf([])).toBe("top");
    const s = copy();
    s.parts[0].name = "secret-value-123";
    try {
      parseSnapshot(s);
    } catch (e) {
      expect(String(e)).not.toContain("secret-value-123");
    }
    expect(whereOf(s)).toBe("parts[0].name");
  });
});

describe("the fixture's data (NC1e3)", () => {
  it("gives every waiting step a reason", () => {
    const snap = parseSnapshot(recorded);
    const waiting = snap.plan.filter((p) => p.status === "waiting");
    expect(waiting.length).toBeGreaterThan(0);
    expect(waiting.filter((p) => p.waiting === null)).toEqual([]);
  });

  it("links a run to its plan step only when the step is still in the plan", () => {
    const snap = parseSnapshot(recorded);
    const inPlan = snap.runs.find((r) => r.step_id !== null && snap.plan.some((p) => p.step_id === r.step_id));
    expect(inPlan).toBeDefined();
    expect(planStepOf(snap, inPlan!)?.step_id).toBe(inPlan!.step_id);
    const gone: Run = { ...inPlan!, step_id: "NZ9.9" };
    expect(planStepOf(snap, gone)).toBeNull();
    const none: Run = { ...inPlan!, step_id: null, result: "no step" };
    expect(planStepOf(snap, none)).toBeNull();
  });
});
