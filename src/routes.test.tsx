import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sectionOf } from "./data/sections";
import { fakeAuth } from "./test/fakeAuth";
import { renderAt } from "./test/render";

describe("routes", () => {
  it.each([
    ["/", "Overview"],
    ["/runs", "Runs"],
    ["/runs/20261207T064023Z", "Run of 7 Dec 2026, 06:40 UTC"],
    ["/plan", "Plan"],
    ["/plan/NC1d", "The first skeleton of this website"],
    ["/plan/NC1zz", "A step of: This website"],
    ["/projects", "Projects"],
    ["/map", "Map"],
    ["/parts/broker-link", "Broker link"],
    ["/parts/BAD_id", "Part"],
    ["/login", "Sign in"],
    ["/register", "500 Internal Server Error"],
    ["/no/such/page", "Page not found"],
  ])("%s shows the page %s", async (path, title) => {
    // the sign-in pages as a visitor sees them; the system's pages signed in
    const open = path === "/login" || path === "/register";
    renderAt(path, undefined, { auth: fakeAuth({ signedIn: !open }) });
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe(title);
  });

  it("marks the current section in the navigation", async () => {
    renderAt("/runs/abc");
    await screen.findByRole("heading", { level: 1 });
    const nav = screen.getByRole("navigation", { name: "Main" });
    const current = nav.querySelector('[aria-current="page"]');
    expect(current?.textContent).toBe("Runs");
  });

  it("counts a detail page as its list, and a part's page as the map", () => {
    expect(["/", "/runs/x", "/plan/NC1", "/map", "/parts/runner"].map(sectionOf)).toEqual([
      "/",
      "/runs",
      "/plan",
      "/map",
      "/map",
    ]);
    expect([sectionOf("/login"), sectionOf("/no/such/page")]).toEqual([null, null]);
  });

  it("names the page in the browser's tab, and again after a navigation", async () => {
    renderAt("/runs");
    await screen.findByRole("heading", { level: 1 });
    expect(document.title).toBe("Runs · Control Room");
    fireEvent.click(screen.getByRole("link", { name: "Plan" }));
    expect(document.title).toBe("Plan · Control Room");
  });

  it("moves focus to the page's content after a navigation, not on the first load", async () => {
    const { router } = renderAt("/runs");
    await screen.findByRole("heading", { level: 1 });
    const main = screen.getByRole("main");
    expect(document.activeElement).not.toBe(main);
    fireEvent.click(screen.getByRole("link", { name: "Plan" }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Plan");
    expect(document.activeElement).toBe(main);
    screen.getByRole("link", { name: "Runs" }).focus();
    await act(() => router.navigate("/runs"));
    expect(document.activeElement).toBe(main);
  });

  it("offers a skip link to the content first", async () => {
    renderAt("/plan");
    await screen.findByRole("heading", { level: 1 });
    const first = screen.getAllByRole("link")[0];
    expect(first.textContent).toBe("Skip to content");
    expect(first.getAttribute("href")).toBe("#main");
    expect(screen.getByRole("main").id).toBe("main");
  });
});
