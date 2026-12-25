import type { Catalog, GameState, Recommendations, Settings } from "@lol/domain";

export interface LiveDataSource {
  fetchPlayerlist(): Promise<unknown>;
  fetchActiveplayer(): Promise<unknown>;
  fetchEventdata(): Promise<unknown>;
}

export interface GameDataRepository {
  ensureLatest(): Promise<void>;
  getCatalog(): Promise<{ catalog: Catalog; version: string } | null>;
}

export interface SettingsStore {
  load(): Settings;
  save(patch: Partial<Settings>): Settings;
}

export interface OverlayState {
  game: GameState;
  recommendations: Recommendations;
  settings: Settings;
  ddragonVersion: string | null;
}

export interface StatePublisher {
  publish(state: OverlayState | { type: "no-game" }): void;
}
