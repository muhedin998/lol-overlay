export type PanelId =
  | "topBar"
  | "teamItems"
  | "yourBuild"
  | "augments"
  | "yourStats"
  | "enemyThreats"
  | "objectives";

export interface Settings {
  panels: Record<PanelId, boolean>;
  opacity: number;
  hotkey: string;
  pollIntervalMs: number;
}

export const DEFAULT_SETTINGS: Settings = {
  panels: {
    topBar: true,
    teamItems: true,
    yourBuild: true,
    augments: true,
    yourStats: true,
    enemyThreats: true,
    objectives: true,
  },
  opacity: 0.9,
  hotkey: "F9",
  pollIntervalMs: 1000,
};
