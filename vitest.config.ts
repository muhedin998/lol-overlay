import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/test/**/*.test.ts", "apps/desktop/test/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["packages/*/src/**/*.ts", "apps/desktop/src/**/*.ts"],
      thresholds: {
        "packages/domain/src/**": { lines: 90 },
        "packages/live-client/src/normalize.ts": { lines: 85 },
        "packages/{live-client,data-dragon,settings,app}/src/**": { lines: 70 },
      },
    },
  },
});
