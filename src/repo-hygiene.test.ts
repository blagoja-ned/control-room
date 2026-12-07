// @vitest-environment node
// No key or private address is in the repository's files (AGENTS.md rule 1): the Supabase project's URL and its
// keys come only from the host's settings at build time. The patterns are built from parts, so this file does not
// match itself.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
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

const PATTERNS: [string, RegExp][] = [
  ["a Supabase project address", new RegExp("[a-z0-9-]+\\.supa" + "base\\.(co|in)\\b", "i")],
  ["a JSON web token", new RegExp("ey" + "J[A-Za-z0-9_-]{8,}\\.ey" + "J[A-Za-z0-9_-]{8,}")],
  ["a Supabase API key", new RegExp("sb_(publish" + "able|sec" + "ret)_[A-Za-z0-9_-]{8,}")],
  ["a key assigned in an env file", new RegExp("^VITE_SUPA" + "BASE_[A-Z_]+=\\S", "m")],
];

describe("the repository", () => {
  const all = files(ROOT);

  it("has the files this check is meant to read", () => {
    const names = all.map((f) => relative(ROOT, f));
    expect(names).toContain("src/auth/client.ts");
    expect(names).toContain("package.json");
    // The system's build box copies supabase/ in too (plan NC1k2), so its files are read there as well.
    expect(names).toContain("supabase/migrations/0001_snapshots.sql");
    expect(names).toContain("supabase/functions/invite/logic.ts");
  });

  it("has no env file", () => {
    const env = all.map((f) => relative(ROOT, f)).filter((f) => /(^|\/)\.env(\.|$)/.test(f));
    expect(env).toEqual([]);
  });

  it.each(PATTERNS)("holds no %s", (_what, pattern) => {
    const found = all
      .filter((f) => statSync(f).size < 2_000_000)
      .filter((f) => pattern.test(readFileSync(f, "utf8")))
      .map((f) => relative(ROOT, f));
    expect(found).toEqual([]);
  });
});
