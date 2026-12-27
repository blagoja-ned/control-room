import { act, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import recorded from "../mocks/snapshot.json";
import { renderAt } from "../test/render";

// The Runs page's skyline and the Plan page's mosaic, drawn from the recorded snapshot.

it("shows the skyline of all runs, dims what a filter leaves out, and marks a run on its own page", async () => {
  const { router } = renderAt("/runs?result=stopped");
  const bars = () => [...document.querySelectorAll<HTMLElement>(".skyline-bars a")];
  await waitFor(() => expect(bars()).toHaveLength(recorded.runs.length));
  const stopped = recorded.runs.filter((r) => r.result === "stopped").length;
  expect(bars().filter((b) => b.dataset.lit === "true")).toHaveLength(stopped);
  const one = recorded.runs[3].run_id;
  await act(() => router.navigate(`/runs/${one}`));
  expect(bars().filter((b) => b.dataset.current === "true").map((b) => b.getAttribute("href"))).toEqual([`/runs/${one}`]);
});

it("shows the plan as one tile for each step, and dims what a filter leaves out", async () => {
  renderAt("/plan?show=waiting");
  const tiles = () => [...document.querySelectorAll<HTMLElement>(".mosaic-tiles span")];
  await waitFor(() => expect(tiles()).toHaveLength(recorded.plan.length));
  const waiting = recorded.plan.filter((s) => s.status === "waiting").length;
  expect(tiles().filter((t) => t.dataset.lit === "true")).toHaveLength(waiting);
});
