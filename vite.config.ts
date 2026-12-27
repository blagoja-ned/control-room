import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // node_modules is read-only where the system builds (its build box), so the cache lives beside it.
  cacheDir: ".vite-cache",
  test: {
    environment: "jsdom",
    // the invite function's logic too (its Deno entry, index.ts, is not run here)
    include: ["src/**/*.test.{ts,tsx}", "supabase/functions/**/*.test.ts"],
    // MSW's server for every test file: the recorded snapshot at the snapshot's address
    setupFiles: ["src/test/setup.ts"],
    // twice the time a busy two-core machine needed for the longest test (200 rows read by role); it changes no assertion
    testTimeout: 15000,
    // the module cache too (its default is inside node_modules)
    fsModuleCachePath: ".vite-cache/vitest-modules",
  },
});
