import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { detectMayhem, normalizeAllGame } from "../src/normalize.js";

const FIXTURE_DIR = join(process.cwd(), "fixtures");
const sr = JSON.parse(readFileSync(join(FIXTURE_DIR, "sr-allgame.json"), "utf8"));
const mayhem = JSON.parse(readFileSync(join(FIXTURE_DIR, "mayhem-allgame.json"), "utf8"));

const NOW = 1764000000000;

describe("normalizeAllGame", () => {
  it("maps the SR fixture's gameData fields", () => {
    const state = normalizeAllGame(sr, NOW);
    expect(state).not.toBeNull();
    expect(state!.gameTimeSec).toBe(1234.5);
    expect(state!.gameMode).toBe("CLASSIC");
    expect(state!.queueId).toBe(420);
    expect(state!.isMayhem).toBe(false);
    expect(state!.players).toHaveLength(10);
  });

  it("picks the local player by matching localPlayer.summonerName", () => {
    const state = normalizeAllGame(sr, NOW)!;
    expect(state.localPlayer.summonerName).toBe("Muhed");
    expect(state.localPlayer.championName).toBe("Ahri");
    expect(state.localPlayer).toBe(state.players[0]);
  });

  it("maps items with itemID -> itemId and maps scores", () => {
    const local = normalizeAllGame(sr, NOW)!.localPlayer;
    expect(local.items[0]).toEqual({
      itemId: 3152,
      displayName: "Zhonya's Hourglass",
      price: 3250,
    });
    expect(local.scores).toEqual({
      kills: 4,
      deaths: 2,
      assists: 6,
      creepScore: 112,
      totalGold: 7800,
    });
  });

  it("maps ORDER -> blue and CHAOS -> red", () => {
    const state = normalizeAllGame(sr, NOW)!;
    expect(state.players.find((p) => p.summonerName === "Muhed")!.team).toBe("blue");
    expect(state.players.find((p) => p.summonerName === "Rook")!.team).toBe("red");
  });

  it("converts cooldownExpires epoch ms to remaining seconds, clamped at 0", () => {
    const state = normalizeAllGame(sr, NOW)!;
    const flash = state.localPlayer.summonerSpells.find((s) => s.name === "SummonerFlash")!;
    expect(flash.cooldownRemainingSec).toBe(12);
    const ignite = state.localPlayer.summonerSpells.find((s) => s.name === "SummonerDot")!;
    expect(ignite.cooldownRemainingSec).toBe(0);
    const smite = state.players
      .find((p) => p.summonerName === "Kira")!
      .summonerSpells.find((s) => s.name === "SummonerSmite")!;
    expect(smite.cooldownRemainingSec).toBe(0); // expires in the past vs NOW
  });

  it("maps events and ignores unknown fields", () => {
    const state = normalizeAllGame(sr, NOW)!;
    expect(state.events).toHaveLength(6);
    expect(state.events[0]).toEqual({ name: "FirstBlood", timeSec: 218.4, team: "blue", championName: "Ahri" });
    expect(state.events[3]).toEqual({ name: "TurretKilled", timeSec: 612.3, team: "blue", championName: "Jinx" });
  });

  it("derives team/championName from KillerName and omits them for unknown killers", () => {
    const state = normalizeAllGame(
      {
        gameData: { gameTime: 10 },
        playerList: [{ championName: "Ahri", summonerName: "Muhed", team: "ORDER" }],
        events: { EventList: [{ EventName: "ChampionKill", EventTime: 5, KillerName: "Ghost" }] },
      },
      NOW,
    )!;
    expect(state.events).toEqual([{ name: "ChampionKill", timeSec: 5 }]);
  });

  it("returns null for NaN or infinite gameTime", () => {
    const base = { playerList: [{ championName: "Ahri", summonerName: "Muhed", team: "ORDER" }] };
    expect(normalizeAllGame({ ...base, gameData: { gameTime: Number.NaN } })).toBeNull();
    expect(normalizeAllGame({ ...base, gameData: { gameTime: Infinity } })).toBeNull();
  });

  it("returns null when gameData or playerList is missing", () => {
    expect(normalizeAllGame({ playerList: [] })).toBeNull();
    expect(normalizeAllGame({ gameData: { gameTime: 1 } })).toBeNull();
    expect(normalizeAllGame({ gameData: {}, playerList: [] })).toBeNull();
    expect(normalizeAllGame(null)).toBeNull();
    expect(normalizeAllGame("nope")).toBeNull();
    expect(normalizeAllGame([])).toBeNull();
  });

  it("defaults a player entry missing items to items: []", () => {
    const raw = {
      gameData: { gameTime: 10, gameMode: "CLASSIC", queueId: 420 },
      playerList: [{ championName: "Ahri", summonerName: "Muhed", team: "ORDER" }],
    };
    const state = normalizeAllGame(raw, NOW);
    expect(state).not.toBeNull();
    expect(state!.players[0].items).toEqual([]);
    expect(state!.players[0].summonerSpells).toEqual([]);
    expect(state!.players[0].scores).toEqual({
      kills: 0,
      deaths: 0,
      assists: 0,
      creepScore: 0,
      totalGold: 0,
    });
    expect(state!.events).toEqual([]);
    expect(state!.localPlayer).toBe(state!.players[0]);
  });

  it("flags the Mayhem fixture as mayhem", () => {
    const state = normalizeAllGame(mayhem, NOW)!;
    expect(state.gameMode).toBe("ARAM");
    expect(state.queueId).toBe(1800);
    expect(state.isMayhem).toBe(true);
    expect(state.localPlayer.championName).toBe("Vi");
  });
});

describe("detectMayhem", () => {
  it("is true for the Mayhem fixture and false for the SR fixture", () => {
    expect(detectMayhem(mayhem.gameData)).toBe(true);
    expect(detectMayhem(sr.gameData)).toBe(false);
  });

  it("requires both gameMode ARAM and queueId 1800", () => {
    expect(detectMayhem({ gameMode: "ARAM", queueId: 420 })).toBe(false);
    expect(detectMayhem({ gameMode: "CLASSIC", queueId: 1800 })).toBe(false);
    expect(detectMayhem({})).toBe(false);
  });
});
