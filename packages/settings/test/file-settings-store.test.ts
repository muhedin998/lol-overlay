import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@lol/domain";
import { FileSettingsStore } from "../src/file-settings-store.js";

function tempPath(): string {
  return join(mkdtempSync(join(tmpdir(), "lol-settings-")), "settings.json");
}

describe("FileSettingsStore.load", () => {
  it("returns defaults when the file is missing", () => {
    expect(new FileSettingsStore(tempPath()).load()).toEqual(DEFAULT_SETTINGS);
  });

  it("merges a valid file over the defaults", () => {
    const path = tempPath();
    writeFileSync(
      path,
      JSON.stringify({ opacity: 0.5, hotkey: "F10", panels: { topBar: false } }),
    );
    const loaded = new FileSettingsStore(path).load();
    expect(loaded.opacity).toBe(0.5);
    expect(loaded.hotkey).toBe("F10");
    expect(loaded.pollIntervalMs).toBe(1000);
    expect(loaded.panels.topBar).toBe(false);
    expect(loaded.panels.augments).toBe(true);
  });

  it("returns defaults for corrupt JSON without throwing", () => {
    const path = tempPath();
    writeFileSync(path, "{ not json");
    expect(() => new FileSettingsStore(path).load()).not.toThrow();
    expect(new FileSettingsStore(path).load()).toEqual(DEFAULT_SETTINGS);
  });

  it("returns defaults for a file with an invalid shape", () => {
    const path = tempPath();
    writeFileSync(path, JSON.stringify({ opacity: "high", panels: {} }));
    expect(new FileSettingsStore(path).load()).toEqual(DEFAULT_SETTINGS);
  });
});

describe("FileSettingsStore.save", () => {
  it("persists a patch so a later load sees it", () => {
    const store = new FileSettingsStore(tempPath());
    const saved = store.save({ opacity: 0.5 });
    expect(saved.opacity).toBe(0.5);
    expect(store.load().opacity).toBe(0.5);
    expect(store.load().hotkey).toBe("F9");
  });

  it("merges panels one level deep", () => {
    const store = new FileSettingsStore(tempPath());
    store.save({ panels: { augments: false } });
    const loaded = store.load();
    expect(loaded.panels.augments).toBe(false);
    expect(loaded.panels.topBar).toBe(true);
  });

  it("creates missing parent directories", () => {
    const dir = mkdtempSync(join(tmpdir(), "lol-settings-"));
    const store = new FileSettingsStore(join(dir, "nested", "deeper", "settings.json"));
    store.save({ hotkey: "F12" });
    expect(store.load().hotkey).toBe("F12");
  });
});
