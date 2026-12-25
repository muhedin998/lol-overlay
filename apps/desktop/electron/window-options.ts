import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { BrowserWindow, BrowserWindowConstructorOptions } from "electron";

// Resolve via import.meta.url directly: Vite inlines `new URL("./x", import.meta.url)`
// as a data: asset URL at build time, which fileURLToPath rejects.
const here = dirname(fileURLToPath(import.meta.url));
export const PRELOAD_PATH = join(here, "preload.cjs");

export function configureOverlayWindow(
  win: Pick<BrowserWindow, "setIgnoreMouseEvents" | "setFocusable" | "setAlwaysOnTop">,
): void {
  win.setAlwaysOnTop(true, "screen-saver");
  win.setIgnoreMouseEvents(true, { forward: true });
  win.setFocusable(false);
}

// `rect` is the display (or, later, game-window) area the overlay covers.
export function overlayWindowOptions(
  rect: { x?: number; y?: number; width: number; height: number },
): BrowserWindowConstructorOptions {
  return {
    width: rect.width,
    height: rect.height,
    x: rect.x ?? 0,
    y: rect.y ?? 0,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
    },
  };
}
