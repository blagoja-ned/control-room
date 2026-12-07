import { describe, expect, it } from "vitest";
import {
  ancestorsOf,
  buildTree,
  countMatching,
  filterTree,
  findNode,
  progressOf,
  readFilter,
  statusText,
  writeFilter,
  type ShownNode,
} from "./plan";
import type { PlanStep } from "./snapshot";

function step(step_id: string, parent_id: string | null, status: PlanStep["status"], over: Partial<PlanStep> = {}): PlanStep {
  return { step_id, parent_id, status, waiting: status === "waiting" ? "owner" : null, title: null, ...over };
}

// Two milestones: M1 with a nested branch, M2 with no steps below it.
const steps: PlanStep[] = [
  step("M1", null, "in work"),
  step("M1a", "M1", "done"),
  step("M1b", "M1", "in work"),
  step("M1b1", "M1b", "done"),
  step("M1b2", "M1b", "waiting", { waiting: "date" }),
  step("M1c", "M1", "open"),
  step("M2", null, "waiting", { waiting: "step" }),
];

const ids = (nodes: { step: PlanStep; children: unknown[] }[]): unknown[] =>
  nodes.map((n) => (n.children.length ? [n.step.step_id, ids(n.children as typeof nodes)] : n.step.step_id));

const matching = (nodes: ShownNode[]): string[] =>
  nodes.flatMap((n) => [...(n.matches ? [n.step.step_id] : []), ...matching(n.children)]);

describe("the plan tree", () => {
  it("builds the tree in the snapshot's order, milestones as roots", () => {
    expect(ids(buildTree(steps))).toEqual([["M1", ["M1a", ["M1b", ["M1b1", "M1b2"]], "M1c"]], "M2"]);
  });

  it("makes a step whose parent is missing a root, so no step is lost", () => {
    const tree = buildTree([step("A", null, "done"), step("B1", "B", "open")]);
    expect(ids(tree)).toEqual(["A", "B1"]);
  });

  it("builds nothing from an empty plan", () => {
    expect(buildTree([])).toEqual([]);
  });

  it("finds a node at any depth, and null for an unknown id", () => {
    const tree = buildTree(steps);
    expect(findNode(tree, "M1b2")?.step.step_id).toBe("M1b2");
    expect(findNode(tree, "X9")).toBeNull();
  });

  it("lists the steps above a step, its milestone first", () => {
    expect(ancestorsOf(steps, "M1b2").map((s) => s.step_id)).toEqual(["M1", "M1b"]);
    expect(ancestorsOf(steps, "M2")).toEqual([]);
    expect(ancestorsOf(steps, "X9")).toEqual([]);
  });

  it("stops on a loop in data that did not pass the snapshot's check", () => {
    const loop = [step("A", "B", "open"), step("B", "A", "open")];
    expect(ancestorsOf(loop, "A").length).toBeLessThanOrEqual(loop.length);
  });
});

describe("the plan's filters", () => {
  const tree = buildTree(steps);

  it("shows every step without a filter, each one matching", () => {
    const shown = filterTree(tree, null);
    expect(ids(shown)).toEqual(ids(tree));
    expect(matching(shown)).toEqual(steps.map((s) => s.step_id));
    expect(countMatching(steps, null)).toBe(steps.length);
  });

  it("open shows the open steps and those in work, with the way down to them", () => {
    const shown = filterTree(tree, "open");
    expect(matching(shown)).toEqual(["M1", "M1b", "M1c"]);
    expect(ids(shown)).toEqual([["M1", ["M1b", "M1c"]]]);
    expect(countMatching(steps, "open")).toBe(3);
  });

  it("waiting keeps a not-matching parent as the way to a waiting step", () => {
    const shown = filterTree(tree, "waiting");
    expect(ids(shown)).toEqual([["M1", [["M1b", ["M1b2"]]]], "M2"]);
    expect(matching(shown)).toEqual(["M1b2", "M2"]);
    expect(shown[0].matches).toBe(false);
    expect(shown[0].children[0].matches).toBe(false);
  });

  it("done leaves out a milestone with no done step in it", () => {
    const shown = filterTree(tree, "done");
    expect(ids(shown)).toEqual([["M1", ["M1a", ["M1b", ["M1b1"]]]]]);
    expect(matching(shown)).toEqual(["M1a", "M1b1"]);
  });

  it("reads the filter from the address; an unknown value means every step", () => {
    expect(readFilter(new URLSearchParams("show=waiting"))).toBe("waiting");
    expect(readFilter(new URLSearchParams("show=in+work"))).toBeNull();
    expect(readFilter(new URLSearchParams("show=nonsense"))).toBeNull();
    expect(readFilter(new URLSearchParams(""))).toBeNull();
  });

  it("writes the filter into the address, every step as the plain address", () => {
    expect(writeFilter("done").toString()).toBe("show=done");
    expect(writeFilter(null).toString()).toBe("");
  });
});

describe("a milestone's progress", () => {
  const tree = buildTree(steps);

  it("counts the done steps of every depth below it", () => {
    expect(progressOf(tree[0])).toEqual({ done: 2, total: 5 });
  });

  it("counts a milestone with no steps below it as itself", () => {
    expect(progressOf(tree[1])).toEqual({ done: 0, total: 1 });
    expect(progressOf(buildTree([step("Z", null, "done")])[0])).toEqual({ done: 1, total: 1 });
  });
});

describe("a step's status as text", () => {
  it("names what a waiting step waits on", () => {
    expect(statusText(step("A", null, "waiting", { waiting: "owner" }))).toBe("waiting (on the owner)");
    expect(statusText(step("A", null, "waiting", { waiting: "runner" }))).toBe("waiting (on the runner)");
    expect(statusText(step("A", null, "in work"))).toBe("in work");
  });
});
