import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../src/settings.js";

describe("DEFAULT_SETTINGS", () => {
  it("enables every panel", () => {
    expect(DEFAULT_SETTINGS.panels.topBar).toBe(true);
    expect(DEFAULT_SETTINGS.panels.teamItems).toBe(true);
    expect(DEFAULT_SETTINGS.panels.yourBuild).toBe(true);
    expect(DEFAULT_SETTINGS.panels.augments).toBe(true);
    expect(DEFAULT_SETTINGS.panels.yourStats).toBe(true);
    expect(DEFAULT_SETTINGS.panels.enemyThreats).toBe(true);
    expect(DEFAULT_SETTINGS.panels.objectives).toBe(true);
  });

  it("has the specified defaults", () => {
    expect(DEFAULT_SETTINGS.opacity).toBe(0.9);
    expect(DEFAULT_SETTINGS.hotkey).toBe("F9");
    expect(DEFAULT_SETTINGS.pollIntervalMs).toBe(1000);
    expect(DEFAULT_SETTINGS.mode).toBe("auto");
  });
});
