import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import recorded from "../mocks/snapshot.json";
import { renderAt } from "../test/render";
import { buildGraph } from "../data/graph";
import { FLOWS, flowMarks, flowsOnMap } from "../data/flows";
import { parseSnapshot } from "../data/snapshot";
import { toFlow } from "../components/map/toFlow";

// Pick a flow, walk it with Previous and Next; the map marks its arrows and parts, the
// address keeps the step, the live region says it. jsdom draws no arrows (React Flow measures the parts' handles
// first, and jsdom has no layout), so the arrows' marks are checked on React Flow's input, the parts' in the page.

describe("the map's React Flow input with a flow", () => {
  it("gives each arrow and part its mark, and moves only the current arrow", () => {
    const graph = buildGraph(parseSnapshot(recorded));
    const flow = flowsOnMap(graph).shown.find((f) => f.id === "approval")!;
    const input = toFlow(graph, undefined, undefined, flowMarks(graph, { flow, step: 2 }));
    const edge = (id: string) => input.edges.find((e) => e.id === id)!;
    expect(edge("owner-channel->broker-link")).toMatchObject({ className: "flow-current", animated: true });
    expect(edge("runner->owner-channel")).toMatchObject({ className: "flow-done", animated: false });
    expect(edge("runner->broker-link")).toMatchObject({ className: "flow-other", animated: false });
    expect(input.edges.filter((e) => e.animated)).toHaveLength(1);
    const node = (id: string) => input.nodes.find((n) => n.id === id)!.className;
    expect([node("runner"), node("owner-channel"), node("broker-link"), node("backups")]).toEqual([
      "flow-done",
      "flow-current",
      "flow-current",
      "flow-other",
    ]);
    // without a flow, no marks at all
    const plain = toFlow(graph);
    expect(plain.nodes.every((n) => n.className === undefined)).toBe(true);
    expect(plain.edges.every((e) => e.className === undefined && e.animated === undefined)).toBe(true);
  });
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.parse(recorded.as_of) + 60 * 60 * 1000);
});
afterEach(() => {
  vi.useRealTimers();
});

function marked(canvas: HTMLElement, selector: string, cls: string): string[] {
  return [...canvas.querySelectorAll<HTMLElement>(selector)]
    .filter((el) => el.classList.contains(cls))
    .map((el) => el.dataset.id ?? el.getAttribute("data-id") ?? "")
    .sort();
}

async function openMap(path = "/map") {
  const { router } = renderAt(path);
  const canvas = await screen.findByTestId("map-canvas", {}, { timeout: 10000 });
  await waitFor(() => expect(canvas.querySelectorAll(".react-flow__node")).toHaveLength(recorded.parts.length));
  return { router, canvas };
}

describe("flows on the Map page", () => {
  it("marks nothing until a flow is picked", async () => {
    const { canvas } = await openMap();
    expect(canvas.querySelectorAll("[class*='flow-']")).toHaveLength(0);
    expect(screen.getByTestId("flow-said").textContent).toBe("");
    expect(screen.queryByRole("button", { name: "Next step" })).toBeNull();
  });

  it("walks the approval flow step by step, on the map, in the address and in words", async () => {
    const { router, canvas } = await openMap();
    fireEvent.change(screen.getByLabelText("Show a flow"), { target: { value: "approval" } });
    await waitFor(() => expect(router.state.location.search).toBe("?flow=approval&step=1"));

    const nodes = ".react-flow__node";
    expect(marked(canvas, nodes, "flow-current")).toEqual(["owner-channel", "runner"]);
    expect(marked(canvas, nodes, "flow-other")).toHaveLength(recorded.parts.length - 2);
    expect(screen.getByTestId("flow-said").textContent).toBe(
      "Step 1 of 3, Run scheduler to Owner channel: " + FLOWS[0].steps[0].says,
    );
    expect(screen.getByRole("button", { name: "Previous step" }).getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Previous step" })); // does nothing

    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    await waitFor(() => expect(router.state.location.search).toBe("?flow=approval&step=2"));
    expect(marked(canvas, nodes, "flow-done")).toEqual(["runner"]);
    expect(marked(canvas, nodes, "flow-current")).toEqual(["broker-link", "owner-channel"]);

    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    await waitFor(() => expect(router.state.location.search).toBe("?flow=approval&step=3"));
    expect(marked(canvas, nodes, "flow-current")).toEqual(["broker-link", "runner"]);
    expect(marked(canvas, nodes, "flow-done")).toEqual(["owner-channel"]);
    expect(screen.getByRole("button", { name: "Next step" }).getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Next step" })); // does nothing
    const steps = screen.getByRole("list", { name: /^Steps of the flow/ });
    const items = within(steps).getAllByRole("listitem");
    expect(items.map((li) => li.getAttribute("aria-current"))).toEqual([null, null, "step"]);

    // the Back button goes back a step; "none" clears the flow
    await router.navigate(-1);
    await waitFor(() => expect(router.state.location.search).toBe("?flow=approval&step=2"));
    await waitFor(() => expect(marked(canvas, nodes, "flow-done")).toEqual(["runner"]));
    fireEvent.change(screen.getByLabelText("Show a flow"), { target: { value: "" } });
    await waitFor(() => expect(router.state.location.search).toBe(""));
    await waitFor(() => expect(canvas.querySelectorAll("[class*='flow-']")).toHaveLength(0));
  });

  it("opens at a step named in the address", async () => {
    const { canvas } = await openMap("/map?flow=backup&step=2");
    // step 2 of the backup flow: the off-site copy takes from Backups; the knowledge store was step 1's
    expect(marked(canvas, ".react-flow__node", "flow-current")).toEqual(["backup-copy", "backups"]);
    expect(marked(canvas, ".react-flow__node", "flow-done")).toEqual(["knowledge-store"]);
    expect(screen.getByTestId("flow-said").textContent).toMatch(/^Step 2 of 2, Off-site backup copy to Backups: /);
    expect((screen.getByLabelText("Show a flow") as HTMLSelectElement).value).toBe("backup");
  });
});
