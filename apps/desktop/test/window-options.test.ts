import { describe, expect, it } from "vitest";
import { overlayWindowOptions } from "../electron/window-options.js";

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

  it("isolates the renderer with a preload script", () => {
    const options = overlayWindowOptions({ width: 800, height: 600 });

    expect(options.webPreferences?.contextIsolation).toBe(true);
    expect(options.webPreferences?.nodeIntegration).toBe(false);
    expect(options.webPreferences?.preload).toBeTypeOf("string");
  });
});
