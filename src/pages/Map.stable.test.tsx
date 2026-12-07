import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SNAPSHOT_PATH } from "../data/api";
import recorded from "../mocks/snapshot.json";
import { server } from "../test/server";
import { renderAt } from "../test/render";

// Plan NC1p3 on the page: a second snapshot arrives while the map is open. The canvas stays (the reader's zoom and
// pan with it), and every part whose flows are the same stays where it was drawn.

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.parse(recorded.as_of) + 60 * 60 * 1000);
});
afterEach(() => {
  vi.useRealTimers();
});

/** Each drawn part's place, as React Flow writes it on the node (its CSS transform). */
function places(canvas: HTMLElement): Record<string, string> {
  return Object.fromEntries(
    [...canvas.querySelectorAll<HTMLElement>(".react-flow__node")].map((n) => [n.dataset.id!, n.style.transform]),
  );
}

async function openMap() {
  const { client } = renderAt("/map");
  const canvas = await screen.findByTestId("map-canvas", {}, { timeout: 10000 });
  await waitFor(() => expect(Object.keys(places(canvas))).toHaveLength(recorded.parts.length));
  return { client, canvas, before: places(canvas) };
}

describe("the map when a new snapshot arrives", () => {
  it("keeps the canvas and every place when only health changed, and draws the new health", async () => {
    const { client, canvas, before } = await openMap();
    expect(Object.values(before).every((t) => t.startsWith("translate("))).toBe(true);
    const parts = recorded.parts.map((p) => (p.id === "backups" ? { ...p, state: "down" } : p));
    server.use(http.get(SNAPSHOT_PATH, () => HttpResponse.json({ ...recorded, parts })));
    await client.refetchQueries();

    await waitFor(() =>
      expect(canvas.querySelector('.react-flow__node[data-id="backups"] .map-node')?.getAttribute("data-state")).toBe(
        "down",
      ),
    );
    expect(screen.getByTestId("map-canvas")).toBe(canvas);
    expect(places(canvas)).toEqual(before);
    expect(screen.queryByText(/Placing the parts that changed/)).toBeNull();
  });

  it("keeps the unchanged parts' places when a part is added, and places the new one", async () => {
    const { client, canvas, before } = await openMap();
    const parts = [...recorded.parts, { ...recorded.parts[0], id: "restore-check", name: "Restore check" }];
    const edges = [...recorded.edges, { from: "restore-check", to: "backups" }];
    server.use(http.get(SNAPSHOT_PATH, () => HttpResponse.json({ ...recorded, parts, edges })));
    await client.refetchQueries();

    await waitFor(() => expect(within(canvas).getByText("Restore check")).toBeTruthy(), { timeout: 10000 });
    expect(screen.getByTestId("map-canvas")).toBe(canvas);
    const after = places(canvas);
    // backups got a flow in, so it may move; every other part keeps its place
    for (const id of Object.keys(before).filter((i) => i !== "backups")) expect(after[id]).toBe(before[id]);
    expect(after["restore-check"]).toMatch(/^translate\(/);
  });
});
