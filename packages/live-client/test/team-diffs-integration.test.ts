import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { computeTeamDiffs } from "@lol/domain";
import { normalizeAllGame } from "../src/normalize.js";

const FIXTURE_DIR = join(process.cwd(), "fixtures");
const load = (name: string): unknown => JSON.parse(readFileSync(join(FIXTURE_DIR, name), "utf8"));

describe("normalizeAllGame -> computeTeamDiffs", () => {
  it("yields non-zero tower, dragon, and baron diffs from the SR fixture", () => {
    const state = normalizeAllGame(load("sr-allgame.json"), 1764000000000);
    expect(state).not.toBeNull();
    const diffs = computeTeamDiffs(state!);
    expect(diffs.towerDiff).toBe(1); // Boro (blue) TurretKilled
    expect(diffs.dragonDiff).toBe(1); // Dune (blue) DragonKill
    expect(diffs.baronDiff).toBe(1); // Kira (blue) BaronKill
  });

  it("yields a non-zero tower diff from the Mayhem fixture", () => {
    const state = normalizeAllGame(load("mayhem-allgame.json"), 1764000000000);
    expect(state).not.toBeNull();
    expect(computeTeamDiffs(state!).towerDiff).toBe(1); // Muhed (blue) TurretKilled
  });
});
