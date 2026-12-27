import type { MapNode, PartGraph } from "./graph";
import { PART_KIND_LABELS, STATE_LABELS } from "./words";

// The map with the keyboard. One part of the map is a Tab stop; from it the arrow keys follow the
// flows: Down goes to a part this part uses, Up to a part that uses it, Left and Right to the other parts of
// that same step (the other parts it uses, or the other parts that use it), Home and End to the first and
// last part on the map. The page opens the part with Enter. Everything here is pure: the page keeps the cursor and
// moves the focus.

export type MapKey = "ArrowDown" | "ArrowUp" | "ArrowLeft" | "ArrowRight" | "Home" | "End";

export const MAP_KEYS: readonly string[] = ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"];

export function isMapKey(key: string): key is MapKey {
  return MAP_KEYS.includes(key);
}

export interface Cursor {
  /** The part that has the focus (the map's one Tab stop). */
  active: string;
  /** The parts Left and Right move among, in reading order; `active` is one of them. */
  group: string[];
  /** What the group is, for the screen reader: "parts on the map", "parts that Backups uses", ... */
  groupName: string;
}

export interface Move {
  cursor: Cursor;
  /** A sentence for the map's live region: where the focus is in its group, or why it did not move. */
  say: string;
}

const ALL = "parts on the map";

/** The parts top to bottom, and left to right on a row; equal places keep the snapshot's order. */
export function readingOrder(graph: PartGraph): string[] {
  return graph.nodes
    .map((n, i) => ({ n, i }))
    .sort((a, b) => a.n.y - b.n.y || a.n.x - b.n.x || a.i - b.i)
    .map(({ n }) => n.id);
}

function inOrder(graph: PartGraph, ids: Set<string>): string[] {
  return readingOrder(graph).filter((id) => ids.has(id));
}

/**
 * The cursor for this graph: the one kept if its part is still on the map (its group without the parts that left),
 * else the first part in reading order. Undefined for a map without parts.
 */
export function cursorFor(graph: PartGraph, kept?: Cursor): Cursor | undefined {
  const order = readingOrder(graph);
  if (order.length === 0) return undefined;
  if (kept && order.includes(kept.active)) {
    const group = kept.group.filter((id) => order.includes(id));
    if (group.includes(kept.active)) {
      const same = group.length === kept.group.length && group.every((id, i) => id === kept.group[i]);
      return same ? kept : { ...kept, group };
    }
    return { active: kept.active, group: order, groupName: ALL };
  }
  return { active: order[0], group: order, groupName: ALL };
}

function place(cursor: Cursor): string {
  return `${cursor.group.indexOf(cursor.active) + 1} of ${cursor.group.length} ${cursor.groupName}.`;
}

/** The move one key makes from `cursor` on `graph` (the cursor must come from `cursorFor` on this graph). */
export function moveCursor(graph: PartGraph, cursor: Cursor, key: MapKey): Move {
  const byId = new Map<string, MapNode>(graph.nodes.map((n) => [n.id, n]));
  const here = byId.get(cursor.active)!;
  switch (key) {
    case "ArrowDown":
    case "ArrowUp": {
      const down = key === "ArrowDown";
      const ends = new Set(
        graph.edges
          .filter((e) => (down ? e.source : e.target) === here.id)
          .map((e) => (down ? e.target : e.source)),
      );
      if (ends.size === 0) {
        return { cursor, say: down ? `${here.name} uses no other part.` : `No part uses ${here.name}.` };
      }
      const group = inOrder(graph, ends);
      const next: Cursor = {
        active: group[0],
        group,
        groupName: down ? `parts that ${here.name} uses` : `parts that use ${here.name}`,
      };
      return { cursor: next, say: place(next) };
    }
    case "ArrowLeft":
    case "ArrowRight": {
      const i = cursor.group.indexOf(cursor.active);
      const n = cursor.group.length;
      const next = { ...cursor, active: cursor.group[(i + (key === "ArrowRight" ? 1 : n - 1)) % n] };
      return { cursor: next, say: place(next) };
    }
    case "Home":
    case "End": {
      const group = readingOrder(graph);
      const next: Cursor = { active: group[key === "Home" ? 0 : group.length - 1], group, groupName: ALL };
      return { cursor: next, say: place(next) };
    }
  }
}

/** A part's name for a screen reader: its name, kind and health, and how many parts it uses and is used by. */
export function partNodeLabel(graph: PartGraph, node: Pick<MapNode, "id" | "name" | "kind" | "state">): string {
  const out = graph.edges.filter((e) => e.source === node.id).length;
  const into = graph.edges.filter((e) => e.target === node.id).length;
  const count = (k: number) => (k === 1 ? "1 part" : `${k} parts`);
  return `${node.name}: ${PART_KIND_LABELS[node.kind]}, ${STATE_LABELS[node.state]}; uses ${count(out)}, is used by ${count(into)}`;
}

/**
 * The cursor once the focus came to `id` by itself (a click, Tab, a screen reader's own cursor): the one kept if
 * it is already there, so a move's group survives the focus it caused; else `id` among all the parts.
 */
export function focusCursor(graph: PartGraph, kept: Cursor | undefined, id: string): Cursor | undefined {
  const current = cursorFor(graph, kept);
  if (!current || current.active === id) return current;
  const order = readingOrder(graph);
  return order.includes(id) ? { active: id, group: order, groupName: ALL } : current;
}
