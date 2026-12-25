import { describe, expect, it } from "vitest";
import { computeTeamDiffs } from "../../src/rules/team-diffs.js";
import { makeGameState, makePlayer } from "../factories.js";

describe("computeTeamDiffs", () => {
  it("estimates gold from item prices, CS, kills, and assists (ignoring totalGold)", () => {
    const state = makeGameState({
      players: [
        // 1000 item + 10 CS*21 + 3 kills*300 + 2 assists*150 = 2410
        makePlayer({
          team: "blue",
          items: [{ itemId: 1, displayName: "Item", price: 1000 }],
          scores: { kills: 3, deaths: 0, assists: 2, creepScore: 10, totalGold: 5000 },
        }),
        // 0 + 1 kill*300 = 300
        makePlayer({ team: "blue", scores: { kills: 1, deaths: 0, assists: 0, creepScore: 0, totalGold: 3000 } }),
        // 500 item + 20 CS*21 + 2 kills*300 = 1520
        makePlayer({
          team: "red",
          items: [{ itemId: 2, displayName: "Item", price: 500 }],
          scores: { kills: 2, deaths: 0, assists: 0, creepScore: 20, totalGold: 6000 },
        }),
      ],
    });
    expect(computeTeamDiffs(state)).toEqual({
      goldDiff: 1190,
      killDiff: 2,
      towerDiff: 0,
      dragonDiff: 0,
      baronDiff: 0,
    });
  });

  it("counts tower/dragon/baron events by name and team", () => {
    const state = makeGameState({
      events: [
        { name: "TowerKill", timeSec: 100, team: "blue" },
        { name: "TowerKill", timeSec: 200, team: "red" },
        { name: "TowerKill", timeSec: 300, team: "blue" },
        { name: "DragonKill", timeSec: 400, team: "red" },
        { name: "BaronKill", timeSec: 1300, team: "blue" },
        { name: "BaronKill", timeSec: 1500, team: "blue" },
        { name: "ChampionKill", timeSec: 500, team: "blue" },
        { name: "UnknownEvent", timeSec: 600, team: "blue" },
        { name: "TowerKill", timeSec: 700 },
      ],
    });
    expect(computeTeamDiffs(state)).toEqual({
      goldDiff: 0,
      killDiff: 0,
      towerDiff: 1,
      dragonDiff: -1,
      baronDiff: 2,
    });
  });

  it("also counts TurretKilled (live-feed name) for towers", () => {
    const state = makeGameState({
      events: [
        { name: "TurretKilled", timeSec: 100, team: "red" },
        { name: "TurretKilled", timeSec: 200, team: "blue" },
        { name: "TurretKilled", timeSec: 300, team: "blue" },
      ],
    });
    expect(computeTeamDiffs(state).towerDiff).toBe(1);
  });

  it("returns all zeros for empty players and events", () => {
    expect(computeTeamDiffs(makeGameState({ players: [], events: [] }))).toEqual({
      goldDiff: 0,
      killDiff: 0,
      towerDiff: 0,
      dragonDiff: 0,
      baronDiff: 0,
    });
  });
});
