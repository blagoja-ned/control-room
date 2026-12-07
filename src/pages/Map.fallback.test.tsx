import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import recorded from "../mocks/snapshot.json";
import { renderAt } from "../test/render";

// Plan NC1p2: when ELK fails, the map still draws every part, on part 1's grid, and says so.
// ELK is replaced for this file only (vitest keeps each test file's modules apart).

vi.mock("elkjs/lib/elk.bundled.js", () => ({
  default: class {
    layout() {
      return Promise.reject(new Error("no layout today"));
    }
  },
}));

describe("Map page without a layout", () => {
  it("draws every part on the grid and says the layout could not be made", async () => {
    renderAt("/map");
    const canvas = await screen.findByTestId("map-canvas", {}, { timeout: 10000 });
    expect(screen.getByText(/The automatic layout could not be made/)).toBeTruthy();
    for (const p of recorded.parts) expect(within(canvas).getByText(p.name)).toBeTruthy();
  });
});
