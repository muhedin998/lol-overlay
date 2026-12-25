import { describe, expect, it } from "vitest";
import type { AugmentDef, Catalog, ChampionInfo, GameState, ItemInfo, PlayerState } from "@lol/domain";
import { DEFAULT_SETTINGS } from "@lol/domain";
import { buildOverlayState } from "../src/build-overlay-state.js";

function champion(overrides: Partial<ChampionInfo> = {}): ChampionInfo {
  return {
    name: "Ahri",
    tags: [],
    stats: { attackDamage: 60, abilityPower: 0, armor: 21, magicResist: 30, hp: 582 },
    ...overrides,
  };
}

function item(overrides: Partial<ItemInfo> = {}): ItemInfo {
  return { id: 1, name: "Item", goldTotal: 1000, stats: {}, tags: [], ...overrides };
}

function player(overrides: Partial<PlayerState> = {}): PlayerState {
  return {
    championName: "Ahri",
    summonerName: "Player",
    team: "blue",
    level: 1,
    isDead: false,
    items: [],
    scores: { kills: 0, deaths: 0, assists: 0, creepScore: 0, totalGold: 0 },
    summonerSpells: [],
    ...overrides,
  };
}

const catalog: Catalog = {
  champions: new Map([
    ["Jinx", champion({ name: "Jinx", tags: ["Marksman"], stats: { attackDamage: 65, abilityPower: 0, armor: 21, magicResist: 30, hp: 600 } })],
    ["Squishy", champion({ name: "Squishy", tags: ["Mage"], stats: { attackDamage: 55, abilityPower: 0, armor: 21, magicResist: 30, hp: 550 } })],
  ]),
  items: new Map([
    [101, item({ id: 101, name: "Damage 1", goldTotal: 1300, tags: ["Damage"] })],
    [102, item({ id: 102, name: "Damage 2", goldTotal: 1700, tags: ["Damage"] })],
    [103, item({ id: 103, name: "Damage 3", goldTotal: 2500, tags: ["Damage"] })],
    [501, item({ id: 501, name: "Boots", goldTotal: 300, tags: ["Boots"] })],
  ]),
};

const augments: AugmentDef[] = [
  { id: "swiftly", name: "Swiftly", damageTypes: ["AD"], tags: ["Marksman"], phase: "early", description: "Attack speed." },
];

function makeState(): GameState {
  const local = player({
    championName: "Jinx",
    team: "blue",
    scores: { kills: 2, deaths: 0, assists: 1, creepScore: 10, totalGold: 2000 },
  });
  const enemy = player({ championName: "Squishy", team: "red", summonerName: "Red1" });
  return {
    gameTimeSec: 300,
    gameMode: "CHERRY",
    queueId: 1318,
    isMayhem: true,
    localPlayer: local,
    players: [local, enemy],
    events: [{ name: "TowerKill", timeSec: 200, team: "blue" }],
  };
}

describe("buildOverlayState", () => {
  it("populates recommendations when a catalog is available", () => {
    const state = makeState();
    const result = buildOverlayState(state, catalog, DEFAULT_SETTINGS, augments);

    expect(result.game).toBe(state);
    expect(result.settings).toBe(DEFAULT_SETTINGS);
    expect(result.ddragonVersion).toBeNull();
    expect(result.recommendations.diffs).toEqual({
      goldDiff: 960, // estimated: 2 kills*300 + 1 assist*150 + 10 CS*21
      killDiff: 2,
      towerDiff: 1,
      dragonDiff: 0,
      baronDiff: 0,
    });
    expect(result.recommendations.objectives).toHaveLength(3);
    expect(result.recommendations.nextItem?.item.id).toBe(101);
    expect(result.recommendations.buildPath.length).toBeGreaterThan(0);
    expect(result.recommendations.augmentPicks).toHaveLength(1);
    expect(result.recommendations.enemyThreats).toEqual([
      { championName: "Squishy", isDead: false, summonerSpells: [] },
    ]);
  });

  it("computes diffs and objectives with a null catalog, leaving build and augment slots empty", () => {
    const result = buildOverlayState(makeState(), null, DEFAULT_SETTINGS, augments);

    expect(result.recommendations.diffs.goldDiff).toBe(960);
    expect(result.recommendations.diffs.towerDiff).toBe(1);
    expect(result.recommendations.objectives).toHaveLength(3);
    expect(result.recommendations.nextItem).toBeNull();
    expect(result.recommendations.buildPath).toEqual([]);
    expect(result.recommendations.augmentPicks).toEqual([]);
    expect(result.recommendations.enemyThreats).toHaveLength(1);
  });

  it("passes through an explicit ddragonVersion", () => {
    const result = buildOverlayState(makeState(), null, DEFAULT_SETTINGS, [], "14.1.1");
    expect(result.ddragonVersion).toBe("14.1.1");
  });
});
