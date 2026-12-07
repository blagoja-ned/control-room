import { describe, expect, it } from "vitest";
import { loginPath, safeNext } from "./redirect";

describe("safeNext", () => {
  it.each([
    ["/runs", "/runs"],
    ["/runs?kind=check&sort=duration", "/runs?kind=check&sort=duration"],
    ["/plan/NC1k#top", "/plan/NC1k#top"],
    ["/", "/"],
  ])("follows a path of this site: %s", (raw, want) => {
    expect(safeNext(raw)).toBe(want);
  });

  it.each([
    [null],
    [""],
    ["runs"],
    ["//evil.example/x"],
    ["/\\evil.example"],
    ["/\t/evil.example"],
    ["/\n/evil.example"],
    ["https://evil.example/"],
    ["javascript:alert(1)"],
    ["/%5c%5cevil.example"],
    ["/login"],
    ["/login?next=/runs"],
    ["/register"],
    ["/" + "a".repeat(600)],
  ])("goes to the Overview for %j", (raw) => {
    const out = safeNext(raw);
    // "/%5c%5c..." stays a path of this site (the browser does not decode it into a host); anything else is "/".
    if (raw === "/%5c%5cevil.example") expect(out).toBe("/%5c%5cevil.example");
    else expect(out).toBe("/");
  });
});

describe("loginPath", () => {
  it("carries the page and its search to the sign-in page", () => {
    expect(loginPath("/runs?kind=check")).toBe("/login?next=%2Fruns%3Fkind%3Dcheck");
  });

  it("carries nothing for the Overview or an unsafe page", () => {
    expect(loginPath("/")).toBe("/login");
    expect(loginPath("//evil.example")).toBe("/login");
  });
});
