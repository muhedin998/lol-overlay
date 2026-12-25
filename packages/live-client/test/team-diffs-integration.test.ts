import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { computeTeamDiffs } from "@lol/domain";
import { normalizeLiveData } from "../src/normalize.js";

const FIXTURE_DIR = join(process.cwd(), "fixtures");
const load = (name: string): unknown => JSON.parse(readFileSync(join(FIXTURE_DIR, name), "utf8"));

function realState() {
  return normalizeLiveData({
    playerlist: load("playerlist.json"),
    activeplayer: load("activeplayer.json"),
    events: load("eventdata.json"),
    gameTimeSec: 136.44,
    isMayhem: false,
    gameMode: "UNKNOWN",
  });
}

describe("normalizeLiveData -> computeTeamDiffs", () => {
  it("yields the estimated gold diff and kill diff from the real capture", () => {
    const state = realState();
    expect(state).not.toBeNull();
    // Blue estimate 1830 (items 900 + CS 30*21 + 1 kill*300) minus red
    // estimate 2690 (items 1900 + CS 40*21).
    expect(computeTeamDiffs(state!).goldDiff).toBe(-860);
    expect(computeTeamDiffs(state!).killDiff).toBe(1);
  });

  it("yields zero objective diffs: the capture contains no tower/dragon/baron events", () => {
    const diffs = computeTeamDiffs(realState()!);
    expect(diffs.towerDiff).toBe(0);
    expect(diffs.dragonDiff).toBe(0);
    expect(diffs.baronDiff).toBe(0);
  });
});
