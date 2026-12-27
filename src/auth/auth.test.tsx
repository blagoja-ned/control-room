import { act, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderAt } from "../test/render";
import { fakeAuth } from "../test/fakeAuth";
import { snapshotKey } from "../data/useSnapshot";

async function title(): Promise<string | null> {
  return (await screen.findByRole("heading", { level: 1 })).textContent;
}

/** Waits until the page's title is `name` (a title already on the page does not end the wait). */
async function titleBecomes(name: string): Promise<void> {
  await screen.findByRole("heading", { level: 1, name });
}

function fillSignIn(email: string, password: string) {
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("protected routes", () => {
  it.each(["/", "/runs", "/runs/x", "/plan", "/plan/NC1k", "/parts/broker-link"])(
    "%s sends a signed-out visitor to the sign-in page, with the way back",
    async (path) => {
      const { router } = renderAt(path, undefined, { auth: fakeAuth({ signedIn: false }) });
      await titleBecomes("Sign in");
      expect(router.state.location.pathname).toBe("/login");
      const next = new URLSearchParams(router.state.location.search).get("next");
      expect(next).toBe(path === "/" ? null : path);
    },
  );

  it("shows nothing of the system while the session is being read", () => {
    const auth = fakeAuth();
    auth.getSession = () => new Promise(() => {});
    renderAt("/runs", undefined, { auth });
    expect(screen.getByRole("status").textContent).toBe("Loading your session…");
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  it("keeps the pages closed when this build has no sign-in and is not a demo", async () => {
    renderAt("/runs", undefined, { auth: null, demo: false });
    expect((await screen.findByRole("alert")).textContent).toContain("Sign-in is not set up");
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  it("opens the pages with a notice in a demo build without sign-in", async () => {
    renderAt("/runs", undefined, { auth: null, demo: true });
    await titleBecomes("Runs");
    expect(screen.getByRole("note").textContent).toContain("Demo");
  });

  it("goes to the sign-in page when the session ends (expiry, another tab)", async () => {
    const auth = fakeAuth();
    const { router } = renderAt("/plan", undefined, { auth });
    await titleBecomes("Plan");
    act(() => auth.setSession(null));
    await titleBecomes("Sign in");
    expect(router.state.location.search).toBe("?next=%2Fplan");
  });
});

describe("sign-in", () => {
  it("signs in and returns to the page asked for, with its search", async () => {
    const auth = fakeAuth({ signedIn: false });
    const { router } = renderAt("/runs?kind=check", undefined, { auth });
    await titleBecomes("Sign in");
    fillSignIn("guest@example.test", "correct horse battery");
    await titleBecomes("Runs");
    expect(router.state.location.pathname + router.state.location.search).toBe("/runs?kind=check");
    expect(auth.signIn).toHaveBeenCalledWith("guest@example.test", "correct horse battery");
  });

  it("never follows a next that leaves the site", async () => {
    const auth = fakeAuth({ signedIn: false });
    const { router } = renderAt("/login?next=%2F%2Fevil.example%2Fsteal", undefined, { auth });
    await titleBecomes("Sign in");
    fillSignIn("guest@example.test", "correct horse battery");
    await titleBecomes("Overview");
    expect(router.state.location.pathname).toBe("/");
  });

  it("says when the e-mail or password is wrong, and clears the password", async () => {
    renderAt("/login", undefined, { auth: fakeAuth({ signedIn: false }) });
    await title();
    fillSignIn("guest@example.test", "wrong");
    expect((await screen.findByRole("alert")).textContent).toBe("The e-mail or the password is not right.");
    expect((screen.getByLabelText("Password") as HTMLInputElement).value).toBe("");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Sign in");
  });

  it("says when the service cannot be reached", async () => {
    renderAt("/login", undefined, { auth: fakeAuth({ signedIn: false, signInAnswer: "unavailable" }) });
    await title();
    fillSignIn("guest@example.test", "correct horse battery");
    expect((await screen.findByRole("alert")).textContent).toContain("could not be reached");
  });

  it("sends a signed-in visitor of the sign-in page on to next", async () => {
    const { router } = renderAt("/login?next=%2Fplan", undefined, { auth: fakeAuth() });
    await titleBecomes("Plan");
    expect(router.state.location.pathname).toBe("/plan");
  });

  it("keeps nothing of the system in the page after the session ends", async () => {
    const auth = fakeAuth();
    const { client } = renderAt("/plan", undefined, { auth });
    await titleBecomes("Plan");
    await screen.findByText(/Every light drifting/);
    act(() => auth.setSession(null));
    await titleBecomes("Sign in");
    expect(client.getQueryData(snapshotKey)).toBeUndefined();
    expect(screen.queryByText(/Every light drifting/)).toBeNull();
  });

  it("signs out from the header", async () => {
    const auth = fakeAuth();
    const { router } = renderAt("/plan", undefined, { auth });
    await title();
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await titleBecomes("Sign in");
    expect(auth.signOut).toHaveBeenCalledOnce();
    expect(router.state.location.pathname).toBe("/login");
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });
});
