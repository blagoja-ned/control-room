import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatTime } from "../../data/format";
import { runWork } from "../../data/names";
import recorded from "../../mocks/snapshot.json";
import { renderAt } from "../../test/render";

const total = recorded.runs.length;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.parse(recorded.as_of) + 60 * 60 * 1000);
});
afterEach(() => {
  vi.useRealTimers();
});

async function openCore() {
  const { router } = renderAt("/");
  const slider = (await screen.findByRole("slider", { name: "Runs up to" })) as HTMLInputElement;
  const figure = slider.closest("figure")!;
  return { router, slider, figure, drawing: figure.querySelector<HTMLElement>(".core-drawing")! };
}

function later(drawing: HTMLElement): number {
  return drawing.querySelectorAll('.core-run[data-later="true"]').length;
}

describe("the living core", () => {
  it("draws every part, flow and run, hidden from screen readers and without a Tab stop", async () => {
    const { drawing } = await openCore();
    expect(drawing.querySelectorAll(".core-part")).toHaveLength(recorded.parts.length);
    expect(drawing.querySelectorAll(".core-flow")).toHaveLength(recorded.edges.length);
    expect(drawing.querySelectorAll(".core-run")).toHaveLength(total);
    expect(drawing.getAttribute("aria-hidden")).toBe("true");
    expect([...drawing.querySelectorAll("a")].every((a) => a.tabIndex === -1)).toBe(true);
  });

  it("lights a part and its flows when its link in the list has the focus", async () => {
    const { drawing } = await openCore();
    const link = within(screen.getByRole("region", { name: "Parts" })).getByRole("link", { name: "Owner channel" });
    act(() => link.focus());
    const flows = recorded.edges.filter((e) => e.from === "owner-channel" || e.to === "owner-channel").length;
    expect(drawing.querySelectorAll('.core-flow[data-on="true"]')).toHaveLength(flows);
    expect(drawing.querySelector(".core-readout")!.textContent).toContain("Owner channel");
    act(() => link.blur());
    expect(drawing.querySelectorAll('.core-flow[data-on="true"]')).toHaveLength(0);
    expect(drawing.querySelector(".core-readout")!.textContent).toContain("parts are working");
  });

  it("opens a run by its mark", async () => {
    const { router, drawing } = await openCore();
    fireEvent.click(drawing.querySelector(".core-run")!);
    expect(router.state.location.pathname).toBe(`/runs/${recorded.runs[0].run_id}`);
  });
});

describe("the replay", () => {
  it("goes to a moment with the slider, says it in words, and dims the runs after it", async () => {
    const { slider, drawing } = await openCore();
    expect(slider.value).toBe(String(total));
    expect(later(drawing)).toBe(0);
    // a run that worked on a step, and one that did not
    for (const at of [recorded.runs.findIndex((r) => r.step_id !== null), recorded.runs.findIndex((r) => r.step_id === null)]) {
      const run = recorded.runs[at];
      fireEvent.change(slider, { target: { value: String(at + 1) } });
      expect(later(drawing)).toBe(total - at - 1);
      expect(slider.getAttribute("aria-valuetext")).toMatch(new RegExp(`^run ${at + 1} of ${total}, ${formatTime(run.start)}$`));
      expect(drawing.querySelector(".core-readout")!.textContent).toContain(runWork(run));
    }
  });

  it("plays from the first run, pauses, and stops by itself at the newest", async () => {
    const { slider, drawing } = await openCore();
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    expect(slider.value).toBe("1");
    act(() => vi.advanceTimersByTime(1000));
    const at = Number(slider.value);
    expect(at).toBeGreaterThan(5);
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    act(() => vi.advanceTimersByTime(1000));
    expect(slider.value).toBe(String(at));
    fireEvent.click(screen.getByRole("button", { name: "Replay" })); // goes on from there
    act(() => vi.advanceTimersByTime(60_000));
    expect(slider.value).toBe(String(total));
    expect(later(drawing)).toBe(0);
    expect(screen.getByRole("button", { name: "Replay" })).toBeTruthy();
    expect(vi.getTimerCount()).toBe(0);
  });
});
