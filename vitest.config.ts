import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/test/**/*.test.ts", "apps/desktop/test/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["packages/*/src/**/*.ts", "apps/desktop/src/**/*.ts"],
      thresholds: {
        "packages/domain/src/**": { lines: 90 },
      },
    },
  },
});
