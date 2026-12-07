import { describe, expect, it } from "vitest";
import recorded from "../mocks/snapshot.json";
import { buildGraph, type MapNode, type PartGraph } from "./graph";
import { cursorFor, focusCursor, isMapKey, moveCursor, partNodeLabel, readingOrder, type Cursor } from "./mapKeys";
import { parseSnapshot } from "./snapshot";

// Plan NC1p4: the map with the keyboard, the pure half (the page test presses the keys on the drawn map).

function node(id: string, x: number, y: number): MapNode {
  return { id, name: `Part ${id}`, kind: "service", state: "ok", layer: 0, order: 0, x, y };
}

/** a sends to b and c; d sends to b; b sends to nothing; c and d at the same height, d further left. */
const small: PartGraph = {
  nodes: [node("a", 0, 0), node("b", 300, 200), node("c", 600, 100), node("d", 100, 100)],
  edges: [
    { id: "a->c", source: "a", target: "c" },
    { id: "a->b", source: "a", target: "b" },
    { id: "d->b", source: "d", target: "b" },
  ],
  skipped: 0,
};

function press(graph: PartGraph, start: Cursor, ...keys: string[]): { cursor: Cursor; said: string[] } {
  let cursor = start;
  const said: string[] = [];
  for (const k of keys) {
    if (!isMapKey(k)) throw new Error(k);
    const m = moveCursor(graph, cursor, k);
    cursor = m.cursor;
    said.push(m.say);
  }
  return { cursor, said };
}

describe("the map's reading order", () => {
  it("goes top to bottom, then left to right, and keeps the snapshot's order for equal places", () => {
    expect(readingOrder(small)).toEqual(["a", "d", "c", "b"]);
    const tie: PartGraph = { nodes: [node("x", 0, 0), node("y", 0, 0)], edges: [], skipped: 0 };
    expect(readingOrder(tie)).toEqual(["x", "y"]);
  });
});

describe("the cursor", () => {
  it("starts at the first part in reading order, among all the parts", () => {
    expect(cursorFor(small)).toEqual({ active: "a", group: ["a", "d", "c", "b"], groupName: "parts on the map" });
  });

  it("is undefined for a map without parts", () => {
    expect(cursorFor({ nodes: [], edges: [], skipped: 0 })).toBeUndefined();
  });

  it("keeps its part and group when they are still on the map, and is the same object then", () => {
    const kept: Cursor = { active: "b", group: ["c", "b"], groupName: "parts that Part a sends to" };
    expect(cursorFor(small, kept)).toBe(kept);
  });

  it("drops parts that left the map from its group, and starts again when its own part left", () => {
    const kept: Cursor = { active: "b", group: ["c", "gone", "b"], groupName: "parts that Part a sends to" };
    expect(cursorFor(small, kept)).toEqual({ ...kept, group: ["c", "b"] });
    expect(cursorFor(small, { ...kept, active: "gone" })?.active).toBe("a");
  });

  it("takes a part the focus came to by itself among all the parts, and keeps a move's group otherwise", () => {
    const moved: Cursor = { active: "b", group: ["c", "b"], groupName: "parts that Part a sends to" };
    expect(focusCursor(small, moved, "b")).toBe(moved);
    expect(focusCursor(small, moved, "d")).toEqual({
      active: "d",
      group: ["a", "d", "c", "b"],
      groupName: "parts on the map",
    });
    expect(focusCursor(small, undefined, "c")?.active).toBe("c");
    expect(focusCursor(small, moved, "no-such-part")).toBe(moved);
  });
});

describe("the arrow keys follow the flows", () => {
  const start = cursorFor(small)!;

  it("Down goes to the first part this one sends to, in reading order, and says where it is", () => {
    const { cursor, said } = press(small, start, "ArrowDown");
    expect(cursor).toEqual({ active: "c", group: ["c", "b"], groupName: "parts that Part a sends to" });
    expect(said).toEqual(["1 of 2 parts that Part a sends to."]);
  });

  it("Right and Left go round the parts of that step", () => {
    const { cursor, said } = press(small, start, "ArrowDown", "ArrowRight", "ArrowRight", "ArrowLeft");
    expect(cursor.active).toBe("b");
    expect(said.slice(1)).toEqual([
      "2 of 2 parts that Part a sends to.",
      "1 of 2 parts that Part a sends to.",
      "2 of 2 parts that Part a sends to.",
    ]);
  });

  it("Up goes to a part that sends to this one, and Right to the other one that does", () => {
    const b: Cursor = { active: "b", group: readingOrder(small), groupName: "parts on the map" };
    const { cursor, said } = press(small, b, "ArrowUp", "ArrowRight");
    expect(cursor).toEqual({ active: "d", group: ["a", "d"], groupName: "parts that send to Part b" });
    expect(said).toEqual(["1 of 2 parts that send to Part b.", "2 of 2 parts that send to Part b."]);
  });

  it("stays and says why at a part that sends to nothing, or that nothing sends to", () => {
    const b: Cursor = { active: "b", group: readingOrder(small), groupName: "parts on the map" };
    const down = moveCursor(small, b, "ArrowDown");
    expect(down.cursor).toBe(b);
    expect(down.say).toBe("Part b sends to no other part.");
    const up = moveCursor(small, start, "ArrowUp");
    expect(up.cursor).toBe(start);
    expect(up.say).toBe("No part sends to Part a.");
  });

  it("Home and End go to the first and last part on the map, among all the parts", () => {
    const { cursor, said } = press(small, start, "ArrowDown", "End");
    expect(cursor).toEqual({ active: "b", group: ["a", "d", "c", "b"], groupName: "parts on the map" });
    expect(said[1]).toBe("4 of 4 parts on the map.");
    expect(press(small, cursor, "Home").cursor.active).toBe("a");
  });

  it("Left from the first part of all goes round to the last", () => {
    expect(press(small, start, "ArrowLeft").cursor.active).toBe("b");
  });

  it("takes only the map's keys", () => {
    for (const k of ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"]) expect(isMapKey(k)).toBe(true);
    for (const k of ["Enter", " ", "Tab", "PageDown", "a", "arrowdown"]) expect(isMapKey(k)).toBe(false);
  });

  it("reaches every part of the recorded snapshot with the arrow keys", () => {
    const graph = buildGraph(parseSnapshot(recorded));
    const seen = new Set<string>();
    let cursor = cursorFor(graph)!;
    for (let i = 0; i < graph.nodes.length; i++) {
      seen.add(cursor.active);
      cursor = moveCursor(graph, cursor, "ArrowRight").cursor;
    }
    expect(seen.size).toBe(recorded.parts.length);
    // the runner's four flows, one step down
    const runner: Cursor = { active: "runner", group: readingOrder(graph), groupName: "parts on the map" };
    const down = moveCursor(graph, runner, "ArrowDown").cursor;
    expect(new Set(down.group)).toEqual(new Set(["usage-guard", "knowledge-store", "broker-link", "owner-channel"]));
  });
});

describe("a part's label for a screen reader", () => {
  it("says its name, kind, health and how many parts it sends to and gets from", () => {
    expect(partNodeLabel(small, small.nodes[0])).toBe("Part a: service, ok; sends to 2 parts, gets from 0 parts");
    expect(partNodeLabel(small, small.nodes[3])).toBe("Part d: service, ok; sends to 1 part, gets from 0 parts");
    expect(partNodeLabel(small, small.nodes[1])).toBe("Part b: service, ok; sends to 0 parts, gets from 2 parts");
  });
});
