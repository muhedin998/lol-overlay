import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import type { LiveDataSource } from "@lol/ports";
import type { GameState } from "@lol/domain";
import { createPoller } from "../src/poller.js";

const FIXTURE_DIR = join(process.cwd(), "fixtures");
const load = (name: string): unknown => JSON.parse(readFileSync(join(FIXTURE_DIR, name), "utf8"));
const PLAYERLIST = load("playerlist.json");
const ACTIVEPLAYER = load("activeplayer.json");
const EVENTDATA = load("eventdata.json");

const MODE = { isMayhem: false, gameMode: "CLASSIC" } as const;

interface SourceBehavior {
  playerlist?: () => Promise<unknown>;
  activeplayer?: () => Promise<unknown>;
  eventdata?: () => Promise<unknown>;
}

function makeSource(behavior: SourceBehavior = {}): LiveDataSource & {
  fetchPlayerlist: ReturnType<typeof vi.fn>;
  fetchActiveplayer: ReturnType<typeof vi.fn>;
  fetchEventdata: ReturnType<typeof vi.fn>;
} {
  const source = {
    fetchPlayerlist: vi.fn(behavior.playerlist ?? (() => Promise.resolve(PLAYERLIST))),
    fetchActiveplayer: vi.fn(behavior.activeplayer ?? (() => Promise.resolve(ACTIVEPLAYER))),
    fetchEventdata: vi.fn(behavior.eventdata ?? (() => Promise.resolve(EVENTDATA))),
  };
  return source;
}

function makeCallbacks() {
  return {
    onState: vi.fn<(state: GameState) => void>(),
    onNoGame: vi.fn<() => void>(),
  };
}

function lastState(callbacks: ReturnType<typeof makeCallbacks>): GameState {
  const state = callbacks.onState.mock.calls.at(-1)?.[0];
  if (!state) throw new Error("expected onState to have been called");
  return state;
}

describe("createPoller", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("polls immediately on start and then every intervalMs", async () => {
    const source = makeSource();
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks, () => MODE);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(source.fetchPlayerlist).toHaveBeenCalledTimes(1);
    expect(source.fetchActiveplayer).toHaveBeenCalledTimes(1);
    expect(source.fetchEventdata).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(999);
    expect(source.fetchPlayerlist).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(source.fetchPlayerlist).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(1000);
    expect(source.fetchPlayerlist).toHaveBeenCalledTimes(3);

    poller.stop();
  });

  it("delivers normalized state via onState for the real fixtures", async () => {
    const source = makeSource();
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks, () => MODE);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(callbacks.onNoGame).not.toHaveBeenCalled();
    expect(callbacks.onState).toHaveBeenCalledTimes(1);
    const state = lastState(callbacks);
    expect(state.gameMode).toBe("CLASSIC");
    expect(state.isMayhem).toBe(false);
    expect(state.queueId).toBeNull();
    expect(state.localPlayer.summonerName).toBe("EvoLuci4n#EUNE");
    expect(state.players).toHaveLength(7);
    // Clock anchors at the max EventTime (136.4439...) on the first poll.
    expect(state.gameTimeSec).toBeCloseTo(136.44390869140626, 6);
    poller.stop();
  });

  it("applies resolveMode to the normalized state", async () => {
    const source = makeSource();
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks, () => ({
      isMayhem: true,
      gameMode: "ARAM",
    }));

    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(lastState(callbacks).isMayhem).toBe(true);
    expect(lastState(callbacks).gameMode).toBe("ARAM");
    poller.stop();
  });

  it("advances the anchored clock with wall time between polls", async () => {
    let wall = 1_000_000;
    const source = makeSource();
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks, () => MODE, () => wall);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(lastState(callbacks).gameTimeSec).toBeCloseTo(136.44390869140626, 6);

    wall += 2000;
    await vi.advanceTimersByTimeAsync(2000);
    expect(lastState(callbacks).gameTimeSec).toBeCloseTo(138.44390869140626, 6);
    poller.stop();
  });

  it("re-anchors when a larger max EventTime appears", async () => {
    let wall = 1_000_000;
    let events = EVENTDATA;
    const source = makeSource({ eventdata: () => Promise.resolve(events) });
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks, () => MODE, () => wall);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(lastState(callbacks).gameTimeSec).toBeCloseTo(136.44390869140626, 6);

    wall += 1000;
    events = { Events: [{ EventID: 9, EventName: "ChampionKill", EventTime: 200 }] };
    await vi.advanceTimersByTimeAsync(1000);
    // Re-anchored at 200, not 136.44 + 1 s of wall time.
    expect(lastState(callbacks).gameTimeSec).toBeCloseTo(200, 6);

    wall += 500;
    await vi.advanceTimersByTimeAsync(1000);
    expect(lastState(callbacks).gameTimeSec).toBeCloseTo(200.5, 6);
    poller.stop();
  });

  it("resets the anchor when a new game follows onNoGame", async () => {
    let wall = 1_000_000;
    let fail = false;
    let events = EVENTDATA;
    const source = makeSource({
      playerlist: () => (fail ? Promise.reject(new Error("connection refused")) : Promise.resolve(PLAYERLIST)),
      eventdata: () => Promise.resolve(events),
    });
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks, () => MODE, () => wall);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(lastState(callbacks).gameTimeSec).toBeCloseTo(136.44390869140626, 6);

    fail = true;
    wall += 60_000;
    await vi.advanceTimersByTimeAsync(1000);
    expect(callbacks.onNoGame).toHaveBeenCalledTimes(1);

    fail = false;
    events = { Events: [{ EventID: 0, EventName: "GameStart", EventTime: 0.1 }] };
    wall += 60_000;
    await vi.advanceTimersByTimeAsync(1000);
    expect(lastState(callbacks).gameTimeSec).toBeCloseTo(0.1, 6);
    poller.stop();
  });

  it("tolerates an eventdata failure: onState with no events, no onNoGame", async () => {
    const source = makeSource({ eventdata: () => Promise.reject(new Error("404")) });
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks, () => MODE);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(callbacks.onNoGame).not.toHaveBeenCalled();
    expect(callbacks.onState).toHaveBeenCalledTimes(1);
    expect(lastState(callbacks).events).toEqual([]);
    expect(lastState(callbacks).localPlayer.summonerName).toBe("EvoLuci4n#EUNE");
    poller.stop();
  });

  it("calls onNoGame and does not throw when playerlist rejects", async () => {
    const source = makeSource({ playerlist: () => Promise.reject(new Error("connection refused")) });
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks, () => MODE);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(callbacks.onState).not.toHaveBeenCalled();
    expect(callbacks.onNoGame).toHaveBeenCalledTimes(1);

    // Polling continues after a failure.
    await vi.advanceTimersByTimeAsync(1000);
    expect(source.fetchPlayerlist).toHaveBeenCalledTimes(2);
    expect(callbacks.onNoGame).toHaveBeenCalledTimes(2);
    poller.stop();
  });

  it("calls onNoGame when activeplayer rejects", async () => {
    const source = makeSource({ activeplayer: () => Promise.reject(new Error("404")) });
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks, () => MODE);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(callbacks.onState).not.toHaveBeenCalled();
    expect(callbacks.onNoGame).toHaveBeenCalledTimes(1);
    poller.stop();
  });

  it("calls onNoGame when normalization returns null", async () => {
    const source = makeSource({ playerlist: () => Promise.resolve({}) });
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks, () => MODE);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(callbacks.onState).not.toHaveBeenCalled();
    expect(callbacks.onNoGame).toHaveBeenCalledTimes(1);
    poller.stop();
  });

  it("stop() prevents further polls", async () => {
    const source = makeSource();
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks, () => MODE);

    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(source.fetchPlayerlist).toHaveBeenCalledTimes(1);

    poller.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(source.fetchPlayerlist).toHaveBeenCalledTimes(1);
  });

  it("skips ticks while a fetch is in flight, publishing exactly once", async () => {
    let resolvePlayerlist!: (value: unknown) => void;
    const source = makeSource({
      playerlist: () => new Promise((resolve) => { resolvePlayerlist = resolve; }),
    });
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks, () => MODE);

    poller.start();
    await vi.advanceTimersByTimeAsync(3000);
    expect(source.fetchPlayerlist).toHaveBeenCalledTimes(1);
    expect(callbacks.onState).not.toHaveBeenCalled();

    resolvePlayerlist(PLAYERLIST);
    await vi.advanceTimersByTimeAsync(0);
    expect(callbacks.onState).toHaveBeenCalledTimes(1);

    // Fetching resumes on the next tick after completion.
    await vi.advanceTimersByTimeAsync(1000);
    expect(source.fetchPlayerlist).toHaveBeenCalledTimes(2);
    poller.stop();
  });

  it("does not call back after stop() during an in-flight fetch", async () => {
    let resolvePlayerlist!: (value: unknown) => void;
    const source = makeSource({
      playerlist: () => new Promise((resolve) => { resolvePlayerlist = resolve; }),
    });
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks, () => MODE);

    poller.start();
    poller.stop();
    resolvePlayerlist(PLAYERLIST);
    await vi.advanceTimersByTimeAsync(100);

    expect(callbacks.onState).not.toHaveBeenCalled();
    expect(callbacks.onNoGame).not.toHaveBeenCalled();
  });

  it("double start() does not create a second interval", async () => {
    const source = makeSource();
    const callbacks = makeCallbacks();
    const poller = createPoller(source, 1000, callbacks, () => MODE);

    poller.start();
    poller.start();
    await vi.advanceTimersByTimeAsync(2000);

    // One immediate poll plus one per interval, not doubled.
    expect(source.fetchPlayerlist).toHaveBeenCalledTimes(3);
    poller.stop();
  });
});
