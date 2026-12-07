import type { PartGraph } from "./graph";

// Flows on the architecture map (plan NC1p5, proposal section 4 "Flows"): a flow is a named path through the
// system, one step per arrow of the map, each with a sentence that says what happens there. The flows are a fixed
// table in the app's code, like the parts and arrows in the exporter's (decision 0025 point 3); a flow is offered
// only when every one of its arrows is on the map drawn now, so a snapshot without one of them never shows half
// a path. Steps need not join end to end: a later step may start again from an earlier part (an answer read back).

export interface FlowStep {
  from: string; // part ids: the arrow from -> to must be on the map
  to: string;
  says: string;
}

export interface FlowDef {
  id: string;
  name: string;
  steps: FlowStep[];
}

export const FLOWS: FlowDef[] = [
  {
    id: "approval",
    name: "An approval request to the owner and the answer back",
    steps: [
      { from: "runner", to: "owner-channel", says: "A run that needs the owner's decision files a request with the owner channel." },
      { from: "owner-channel", to: "broker-link", says: "The owner channel passes the request through the broker link to the owner's console." },
      { from: "runner", to: "broker-link", says: "A later run reads the owner's answer through the broker link." },
    ],
  },
  {
    id: "run",
    name: "A scheduled run",
    steps: [
      { from: "runner", to: "usage-guard", says: "Before a run starts, the scheduler checks the usage guard's floors." },
      { from: "runner", to: "knowledge-store", says: "The run reads its plan step and writes its records to the knowledge store." },
      { from: "runner", to: "owner-channel", says: "At the end, the run queues a short note for the owner's daily digest." },
    ],
  },
  {
    id: "backup",
    name: "A backup that leaves the machine",
    steps: [
      { from: "backups", to: "knowledge-store", says: "The backup job reads the knowledge store and keeps an encrypted copy." },
      { from: "backup-copy", to: "backups", says: "The off-site copy takes the newest backup and sends it off the machine." },
    ],
  },
];

export interface FlowOnMap {
  id: string;
  name: string;
  steps: (FlowStep & { edgeId: string })[];
}

/** The flows whose every arrow is on the map, in the table's order, and how many were left out. */
export function flowsOnMap(graph: PartGraph, flows: FlowDef[] = FLOWS): { shown: FlowOnMap[]; missing: number } {
  const edgeIds = new Set(graph.edges.map((e) => e.id));
  const shown: FlowOnMap[] = [];
  let missing = 0;
  for (const f of flows) {
    const steps = f.steps.map((s) => ({ ...s, edgeId: `${s.from}->${s.to}` }));
    if (steps.length > 0 && steps.every((s) => edgeIds.has(s.edgeId))) shown.push({ id: f.id, name: f.name, steps });
    else missing += 1;
  }
  return { shown, missing };
}

export interface FlowView {
  flow: FlowOnMap;
  step: number; // 1 .. flow.steps.length
}

/**
 * The flow and step the address names (`?flow=<id>&step=<n>`). An unknown flow reads as none; a step that is not a
 * whole number from 1 to the flow's length reads as 1.
 */
export function readFlowView(params: URLSearchParams, shown: FlowOnMap[]): FlowView | null {
  const flow = shown.find((f) => f.id === params.get("flow"));
  if (!flow) return null;
  const raw = params.get("step") ?? "";
  const n = /^[1-9]\d{0,3}$/.test(raw) ? Number(raw) : 1;
  return { flow, step: n <= flow.steps.length ? n : 1 };
}

/** The address's parameters for a view, with the map's other parameters kept. */
export function writeFlowView(params: URLSearchParams, view: { flow: string; step: number } | null): URLSearchParams {
  const next = new URLSearchParams(params);
  next.delete("flow");
  next.delete("step");
  if (view) {
    next.set("flow", view.flow);
    next.set("step", String(view.step));
  }
  return next;
}

export type EdgeMark = "current" | "done" | "other";
export type NodeMark = "current" | "done";

export interface FlowMarks {
  edges: Map<string, EdgeMark>; // every arrow of the map
  nodes: Map<string, NodeMark>; // only the parts the flow has reached
}

/**
 * What the map shows at a step: the step's arrow and its two parts as current; the arrows and parts of the steps
 * before it as done (a part of the current step stays current); every other arrow as other.
 */
export function flowMarks(graph: PartGraph, view: FlowView): FlowMarks {
  const current = view.flow.steps[view.step - 1];
  const before = view.flow.steps.slice(0, view.step - 1);
  const edges = new Map<string, EdgeMark>(graph.edges.map((e) => [e.id, "other"]));
  const nodes = new Map<string, NodeMark>();
  for (const s of before) {
    edges.set(s.edgeId, "done");
    nodes.set(s.from, "done");
    nodes.set(s.to, "done");
  }
  edges.set(current.edgeId, "current");
  nodes.set(current.from, "current");
  nodes.set(current.to, "current");
  return { edges, nodes };
}

/** The sentence a screen reader hears for a step. */
export function flowSay(graph: PartGraph, view: FlowView): string {
  const names = new Map(graph.nodes.map((n) => [n.id, n.name]));
  const s = view.flow.steps[view.step - 1];
  return `Step ${view.step} of ${view.flow.steps.length}, ${names.get(s.from)} to ${names.get(s.to)}: ${s.says}`;
}
