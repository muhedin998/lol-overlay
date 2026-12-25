import { describe, expect, it } from "vitest";
import { computeRecommendations } from "../../src/rules/recommendations.js";
import { makeGameState } from "../factories.js";

describe("computeRecommendations", () => {
  it("returns diffs and objectives, with Task 9 slots stubbed", () => {
    const state = makeGameState({ gameTimeSec: 100 });
    const catalog = { champions: new Map(), items: new Map() };
    const result = computeRecommendations(state, catalog, []);
    expect(result.diffs).toEqual({
      goldDiff: 0,
      killDiff: 0,
      towerDiff: 0,
      dragonDiff: 0,
      baronDiff: 0,
    });
    expect(result.objectives).toHaveLength(3);
    expect(result.nextItem).toBeNull();
    expect(result.buildPath).toEqual([]);
    expect(result.augmentPicks).toEqual([]);
    expect(result.enemyThreats).toEqual([
      { championName: "Ahri", isDead: false, summonerSpells: [] },
    ]);
  });
});
