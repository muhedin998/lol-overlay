import { fileURLToPath } from "node:url";
import type { BrowserWindowConstructorOptions } from "electron";

export const PRELOAD_PATH = fileURLToPath(new URL("./preload.js", import.meta.url));

// `rect` is the display (or, later, game-window) area the overlay covers.
export function overlayWindowOptions(rect: { width: number; height: number }): BrowserWindowConstructorOptions {
  return {
    width: rect.width,
    height: rect.height,
    x: 0,
    y: 0,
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
