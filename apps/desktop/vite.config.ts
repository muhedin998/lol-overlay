import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  root: new URL("./src", import.meta.url).pathname,
  base: "./",
  plugins: [react()],
  server: { port: 5173 },
  build: { outDir: "../dist", emptyOutDir: true },
});
