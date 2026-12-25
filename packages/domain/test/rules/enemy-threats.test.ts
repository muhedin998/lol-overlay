import { describe, expect, it } from "vitest";
import { computeEnemyThreats } from "../../src/rules/enemy-threats.js";
import { makeGameState, makePlayer } from "../factories.js";

describe("computeEnemyThreats", () => {
  it("returns only the opposite team, dead first then by champion name", () => {
    const local = makePlayer({ championName: "Ahri", team: "blue" });
    const state = makeGameState({
      localPlayer: local,
      players: [
        local,
        makePlayer({ championName: "Zed", team: "blue" }),
        makePlayer({ championName: "Teemo", team: "red", isDead: false }),
        makePlayer({ championName: "Jinx", team: "red", isDead: true }),
        makePlayer({ championName: "Ahri", team: "red", isDead: false }),
      ],
    });
    const threats = computeEnemyThreats(state);
    expect(threats.map((t) => t.championName)).toEqual(["Jinx", "Ahri", "Teemo"]);
    expect(threats[0]?.isDead).toBe(true);
    expect(threats.map((t) => t.championName)).not.toContain("Zed");
  });

  it("lists summoner spells as-is, including those on cooldown", () => {
    const local = makePlayer({ championName: "Ahri", team: "blue" });
    const state = makeGameState({
      localPlayer: local,
      players: [
        local,
        makePlayer({
          championName: "Jinx",
          team: "red",
          summonerSpells: [
            { name: "Flash", cooldownRemainingSec: 120 },
            { name: "Heal", cooldownRemainingSec: 0 },
          ],
        }),
      ],
    });
    expect(computeEnemyThreats(state)).toEqual([
      {
        championName: "Jinx",
        isDead: false,
        summonerSpells: [
          { name: "Flash", cooldownRemainingSec: 120 },
          { name: "Heal", cooldownRemainingSec: 0 },
        ],
      },
    ]);
  });
});
