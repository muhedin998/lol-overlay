import { describe, expect, it } from "vitest";
import { loadAugments } from "../src/augments.js";

describe("loadAugments", () => {
  it("loads the domain augments.json as AugmentDef entries", () => {
    const augments = loadAugments();
    expect(augments.length).toBeGreaterThan(0);
    expect(augments[0]).toMatchObject({
      id: expect.any(String),
      name: expect.any(String),
      damageTypes: expect.any(Array),
      tags: expect.any(Array),
      phase: expect.stringMatching(/^(early|mid|late)$/),
      description: expect.any(String),
    });
  });
});
