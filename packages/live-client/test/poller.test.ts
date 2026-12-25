import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import type { LiveDataSource } from "@lol/ports";
import type { GameState } from "@lol/domain";
import { createPoller } from "../src/poller.js";

const VALID = {
  gameData: { gameTime: 123.4, gameMode: "CLASSIC", queueId: 420 },
  playerList: [{ championName: "Ahri", summonerName: "Muhed", team: "ORDER" }],
};

function makeSource(impl: () => Promise<unknown> = () => Promise.resolve(VALID)) {
  return { fetchAllGame: vi.fn(impl) } satisfies LiveDataSource;
}

function makeCallbacks() {
  return {
    onState: vi.fn<(state: GameState) => void>(),
    onNoGame: vi.fn<() => void>(),
  };
}

describe("createPoller", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("polls immediately on start and then every intervalMs", async () => {
    const source = makeSource();
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(source.fetchAllGame).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(999);
    expect(source.fetchAllGame).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(source.fetchAllGame).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(1000);
    expect(source.fetchAllGame).toHaveBeenCalledTimes(3);

    poller.stop();
  });

  it("delivers normalized state via onState for a valid payload", async () => {
    const source = makeSource();
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(callbacks.onNoGame).not.toHaveBeenCalled();
    expect(callbacks.onState).toHaveBeenCalledTimes(1);
    const state = callbacks.onState.mock.calls[0][0];
    expect(state.gameTimeSec).toBe(123.4);
    expect(state.gameMode).toBe("CLASSIC");
    expect(state.queueId).toBe(420);
    expect(state.localPlayer.summonerName).toBe("Muhed");
    poller.stop();
  });

  it("calls onNoGame and does not throw when fetch rejects", async () => {
    const source = makeSource(() => Promise.reject(new Error("connection refused")));
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(callbacks.onState).not.toHaveBeenCalled();
    expect(callbacks.onNoGame).toHaveBeenCalledTimes(1);

    // Polling continues after a failure.
    await vi.advanceTimersByTimeAsync(1000);
    expect(source.fetchAllGame).toHaveBeenCalledTimes(2);
    expect(callbacks.onNoGame).toHaveBeenCalledTimes(2);
    poller.stop();
  });

  it("calls onNoGame when normalizeAllGame returns null", async () => {
    const source = makeSource(() => Promise.resolve({}));
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(callbacks.onState).not.toHaveBeenCalled();
    expect(callbacks.onNoGame).toHaveBeenCalledTimes(1);
    poller.stop();
  });

  it("stop() prevents further polls", async () => {
    const source = makeSource();
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(source.fetchAllGame).toHaveBeenCalledTimes(1);

    poller.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(source.fetchAllGame).toHaveBeenCalledTimes(1);
  });

  it("double start() does not create a second interval", async () => {
    const source = makeSource();
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks);

    poller.start();
    poller.start();
    await vi.advanceTimersByTimeAsync(2000);

    // One immediate poll plus one per interval, not doubled.
    expect(source.fetchAllGame).toHaveBeenCalledTimes(3);
    poller.stop();
  });
});
