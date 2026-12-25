import { describe, expect, it } from "vitest";
import { AUGMENTS } from "../src/augments.js";

describe("AUGMENTS", () => {
  it("loads the domain augments.json as AugmentDef entries", () => {
    expect(AUGMENTS.length).toBeGreaterThan(0);
    expect(AUGMENTS[0]).toMatchObject({
      id: expect.any(String),
      name: expect.any(String),
      damageTypes: expect.any(Array),
      tags: expect.any(Array),
      phase: expect.stringMatching(/^(early|mid|late)$/),
      description: expect.any(String),
    });
  });
});
