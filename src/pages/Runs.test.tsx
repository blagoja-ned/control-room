import { act, fireEvent, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SNAPSHOT_PATH } from "../data/api";
import { formatDuration, formatTime } from "../data/format";
import { runWork } from "../data/names";
import { ROWS } from "../data/runs";
import { KIND_LABELS, RESULT_LABELS } from "../data/words";
import type { Run } from "../data/snapshot";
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
    .map((row) => within(row).getAllByRole("link")[0].getAttribute("href")!.replace("/runs/", ""));
}

const planIds = new Set(recorded.plan.map((s) => s.step_id));

describe("Runs", () => {
  it("lists the newest runs first by default, a page of them at a time, and all of them in the end", async () => {
    renderAt("/runs");
    const newest = [...recorded.runs].sort((a, b) => b.start.localeCompare(a.start)).map((r) => r.run_id);
    const total = newest.length;
    expect(await shownRunIds()).toEqual(newest.slice(0, ROWS));
    expect(screen.getByText(`Showing ${ROWS} of ${total} runs.`)).toBeTruthy();
    for (let rows = 2 * ROWS; rows < total + ROWS; rows += ROWS) {
      fireEvent.click(screen.getByRole("button", { name: /^Show \d+ more$/ }));
      expect(await shownRunIds()).toEqual(newest.slice(0, rows));
    }
    expect(screen.getByRole("button", { name: "All of them are shown" }).getAttribute("aria-disabled")).toBe("true");
    expect(screen.queryByRole("link", { name: "Clear filters and sort" })).toBeNull();
  });

  it("reads the filter and the sort from the address", async () => {
    renderAt("/runs?kind=check&sort=duration&dir=asc&rows=200");
    const checks = recorded.runs.filter((r) => r.kind === "check");
    const ids = await shownRunIds();
    expect(ids).toHaveLength(checks.length);
    const lengths = ids.map((id) => checks.find((r) => r.run_id === id)!.duration_s!);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
    expect((screen.getByRole("combobox", { name: "Kind of run" }) as HTMLSelectElement).value).toBe("check");
    expect((screen.getByRole("combobox", { name: "Sort by" }) as HTMLSelectElement).value).toBe("duration");
  });

  it("writes a changed filter into the address, and clears it again", async () => {
    const { router } = renderAt("/runs");
    await screen.findByRole("table");
    fireEvent.change(screen.getByRole("combobox", { name: "How it ended" }), { target: { value: "no step" } });
    expect(router.state.location.search).toBe("?result=no+step");
    const noStep = recorded.runs.filter((r) => r.result === "no step").length;
    const shown = Math.min(noStep, ROWS); // a page of them at a time
    expect(shown).toBeGreaterThan(0);
    expect(await shownRunIds()).toHaveLength(shown);
    expect(screen.getByText(`Showing ${shown} of ${noStep} matching runs, out of ${recorded.runs.length}.`)).toBeTruthy();

    fireEvent.click(screen.getByRole("link", { name: "Clear filters and sort" }));
    expect(router.state.location.search).toBe("");
    expect(await shownRunIds()).toHaveLength(ROWS);
  });

  it("goes back to the earlier filter with the browser's back button", async () => {
    const { router } = renderAt("/runs?kind=review");
    await screen.findByRole("table");
    fireEvent.change(screen.getByRole("combobox", { name: "Kind of run" }), { target: { value: "work" } });
    expect(router.state.location.search).toBe("?kind=work");
    await act(() => router.navigate(-1));
    expect(router.state.location.search).toBe("?kind=review");
    expect(await shownRunIds()).toHaveLength(recorded.runs.filter((r) => r.kind === "review").length);
  });

  it("ignores an unknown value in the address and shows the default list", async () => {
    renderAt("/runs?kind=nonsense&sort=name");
    expect(await shownRunIds()).toHaveLength(ROWS);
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

  it("goes back to the first page when a filter changes", async () => {
    const { router } = renderAt("/runs?rows=150");
    expect(await shownRunIds()).toHaveLength(150);
    fireEvent.change(screen.getByRole("combobox", { name: "Kind of run" }), { target: { value: "work" } });
    expect(router.state.location.search).toBe("?kind=work");
    expect(await shownRunIds()).toHaveLength(ROWS);
  });

  it("calls a run that has not ended running, whatever its result says", async () => {
    const [first] = recorded.runs;
    server.use(
      http.get(SNAPSHOT_PATH, () => HttpResponse.json({ ...recorded, runs: [{ ...first, end: null, duration_s: null }] })),
    );
    renderAt("/runs");
    const row = within(await screen.findByRole("table")).getAllByRole("row")[1];
    expect(row.querySelector(".result")!.textContent).toBe("Still running");
  });

  it("links a run's step only while it is still in the plan", async () => {
    renderAt("/runs?rows=200");
    const table = await screen.findByRole("table");
    const inPlan = recorded.runs.find((r) => r.step_id !== null && planIds.has(r.step_id));
    const gone = recorded.runs.find((r) => r.step_id !== null && !planIds.has(r.step_id));
    expect(inPlan && gone).toBeTruthy(); // the recorded snapshot has both kinds
    const rowOf = (id: string) => table.querySelector(`a[href="/runs/${id}"]`)!.closest("tr")!;
    expect(within(rowOf(inPlan!.run_id)).getByRole("link", { name: runWork(inPlan!) }).getAttribute("href")).toBe(
      `/plan/${inPlan!.step_id}`,
    );
    expect(within(rowOf(gone!.run_id)).queryByRole("link", { name: runWork(gone!) })).toBeNull();
    expect(rowOf(gone!.run_id).textContent).toContain(runWork(gone!));
  });
});

describe("The tick box for runs with no step recorded", () => {
  const withStep = recorded.runs.filter((r) => r.step_id !== null);
  const without = recorded.runs.length - withStep.length;
  const box = () => screen.findByRole<HTMLInputElement>("checkbox", { name: "Show runs with no step recorded" });
  const bars = () => document.querySelectorAll(".skyline-bars a").length;

  it("is ticked at first, and all runs are there", async () => {
    renderAt("/runs");
    expect((await box()).checked).toBe(true);
    expect(bars()).toBe(recorded.runs.length);
    expect(screen.getByText(`Showing ${ROWS} of ${recorded.runs.length} runs.`)).toBeTruthy();
  });

  it("takes those runs out of the list, the count and the picture, and brings them back", async () => {
    expect(without).toBeGreaterThan(0); // the recorded snapshot has both kinds
    const { router } = renderAt("/runs?rows=200");
    fireEvent.click(await box());
    expect(router.state.location.search).toBe("?nostep=hide");
    expect((await box()).checked).toBe(false);
    expect(
      screen.getByText(`Showing ${ROWS} of ${withStep.length} runs. Hidden: ${without} with no step recorded.`),
    ).toBeTruthy();
    expect(bars()).toBe(withStep.length);
    expect(document.querySelector('.skyline-bars [data-lit="false"]')).toBeNull();
    expect(screen.queryByText(/means that the record does not say/)).toBeNull();
    await act(() => router.navigate("/runs?nostep=hide&rows=200"));
    expect(new Set(await shownRunIds())).toEqual(new Set(withStep.map((r) => r.run_id)));

    fireEvent.click(await box());
    expect(router.state.location.search).toBe("");
    expect(bars()).toBe(recorded.runs.length);
  });

  it("is reached with Tab and keeps the focus when it changes", async () => {
    renderAt("/runs");
    const tick = await box();
    expect(tick.type).toBe("checkbox"); // a native one: the browser itself gives it the space bar
    expect(tick.tabIndex).toBe(0);
    tick.focus();
    fireEvent.click(tick); // what the browser sends for the space bar
    expect((await box()).checked).toBe(false);
    expect(document.activeElement).toBe(await box());
  });

  it("works together with the other filters, and is cleared with them", async () => {
    const { router } = renderAt("/runs?nostep=hide");
    await box();
    fireEvent.change(screen.getByRole("combobox", { name: "Kind of run" }), { target: { value: "check" } });
    expect(router.state.location.search).toBe("?kind=check&nostep=hide");
    const checks = withStep.filter((r) => r.kind === "check").length;
    expect(checks).toBeGreaterThan(0);
    expect(await shownRunIds()).toHaveLength(Math.min(checks, ROWS));
    expect(document.querySelectorAll('.skyline-bars [data-lit="true"]')).toHaveLength(checks);
    fireEvent.click(screen.getByRole("link", { name: "Clear filters and sort" }));
    expect((await box()).checked).toBe(true);
  });

  it("says so when only hidden runs would match, and when nothing matches at all", async () => {
    const { router } = renderAt("/runs?result=no+step&nostep=hide");
    expect(await screen.findByText(/no step recorded, and those are hidden/)).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    await act(() => router.navigate("/runs?kind=answer&nostep=hide"));
    expect(await screen.findByText("No run matches these filters.")).toBeTruthy();
  });

  it("stays on the page when every run is hidden", async () => {
    const runs = recorded.runs.filter((r) => r.step_id === null);
    server.use(http.get(SNAPSHOT_PATH, () => HttpResponse.json({ ...recorded, runs })));
    renderAt("/runs?nostep=hide");
    expect(await screen.findByText(/no step recorded, and those are hidden/)).toBeTruthy();
    expect(document.querySelector(".skyline")).toBeNull();
    fireEvent.click(await box());
    expect((await shownRunIds()).length).toBeGreaterThan(0);
  });
});

describe("Run detail", () => {
  it("shows one run's fields", async () => {
    const r = recorded.runs.find((x) => x.step_id !== null && planIds.has(x.step_id)) as Run;
    renderAt(`/runs/${r.run_id}`);
    await screen.findByText("Worked on");
    const list = document.querySelector("dl.details")!;
    expect(list.textContent).toContain(KIND_LABELS[r.kind]);
    expect(list.textContent).toContain(RESULT_LABELS[r.result]);
    expect(list.textContent).toContain(formatDuration(r.duration_s));
    expect(screen.getByRole("link", { name: runWork(r) }).getAttribute("href")).toBe(`/plan/${r.step_id}`);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(`Run of ${formatTime(r.start)}`);
  });

  it("says a run's step has left the plan, without a link", async () => {
    const r = recorded.runs.find((x) => x.step_id !== null && !planIds.has(x.step_id))!;
    renderAt(`/runs/${r.run_id}`);
    expect(await screen.findByText("(finished since, and no longer in the plan)")).toBeTruthy();
    expect(screen.queryByRole("link", { name: runWork(r) })).toBeNull();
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
