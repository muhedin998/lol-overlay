import { describe, expect, it } from "vitest";
import { computeObjectiveCountdowns } from "../../src/rules/objectives.js";
import { makeGameState } from "../factories.js";

describe("computeObjectiveCountdowns", () => {
  it("uses first-spawn times when there are no events", () => {
    const state = makeGameState({ gameTimeSec: 100 });
    expect(computeObjectiveCountdowns(state)).toEqual([
      { kind: "dragon", readyAtSec: 300, secondsRemaining: 200 },
      { kind: "baron", readyAtSec: 1200, secondsRemaining: 1100 },
      { kind: "riftHerald", readyAtSec: 300, secondsRemaining: 200 },
    ]);
  });

  it("resets dragon from its latest kill", () => {
    const state = makeGameState({
      gameTimeSec: 500,
      events: [
        { name: "DragonKill", timeSec: 300, team: "blue" },
        { name: "DragonKill", timeSec: 420, team: "red" },
      ],
    });
    expect(computeObjectiveCountdowns(state)[0]).toEqual({
      kind: "dragon",
      readyAtSec: 720,
      secondsRemaining: 220,
    });
  });

  it("resets baron from its latest kill", () => {
    const state = makeGameState({
      gameTimeSec: 1400,
      events: [{ name: "BaronKill", timeSec: 1300, team: "blue" }],
    });
    expect(computeObjectiveCountdowns(state)[1]).toEqual({
      kind: "baron",
      readyAtSec: 1660,
      secondsRemaining: 260,
    });
  });

  it("clamps secondsRemaining at 0 once ready", () => {
    const state = makeGameState({
      gameTimeSec: 2000,
      events: [{ name: "DragonKill", timeSec: 420, team: "blue" }],
    });
    expect(computeObjectiveCountdowns(state)[0].secondsRemaining).toBe(0);
    expect(computeObjectiveCountdowns(state)[2].secondsRemaining).toBe(0);
  });

  it("ignores unrelated events", () => {
    const state = makeGameState({
      gameTimeSec: 100,
      events: [{ name: "ChampionKill", timeSec: 50, team: "blue" }],
    });
    expect(computeObjectiveCountdowns(state)[0].readyAtSec).toBe(300);
  });
});
