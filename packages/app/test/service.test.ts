import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "@lol/domain";
import { FakeLiveDataSource, flushMicrotasks, makeService } from "./fakes.js";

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
    expect(published.game.localPlayer.summonerName).toBe("EvoLuci4n#EUNE");
    expect(published.settings).toEqual(DEFAULT_SETTINGS);
    expect(published.ddragonVersion).toBe("15.1.1");
    expect(published.recommendations.objectives).toHaveLength(3);
    service.stop();
  });

  it("publishes no-game when the poll fails", async () => {
    const source = new FakeLiveDataSource({ playerlist: () => Promise.reject(new Error("connection refused")) });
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

  it("still publishes with null-catalog degradation when getCatalog throws, then recovers", async () => {
    const { service, gameData, publisher } = makeService();
    gameData.failNextGetCatalog = true;
    await service.start();
    await vi.advanceTimersByTimeAsync(0);
    await flushMicrotasks();

    expect(publisher.published).toHaveLength(1);
    const first = publisher.published[0];
    if (!first || "type" in first) throw new Error("expected OverlayState");
    expect(first.recommendations.objectives).toHaveLength(3);
    expect(first.recommendations.nextItem).toBeNull();
    expect(first.recommendations.buildPath).toEqual([]);

    await vi.advanceTimersByTimeAsync(1000);
    await flushMicrotasks();
    expect(gameData.getCatalogCalls).toBe(2);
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
    expect(republished.game.localPlayer.summonerName).toBe("EvoLuci4n#EUNE");
    service.stop();
  });

  it("persists settings without publishing before any state is known", () => {
    const { service, settingsStore, publisher } = makeService();
    const updated = service.updateSettings({ opacity: 0.5 });
    expect(updated.opacity).toBe(0.5);
    expect(settingsStore.saveCalls).toHaveLength(1);
    expect(publisher.published).toEqual([]);
  });

  it("derives gameMode/isMayhem from the mode override on subsequent polls", async () => {
    const { service, publisher } = makeService();
    await service.start();
    await vi.advanceTimersByTimeAsync(0);
    await flushMicrotasks();

    const first = publisher.published[0];
    if (!first || "type" in first) throw new Error("expected OverlayState");
    expect(first.game.gameMode).toBe("UNKNOWN");
    expect(first.game.isMayhem).toBe(false);

    service.updateSettings({ mode: "mayhem" });
    await vi.advanceTimersByTimeAsync(1000);
    await flushMicrotasks();

    const latest = publisher.published.at(-1);
    if (!latest || "type" in latest) throw new Error("expected OverlayState");
    expect(latest.game.gameMode).toBe("ARAM");
    expect(latest.game.isMayhem).toBe(true);
    service.stop();
  });

  it("maps summoners-rift and aram modes", async () => {
    const { service, publisher } = makeService();
    await service.start();
    service.updateSettings({ mode: "summoners-rift" });
    await vi.advanceTimersByTimeAsync(0);
    await flushMicrotasks();
    const rift = publisher.published.at(-1);
    if (!rift || "type" in rift) throw new Error("expected OverlayState");
    expect(rift.game.gameMode).toBe("CLASSIC");
    expect(rift.game.isMayhem).toBe(false);

    service.updateSettings({ mode: "aram" });
    await vi.advanceTimersByTimeAsync(1000);
    await flushMicrotasks();
    const aram = publisher.published.at(-1);
    if (!aram || "type" in aram) throw new Error("expected OverlayState");
    expect(aram.game.gameMode).toBe("ARAM");
    expect(aram.game.isMayhem).toBe(false);
    service.stop();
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
