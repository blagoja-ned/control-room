import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { snapshotKeyOf } from "../../data/useSnapshot";
import { renderAt } from "../../test/render";

// A canvas that counts its pictures, and an animation clock the test drives by hand.
let pictures = 0;
let frames: Map<number, FrameRequestCallback>;
let reduced = false;
let time = 0;

const context = new Proxy({} as Record<string, unknown>, {
  get: (kept, name: string) => {
    if (name in kept) return kept[name];
    if (name === "clearRect") return () => (pictures += 1);
    if (name === "createRadialGradient") return () => ({ addColorStop() {} });
    return () => {};
  },
});

function tick() {
  time += 40;
  const due = [...frames.values()];
  frames.clear();
  act(() => due.forEach((f) => f(time)));
}

beforeEach(() => {
  pictures = 0;
  frames = new Map();
  reduced = false;
  time = performance.now();
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => (frames.set(++id, f), id));
  vi.stubGlobal("cancelAnimationFrame", (n: number) => frames.delete(n));
  vi.stubGlobal("Path2D", class { moveTo() {} lineTo() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: reduced, addEventListener() {}, removeEventListener() {} }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const backdrop = () => document.querySelector<HTMLElement>(".backdrop")!;

it("draws on as long as the page is open, stops at the visitor's word, and goes on again", async () => {
  renderAt("/runs");
  await screen.findByText(/^Every light drifting/); // the runs are known: the last start of the loop
  const before = pictures;
  tick();
  tick();
  expect(pictures).toBe(before + 2);

  fireEvent.click(screen.getByRole("button", { name: "Stop the background" }));
  expect(backdrop().dataset.still).toBe("true");
  expect(frames.size).toBe(0);

  fireEvent.click(screen.getByRole("button", { name: "Let the background move" }));
  expect(backdrop().dataset.still).toBe("false");
  expect(frames.size).toBe(1);
});

it("rests while the tab is hidden", async () => {
  renderAt("/runs");
  await screen.findByText(/^Every light drifting/);
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  expect(frames.size).toBe(0);
  hidden.mockReturnValue(false);
  fireEvent(document, new Event("visibilitychange"));
  expect(frames.size).toBe(1);
});

it("is one still picture for a visitor who asks for less motion, without a switch", async () => {
  reduced = true;
  renderAt("/runs");
  await screen.findByText(/^Every light drifting/);
  expect(pictures).toBeGreaterThan(0);
  expect(frames.size).toBe(0);
  expect(screen.queryByRole("button", { name: /background/ })).toBeNull();
});

it("takes the page's light, and asks for no data of its own", async () => {
  const { router, client } = renderAt("/login", undefined, { auth: null });
  await screen.findByRole("heading", { level: 1 });
  expect(backdrop().dataset.section).toBe("none");
  expect(client.isFetching()).toBe(0);
  expect(client.getQueriesData({ queryKey: ["snapshot"] }).filter(([, data]) => data)).toEqual([]);
  expect(screen.queryByText(/^Every light drifting/)).toBeNull(); // plain lights: nothing is claimed of them
  await act(() => router.navigate("/plan"));
  expect(backdrop().dataset.section).toBe("/plan");
});

it("leaves the page's own fetching as it was, and prints no complaint", async () => {
  const complaint = vi.spyOn(console, "error");
  const { client } = renderAt("/runs");
  await screen.findByText(/^Every light drifting/);
  const first = client.getQueryState(snapshotKeyOf("live"))!.dataUpdateCount;
  await act(() => client.refetchQueries({ queryKey: ["snapshot"] }));
  expect(client.getQueryState(snapshotKeyOf("live"))).toMatchObject({ dataUpdateCount: first + 1, status: "success" });
  expect(complaint).not.toHaveBeenCalled();
});
