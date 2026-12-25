import type { GameState } from "@lol/domain";
import type { LiveDataSource } from "@lol/ports";
import { normalizeAllGame } from "./normalize.js";

export interface PollerCallbacks {
  onState(state: GameState): void;
  onNoGame(): void;
}

export function createPoller(
  source: LiveDataSource,
  intervalMs: number,
  callbacks: PollerCallbacks,
): { start(): void; stop(): void } {
  let running = false;
  let inFlight = false;
  let timer: ReturnType<typeof setInterval> | undefined;

  const tick = async (): Promise<void> => {
    if (!running || inFlight) return;
    inFlight = true;
    try {
      const raw = await source.fetchAllGame();
      if (!running) return;
      const state = normalizeAllGame(raw);
      if (!running) return;
      if (state === null) callbacks.onNoGame();
      else callbacks.onState(state);
    } catch {
      if (running) callbacks.onNoGame();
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
