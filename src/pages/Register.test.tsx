import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeAuth } from "../test/fakeAuth";
import { renderAt } from "../test/render";
import { passwordProblem } from "./Register";

// A key of the invite function's form (32 base64url characters), made at run time so no key-shaped text is in a file.
const KEY = "Ab9_-".repeat(7).slice(0, 32);
const OTHER = "Zz0" + KEY.slice(3);

async function title(): Promise<string | null> {
  return (await screen.findByRole("heading", { level: 1 })).textContent;
}

/** Waits until the page's title is `name` (a title already on the page does not end the wait). */
async function titleBecomes(name: string): Promise<void> {
  await screen.findByRole("heading", { level: 1, name });
}

function enterKey(key: string) {
  fireEvent.change(screen.getByLabelText("Key"), { target: { value: key } });
  fireEvent.click(screen.getByRole("button", { name: "Submit" }));
}

function fillSignUp(email: string, password: string, again = password) {
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText(/^Password \(/), { target: { value: password } });
  fireEvent.change(screen.getByLabelText("Password again"), { target: { value: again } });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
}

describe("the register page's key form", () => {
  it("looks like a server error and has only the key field", async () => {
    renderAt("/register", undefined, { auth: fakeAuth({ signedIn: false }) });
    await titleBecomes("500 Internal Server Error");
    expect(screen.getByLabelText("Key").getAttribute("type")).toBe("password");
    expect(screen.queryByLabelText("E-mail")).toBeNull();
  });

  it("says in a demo build that the error is the page's disguise, and nowhere else", async () => {
    renderAt("/register", undefined, { auth: null, demo: true });
    await titleBecomes("500 Internal Server Error");
    expect(screen.getByRole("note").textContent).toContain("Nothing is broken");
    cleanup();
    renderAt("/register", undefined, { auth: fakeAuth({ signedIn: false }) });
    await titleBecomes("500 Internal Server Error");
    expect(screen.queryByRole("note")).toBeNull();
  });

  it("refuses a key out of form without asking the server", async () => {
    const auth = fakeAuth({ signedIn: false, validKey: KEY });
    renderAt("/register", undefined, { auth });
    await title();
    enterKey("short");
    expect((await screen.findByRole("alert")).textContent).toBe("Error: malformed key.");
    enterKey(KEY.slice(0, 31) + "!");
    expect(screen.getByRole("alert").textContent).toBe("Error: malformed key.");
    expect(auth.checkInvite).not.toHaveBeenCalled();
  });

  it("keeps the form closed for a key the server rejects", async () => {
    const auth = fakeAuth({ signedIn: false, validKey: KEY });
    renderAt("/register", undefined, { auth });
    await title();
    enterKey(OTHER);
    expect((await screen.findByRole("alert")).textContent).toBe("Error: key rejected.");
    expect(auth.checkInvite).toHaveBeenCalledWith(OTHER);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("500 Internal Server Error");
    expect(screen.queryByLabelText("E-mail")).toBeNull();
  });

  it("says so when the key cannot be checked", async () => {
    renderAt("/register", undefined, { auth: fakeAuth({ signedIn: false, checkAnswer: "unavailable" }) });
    await title();
    enterKey(KEY);
    expect((await screen.findByRole("alert")).textContent).toContain("could not be checked");
  });

  it("says the key cannot be checked in a build without sign-in", async () => {
    renderAt("/register", undefined, { auth: null, demo: true });
    await title();
    enterKey(KEY);
    expect((await screen.findByRole("alert")).textContent).toContain("could not be checked");
    expect(screen.queryByLabelText("E-mail")).toBeNull();
  });
});

describe("sign-up after a valid key", () => {
  it("opens the form for a valid key, makes the account with it and signs in", async () => {
    const auth = fakeAuth({ signedIn: false, validKey: KEY });
    const { router } = renderAt("/register", undefined, { auth });
    await title();
    enterKey(` ${KEY} `);
    await titleBecomes("Create your account");
    // the key never enters the address
    expect(router.state.location.pathname + router.state.location.search).toBe("/register");
    fillSignUp("new@example.test", "a long enough password");
    await titleBecomes("Overview");
    expect(auth.redeemInvite).toHaveBeenCalledWith(KEY, "new@example.test", "a long enough password");
    expect(auth.signIn).toHaveBeenCalledWith("new@example.test", "a long enough password");
    expect(router.state.location.pathname).toBe("/");
  });

  it("checks the passwords before asking the server", async () => {
    const auth = fakeAuth({ signedIn: false, validKey: KEY });
    renderAt("/register", undefined, { auth });
    await title();
    enterKey(KEY);
    await screen.findByLabelText("Password again");
    fillSignUp("new@example.test", "a long enough password", "a different password");
    expect((await screen.findByRole("alert")).textContent).toBe("The two passwords are not the same.");
    fillSignUp("new@example.test", "too short");
    expect(screen.getByRole("alert").textContent).toContain("at least 12 characters");
    expect(auth.redeemInvite).not.toHaveBeenCalled();
  });

  it.each([
    ["invalid", "no longer valid"],
    ["taken", "already exists"],
    ["weak", "too weak"],
    ["unavailable", "could not be made"],
  ] as const)("says what the server answered: %s", async (answer, words) => {
    const auth = fakeAuth({ signedIn: false, validKey: KEY, redeemAnswer: answer });
    renderAt("/register", undefined, { auth });
    await title();
    enterKey(KEY);
    await screen.findByLabelText("Password again");
    fillSignUp("new@example.test", "a long enough password");
    expect((await screen.findByRole("alert")).textContent).toContain(words);
    expect(auth.signIn).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Create your account");
  });

  it("offers the sign-in page when the account is made but signing in fails", async () => {
    const auth = fakeAuth({ signedIn: false, validKey: KEY, signInAnswer: "unavailable" });
    renderAt("/register", undefined, { auth });
    await title();
    enterKey(KEY);
    await screen.findByLabelText("Password again");
    fillSignUp("new@example.test", "a long enough password");
    await titleBecomes("Account made");
    expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe("/login");
  });

  it("sends a signed-in visitor to the Overview", async () => {
    const { router } = renderAt("/register", undefined, { auth: fakeAuth() });
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    await titleBecomes("Overview");
  });
});

describe("passwordProblem", () => {
  it("counts characters for the minimum and bytes for the maximum", () => {
    expect(passwordProblem("ab".repeat(6), "ab".repeat(6))).toBeNull();
    expect(passwordProblem("é".repeat(11), "é".repeat(11))).toBe("short");
    expect(passwordProblem("é".repeat(36), "é".repeat(36))).toBeNull();
    expect(passwordProblem("é".repeat(37), "é".repeat(37))).toBe("long");
    expect(passwordProblem("a".repeat(12), "a".repeat(13))).toBe("mismatch");
  });
});
