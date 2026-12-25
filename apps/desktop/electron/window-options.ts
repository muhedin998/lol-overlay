import { fileURLToPath } from "node:url";
import type { BrowserWindow, BrowserWindowConstructorOptions } from "electron";

export const PRELOAD_PATH = fileURLToPath(new URL("./preload.js", import.meta.url));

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
