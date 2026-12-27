import { fireEvent, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SNAPSHOT_PATH } from "../data/api";
import { formatTime } from "../data/format";
import { STATE_LABELS } from "../data/words";
import { buildGraph } from "../data/graph";
import { parseSnapshot } from "../data/snapshot";
import recorded from "../mocks/snapshot.json";
import { server } from "../test/server";
import { renderAt } from "../test/render";
import { partNodeLabel } from "../data/mapKeys";
import { toFlow } from "../components/map/toFlow";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.parse(recorded.as_of) + 60 * 60 * 1000);
});
afterEach(() => {
  vi.useRealTimers();
});

describe("the map's React Flow input", () => {
  it("gives each node its place, its size and a label that says its health in words", () => {
    const graph = buildGraph(parseSnapshot(recorded));
    const flow = toFlow(graph, "backups", "help");
    expect(flow.nodes).toHaveLength(recorded.parts.length);
    for (const [i, n] of flow.nodes.entries()) {
      expect(n.position).toEqual({ x: graph.nodes[i].x, y: graph.nodes[i].y });
      expect(n.ariaLabel).toBe(partNodeLabel(graph, graph.nodes[i]));
      expect(n.ariaLabel).toContain(STATE_LABELS[graph.nodes[i].state]);
      // a link, described by the keyboard help; only the active part is a Tab stop
      expect(n.ariaRole).toBe("link");
      expect(n.domAttributes?.["aria-describedby"]).toBe("help");
      expect(n.domAttributes?.tabIndex).toBe(n.id === "backups" ? 0 : -1);
    }
    expect(flow.edges.map((e) => [e.source, e.target])).toEqual(recorded.edges.map((e) => [e.from, e.to]));
    expect(flow.edges[0].ariaLabel).toBe("flow from Run scheduler to Usage guard");
  });
});

describe("Map page", () => {
  it("draws every part with its health and lists them in text with links to their pages", async () => {
    const { router } = renderAt("/map");
    // the text list shows at once; the canvas once ELK has placed the parts
    const list = await screen.findByRole("list", { name: "The parts in text" });
    expect(screen.getByRole("status").textContent).toBe("Loading the map's layout…");
    const canvas = await screen.findByTestId("map-canvas", {}, { timeout: 10000 });
    expect(screen.queryByText(/could not be made/)).toBeNull();
    for (const p of recorded.parts) expect(within(canvas).getByText(p.name)).toBeTruthy();
    const drawn = canvas.querySelectorAll(".map-node");
    expect([...drawn].map((d) => d.getAttribute("data-state"))).toEqual(recorded.parts.map((p) => p.state));

    expect(within(list).getAllByRole("listitem")).toHaveLength(recorded.parts.length);
    const runner = within(list).getByRole("link", { name: "Run scheduler" });
    expect(runner.getAttribute("href")).toBe("/parts/runner");
    expect(runner.closest("li")?.textContent).toContain(
      "uses Usage guard, Knowledge store, Broker link, Owner channel",
    );
    expect(within(list).getByRole("link", { name: "Broker link" }).closest("li")?.textContent).toContain(
      "uses no other part",
    );

    // a click on a part on the map opens its page
    fireEvent.click(within(canvas).getByText("Backups"));
    expect(router.state.location.pathname).toBe("/parts/backups");
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("Backups");
  });

  it("tells the drawing to be still once the visitor stops the movement", async () => {
    renderAt("/map");
    const canvas = await screen.findByTestId("map-canvas", {}, { timeout: 10000 });
    expect(canvas.dataset.still).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Stop the background" }));
    expect(canvas.dataset.still).toBe("true"); // map.css hides the arrows' lights then
    fireEvent.click(screen.getByRole("button", { name: "Let the background move" }));
    expect(canvas.dataset.still).toBe("false");
  });

  it("says so for a snapshot without parts", async () => {
    server.use(http.get(SNAPSHOT_PATH, () => HttpResponse.json({ ...recorded, parts: [], edges: [] })));
    renderAt("/map");
    expect(await screen.findByText("No parts in this snapshot.")).toBeTruthy();
    expect(screen.queryByTestId("map-canvas")).toBeNull();
  });

  it("says how many flows it did not draw", async () => {
    const edges = [...recorded.edges, { from: "runner", to: "runner" }, { from: "runner", to: "no-such-part" }];
    server.use(http.get(SNAPSHOT_PATH, () => HttpResponse.json({ ...recorded, edges })));
    renderAt("/map");
    expect(await screen.findByText(/^2 flows of the snapshot not drawn/)).toBeTruthy();
  });

  it("shows the error state for a snapshot it cannot load", async () => {
    server.use(http.get(SNAPSHOT_PATH, () => new HttpResponse(null, { status: 500 })));
    renderAt("/map");
    expect((await screen.findByRole("alert")).textContent).toContain("status 500");
  });
});

describe("a part's page", () => {
  it("shows the part's kind, health, reading time and both kinds of neighbours", async () => {
    renderAt("/parts/owner-channel");
    expect(await screen.findByText("Last checked")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Owner channel");
    const details = document.querySelector("dl.details") as HTMLElement;
    expect(details.textContent).toContain("always on");
    expect(details.textContent).toContain("working");
    expect(details.textContent).toContain(formatTime(recorded.parts.find((p) => p.id === "owner-channel")!.read_at!));

    const sends = screen.getByRole("heading", { name: "Uses these parts" }).nextElementSibling as HTMLElement;
    expect(within(sends).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/parts/broker-link"]);
    const gets = screen.getByRole("heading", { name: "Is used by these parts" }).nextElementSibling as HTMLElement;
    expect(within(gets).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/parts/runner"]);
  });

  it("says when a part was not read and when it has no neighbour on one side", async () => {
    renderAt("/parts/broker-link");
    expect(await screen.findByText("the site has no reading for this part")).toBeTruthy();
    expect(screen.getByText("It uses no other part.")).toBeTruthy();
  });

  it("says so for an id that is not in the snapshot, and links to the map", async () => {
    renderAt("/parts/no-such-part");
    const empty = await screen.findByText(/No part with this id is in this snapshot/);
    expect(within(empty).getByRole("link", { name: "See the map" }).getAttribute("href")).toBe("/map");
  });
});
