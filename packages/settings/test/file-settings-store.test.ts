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

  it("merges a valid mode and falls back to defaults for an unknown mode", () => {
    const path = tempPath();
    writeFileSync(path, JSON.stringify({ mode: "mayhem" }));
    expect(new FileSettingsStore(path).load().mode).toBe("mayhem");
    writeFileSync(path, JSON.stringify({ mode: "cherry" }));
    expect(new FileSettingsStore(path).load()).toEqual(DEFAULT_SETTINGS);
    writeFileSync(path, JSON.stringify({ mode: 42 }));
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

  it("clamps out-of-range opacity into [0.3, 1.0]", () => {
    const store = new FileSettingsStore(tempPath());
    expect(store.save({ opacity: 99 }).opacity).toBe(1.0);
    expect(store.save({ opacity: 0.1 }).opacity).toBe(0.3);
    expect(store.load().opacity).toBe(0.3);
  });

  it("falls back to the default pollIntervalMs for non-positive values", () => {
    const store = new FileSettingsStore(tempPath());
    expect(store.save({ pollIntervalMs: 0 }).pollIntervalMs).toBe(1000);
    expect(store.save({ pollIntervalMs: -5 }).pollIntervalMs).toBe(1000);
    expect(store.save({ pollIntervalMs: Number.NaN }).pollIntervalMs).toBe(1000);
    expect(store.save({ pollIntervalMs: 250 }).pollIntervalMs).toBe(250);
  });

  it("drops unknown panel ids and non-boolean panel values", () => {
    const store = new FileSettingsStore(tempPath());
    const saved = store.save({
      panels: { augments: false, bogus: true, topBar: "no" } as never,
    });
    expect(saved.panels.augments).toBe(false);
    expect(saved.panels.topBar).toBe(true);
    expect(Object.keys(saved.panels).sort()).toEqual(
      ["topBar", "teamItems", "yourBuild", "augments", "yourStats", "enemyThreats", "objectives"].sort(),
    );
  });

  it("keeps the current hotkey when the patch hotkey is empty or not a string", () => {
    const store = new FileSettingsStore(tempPath());
    store.save({ hotkey: "F10" });
    expect(store.save({ hotkey: "" }).hotkey).toBe("F10");
    expect(store.save({ hotkey: 42 } as never).hotkey).toBe("F10");
  });

  it("persists a valid mode and resets an unknown mode to the default", () => {
    const store = new FileSettingsStore(tempPath());
    expect(store.save({ mode: "aram" }).mode).toBe("aram");
    expect(store.load().mode).toBe("aram");
    expect(store.save({ mode: "cherry" } as never).mode).toBe("auto");
    expect(store.save({ mode: "mayhem" }).mode).toBe("mayhem");
    expect(store.save({ opacity: 0.5 }).mode).toBe("mayhem");
  });

  it("creates missing parent directories", () => {
    const dir = mkdtempSync(join(tmpdir(), "lol-settings-"));
    const store = new FileSettingsStore(join(dir, "nested", "deeper", "settings.json"));
    store.save({ hotkey: "F12" });
    expect(store.load().hotkey).toBe("F12");
  });
});
