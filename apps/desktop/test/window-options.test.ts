import { isAbsolute } from "node:path";
import { describe, expect, it } from "vitest";
import { configureOverlayWindow, overlayWindowOptions, PRELOAD_PATH } from "../electron/window-options.js";

describe("PRELOAD_PATH", () => {
  it("is an absolute filesystem path to the CJS preload (not a data: URL)", () => {
    expect(isAbsolute(PRELOAD_PATH)).toBe(true);
    expect(PRELOAD_PATH.replaceAll("\\", "/").endsWith("/preload.cjs")).toBe(true);
  });
});

describe("overlayWindowOptions", () => {
  it("returns a transparent, frameless, always-on-top window sized to the display", () => {
    const options = overlayWindowOptions({ width: 1920, height: 1080 });

    expect(options.transparent).toBe(true);
    expect(options.frame).toBe(false);
    expect(options.alwaysOnTop).toBe(true);
    expect(options.skipTaskbar).toBe(true);
    expect(options.resizable).toBe(false);
    expect(options.width).toBe(1920);
    expect(options.height).toBe(1080);
  });

  it("passes through workArea x/y instead of hardcoding 0,0", () => {
    const options = overlayWindowOptions({ x: 1920, y: 100, width: 1920, height: 1080 });
    expect(options.x).toBe(1920);
    expect(options.y).toBe(100);
  });

  it("isolates the renderer with a preload script", () => {
    const options = overlayWindowOptions({ width: 800, height: 600 });

    expect(options.webPreferences?.contextIsolation).toBe(true);
    expect(options.webPreferences?.nodeIntegration).toBe(false);
    expect(options.webPreferences?.preload).toBeTypeOf("string");
  });
});

describe("configureOverlayWindow", () => {
  it("makes the overlay click-through, unfocusable, and above everything", () => {
    const calls: unknown[][] = [];
    const fakeWindow = {
      setAlwaysOnTop: (...args: unknown[]) => {
        calls.push(["setAlwaysOnTop", ...args]);
      },
      setIgnoreMouseEvents: (...args: unknown[]) => {
        calls.push(["setIgnoreMouseEvents", ...args]);
      },
      setFocusable: (...args: unknown[]) => {
        calls.push(["setFocusable", ...args]);
      },
    };

    configureOverlayWindow(fakeWindow);

    expect(calls).toEqual([
      ["setAlwaysOnTop", true, "screen-saver"],
      ["setIgnoreMouseEvents", true, { forward: true }],
      ["setFocusable", false],
    ]);
  });
});
