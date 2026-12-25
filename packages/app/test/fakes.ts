import type { AugmentDef, Catalog, Settings } from "@lol/domain";
import { DEFAULT_SETTINGS } from "@lol/domain";
import type { GameDataRepository, LiveDataSource, SettingsStore, StatePublisher } from "@lol/ports";
import { createOverlayService } from "../src/service.js";

export const VALID_PAYLOAD = {
  gameData: { gameTime: 123.4, gameMode: "CLASSIC", queueId: 420 },
  playerList: [{ championName: "Ahri", summonerName: "Muhed", team: "ORDER" }],
};

export const CATALOG: Catalog = { champions: new Map(), items: new Map() };

export class FakeLiveDataSource implements LiveDataSource {
  fetchCount = 0;
  constructor(private results: Array<() => Promise<unknown>>) {}

  fetchAllGame(): Promise<unknown> {
    this.fetchCount += 1;
    const next = this.results.shift() ?? (() => Promise.resolve(VALID_PAYLOAD));
    return next();
  }
}

export class FakeGameDataRepository implements GameDataRepository {
  ensureLatestCalls = 0;
  getCatalogCalls = 0;
  failEnsureLatest = false;
  failNextGetCatalog = false;

  async ensureLatest(): Promise<void> {
    this.ensureLatestCalls += 1;
    if (this.failEnsureLatest) throw new Error("offline");
  }

  async getCatalog(): Promise<{ catalog: Catalog; version: string } | null> {
    this.getCatalogCalls += 1;
    if (this.failNextGetCatalog) {
      this.failNextGetCatalog = false;
      throw new Error("cache filesystem error");
    }
    return { catalog: CATALOG, version: "15.1.1" };
  }
}

export class FakeSettingsStore implements SettingsStore {
  saveCalls: Array<Partial<Settings>> = [];
  private current: Settings;

  constructor() {
    this.current = structuredClone(DEFAULT_SETTINGS);
  }

  load(): Settings {
    return structuredClone(this.current);
  }

  save(patch: Partial<Settings>): Settings {
    this.saveCalls.push(patch);
    this.current = {
      ...this.current,
      ...patch,
      panels: { ...this.current.panels, ...(patch.panels ?? {}) },
    };
    return structuredClone(this.current);
  }
}

export class FakePublisher implements StatePublisher {
  published: Array<Parameters<StatePublisher["publish"]>[0]> = [];
  publish(state: Parameters<StatePublisher["publish"]>[0]): void {
    this.published.push(state);
  }
}

export async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
}

export function makeService(source = new FakeLiveDataSource([() => Promise.resolve(VALID_PAYLOAD)])) {
  const gameData = new FakeGameDataRepository();
  const settingsStore = new FakeSettingsStore();
  const publisher = new FakePublisher();
  const service = createOverlayService({
    liveDataSource: source,
    gameData,
    settingsStore,
    publisher,
    augments: [] as AugmentDef[],
  });
  return { service, source, gameData, settingsStore, publisher };
}
