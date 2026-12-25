import { describe, expect, it } from "vitest";
import { isValidGameDataJson, parseCatalog } from "../src/parse.js";

const championJson = {
  version: "15.1.1",
  data: {
    Ahri: {
      id: "Ahri",
      name: "Ahri",
      tags: ["Mage", "Assassin"],
      stats: { attackdamage: 60, armor: 21, spellblock: 30, hp: 582 },
    },
  },
};

const itemJson = {
  version: "15.1.1",
  data: {
    "1001": {
      id: "1001",
      name: "B.F. Sword",
      gold: { total: 1100 },
      stats: { AttackDamage: 15 },
      tags: ["Damage"],
    },
  },
};

describe("parseCatalog", () => {
  it("parses a champion entry keyed by name with mapped stats", () => {
    const catalog = parseCatalog(championJson, itemJson);
    expect(catalog.champions.get("Ahri")).toEqual({
      name: "Ahri",
      tags: ["Mage", "Assassin"],
      stats: { attackDamage: 60, abilityPower: 0, armor: 21, magicResist: 30, hp: 582 },
    });
  });

  it("parses an item entry keyed by numeric id", () => {
    const catalog = parseCatalog(championJson, itemJson);
    expect(catalog.items.get(1001)).toEqual({
      id: 1001,
      name: "B.F. Sword",
      goldTotal: 1100,
      stats: { AttackDamage: 15 },
      tags: ["Damage"],
    });
  });

  it("defaults goldTotal to 0 when gold is missing", () => {
    const noGold = { data: { "2000": { id: "2000", name: "Ward", stats: {}, tags: [] } } };
    expect(parseCatalog(championJson, noGold).items.get(2000)?.goldTotal).toBe(0);
  });

  it("skips entries missing name or id", () => {
    const messy = {
      data: {
        NoName: { id: "NoName", tags: [], stats: {} },
        NoId: { name: "NoId", tags: [], stats: {} },
      },
    };
    const catalog = parseCatalog(messy, { data: {} });
    expect(catalog.champions.size).toBe(0);
  });

  it("throws on an array data payload instead of yielding an empty catalog", () => {
    expect(() => parseCatalog({ data: [] }, itemJson)).toThrowError("invalid Data Dragon payload");
    expect(() => parseCatalog(championJson, { data: [] })).toThrowError("invalid Data Dragon payload");
    expect(isValidGameDataJson({ data: [] })).toBe(false);
  });

  it("throws on a payload missing the data key", () => {
    expect(() => parseCatalog({ version: "15.1.1" }, itemJson)).toThrowError(
      "invalid Data Dragon payload",
    );
    expect(() => parseCatalog(championJson, {})).toThrowError(
      "invalid Data Dragon payload",
    );
  });
});
