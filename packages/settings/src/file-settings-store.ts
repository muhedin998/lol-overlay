import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { type PanelId, type Settings, DEFAULT_SETTINGS } from "@lol/domain";
import type { SettingsStore } from "@lol/ports";

const PANEL_IDS: PanelId[] = [
  "topBar",
  "teamItems",
  "yourBuild",
  "augments",
  "yourStats",
  "enemyThreats",
  "objectives",
];

function freshDefaults(): Settings {
  return { ...DEFAULT_SETTINGS, panels: { ...DEFAULT_SETTINGS.panels } };
}

function isSettingsLike(value: unknown): value is Settings {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if ("opacity" in candidate && typeof candidate.opacity !== "number") return false;
  if ("hotkey" in candidate && typeof candidate.hotkey !== "string") return false;
  if ("pollIntervalMs" in candidate && typeof candidate.pollIntervalMs !== "number") return false;
  if (!("panels" in candidate)) return true;
  const panels = candidate.panels;
  if (typeof panels !== "object" || panels === null) return false;
  return Object.entries(panels as Record<string, unknown>).every(
    ([id, enabled]) => PANEL_IDS.includes(id as PanelId) && typeof enabled === "boolean",
  );
}

export class FileSettingsStore implements SettingsStore {
  constructor(private readonly filePath: string) {}

  load(): Settings {
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(this.filePath, "utf8"));
    } catch {
      return freshDefaults();
    }
    if (!isSettingsLike(parsed)) return freshDefaults();
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      panels: { ...DEFAULT_SETTINGS.panels, ...parsed.panels },
    };
  }

  save(patch: Partial<Settings>): Settings {
    const current = this.load();
    const merged: Settings = {
      ...current,
      ...patch,
      panels: { ...current.panels, ...(patch.panels ?? {}) },
    };
    mkdirSync(dirname(this.filePath), { recursive: true });
    writeFileSync(this.filePath, JSON.stringify(merged, null, 2));
    return merged;
  }
}
