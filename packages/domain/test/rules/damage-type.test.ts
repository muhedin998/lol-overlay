import { describe, expect, it } from "vitest";
import { classifyDamageType } from "../../src/rules/damage-type.js";
import { makeChampion } from "../factories.js";

describe("classifyDamageType", () => {
  it("returns TANK when the champion has the Tank tag", () => {
    expect(classifyDamageType(makeChampion({ tags: ["Tank", "Fighter"] }))).toBe("TANK");
  });

  it("returns AP when the champion has the Mage tag", () => {
    expect(classifyDamageType(makeChampion({ tags: ["Mage"], stats: { attackDamage: 55, abilityPower: 0, armor: 21, magicResist: 30, hp: 550 } }))).toBe("AP");
  });

  it("returns AD for attackDamage >= 60 with no Mage tag", () => {
    expect(classifyDamageType(makeChampion({ tags: ["Marksman"], stats: { attackDamage: 60, abilityPower: 0, armor: 21, magicResist: 30, hp: 600 } }))).toBe("AD");
  });

  it("returns TANK for an unknown champion (not in catalog) without throwing", () => {
    expect(() => classifyDamageType(undefined as unknown as Parameters<typeof classifyDamageType>[0])).not.toThrow();
    expect(classifyDamageType(undefined as unknown as Parameters<typeof classifyDamageType>[0])).toBe("TANK");
  });
});
