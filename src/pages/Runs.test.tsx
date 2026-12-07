import { act, fireEvent, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SNAPSHOT_PATH } from "../data/api";
import { formatDuration } from "../data/format";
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

async function shownRunIds(): Promise<string[]> {
  const table = await screen.findByRole("table");
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("link")[0].textContent ?? "");
}

const planIds = new Set(recorded.plan.map((s) => s.step_id));

describe("Runs", () => {
  it("lists every run of the snapshot, newest first, by default", async () => {
    renderAt("/runs");
    const newest = [...recorded.runs].sort((a, b) => b.start.localeCompare(a.start)).map((r) => r.run_id);
    expect(await shownRunIds()).toEqual(newest);
    expect(screen.getByText(`Showing ${recorded.runs.length} of ${recorded.runs.length} runs.`)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Clear filters and sort" })).toBeNull();
  });

  it("reads the filter and the sort from the address", async () => {
    renderAt("/runs?kind=check&sort=duration&dir=asc");
    const checks = recorded.runs.filter((r) => r.kind === "check");
    const ids = await shownRunIds();
    expect(ids).toHaveLength(checks.length);
    const lengths = ids.map((id) => checks.find((r) => r.run_id === id)!.duration_s!);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
    expect((screen.getByRole("combobox", { name: "Kind" }) as HTMLSelectElement).value).toBe("check");
    expect((screen.getByRole("combobox", { name: "Sort by" }) as HTMLSelectElement).value).toBe("duration");
  });

  it("writes a changed filter into the address, and clears it again", async () => {
    const { router } = renderAt("/runs");
    await screen.findByRole("table");
    fireEvent.change(screen.getByRole("combobox", { name: "Result" }), { target: { value: "no step" } });
    expect(router.state.location.search).toBe("?result=no+step");
    const noStep = recorded.runs.filter((r) => r.result === "no step").length;
    expect(await shownRunIds()).toHaveLength(noStep);
    expect(screen.getByText(`Showing ${noStep} of ${recorded.runs.length} runs.`)).toBeTruthy();

    fireEvent.click(screen.getByRole("link", { name: "Clear filters and sort" }));
    expect(router.state.location.search).toBe("");
    expect(await shownRunIds()).toHaveLength(recorded.runs.length);
  });

  it("goes back to the earlier filter with the browser's back button", async () => {
    const { router } = renderAt("/runs?kind=review");
    await screen.findByRole("table");
    fireEvent.change(screen.getByRole("combobox", { name: "Kind" }), { target: { value: "work" } });
    expect(router.state.location.search).toBe("?kind=work");
    await act(() => router.navigate(-1));
    expect(router.state.location.search).toBe("?kind=review");
    expect(await shownRunIds()).toHaveLength(recorded.runs.filter((r) => r.kind === "review").length);
  });

  it("ignores an unknown value in the address and shows the default list", async () => {
    renderAt("/runs?kind=nonsense&sort=name");
    expect(await shownRunIds()).toHaveLength(recorded.runs.length);
  });

  it("says so when no run matches the filters", async () => {
    renderAt("/runs?kind=answer");
    const answers = recorded.runs.filter((r) => r.kind === "answer").length;
    expect(answers).toBe(0); // the recorded snapshot has no answer runs; the test relies on it
    expect(await screen.findByText("No run matches these filters.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("says so when the snapshot has no runs", async () => {
    server.use(http.get(SNAPSHOT_PATH, () => HttpResponse.json({ ...recorded, runs: [] })));
    renderAt("/runs");
    expect(await screen.findByText("No runs in this snapshot.")).toBeTruthy();
  });

  it("links a run's step only while it is still in the plan", async () => {
    renderAt("/runs");
    const table = await screen.findByRole("table");
    const inPlan = recorded.runs.find((r) => r.step_id !== null && planIds.has(r.step_id));
    const gone = recorded.runs.find((r) => r.step_id !== null && !planIds.has(r.step_id));
    expect(inPlan && gone).toBeTruthy(); // the recorded snapshot has both kinds
    const rowOf = (id: string) => within(table).getByRole("link", { name: id }).closest("tr")!;
    expect(within(rowOf(inPlan!.run_id)).getByRole("link", { name: inPlan!.step_id! }).getAttribute("href")).toBe(
      `/plan/${inPlan!.step_id}`,
    );
    expect(within(rowOf(gone!.run_id)).queryByRole("link", { name: gone!.step_id! })).toBeNull();
    expect(rowOf(gone!.run_id).textContent).toContain(gone!.step_id!);
  });
});

describe("Run detail", () => {
  it("shows one run's fields", async () => {
    const r = recorded.runs.find((x) => x.step_id !== null && planIds.has(x.step_id))!;
    renderAt(`/runs/${r.run_id}`);
    await screen.findByText(r.result);
    const list = document.querySelector("dl.details")!;
    expect(list.textContent).toContain(r.kind);
    expect(list.textContent).toContain(r.result);
    expect(list.textContent).toContain(formatDuration(r.duration_s));
    expect(screen.getByRole("link", { name: r.step_id! }).getAttribute("href")).toBe(`/plan/${r.step_id}`);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(`Run ${r.run_id}`);
  });

  it("says a run's step has left the plan, without a link", async () => {
    const r = recorded.runs.find((x) => x.step_id !== null && !planIds.has(x.step_id))!;
    renderAt(`/runs/${r.run_id}`);
    expect(await screen.findByText("(no longer in the plan)")).toBeTruthy();
    expect(screen.queryByRole("link", { name: r.step_id! })).toBeNull();
  });

  it("says so for a run id that is not in the snapshot, with a way back to the list", async () => {
    renderAt("/runs/20000101T000000Z");
    expect(await screen.findByText(/No run with this id is in the snapshot/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "See all runs" }).getAttribute("href")).toBe("/runs");
  });

  it("does not repeat text from the address that is not a run id", async () => {
    renderAt("/runs/%3Cscript%3Ealert(1)%3C%2Fscript%3E");
    expect(await screen.findByText(/No run with this id is in the snapshot/)).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Run");
    expect(document.body.textContent).not.toContain("alert(1)");
  });
});
