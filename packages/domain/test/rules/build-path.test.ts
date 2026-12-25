import { describe, expect, it } from "vitest";
import { computeBuildPath, computeNextItem } from "../../src/rules/build-path.js";
import type { Catalog } from "../../src/types.js";
import { makeChampion, makeGameState, makeItem, makePlayer } from "../factories.js";

const catalog: Catalog = {
  champions: new Map([
    ["Jinx", makeChampion({ name: "Jinx", tags: ["Marksman"], stats: { attackDamage: 65, abilityPower: 0, armor: 21, magicResist: 30, hp: 600 } })],
    ["Tanky", makeChampion({ name: "Tanky", tags: ["Tank"], stats: { attackDamage: 55, abilityPower: 0, armor: 50, magicResist: 50, hp: 700 } })],
    ["Squishy", makeChampion({ name: "Squishy", tags: ["Mage"], stats: { attackDamage: 55, abilityPower: 0, armor: 21, magicResist: 30, hp: 550 } })],
  ]),
  items: new Map([
    [101, makeItem({ id: 101, name: "Damage 1", goldTotal: 1300, tags: ["Damage"] })],
    [102, makeItem({ id: 102, name: "Damage 2", goldTotal: 1700, tags: ["Damage"] })],
    [103, makeItem({ id: 103, name: "Damage 3", goldTotal: 2500, tags: ["Damage"] })],
    [201, makeItem({ id: 201, name: "AbilityPower 1", goldTotal: 1100, tags: ["AbilityPower"] })],
    [202, makeItem({ id: 202, name: "AbilityPower 2", goldTotal: 1600, tags: ["AbilityPower"] })],
    [203, makeItem({ id: 203, name: "AbilityPower 3", goldTotal: 2400, tags: ["AbilityPower"] })],
    [204, makeItem({ id: 204, name: "Magic Resist", goldTotal: 1200, tags: ["SpellBlock"] })],
    [301, makeItem({ id: 301, name: "Health 1", goldTotal: 900, tags: ["Health"] })],
    [302, makeItem({ id: 302, name: "Health 2", goldTotal: 1500, tags: ["Health"] })],
    [303, makeItem({ id: 303, name: "Health 3", goldTotal: 2200, tags: ["Health"] })],
    [401, makeItem({ id: 401, name: "Penetration", goldTotal: 1800, tags: ["ArmorPenetration"] })],
    [501, makeItem({ id: 501, name: "Boots", goldTotal: 300, tags: ["Boots"] })],
    [601, makeItem({ id: 601, name: "Armor Plate", goldTotal: 900, stats: { Armor: 30 }, tags: ["Armor"] })],
    [602, makeItem({ id: 602, name: "MR Cloak", goldTotal: 900, stats: { MagicResist: 30 }, tags: ["SpellBlock"] })],
  ]),
};

function stateFor(enemy: "high" | "low") {
  const local = makePlayer({ championName: "Jinx", team: "blue", scores: { kills: 0, deaths: 0, assists: 0, creepScore: 0, totalGold: 2000 } });
  const enemies = enemy === "high"
    ? [makePlayer({ championName: "Tanky", team: "red" }), makePlayer({ championName: "Tanky", team: "red" })]
    : [makePlayer({ championName: "Squishy", team: "red" }), makePlayer({ championName: "Squishy", team: "red" })];
  return makeGameState({ gameTimeSec: 1200, localPlayer: local, players: [local, ...enemies] });
}

function stateForChampion(championName: string) {
  const local = makePlayer({ championName, team: "blue" });
  const enemies = [makePlayer({ championName: "Squishy", team: "red" }), makePlayer({ championName: "Squishy", team: "red" })];
  return makeGameState({ gameTimeSec: 1200, localPlayer: local, players: [local, ...enemies] });
}

describe("computeBuildPath", () => {
  it("includes an ArmorPenetration item against a high-defense enemy team", () => {
    const path = computeBuildPath(stateFor("high"), catalog);
    expect(path.some((item) => item.tags.includes("ArmorPenetration"))).toBe(true);
  });

  it("triggers penetration when enemy owned items push average resistance high despite low base stats", () => {
    const local = makePlayer({ championName: "Jinx", team: "blue" });
    const resistant = [
      { itemId: 601, displayName: "Armor Plate", price: 900 },
      { itemId: 602, displayName: "MR Cloak", price: 900 },
    ];
    const enemies = [
      makePlayer({ championName: "Squishy", team: "red", items: resistant }),
      makePlayer({ championName: "Squishy", team: "red", items: resistant }),
    ];
    const state = makeGameState({ gameTimeSec: 1200, localPlayer: local, players: [local, ...enemies] });
    expect(computeBuildPath(state, catalog).some((item) => item.tags.includes("ArmorPenetration"))).toBe(true);
  });

  it("uses the standard path against a low-defense enemy team", () => {
    const path = computeBuildPath(stateFor("low"), catalog);
    expect(path.some((item) => item.tags.includes("ArmorPenetration"))).toBe(false);
    expect(path.length).toBeGreaterThan(0);
  });

  it("keeps owned items in the path", () => {
    const state = stateFor("low");
    state.localPlayer.items = [{ itemId: 101, displayName: "Damage 1", price: 1300 }];
    expect(computeBuildPath(state, catalog).map((item) => item.id)).toContain(101);
  });

  it("skips template items missing from the catalog without throwing", () => {
    const sparse: Catalog = { champions: catalog.champions, items: new Map([[101, catalog.items.get(101)!]]) };
    expect(() => computeBuildPath(stateFor("low"), sparse)).not.toThrow();
    expect(computeBuildPath(stateFor("low"), sparse).map((item) => item.id)).toEqual([101]);
  });

  it("resolves AbilityPower-tagged items for an AP champion and never a SpellBlock-only item", () => {
    const path = computeBuildPath(stateForChampion("Squishy"), catalog);
    expect(path.map((item) => item.id)).toContain(201);
    expect(path.map((item) => item.id)).not.toContain(204);
    expect(path.filter((item) => !item.tags.includes("Boots")).every((item) => item.tags.includes("AbilityPower"))).toBe(true);
  });

  it("resolves Health-tagged items for a TANK champion", () => {
    const path = computeBuildPath(stateForChampion("Tanky"), catalog);
    expect(path.map((item) => item.id)).toContain(301);
    expect(path.filter((item) => !item.tags.includes("Boots")).every((item) => item.tags.includes("Health"))).toBe(true);
  });

  it("puts boots in the first three slots before 600 seconds", () => {
    const state = stateFor("low");
    state.gameTimeSec = 300;
    expect(computeBuildPath(state, catalog).slice(0, 3).map((item) => item.id)).toContain(501);
  });
});

describe("computeNextItem", () => {
  it("returns the first unowned path item with affordability and a fixed reason", () => {
    const state = stateFor("low");
    state.localPlayer.items = [{ itemId: 101, displayName: "Damage 1", price: 1300 }];
    state.localPlayer.scores.totalGold = 2600;
    const next = computeNextItem(state, catalog);
    expect(next?.item.id).not.toBe(101);
    expect(next?.item.id).toBe(103);
    expect(next?.affordable).toBe(true); // 2600 gold >= 2500
    expect(["core_damage", "core_ability_power", "core_health", "enemy_armor_high", "enemy_magic_resist_high", "early_game_boots"]).toContain(next?.reason);
  });

  it("reasons plain boots, not early_game_boots, for a late-game boots recommendation", () => {
    const state = stateFor("low"); // gameTimeSec 1200
    const path = computeBuildPath(state, catalog);
    state.localPlayer.items = path
      .filter((item) => !item.tags.includes("Boots"))
      .map((item) => ({ itemId: item.id, displayName: item.name, price: item.goldTotal }));
    const next = computeNextItem(state, catalog);
    expect(next?.item.id).toBe(501);
    expect(next?.reason).toBe("boots");
  });

  it("marks an unaffordable next item", () => {
    const state = stateFor("low");
    state.localPlayer.scores.totalGold = 100;
    expect(computeNextItem(state, catalog)?.affordable).toBe(false);
  });

  it("returns null when every path item is owned or the path is empty", () => {
    const state = stateFor("low");
    state.localPlayer.items = computeBuildPath(state, catalog).map((item) => ({ itemId: item.id, displayName: item.name, price: item.goldTotal }));
    expect(computeNextItem(state, catalog)).toBeNull();
    expect(computeNextItem(state, { champions: new Map(), items: new Map() })).toBeNull();
  });
});
