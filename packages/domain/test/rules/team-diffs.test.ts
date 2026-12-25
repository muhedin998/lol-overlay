import { describe, expect, it } from "vitest";
import { computeTeamDiffs } from "../../src/rules/team-diffs.js";
import { makeGameState, makePlayer } from "../factories.js";

describe("computeTeamDiffs", () => {
  it("sums gold and kills per team, blue minus red", () => {
    const state = makeGameState({
      players: [
        makePlayer({ team: "blue", scores: { kills: 3, deaths: 0, assists: 0, creepScore: 0, totalGold: 5000 } }),
        makePlayer({ team: "blue", scores: { kills: 1, deaths: 0, assists: 0, creepScore: 0, totalGold: 3000 } }),
        makePlayer({ team: "red", scores: { kills: 2, deaths: 0, assists: 0, creepScore: 0, totalGold: 6000 } }),
      ],
    });
    expect(computeTeamDiffs(state)).toEqual({
      goldDiff: 2000,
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
