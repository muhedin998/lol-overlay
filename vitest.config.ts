import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    include: ["packages/*/test/**/*.test.ts", "apps/desktop/test/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["packages/*/src/**/*.ts", "apps/desktop/src/**/*.{ts,tsx}"],
      thresholds: {
        "packages/domain/src/**": { lines: 90 },
        "packages/live-client/src/normalize.ts": { lines: 85 },
        "packages/{live-client,data-dragon,settings,app}/src/**": { lines: 70 },
      },
    },
  },
});
