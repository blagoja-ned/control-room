import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRouter, RouterProvider } from "react-router";
import { routes } from "./routes";

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}

afterEach(cleanup);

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
});
