import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderAt } from "./test/render";

// A page that throws while it is drawn. The Runs page is replaced for this file only.
vi.mock("./pages/Runs", () => ({
  Runs: () => {
    throw new Error("token=abc");
  },
}));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {}); // React and the router report the error there
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("a page that fails while it is drawn", () => {
  it("is replaced by the crash page, with the navigation still there and without the error's own text", async () => {
    renderAt("/runs");
    expect((await screen.findByRole("alert")).textContent).toContain("Something went wrong");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("This page could not be shown");
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Load the page again" })).toBeTruthy();
    expect(document.body.textContent).not.toContain("token=abc");
  });
});
