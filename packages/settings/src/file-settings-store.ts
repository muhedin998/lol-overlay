import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { type ModeOverride, type PanelId, type Settings, DEFAULT_SETTINGS } from "@lol/domain";
import type { SettingsStore } from "@lol/ports";

const MODES: ModeOverride[] = ["auto", "summoners-rift", "aram", "mayhem"];

const isMode = (value: unknown): value is ModeOverride =>
  typeof value === "string" && (MODES as string[]).includes(value);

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
  if ("mode" in candidate && !isMode(candidate.mode)) return false;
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
    const raw = patch as Record<string, unknown>;
    // Validate/normalize the patch like load() would, since IPC input is
    // untyped: clamp opacity, require a positive poll interval, keep only
    // known boolean panel flags, and require a non-empty hotkey string.
    const panels = { ...current.panels };
    if (typeof raw.panels === "object" && raw.panels !== null) {
      for (const [id, enabled] of Object.entries(raw.panels as Record<string, unknown>)) {
        if (PANEL_IDS.includes(id as PanelId) && typeof enabled === "boolean") {
          panels[id as PanelId] = enabled;
        }
      }
    }
    const merged: Settings = {
      ...current,
      opacity:
        typeof raw.opacity === "number" && Number.isFinite(raw.opacity)
          ? Math.min(1.0, Math.max(0.3, raw.opacity))
          : current.opacity,
      hotkey: typeof raw.hotkey === "string" && raw.hotkey.trim().length > 0 ? raw.hotkey : current.hotkey,
      pollIntervalMs:
        typeof raw.pollIntervalMs === "number" && Number.isFinite(raw.pollIntervalMs) && raw.pollIntervalMs > 0
          ? raw.pollIntervalMs
          : DEFAULT_SETTINGS.pollIntervalMs,
      mode: "mode" in raw ? (isMode(raw.mode) ? raw.mode : DEFAULT_SETTINGS.mode) : current.mode,
      panels,
    };
    mkdirSync(dirname(this.filePath), { recursive: true });
    writeFileSync(this.filePath, JSON.stringify(merged, null, 2));
    return merged;
  }
}
