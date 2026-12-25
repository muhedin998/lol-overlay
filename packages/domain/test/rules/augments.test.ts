import { describe, expect, it } from "vitest";
import type { AugmentDef, Catalog } from "../../src/types.js";
import { rankAugments } from "../../src/rules/augments.js";
import { makeChampion, makeGameState, makePlayer } from "../factories.js";

function makeDef(overrides: Partial<AugmentDef> = {}): AugmentDef {
  return {
    id: "def",
    name: "Def",
    damageTypes: [],
    tags: [],
    phase: "late",
    description: "",
    ...overrides,
  };
}

function catalogWith(champion = makeChampion()): Catalog {
  return { champions: new Map([[champion.name, champion]]), items: new Map() };
}

const adChampion = makeChampion({
  tags: ["Marksman"],
  stats: { attackDamage: 70, abilityPower: 0, armor: 21, magicResist: 30, hp: 600 },
});

describe("rankAugments", () => {
  it("returns [] for non-Mayhem states", () => {
    const state = makeGameState({ isMayhem: false, gameTimeSec: 2000 });
    expect(rankAugments(state, catalogWith(adChampion), [makeDef({ damageTypes: ["AD"] })])).toEqual([]);
  });

  it("ranks AD-fitting defs above AP-fitting ones for an AD champion", () => {
    const state = makeGameState({ isMayhem: true, gameTimeSec: 2000 });
    const defs = [
      makeDef({ id: "ap", damageTypes: ["AP"] }),
      makeDef({ id: "ad", damageTypes: ["AD"] }),
    ];
    const picks = rankAugments(state, catalogWith(adChampion), defs);
    expect(picks.map((pick) => pick.def.id)).toEqual(["ad", "ap"]);
    expect(picks[0]?.reason).toBe("damage_type_match");
  });

  it("scores early-phase defs higher than late-phase defs before 900s", () => {
    const state = makeGameState({ isMayhem: true, gameTimeSec: 500 });
    const defs = [
      makeDef({ id: "late", phase: "late" }),
      makeDef({ id: "early", phase: "early" }),
    ];
    const picks = rankAugments(state, catalogWith(adChampion), defs);
    expect(picks.map((pick) => pick.def.id)).toEqual(["early", "late"]);
    expect(picks[0]?.reason).toBe("phase_match");
  });

  it("scores Comeback-tagged defs higher when local gold is below the enemy average", () => {
    const localPlayer = makePlayer({ team: "blue", scores: { kills: 0, deaths: 0, assists: 0, creepScore: 0, totalGold: 1000 } });
    const state = makeGameState({
      isMayhem: true,
      gameTimeSec: 2000,
      localPlayer,
      players: [
        localPlayer,
        makePlayer({ team: "red", scores: { kills: 0, deaths: 0, assists: 0, creepScore: 0, totalGold: 5000 } }),
      ],
    });
    const defs = [
      makeDef({ id: "plain", phase: "early" }),
      makeDef({ id: "comeback", tags: ["Comeback"], phase: "early" }),
    ];
    const picks = rankAugments(state, catalogWith(makeChampion({ tags: [] })), defs);
    expect(picks.map((pick) => pick.def.id)).toEqual(["comeback", "plain"]);
    expect(picks[0]?.reason).toBe("comeback");
  });

  it("does not bonus Comeback-tagged defs when local gold is at or above the enemy average", () => {
    const localPlayer = makePlayer({ team: "blue", scores: { kills: 0, deaths: 0, assists: 0, creepScore: 0, totalGold: 5000 } });
    const state = makeGameState({
      isMayhem: true,
      gameTimeSec: 2000,
      localPlayer,
      players: [
        localPlayer,
        makePlayer({ team: "red", scores: { kills: 0, deaths: 0, assists: 0, creepScore: 0, totalGold: 1000 } }),
      ],
    });
    const defs = [
      makeDef({ id: "comeback", tags: ["Comeback"], phase: "early" }),
      makeDef({ id: "plain", phase: "early" }),
    ];
    const picks = rankAugments(state, catalogWith(makeChampion({ tags: [] })), defs);
    // Tie at 0: stable order preserves input order.
    expect(picks.map((pick) => pick.def.id)).toEqual(["comeback", "plain"]);
    expect(picks[0]?.score).toBe(0);
  });

  it("returns [] for empty defs", () => {
    const state = makeGameState({ isMayhem: true, gameTimeSec: 2000 });
    expect(rankAugments(state, catalogWith(adChampion), [])).toEqual([]);
  });

  it("returns at most 3 picks, and all defs when fewer than 3", () => {
    const state = makeGameState({ isMayhem: true, gameTimeSec: 2000 });
    const five = Array.from({ length: 5 }, (_, i) => makeDef({ id: `d${i}` }));
    expect(rankAugments(state, catalogWith(adChampion), five)).toHaveLength(3);
    expect(rankAugments(state, catalogWith(adChampion), five.slice(0, 2))).toHaveLength(2);
  });
});
