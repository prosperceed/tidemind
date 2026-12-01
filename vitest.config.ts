import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: ["packages/*", "apps/web", "db"],
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "json-summary", "html", "lcov"],
      reportsDirectory: "coverage",
      include: ["packages/*/src/**", "apps/web/server/**", "apps/web/components/**", "apps/web/lib/**"],
      exclude: ["**/*.test.*", "**/test/**"],
    },
  },
});
