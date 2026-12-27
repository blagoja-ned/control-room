// @vitest-environment node
import { expect, it } from "vitest";
import { dayMarks, skylineOf } from "./skyline";
import type { Run } from "./snapshot";

function run(start: string, duration_s: number | null): Run {
  return { run_id: start, step_id: "NC1", kind: "work", start, end: start, duration_s, result: "done" };
}

it("stands the runs in the order of time, with the root of their length as height", () => {
  const bars = skylineOf([run("2026-12-07T08:00:00Z", 100), run("2026-12-06T08:00:00Z", 400), run("2026-12-07T09:00:00Z", null)]);
  expect(bars.map((b) => [b.run.start.slice(5, 13), b.height])).toEqual([
    ["12-06T08", 1],
    ["12-07T08", 0.5],
    ["12-07T09", 0.05],
  ]);
});

it("names each day at its first run, but not one too narrow for its name", () => {
  const day = (d: number, n: number) => Array.from({ length: n }, (_, i) => run(`2026-12-0${d}T08:00:${10 + i}Z`, 60));
  const bars = skylineOf([...day(1, 10), ...day(2, 1), ...day(3, 9)]);
  expect(dayMarks(bars)).toEqual([
    { day: "2026-12-01", text: "1 Dec", at: 0, room: 10 / 20 },
    { day: "2026-12-03", text: "3 Dec", at: 11 / 20, room: 1 - 11 / 20 },
  ]);
  expect(dayMarks([])).toEqual([]);
});
