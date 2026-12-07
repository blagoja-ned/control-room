import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderAt } from "./test/render";

describe("routes", () => {
  it.each([
    ["/", "Overview"],
    ["/runs", "Runs"],
    ["/runs/20261207T064023Z", "Run 20261207T064023Z"],
    ["/plan", "Plan"],
    ["/plan/NC1d", "Step NC1d"],
    ["/parts/broker-link", "Part broker-link"],
    ["/login", "Sign in"],
    ["/register", "Register"],
    ["/no/such/page", "Page not found"],
  ])("%s shows the page %s", (path, title) => {
    renderAt(path);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(title);
  });

  it("marks the current section in the navigation", () => {
    renderAt("/runs/abc");
    const nav = screen.getByRole("navigation", { name: "Main" });
    const current = nav.querySelector('[aria-current="page"]');
    expect(current?.textContent).toBe("Runs");
  });

  it("moves focus to the page's content after a navigation, not on the first load", async () => {
    const { router } = renderAt("/runs");
    const main = screen.getByRole("main");
    expect(document.activeElement).not.toBe(main);
    fireEvent.click(screen.getByRole("link", { name: "Plan" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Plan");
    expect(document.activeElement).toBe(main);
    screen.getByRole("link", { name: "Runs" }).focus();
    await act(() => router.navigate("/runs"));
    expect(document.activeElement).toBe(main);
  });

  it("offers a skip link to the content first", () => {
    renderAt("/plan");
    const first = screen.getAllByRole("link")[0];
    expect(first.textContent).toBe("Skip to content");
    expect(first.getAttribute("href")).toBe("#main");
    expect(screen.getByRole("main").id).toBe("main");
  });
});
