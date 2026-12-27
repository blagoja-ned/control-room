import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { formatTime } from "../data/format";
import { stepHeading } from "../data/names";
import recorded from "../mocks/snapshot.json";
import { renderAt } from "../test/render";

const heading = (name: string | RegExp) => screen.findByRole("heading", { level: 1, name });
const back = () => fireEvent.click(screen.getByRole("button", { name: "Back" }));
const address = () => window.location.pathname + window.location.search;

const ids = new Set(recorded.plan.map((s) => s.step_id));
const run = recorded.runs.find((r) => r.step_id !== null && ids.has(r.step_id));
if (!run) throw new Error("the recorded snapshot has no run on a step of the plan");
const step = run.step_id as string;

describe("the Back button", () => {
  it("goes back one step at a time, and finds a filtered list as it was", async () => {
    const list = `/runs?kind=${encodeURIComponent(run.kind)}`;
    const { router } = renderAt(list, undefined, { browser: true });
    await heading("Runs");
    await router.navigate(`/runs/${run.run_id}`);
    await heading(`Run of ${formatTime(run.start)}`);
    fireEvent.click(await screen.findByRole("link", { name: stepHeading(step) }));
    await heading(stepHeading(step));
    back();
    await heading(`Run of ${formatTime(run.start)}`);
    back();
    await heading("Runs");
    expect(address()).toBe(list);
    router.dispose();
  });

  it("still goes back after the page is loaded again", async () => {
    const before = renderAt("/projects", undefined, { browser: true });
    await heading("Projects");
    await before.router.navigate(`/plan/${step}`);
    await heading(stepHeading(step));
    before.router.dispose();
    cleanup();
    const again = renderAt(`/plan/${step}`, undefined, { browser: "reload" });
    await heading(stepHeading(step));
    back();
    await heading("Projects");
    again.router.dispose();
  });

  it.each([
    [`/runs/${run.run_id}`, "Runs"],
    [`/plan/${step}`, "Plan"],
    [`/parts/${recorded.parts[0].id}`, "Map"],
  ])("on %s opened directly goes to %s, not out of the site", async (path, title) => {
    const { router } = renderAt(path, undefined, { browser: true });
    await screen.findByRole("button", { name: "Back" });
    back();
    await heading(title);
    router.dispose();
  });

  it("is not on the main pages", async () => {
    const { router } = renderAt("/runs");
    for (const [path, title] of [["/runs", "Runs"], ["/", "Overview"], ["/plan", "Plan"], ["/map", "Map"], ["/projects", "Projects"]]) {
      await router.navigate(path);
      await heading(title);
      await waitFor(() => expect(screen.queryByRole("button", { name: "Back" })).toBeNull());
    }
  });
});
