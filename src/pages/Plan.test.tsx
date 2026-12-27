import { fireEvent, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SNAPSHOT_PATH } from "../data/api";
import { planNames, stepHeading, topicOf } from "../data/names";
import { buildTree, byTopic, progressOf } from "../data/plan";
import type { PlanStep } from "../data/snapshot";
import recorded from "../mocks/snapshot.json";
import { server } from "../test/server";
import { renderAt } from "../test/render";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.parse(recorded.as_of) + 60 * 60 * 1000);
});
afterEach(() => {
  vi.useRealTimers();
});

const recordedPlan = recorded.plan as PlanStep[];
const plan = recordedPlan;
const topics = byTopic(buildTree(plan));
const names = planNames(plan);
const milestones = plan.filter((s) => s.parent_id === null);
/** The steps in the page's order: topic by topic, in the plan's order within each. */
const inPageOrder = (steps: PlanStep[]) => byTopic(buildTree(plan)).flatMap((t) => steps.filter((s) => topicOf(s.step_id) === t.topic));
const linkTo = (id: string) => document.querySelector(`.plan-tree a[href="/plan/${id}"]`)!;

/** The step ids shown in the tree, in page order, and which of them match the filter. */
async function shownSteps(): Promise<{ id: string; matches: boolean }[]> {
  const tree = await screen.findByRole("list", { name: "Topics of the plan" });
  return Array.from(tree.querySelectorAll<HTMLElement>("li[data-matches]")).map((li) => ({
    id: li.querySelector("a")!.getAttribute("href")!.replace("/plan/", ""),
    matches: li.dataset.matches === "true",
  }));
}

describe("Plan", () => {
  it("shows every step of the snapshot as a tree under its topic, in the snapshot's order", async () => {
    renderAt("/plan");
    const shown = await shownSteps();
    expect(shown.map((s) => s.id)).toEqual(inPageOrder(plan).map((s) => s.step_id)); // a parent comes before its children
    expect(shown.every((s) => s.matches)).toBe(true);
    expect(screen.getByText(`Showing ${plan.length} of ${plan.length} steps.`)).toBeTruthy();
    const tree = screen.getByRole("list", { name: "Topics of the plan" });
    expect(Array.from(tree.children).map((li) => li.querySelector("h2")!.textContent)).toEqual(topics.map((t) => t.topic.name));
  });

  it("nests a step under its parent", async () => {
    renderAt("/plan");
    await shownSteps();
    const child = plan.find((s) => s.parent_id !== null)!;
    const childItem = linkTo(child.step_id).closest("li")!;
    const parentItem = childItem.parentElement!.closest("li")!;
    expect(parentItem.querySelector("a")!.getAttribute("href")).toBe(`/plan/${child.parent_id}`);
  });

  it("shows each topic's progress", async () => {
    renderAt("/plan");
    await shownSteps();
    expect(topics.length).toBeGreaterThan(5);
    for (const t of topics) {
      const { done, total } = progressOf(t.steps);
      const bar = screen.getByRole("progressbar", { name: `${t.topic.name}: progress` }) as HTMLProgressElement;
      expect([bar.value, bar.max]).toEqual([done, total]);
      expect(bar.closest("li")!.textContent).toContain(`${done} of ${total} step`);
    }
  });

  it("shows no code of a step in its words", async () => {
    renderAt("/plan");
    await shownSteps();
    const shown = Array.from(document.querySelectorAll(".plan-tree a"), (a) => a.textContent);
    expect(shown).toHaveLength(plan.length);
    expect(new Set(shown).size).toBe(plan.length); // no two alike
    for (const s of plan) expect(shown).not.toContain(s.step_id);
  });

  it("folds the steps away, and opens them when a filter asks for some", async () => {
    renderAt("/plan");
    await shownSteps();
    const folds = () => Array.from(document.querySelectorAll<HTMLDetailsElement>(".plan-tree details"));
    expect(folds().some((d) => d.open)).toBe(false);
    fireEvent.change(screen.getByRole("combobox", { name: "Show" }), { target: { value: "waiting" } });
    expect(folds().length).toBeGreaterThan(0);
    expect(folds().every((d) => d.open)).toBe(true);
  });

  it.each([
    ["open", ["open", "in work"]],
    ["waiting", ["waiting"]],
    ["done", ["done"]],
  ])("filters to %s steps from the address, keeping the way down to them", async (filter, statuses) => {
    // The recorded plan may have no open step at some moment, so two of its steps without steps below are made open here.
    const leaves = recordedPlan.filter((s) => s.parent_id !== null && !recordedPlan.some((c) => c.parent_id === s.step_id));
    const [one, two] = [leaves[0].step_id, leaves[1].step_id];
    const plan = recordedPlan.map((s): PlanStep => {
      if (s.step_id === one) return { ...s, status: "open", waiting: null };
      return s.step_id === two ? { ...s, status: "in work", waiting: null } : s;
    });
    server.use(http.get(SNAPSHOT_PATH, () => HttpResponse.json({ ...recorded, plan })));
    renderAt(`/plan?show=${filter}`);
    const shown = await shownSteps();
    const want = plan.filter((s) => statuses.includes(s.status)).map((s) => s.step_id);
    expect(want.length).toBeGreaterThan(0);
    expect(shown.filter((s) => s.matches).map((s) => s.id).sort()).toEqual([...want].sort());
    // A step shown only as the way down is a parent of a shown step, and never one that matches.
    for (const s of shown.filter((x) => !x.matches)) {
      expect(statuses).not.toContain(plan.find((p) => p.step_id === s.id)!.status);
      expect(plan.some((p) => p.parent_id === s.id && shown.some((x) => x.id === p.step_id))).toBe(true);
    }
    expect(screen.getByText(new RegExp(`^Showing ${want.length} of ${plan.length} steps`))).toBeTruthy();
    expect((screen.getByRole("combobox", { name: "Show" }) as HTMLSelectElement).value).toBe(filter);
  });

  it("writes a changed filter into the address, and clears it again", async () => {
    const { router } = renderAt("/plan");
    await shownSteps();
    fireEvent.change(screen.getByRole("combobox", { name: "Show" }), { target: { value: "waiting" } });
    expect(router.state.location.search).toBe("?show=waiting");
    const waiting = plan.filter((s) => s.status === "waiting").length;
    expect((await shownSteps()).filter((s) => s.matches)).toHaveLength(waiting);

    fireEvent.click(screen.getByRole("link", { name: "Show every step" }));
    expect(router.state.location.search).toBe("");
    expect(await shownSteps()).toHaveLength(plan.length);
  });

  it("ignores an unknown filter in the address and shows every step", async () => {
    renderAt("/plan?show=nonsense");
    expect(await shownSteps()).toHaveLength(plan.length);
    expect(screen.queryByRole("link", { name: "Show every step" })).toBeNull();
  });

  it("says so when no step matches the filter", async () => {
    server.use(
      http.get(SNAPSHOT_PATH, () =>
        HttpResponse.json({
          ...recorded,
          plan: [{ step_id: "NA1", parent_id: null, status: "done", waiting: null, title: null }],
        }),
      ),
    );
    renderAt("/plan?show=waiting");
    expect(await screen.findByText("No step matches this filter.")).toBeTruthy();
  });

  it("says so when the snapshot has no plan", async () => {
    server.use(http.get(SNAPSHOT_PATH, () => HttpResponse.json({ ...recorded, plan: [] })));
    renderAt("/plan");
    expect(await screen.findByText("No plan steps in this snapshot.")).toBeTruthy();
  });

  it("names what a waiting step waits on", async () => {
    renderAt("/plan?show=waiting");
    await shownSteps();
    const onOwner = plan.find((s) => s.waiting === "owner")!;
    expect(linkTo(onOwner.step_id).closest("li")!.textContent).toContain("Waiting for the owner");
  });
});

describe("Step detail", () => {
  const withChildren = plan.find((s) => plan.filter((c) => c.parent_id === s.step_id).length > 1 && s.parent_id !== null)!;

  it("shows a step's status, the steps above and below it, and its progress", async () => {
    renderAt(`/plan/${withChildren.step_id}`);
    expect(await screen.findByText("Smaller steps in it")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(stepHeading(withChildren.step_id));
    const above = within(screen.getByRole("navigation", { name: "Steps above this one" }));
    expect(above.getByRole("link", { name: names.get(withChildren.parent_id!) }).getAttribute("href")).toBe(
      `/plan/${withChildren.parent_id}`,
    );
    for (const c of plan.filter((x) => x.parent_id === withChildren.step_id)) {
      expect(screen.getByRole("link", { name: names.get(c.step_id) }).getAttribute("href")).toBe(`/plan/${c.step_id}`);
    }
    expect(screen.getByRole("progressbar", { name: `${names.get(withChildren.step_id)}: progress` })).toBeTruthy();
  });

  it("lists the runs that worked on the step, newest first", async () => {
    const runIds = (id: string) => recorded.runs.filter((r) => r.step_id === id);
    const stepWithRuns = plan.find((s) => runIds(s.step_id).length > 1)!;
    expect(stepWithRuns).toBeTruthy(); // the recorded snapshot has a step with more than one run
    renderAt(`/plan/${stepWithRuns.step_id}`);
    await screen.findByText("Runs on this step");
    const want = runIds(stepWithRuns.step_id)
      .sort((a, b) => b.start.localeCompare(a.start))
      .map((r) => `/runs/${r.run_id}`);
    const links = screen.getAllByRole("link").filter((a) => a.getAttribute("href")!.startsWith("/runs/"));
    expect(links.map((a) => a.getAttribute("href"))).toEqual(want);
  });

  it("says so for a step that belongs to no larger one", async () => {
    renderAt(`/plan/${milestones[0].step_id}`);
    expect(await screen.findByText("no larger step: it stands directly under its topic")).toBeTruthy();
  });

  it("says so for a step id that is not in the plan, with a way back to the plan", async () => {
    renderAt("/plan/NZ9");
    expect(await screen.findByText(/No step with this id is in the plan/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "See the whole plan" }).getAttribute("href")).toBe("/plan");
  });

  it("does not repeat text from the address that is not a step id", async () => {
    renderAt("/plan/%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E");
    expect(await screen.findByText(/No step with this id is in the plan/)).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Step");
    expect(document.body.textContent).not.toContain("alert(1)");
  });
});
