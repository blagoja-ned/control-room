// @vitest-environment node
// No key or private address is in the repository's files (AGENTS.md rule 1): the Supabase project's URL and its
// keys come only from the host's settings at build time. The patterns are built from parts, so this file does not
// match itself.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path, { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SKIP = new Set(["node_modules", "dist", ".vite-cache", ".git"]);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

/** A file's path below `root`, with "/" on every system (Windows' own separator is "\\"). `p` is for the test. */
function inRepo(file: string, root = ROOT, p: typeof path.posix = path): string {
  return p.relative(root, file).split(p.sep).join("/");
}

const PATTERNS: [string, RegExp][] = [
  ["a Supabase project address", new RegExp("[a-z0-9-]+\\.supa" + "base\\.(co|in)\\b", "i")],
  ["a JSON web token", new RegExp("ey" + "J[A-Za-z0-9_-]{8,}\\.ey" + "J[A-Za-z0-9_-]{8,}")],
  ["a Supabase API key", new RegExp("sb_(publish" + "able|sec" + "ret)_[A-Za-z0-9_-]{8,}")],
  ["a key assigned in an env file", new RegExp("^VITE_SUPA" + "BASE_[A-Z_]+=\\S", "m")],
];

describe("the repository", () => {
  const all = files(ROOT);

  it("names files the same way on Windows", () => {
    expect(inRepo("C:\\work\\src\\auth\\client.ts", "C:\\work\\", path.win32)).toBe("src/auth/client.ts");
    expect(inRepo("/work/src/auth/client.ts", "/work/", path.posix)).toBe("src/auth/client.ts");
  });

  it("has the files this check is meant to read", () => {
    const names = all.map((f) => inRepo(f));
    expect(names).toContain("src/auth/client.ts");
    expect(names).toContain("package.json");
    // The system's build box copies supabase/ in too (plan NC1k2), so its files are read there as well.
    expect(names).toContain("supabase/migrations/0001_snapshots.sql");
    expect(names).toContain("supabase/functions/invite/logic.ts");
  });

  it("has no env file", () => {
    const env = all.map((f) => inRepo(f)).filter((f) => /(^|\/)\.env(\.|$)/.test(f));
    expect(env).toEqual([]);
  });

  it.each(PATTERNS)("holds no %s", (_what, pattern) => {
    const found = all
      .filter((f) => statSync(f).size < 2_000_000)
      .filter((f) => pattern.test(readFileSync(f, "utf8")))
      .map((f) => inRepo(f));
    expect(found).toEqual([]);
  });
});
