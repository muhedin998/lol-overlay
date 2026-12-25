import { defineConfig } from "vite";

// Bundles main (ESM) into dist-electron/ (package.json `main`).
// Preload is built separately as CJS by vite.preload.config.ts (run after this).
export default defineConfig({
  build: {
    outDir: "dist-electron",
    emptyOutDir: true,
    lib: {
      entry: "electron/main.ts",
      formats: ["es"],
      fileName: () => "main.js",
    },
    rollupOptions: { external: ["electron", /^node:/] },
  },
});
