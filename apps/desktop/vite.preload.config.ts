import { defineConfig } from "vite";

// Preload must be CommonJS: Electron loads preload scripts as scripts, not
// ESM modules, so `import` statements in the bundle throw at startup.
export default defineConfig({
  build: {
    outDir: "dist-electron",
    emptyOutDir: false,
    lib: {
      entry: "electron/preload.ts",
      formats: ["cjs"],
      fileName: () => "preload.cjs",
    },
    rollupOptions: { external: ["electron"] },
  },
});
