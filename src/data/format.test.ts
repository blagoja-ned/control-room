import { describe, expect, it } from "vitest";
import { formatDuration, formatTime } from "./format";

describe("format", () => {
  it("writes a time in UTC to the minute", () => {
    expect(formatTime("2026-12-07T07:23:40Z")).toBe("2026-12-07 07:23 UTC");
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
