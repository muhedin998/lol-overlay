import { defineConfig } from "vite";

// Bundles main + preload into dist-electron/ (package.json `main`).
export default defineConfig({
  build: {
    outDir: "dist-electron",
    emptyOutDir: true,
    lib: {
      entry: { main: "electron/main.ts", preload: "electron/preload.ts" },
      formats: ["es"],
    },
    rollupOptions: { external: ["electron", /^node:/] },
  },
});
