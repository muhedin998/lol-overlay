import type { GameState } from "@lol/domain";
import type { LiveDataSource } from "@lol/ports";
import { normalizeLiveData } from "./normalize.js";

export interface PollerCallbacks {
  onState(state: GameState): void;
  onNoGame(): void;
}

export function createPoller(
  source: LiveDataSource,
  intervalMs: number,
  callbacks: PollerCallbacks,
  resolveMode: () => { isMayhem: boolean; gameMode: string },
  now: () => number = Date.now,
): { start(): void; stop(): void } {
  let running = false;
  let inFlight = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  // The API exposes no game clock, so anchor on the max EventTime seen and
  // extrapolate with wall time until a larger event time appears.
  let anchorEventTime: number | undefined;
  let anchorWallMs = 0;
  let needsNewGameAnchor = true;

  const gameTimeFor = (events: GameState["events"]): number => {
    const maxEventTime = events.reduce((max, event) => Math.max(max, event.timeSec), 0);
    const wallMs = now();
    // No events this poll (e.g. a transient eventdata failure): keep the
    // existing anchor instead of mistaking emptiness for a new game.
    if (events.length === 0 && anchorEventTime !== undefined && !needsNewGameAnchor) {
      return anchorEventTime + (wallMs - anchorWallMs) / 1000;
    }
    if (
      needsNewGameAnchor ||
      anchorEventTime === undefined ||
      maxEventTime < anchorEventTime
    ) {
      anchorEventTime = maxEventTime;
      anchorWallMs = wallMs;
      needsNewGameAnchor = false;
    } else if (maxEventTime > anchorEventTime) {
      anchorEventTime = maxEventTime;
      anchorWallMs = wallMs;
    }
    return anchorEventTime + (wallMs - anchorWallMs) / 1000;
  };

  const tick = async (): Promise<void> => {
    if (!running || inFlight) return;
    inFlight = true;
    try {
      const [playerlist, activeplayer, events] = await Promise.all([
        source.fetchPlayerlist(),
        source.fetchActiveplayer(),
        source.fetchEventdata().catch(() => [] as unknown),
      ]);
      if (!running) return;
      // Normalize with a provisional clock, then stamp the anchored clock.
      const provisional = normalizeLiveData({
        playerlist,
        activeplayer,
        events,
        gameTimeSec: 0,
        ...resolveMode(),
      });
      if (!running) return;
      if (provisional === null) {
        needsNewGameAnchor = true;
        callbacks.onNoGame();
        return;
      }
      callbacks.onState({ ...provisional, gameTimeSec: gameTimeFor(provisional.events) });
    } catch {
      if (running) {
        needsNewGameAnchor = true;
        callbacks.onNoGame();
      }
    } finally {
      inFlight = false;
    }
  };

  return {
    start(): void {
      if (running) return;
      running = true;
      void tick();
      timer = setInterval(() => void tick(), intervalMs);
    },
    stop(): void {
      if (!running) return;
      running = false;
      clearInterval(timer);
      timer = undefined;
    },
  };
}
