import { act, fireEvent, screen } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SNAPSHOT_PATH } from "../data/api";
import { formatTime } from "../data/format";
import { stepHeading } from "../data/names";
import { snapshotKey, STALE_AFTER_MS } from "../data/useSnapshot";
import recorded from "../mocks/snapshot.json";
import { renderAt } from "../test/render";
import { server } from "../test/server";

// Every screen that shows the snapshot goes through the same states: loading, error with a retry, the data, and a
// notice when the data is old or a refresh failed. The screens' own empty states are in each screen's test file.

const TAKEN = Date.parse(recorded.as_of);
const SCREENS: [path: string, title: string][] = [
  ["/", "Overview"],
  ["/runs", "Runs"],
  [`/runs/${recorded.runs[0].run_id}`, `Run of ${formatTime(recorded.runs[0].start)}`],
  ["/plan", "Plan"],
  [`/plan/${recorded.plan[0].step_id}`, stepHeading(recorded.plan[0].step_id)],
  ["/projects", "Projects"],
  ["/map", "Map"],
  [`/parts/${recorded.parts[0].id}`, recorded.parts[0].name],
];
const STALE = /may be out of date/;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(TAKEN + 60 * 60 * 1000);
});
afterEach(() => {
  vi.useRealTimers();
});

function title(): string | null {
  return screen.getByRole("heading", { level: 1 }).textContent;
}

/** Waits until the snapshot is in: neither the snapshot's loading line nor an error is shown. */
async function loaded() {
  await vi.waitFor(() => {
    expect(screen.queryByText("Loading the latest snapshot…")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
}

describe.each(SCREENS)("the states of %s", (path, name) => {
  it("shows loading under its title while the snapshot is on its way", async () => {
    server.use(
      http.get(SNAPSHOT_PATH, async () => {
        await delay("infinite");
        return HttpResponse.json(recorded);
      }),
    );
    renderAt(path);
    expect(await screen.findByText("Loading the latest snapshot…")).toBeTruthy();
    expect(title()).toBe(name);
  });

  it("shows an error under its title, and the data after a retry", async () => {
    server.use(http.get(SNAPSHOT_PATH, () => new HttpResponse(null, { status: 503 })));
    renderAt(path);
    expect((await screen.findByRole("alert")).textContent).toContain("status 503");
    expect(title()).toBe(name);
    server.resetHandlers();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await loaded();
    expect(title()).toBe(name);
    expect(screen.queryByText(STALE)).toBeNull(); // an hour old: fresh
  });

  it("marks an old snapshot", async () => {
    vi.setSystemTime(TAKEN + STALE_AFTER_MS + 1000);
    renderAt(path);
    expect(await screen.findByText(STALE)).toBeTruthy();
    expect(title()).toBe(name);
  });

  it("keeps the data and says so when a refresh fails", async () => {
    const { client } = renderAt(path);
    await screen.findByRole("heading", { level: 1 });
    await loaded();
    server.use(http.get(SNAPSHOT_PATH, () => new HttpResponse(null, { status: 503 })));
    await act(() => client.refetchQueries({ queryKey: snapshotKey }));
    expect((await screen.findByText(STALE)).textContent).toContain("The latest refresh failed.");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("a demo build", () => {
  it("shows the recorded snapshot's time without calling it out of date", async () => {
    vi.setSystemTime(TAKEN + 30 * 24 * 60 * 60 * 1000);
    renderAt("/runs", undefined, { auth: null, demo: true });
    expect(await screen.findByText(`Data as of ${formatTime(recorded.as_of)}`)).toBeTruthy();
    expect(screen.queryByText(STALE)).toBeNull();
    expect(screen.getByRole("note").textContent).toContain("recorded");
  });

  it("still says when a refresh failed", async () => {
    const { client } = renderAt("/runs", undefined, { auth: null, demo: true });
    await screen.findByRole("table");
    server.use(http.get(SNAPSHOT_PATH, () => new HttpResponse(null, { status: 503 })));
    await act(() => client.refetchQueries({ queryKey: snapshotKey }));
    expect((await screen.findByText(STALE)).textContent).toContain("The latest refresh failed.");
  });
});
