import type { GameState, ObjectiveCountdown } from "../types.js";

export const DRAGON_FIRST_SEC = 300;
export const DRAGON_RESET_SEC = 300;
export const BARON_FIRST_SEC = 1200;
export const BARON_RESET_SEC = 360;
export const HERALD_FIRST_SEC = 300;

function readyAt(state: GameState, eventName: string, firstSec: number, resetSec: number): number {
  let latest: number | null = null;
  for (const event of state.events) {
    if (event.name === eventName && (latest === null || event.timeSec > latest)) {
      latest = event.timeSec;
    }
  }
  return latest === null ? firstSec : latest + resetSec;
}

function countdown(
  state: GameState,
  kind: ObjectiveCountdown["kind"],
  readyAtSec: number,
): ObjectiveCountdown {
  return { kind, readyAtSec, secondsRemaining: Math.max(0, readyAtSec - state.gameTimeSec) };
}

export function computeObjectiveCountdowns(state: GameState): ObjectiveCountdown[] {
  return [
    countdown(state, "dragon", readyAt(state, "DragonKill", DRAGON_FIRST_SEC, DRAGON_RESET_SEC)),
    countdown(state, "baron", readyAt(state, "BaronKill", BARON_FIRST_SEC, BARON_RESET_SEC)),
    // Rift Herald spawns once per team at 5 min and never respawns.
    countdown(state, "riftHerald", HERALD_FIRST_SEC),
  ];
}
