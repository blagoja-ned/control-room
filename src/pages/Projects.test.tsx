import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { SNAPSHOT_PATH } from "../data/api";
import { runWork } from "../data/names";
import type { Stage } from "../data/snapshot";
import { STAGE_LABELS } from "../data/words";
import recorded from "../mocks/snapshot.json";
import { renderAt } from "../test/render";
import { server } from "../test/server";

function withProjects(projects: object[]) {
  server.use(http.get(SNAPSHOT_PATH, () => HttpResponse.json({ ...recorded, projects })));
}

describe("Projects", () => {
  it("shows each recorded project with its stage", async () => {
    renderAt("/projects");
    const list = await screen.findByRole("list", { name: "Projects" });
    const [project] = recorded.projects;
    expect(within(list).getAllByRole("heading", { level: 2 })).toHaveLength(recorded.projects.length);
    const stages = within(list).getByRole("list", { name: "Stages of Control Room" });
    const current = within(stages)
      .getAllByRole("listitem")
      .filter((li) => li.getAttribute("aria-current") === "step");
    expect(current.map((li) => li.textContent)).toEqual([STAGE_LABELS[project.stage as Stage]]);
  });

  it("marks the stages behind and ahead, and links the latest step only while it is in the plan", async () => {
    const inPlan = recorded.plan[0].step_id;
    withProjects([
      { id: "one", stage: "checkpoint", latest_step: inPlan },
      { id: "two", stage: "planning", latest_step: "NZ9" },
      { id: "three", stage: "done", latest_step: null },
    ]);
    renderAt("/projects");
    const stages = await screen.findByRole("list", { name: "Stages of One" });
    expect(within(stages).getAllByRole("listitem").map((li) => li.dataset.at)).toEqual([
      "past",
      "past",
      "current",
      "ahead",
      "ahead",
    ]);
    expect(screen.getByRole("link", { name: runWork({ step_id: inPlan }) }).getAttribute("href")).toBe(`/plan/${inPlan}`);
    expect(screen.queryByRole("link", { name: "Other work" })).toBeNull();
    expect(screen.getByText(/Other work/)).toBeTruthy();
    expect(screen.getByText(/none yet/)).toBeTruthy();
  });

  it("says so when the snapshot has no projects", async () => {
    withProjects([]);
    renderAt("/projects");
    expect(await screen.findByText("No projects in this snapshot.")).toBeTruthy();
  });

  it("is in the navigation", async () => {
    renderAt("/projects");
    await screen.findByRole("heading", { level: 1, name: "Projects" });
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Projects" }).getAttribute("aria-current")).toBe("page");
  });
});
