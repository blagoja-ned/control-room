import { describe, expect, it } from "vitest";
import { buildGraph } from "./graph";
import { FLOWS, flowMarks, flowSay, flowsOnMap, readFlowView, writeFlowView, type FlowDef } from "./flows";
import { parseSnapshot, type Snapshot } from "./snapshot";
import recorded from "../mocks/snapshot.json";

// Plan NC1p5: flows on the map. A flow is offered only when all its arrows are drawn; each step marks its arrow and
// parts as current and the steps before as done.

const snapshot = parseSnapshot(recorded);
const graph = buildGraph(snapshot);

function view(id: string, step: number) {
  const flow = flowsOnMap(graph).shown.find((f) => f.id === id)!;
  return { flow, step };
}

describe("flowsOnMap", () => {
  it("offers every flow of the table on the recorded map, each step on one of its arrows", () => {
    const { shown, missing } = flowsOnMap(graph);
    expect(missing).toBe(0);
    expect(shown.map((f) => f.id)).toEqual(FLOWS.map((f) => f.id));
    const edgeIds = new Set(graph.edges.map((e) => e.id));
    for (const f of shown) for (const s of f.steps) expect(edgeIds.has(s.edgeId)).toBe(true);
  });

  it("leaves out a flow when one of its arrows is not on the map, and an empty flow", () => {
    const without: Snapshot = { ...snapshot, edges: snapshot.edges.filter((e) => e.to !== "broker-link") };
    const { shown, missing } = flowsOnMap(buildGraph(without));
    expect(shown.map((f) => f.id)).toEqual(["run", "backup"]);
    expect(missing).toBe(1);
    const empty: FlowDef = { id: "x", name: "x", steps: [] };
    expect(flowsOnMap(graph, [empty])).toEqual({ shown: [], missing: 1 });
  });

  it("checks the arrow's direction, not only its two parts", () => {
    const backwards: FlowDef = { id: "b", name: "b", steps: [{ from: "usage-guard", to: "runner", says: "" }] };
    expect(flowsOnMap(graph, [backwards]).shown).toEqual([]);
  });
});

describe("one flow's path, step by step", () => {
  it("walks the approval flow: each step's arrow and parts current, the steps before done, the rest other", () => {
    const at = (step: number) => flowMarks(graph, view("approval", step));

    const one = at(1);
    expect(one.edges.get("runner->owner-channel")).toBe("current");
    expect([...one.edges.values()].filter((m) => m !== "other")).toEqual(["current"]);
    expect(Object.fromEntries(one.nodes)).toEqual({ runner: "current", "owner-channel": "current" });

    const two = at(2);
    expect(two.edges.get("runner->owner-channel")).toBe("done");
    expect(two.edges.get("owner-channel->broker-link")).toBe("current");
    expect(Object.fromEntries(two.nodes)).toEqual({
      runner: "done",
      "owner-channel": "current",
      "broker-link": "current",
    });

    const three = at(3);
    expect(three.edges.get("runner->owner-channel")).toBe("done");
    expect(three.edges.get("owner-channel->broker-link")).toBe("done");
    expect(three.edges.get("runner->broker-link")).toBe("current");
    expect(Object.fromEntries(three.nodes)).toEqual({
      runner: "current",
      "owner-channel": "done",
      "broker-link": "current",
    });
    // the arrows the flow does not use stay other at every step
    for (const id of ["runner->usage-guard", "runner->knowledge-store", "tests->knowledge-store", "backup-copy->backups"])
      expect(three.edges.get(id)).toBe("other");
    expect(three.edges.size).toBe(graph.edges.length);
  });

  it("says each step with the parts' names and the step's sentence", () => {
    expect(flowSay(graph, view("approval", 2))).toBe(
      "Step 2 of 3, Owner channel to Broker link: " + FLOWS[0].steps[1].says,
    );
  });
});

describe("the flow in the address", () => {
  const { shown } = flowsOnMap(graph);
  const read = (q: string) => readFlowView(new URLSearchParams(q), shown);

  it("reads the flow and the step", () => {
    expect(read("flow=backup&step=2")).toEqual({ flow: shown[2], step: 2 });
    expect(read("flow=run")).toEqual({ flow: shown[1], step: 1 });
  });

  it("reads an unknown flow as none and a step out of range or form as 1", () => {
    expect(read("")).toBeNull();
    expect(read("flow=nope&step=2")).toBeNull();
    for (const step of ["0", "4", "-1", "2.5", "01", "x", "99999"]) expect(read(`flow=approval&step=${step}`)?.step).toBe(1);
    expect(read("flow=approval&step=3")?.step).toBe(3);
  });

  it("writes the view and keeps the address's other parameters", () => {
    const base = new URLSearchParams("other=1&flow=run&step=3");
    expect(writeFlowView(base, { flow: "backup", step: 2 }).toString()).toBe("other=1&flow=backup&step=2");
    expect(writeFlowView(base, null).toString()).toBe("other=1");
    expect(base.toString()).toBe("other=1&flow=run&step=3");
  });
});
