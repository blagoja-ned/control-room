import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import recorded from "../mocks/snapshot.json";
import { renderAt } from "../test/render";

// Plan NC1p4 on the page: the drawn map with the keyboard. One part is a Tab stop; the arrow keys move the focus
// along the flows and the tab stop with it; Enter opens the part; the live region says where the focus is.

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.parse(recorded.as_of) + 60 * 60 * 1000);
});
afterEach(() => {
  vi.useRealTimers();
});

function drawn(canvas: HTMLElement): HTMLElement[] {
  return [...canvas.querySelectorAll<HTMLElement>(".react-flow__node")];
}

function part(canvas: HTMLElement, id: string): HTMLElement {
  return drawn(canvas).find((n) => n.dataset.id === id)!;
}

/** Focus as a click or a screen reader's cursor would put it, outside the map's keys. */
function focusPart(canvas: HTMLElement, id: string) {
  act(() => part(canvas, id).focus());
}

function focused(): string | undefined {
  return (document.activeElement as HTMLElement | null)?.dataset.id;
}

function tabStops(canvas: HTMLElement): string[] {
  return drawn(canvas)
    .filter((n) => n.tabIndex === 0)
    .map((n) => n.dataset.id!);
}

async function openMap() {
  const { router } = renderAt("/map");
  const canvas = await screen.findByTestId("map-canvas", {}, { timeout: 10000 });
  await waitFor(() => expect(drawn(canvas)).toHaveLength(recorded.parts.length));
  return { router, canvas, said: screen.getByTestId("map-said") };
}

function key(k: string) {
  fireEvent.keyDown(document.activeElement!, { key: k });
}

describe("the map with the keyboard", () => {
  it("has one Tab stop among the parts, each part a link named in words and described by the help", async () => {
    const { canvas } = await openMap();
    expect(tabStops(canvas)).toHaveLength(1);
    const runner = within(canvas).getByRole("link", {
      name: "Run scheduler: scheduled job, ok; sends to 4 parts, gets from 0 parts",
    });
    expect(runner.dataset.id).toBe("runner");
    const help = document.getElementById(runner.getAttribute("aria-describedby")!);
    expect(help?.textContent).toMatch(/^With the keyboard: Tab goes to one part of the map/);
    expect(runner.hasAttribute("aria-roledescription")).toBe(false);
    // the flows are not Tab stops of their own
    expect(canvas.querySelectorAll('.react-flow__edge[tabindex="0"]')).toHaveLength(0);
    expect(within(canvas).getByRole("application", { name: "Map of the parts" })).toBeTruthy();
  });

  it("follows the flows with the arrow keys, moves the Tab stop and says where the focus is", async () => {
    const { canvas, said } = await openMap();
    focusPart(canvas, "runner");
    expect(tabStops(canvas)).toEqual(["runner"]);

    key("ArrowDown");
    const targets = ["usage-guard", "knowledge-store", "broker-link", "owner-channel"];
    const first = focused()!;
    expect(targets).toContain(first);
    expect(tabStops(canvas)).toEqual([first]);
    expect(said.textContent).toBe("1 of 4 parts that Run scheduler sends to.");

    const visited = [first];
    for (let i = 0; i < 3; i++) {
      key("ArrowRight");
      visited.push(focused()!);
    }
    expect(new Set(visited)).toEqual(new Set(targets));
    expect(said.textContent).toBe("4 of 4 parts that Run scheduler sends to.");
    key("ArrowRight");
    expect(focused()).toBe(first);

    // from the knowledge store, Up goes to the parts that send to it
    focusPart(canvas, "knowledge-store");
    key("ArrowUp");
    expect(["runner", "tests", "backups"]).toContain(focused());
    expect(said.textContent).toBe("1 of 3 parts that send to Knowledge store.");
  });

  it("stays and says why at a part that sends to nothing", async () => {
    const { canvas, said } = await openMap();
    focusPart(canvas, "broker-link");
    key("ArrowDown");
    expect(focused()).toBe("broker-link");
    expect(said.textContent).toBe("Broker link sends to no other part.");
  });

  it("goes to the first and last part with Home and End", async () => {
    const { canvas, said } = await openMap();
    focusPart(canvas, "backups");
    key("End");
    expect(said.textContent).toBe(`${recorded.parts.length} of ${recorded.parts.length} parts on the map.`);
    const last = focused();
    key("Home");
    expect(said.textContent).toBe(`1 of ${recorded.parts.length} parts on the map.`);
    expect(focused()).not.toBe(last);
  });

  it("leaves other keys and keys with Control to the page", async () => {
    const { canvas, said } = await openMap();
    focusPart(canvas, "runner");
    expect(fireEvent.keyDown(document.activeElement!, { key: "ArrowDown", ctrlKey: true })).toBe(true);
    expect(fireEvent.keyDown(document.activeElement!, { key: "PageDown" })).toBe(true);
    expect(focused()).toBe("runner");
    expect(said.textContent).toBe("");
    // a handled arrow key does not scroll the page
    expect(fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" })).toBe(false);
  });

  it("opens the part with Enter", async () => {
    const { canvas, router } = await openMap();
    focusPart(canvas, "owner-channel");
    key("ArrowDown");
    expect(focused()).toBe("broker-link");
    key("Enter");
    expect(router.state.location.pathname).toBe("/parts/broker-link");
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("Part broker-link");
  });
});
