import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SNAPSHOT_PATH } from "../data/api";
import { formatTime } from "../data/format";
import recorded from "../mocks/snapshot.json";
import { server } from "../test/server";
import { renderAt } from "../test/render";

// Only the clock's date is fixed (an hour after the snapshot was taken); timers run as usual.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.parse(recorded.as_of) + 60 * 60 * 1000);
});
afterEach(() => {
  vi.useRealTimers();
});

function section(name: string): HTMLElement {
  return screen.getByRole("region", { name });
}

describe("Overview", () => {
  it("shows the recorded snapshot: parts, usage, the latest runs and the plan", async () => {
    renderAt("/");
    await screen.findByRole("heading", { name: "Parts" });
    expect(screen.queryByRole("status")).toBeNull(); // fresh: no stale notice

    const parts = section("Parts");
    expect(within(parts).getAllByRole("listitem")).toHaveLength(recorded.parts.length);
    const ok = recorded.parts.filter((p) => p.state === "ok").length;
    expect(parts.textContent).toContain(`${ok} working`);
    const first = recorded.parts[0];
    expect(within(parts).getByRole("link", { name: first.name }).getAttribute("href")).toBe(`/parts/${first.id}`);

    const usage = section("Usage limit");
    expect(usage.textContent).toContain(`${recorded.usage.five_hour.pct}% used; counts from zero again on ${formatTime(recorded.usage.five_hour.resets_at)}`);
    expect(within(usage).getAllByRole("meter")).toHaveLength(2);

    const newest = [...recorded.runs].sort((a, b) => b.start.localeCompare(a.start)).slice(0, 5);
    const rows = within(section("Latest runs")).getAllByRole("row").slice(1);
    expect(rows.map((r) => within(r).getAllByRole("link")[0].getAttribute("href"))).toEqual(newest.map((r) => `/runs/${r.run_id}`));

    const plan = section("Plan");
    const done = recorded.plan.filter((s) => s.status === "done").length;
    expect(within(plan).getByText(`Done: ${done}`)).toBeTruthy();
  });

  it("says so for each empty part of a snapshot", async () => {
    const empty = { ...recorded, parts: [], edges: [], runs: [], plan: [], projects: [], usage: null };
    server.use(http.get(SNAPSHOT_PATH, () => HttpResponse.json(empty)));
    renderAt("/");
    expect(await screen.findByText("No parts in this snapshot.")).toBeTruthy();
    expect(screen.getByText("No usage reading in this snapshot.")).toBeTruthy();
    expect(screen.getByText("No runs in this snapshot.")).toBeTruthy();
    expect(screen.getByText("No plan steps in this snapshot.")).toBeTruthy();
  });

  it("shows the error state inside the page, with the navigation still there", async () => {
    server.use(http.get(SNAPSHOT_PATH, () => new HttpResponse(null, { status: 404 })));
    renderAt("/");
    expect((await screen.findByRole("alert")).textContent).toContain("status 404");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Overview");
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
  });
});
