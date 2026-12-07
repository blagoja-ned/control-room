import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // node_modules is read-only where the system builds (its build box), so the cache lives beside it.
  cacheDir: ".vite-cache",
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    // the module cache too (its default is inside node_modules)
    fsModuleCachePath: ".vite-cache/vitest-modules",
  },
});
