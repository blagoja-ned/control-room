// The Plan tree: the snapshot's flat list of steps built into a tree (a step's parent is always listed before it),
// filtered by status, with the progress of each milestone. The filter is read from and written to the URL's search
// parameter `show`, so a filtered tree can be bookmarked; a value outside the list is read as absent.

import type { PlanStep, StepStatus, WaitKind } from "./snapshot";

export const PLAN_FILTERS = ["open", "waiting", "done"] as const;
export type PlanFilter = (typeof PLAN_FILTERS)[number];

/** The statuses each filter shows: "open" is everything not yet done and not waiting, so it takes "in work" too. */
const FILTER_STATUSES: Record<PlanFilter, readonly StepStatus[]> = {
  open: ["open", "in work"],
  waiting: ["waiting"],
  done: ["done"],
};

export const WAIT_LABELS: Record<WaitKind, string> = {
  owner: "on the owner",
  date: "on a date",
  step: "on another step",
  runner: "on the runner",
};

/** "waiting (on the owner)", "in work", ... */
export function statusText(step: PlanStep): string {
  return step.waiting === null ? step.status : `${step.status} (${WAIT_LABELS[step.waiting]})`;
}

/** Reads the filter from the search parameters; a missing or unknown value means every step (null). */
export function readFilter(params: URLSearchParams): PlanFilter | null {
  const value = params.get("show");
  return value !== null && (PLAN_FILTERS as readonly string[]).includes(value) ? (value as PlanFilter) : null;
}

/** Writes the filter as search parameters; every step (null) is the plain address. */
export function writeFilter(filter: PlanFilter | null): URLSearchParams {
  const params = new URLSearchParams();
  if (filter !== null) params.set("show", filter);
  return params;
}

export function matchesFilter(step: PlanStep, filter: PlanFilter | null): boolean {
  return filter === null || FILTER_STATUSES[filter].includes(step.status);
}

export interface PlanNode {
  step: PlanStep;
  children: PlanNode[];
}

/**
 * The tree, in the snapshot's order at every level. The roots are the milestones. A step whose parent is not in the
 * list becomes a root, so no step is ever lost (parseSnapshot already refuses such a list; this is a second guard).
 */
export function buildTree(steps: readonly PlanStep[]): PlanNode[] {
  const nodes = new Map<string, PlanNode>();
  const roots: PlanNode[] = [];
  for (const step of steps) {
    const node: PlanNode = { step, children: [] };
    nodes.set(step.step_id, node);
    const parent = step.parent_id === null ? undefined : nodes.get(step.parent_id);
    (parent === undefined ? roots : parent.children).push(node);
  }
  return roots;
}

export interface ShownNode {
  step: PlanStep;
  matches: boolean; // false: shown only as the way to a matching step below it
  children: ShownNode[];
}

/**
 * The tree a filter shows: a step that matches, and every step on the way from its milestone down to it (marked as
 * not matching, so a matching step is never shown without its place in the plan). Steps below a matching step that
 * do not match themselves are left out.
 */
export function filterTree(nodes: readonly PlanNode[], filter: PlanFilter | null): ShownNode[] {
  const shown: ShownNode[] = [];
  for (const node of nodes) {
    const children = filterTree(node.children, filter);
    const matches = matchesFilter(node.step, filter);
    if (matches || children.length > 0) shown.push({ step: node.step, matches, children });
  }
  return shown;
}

export function countMatching(steps: readonly PlanStep[], filter: PlanFilter | null): number {
  return steps.filter((s) => matchesFilter(s, filter)).length;
}

export interface Progress {
  done: number;
  total: number;
}

/** Every step below a node, at every depth, in the plan's order. */
export function stepsBelow(node: PlanNode): PlanStep[] {
  return node.children.flatMap((child) => [child.step, ...stepsBelow(child)]);
}

/**
 * A milestone's progress: of all the steps below it (at every depth), how many are done. A milestone with no steps
 * below it counts itself, so its progress is 0 of 1 or 1 of 1.
 */
export function progressOf(node: PlanNode): Progress {
  const steps = node.children.length === 0 ? [node.step] : stepsBelow(node);
  return { done: steps.filter((s) => s.status === "done").length, total: steps.length };
}

/** The steps above a step, its milestone first; empty for a milestone or an id not in the list. */
export function ancestorsOf(steps: readonly PlanStep[], stepId: string): PlanStep[] {
  const byId = new Map(steps.map((s) => [s.step_id, s]));
  const path: PlanStep[] = [];
  let parentId = byId.get(stepId)?.parent_id ?? null;
  // The bound guards against a loop in data that did not pass parseSnapshot (a parent is always listed before).
  while (parentId !== null && path.length < steps.length) {
    const parent = byId.get(parentId);
    if (parent === undefined) break;
    path.unshift(parent);
    parentId = parent.parent_id;
  }
  return path;
}

/** The node of one step in the tree, or null when the id is not in it. */
export function findNode(nodes: readonly PlanNode[], stepId: string): PlanNode | null {
  for (const node of nodes) {
    if (node.step.step_id === stepId) return node;
    const below = findNode(node.children, stepId);
    if (below !== null) return below;
  }
  return null;
}
