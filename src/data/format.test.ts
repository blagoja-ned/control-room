import { describe, expect, it } from "vitest";
import { formatDuration, formatMoment, formatTime, startOfRunId } from "./format";

describe("format", () => {
  it("writes a time in UTC to the minute", () => {
    expect(formatTime("2026-12-07T07:23:40Z")).toBe("7 Dec 2026, 07:23 UTC");
    expect(formatMoment("2026-12-07T07:23:40Z")).toBe("7 Dec, 07:23");
  });

  it("reads a run's start from its id, and nothing from what is no moment", () => {
    expect(startOfRunId("20261207T072340Z")).toBe("2026-12-07T07:23:40Z");
    expect(startOfRunId("20261399T072340Z")).toBeNull();
    expect(startOfRunId("abc")).toBeNull();
  });

  it.each([
    [null, "running"],
    [0, "0 s"],
    [59, "59 s"],
    [60, "1 min"],
    [3599, "59 min"],
    [3600, "1 h"],
    [3725, "1 h 2 min"],
  ])("writes %s seconds as %s", (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });
});
