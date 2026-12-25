import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AugmentDef, Catalog, Settings } from "@lol/domain";
import { DEFAULT_SETTINGS } from "@lol/domain";
import type { GameDataRepository, LiveDataSource, SettingsStore, StatePublisher } from "@lol/ports";
import { createOverlayService } from "../src/service.js";

const VALID_PAYLOAD = {
  gameData: { gameTime: 123.4, gameMode: "CLASSIC", queueId: 420 },
  playerList: [{ championName: "Ahri", summonerName: "Muhed", team: "ORDER" }],
};

const CATALOG: Catalog = { champions: new Map(), items: new Map() };

class FakeLiveDataSource implements LiveDataSource {
  fetchCount = 0;
  constructor(private results: Array<() => Promise<unknown>>) {}

  fetchAllGame(): Promise<unknown> {
    this.fetchCount += 1;
    const next = this.results.shift() ?? (() => Promise.resolve(VALID_PAYLOAD));
    return next();
  }
}

class FakeGameDataRepository implements GameDataRepository {
  ensureLatestCalls = 0;
  getCatalogCalls = 0;
  failEnsureLatest = false;

  async ensureLatest(): Promise<void> {
    this.ensureLatestCalls += 1;
    if (this.failEnsureLatest) throw new Error("offline");
  }

  async getCatalog(): Promise<Catalog | null> {
    this.getCatalogCalls += 1;
    return CATALOG;
  }
}

class FakeSettingsStore implements SettingsStore {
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

class FakePublisher implements StatePublisher {
  published: Array<Parameters<StatePublisher["publish"]>[0]> = [];
  publish(state: Parameters<StatePublisher["publish"]>[0]): void {
    this.published.push(state);
  }
}

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
}

function makeService(source = new FakeLiveDataSource([() => Promise.resolve(VALID_PAYLOAD)])) {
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

describe("createOverlayService", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("publishes OverlayState on a valid poll", async () => {
    const { service, publisher } = makeService();
    await service.start();
    await vi.advanceTimersByTimeAsync(0);
    await flushMicrotasks();

    expect(publisher.published).toHaveLength(1);
    const published = publisher.published[0];
    if (!published || "type" in published) throw new Error("expected OverlayState");
    expect(published.game.localPlayer.summonerName).toBe("Muhed");
    expect(published.settings).toEqual(DEFAULT_SETTINGS);
    expect(published.ddragonVersion).toBeNull();
    expect(published.recommendations.objectives).toHaveLength(3);
    service.stop();
  });

  it("publishes no-game when the poll fails", async () => {
    const source = new FakeLiveDataSource([() => Promise.reject(new Error("connection refused"))]);
    const { service, publisher } = makeService(source);
    await service.start();
    await vi.advanceTimersByTimeAsync(0);
    await flushMicrotasks();

    expect(publisher.published).toEqual([{ type: "no-game" }]);
    service.stop();
  });

  it("still publishes game state when ensureLatest fails on first start", async () => {
    const { service, gameData, publisher } = makeService();
    gameData.failEnsureLatest = true;
    await expect(service.start()).resolves.toBeUndefined();
    await vi.advanceTimersByTimeAsync(0);
    await flushMicrotasks();

    expect(gameData.ensureLatestCalls).toBe(1);
    expect(publisher.published).toHaveLength(1);
    expect(publisher.published[0]).not.toEqual({ type: "no-game" });
    service.stop();
  });

  it("fetches the catalog lazily and caches it across polls", async () => {
    const { service, gameData, publisher } = makeService();
    await service.start();
    await vi.advanceTimersByTimeAsync(0);
    await flushMicrotasks();
    await vi.advanceTimersByTimeAsync(1000);
    await flushMicrotasks();

    expect(gameData.getCatalogCalls).toBe(1);
    expect(publisher.published).toHaveLength(2);
    service.stop();
  });

  it("persists settings and republishes the last state with new settings", async () => {
    const { service, settingsStore, publisher } = makeService();
    await service.start();
    await vi.advanceTimersByTimeAsync(0);
    await flushMicrotasks();

    const updated = service.updateSettings({ opacity: 0.5 });

    expect(settingsStore.saveCalls).toEqual([{ opacity: 0.5 }]);
    expect(updated.opacity).toBe(0.5);
    expect(publisher.published).toHaveLength(2);
    const republished = publisher.published[1];
    if (!republished || "type" in republished) throw new Error("expected OverlayState");
    expect(republished.settings.opacity).toBe(0.5);
    expect(republished.game.localPlayer.summonerName).toBe("Muhed");
    service.stop();
  });

  it("persists settings without publishing before any state is known", () => {
    const { service, settingsStore, publisher } = makeService();
    const updated = service.updateSettings({ opacity: 0.5 });
    expect(updated.opacity).toBe(0.5);
    expect(settingsStore.saveCalls).toHaveLength(1);
    expect(publisher.published).toEqual([]);
  });

  it("stop() stops polling", async () => {
    const { service, source } = makeService();
    await service.start();
    await vi.advanceTimersByTimeAsync(0);
    await flushMicrotasks();
    expect(source.fetchCount).toBe(1);

    service.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(source.fetchCount).toBe(1);
  });
});
