// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The palette's contrast, computed from the file itself by WCAG 2's formula: 4.5 to 1 for text, 3 to 1 for the
// outline of a control.

const css = readFileSync(fileURLToPath(new URL("./tokens.css", import.meta.url)), "utf8");

function colour(name: string): number[] {
  const hex = new RegExp(`--${name}: #([0-9a-f]{6});`).exec(css)?.[1];
  if (!hex) throw new Error(`no colour --${name}`);
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
}

function luminance(name: string): number {
  const [r, g, b] = colour(name).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const POOLS = ["pool-teal", "pool-blue", "pool-green", "pool-violet", "pool-plum", "pool-copper"];
const GROUNDS = ["ground", "deep", "raised", "lifted", ...POOLS];

describe.each(GROUNDS)("on --%s", (ground) => {
  it.each(["text", "muted", "copper", "ok", "warning", "down", "unknown"])("--%s is readable", (text) => {
    expect(contrast(text, ground)).toBeGreaterThanOrEqual(4.5);
  });

  it("a control's outline can be seen", () => {
    expect(contrast("control", ground)).toBeGreaterThanOrEqual(3);
  });
});
