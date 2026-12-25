import { createPoller } from "@lol/live-client";
import type { AugmentDef, Catalog, GameState, Settings } from "@lol/domain";
import type {
  GameDataRepository,
  LiveDataSource,
  OverlayState,
  SettingsStore,
  StatePublisher,
} from "@lol/ports";
import { buildOverlayState } from "./build-overlay-state.js";

export interface OverlayService {
  start(): Promise<void>;
  stop(): void;
  updateSettings(patch: Partial<Settings>): Settings;
}

export interface OverlayServiceDeps {
  liveDataSource: LiveDataSource;
  gameData: GameDataRepository;
  settingsStore: SettingsStore;
  publisher: StatePublisher;
  augments: AugmentDef[];
}

const CATALOG_REFRESH_EVERY_POLLS = 60;

export function createOverlayService(deps: OverlayServiceDeps): OverlayService {
  let settings = deps.settingsStore.load();
  let lastState: OverlayState | null = null;
  let catalog: Catalog | null = null;
  let ddragonVersion: string | null = null;
  let validPolls = 0;

  // The live-client API reports no game mode, so derive it from the
  // manual mode override in settings.
  const resolveMode = (): { isMayhem: boolean; gameMode: string } => {
    switch (settings.mode) {
      case "mayhem":
        return { isMayhem: true, gameMode: "ARAM" };
      case "aram":
        return { isMayhem: false, gameMode: "ARAM" };
      case "summoners-rift":
        return { isMayhem: false, gameMode: "CLASSIC" };
      default:
        return { isMayhem: false, gameMode: "UNKNOWN" };
    }
  };

  const poller = createPoller(deps.liveDataSource, settings.pollIntervalMs, {
    onState: (game: GameState) => {
      void handleState(game);
    },
    onNoGame: () => {
      lastState = null;
      deps.publisher.publish({ type: "no-game" });
    },
  }, resolveMode);

  async function handleState(game: GameState): Promise<void> {
    validPolls += 1;
    if (catalog === null || validPolls % CATALOG_REFRESH_EVERY_POLLS === 0) {
      try {
        const fetched = await deps.gameData.getCatalog();
        if (fetched !== null) {
          catalog = fetched.catalog;
          ddragonVersion = fetched.version;
        }
      } catch {
        // Keep the last successfully fetched catalog (or null) and publish
        // with it rather than rejecting the fire-and-forget handler.
      }
    }
    lastState = buildOverlayState(game, catalog, settings, deps.augments, ddragonVersion);
    deps.publisher.publish(lastState);
  }

  return {
    async start(): Promise<void> {
      try {
        await deps.gameData.ensureLatest();
      } catch {
        // Offline or bad payload: keep whatever is already cached.
      }
      poller.start();
    },
    stop(): void {
      poller.stop();
    },
    updateSettings(patch: Partial<Settings>): Settings {
      settings = deps.settingsStore.save(patch);
      if (lastState !== null) deps.publisher.publish({ ...lastState, settings });
      return settings;
    },
  };
}
