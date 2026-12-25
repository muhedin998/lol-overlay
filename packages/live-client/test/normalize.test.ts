import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { normalizeLiveData } from "../src/normalize.js";

const FIXTURE_DIR = join(process.cwd(), "fixtures");
const load = (name: string): unknown => JSON.parse(readFileSync(join(FIXTURE_DIR, name), "utf8"));

const playerlist = load("playerlist.json");
const activeplayer = load("activeplayer.json");
const events = load("eventdata.json");

const INPUT = {
  playerlist,
  activeplayer,
  events,
  gameTimeSec: 136.5,
  isMayhem: false,
  gameMode: "CLASSIC",
} as const;

describe("normalizeLiveData", () => {
  it("maps the real playerlist/activeplayer/eventdata fixtures", () => {
    const state = normalizeLiveData(INPUT);
    expect(state).not.toBeNull();
    expect(state!.gameTimeSec).toBe(136.5);
    expect(state!.gameMode).toBe("CLASSIC");
    expect(state!.queueId).toBeNull();
    expect(state!.isMayhem).toBe(false);
    expect(state!.players).toHaveLength(7);
  });

  it("picks the local player by matching activeplayer.summonerName", () => {
    const state = normalizeLiveData(INPUT)!;
    expect(state.localPlayer.summonerName).toBe("EvoLuci4n#EUNE");
    expect(state.localPlayer.championName).toBe("Riven");
    expect(state.localPlayer).toBe(state.players[0]);
  });

  it("gives only the local player totalGold, from activeplayer.currentGold", () => {
    const state = normalizeLiveData(INPUT)!;
    expect(state.localPlayer.scores.totalGold).toBe(934.8018798828125);
    for (const player of state.players.slice(1)) {
      expect(player.scores.totalGold, player.summonerName).toBe(0);
    }
  });

  it("maps items with itemID -> itemId, displayName, price (missing price -> 0)", () => {
    const local = normalizeLiveData(INPUT)!.localPlayer;
    expect(local.items[0]).toEqual({ itemId: 1055, displayName: "Doran's Blade", price: 450 });
    const state = normalizeLiveData({
      ...INPUT,
      playerlist: [
        {
          championName: "Ahri",
          summonerName: "Muhed",
          team: "ORDER",
          items: [{ itemID: 1, displayName: "Mystery" }],
        },
      ],
      activeplayer: { summonerName: "Muhed", currentGold: 10 },
    })!;
    expect(state.localPlayer.items).toEqual([{ itemId: 1, displayName: "Mystery", price: 0 }]);
  });

  it("maps scores from the playerlist entry", () => {
    const local = normalizeLiveData(INPUT)!.localPlayer;
    expect(local.scores).toEqual({
      kills: 1,
      deaths: 0,
      assists: 0,
      creepScore: 10,
      totalGold: 934.8018798828125,
    });
  });

  it("maps ORDER -> blue and CHAOS -> red, unknown team -> blue", () => {
    const state = normalizeLiveData(INPUT)!;
    expect(state.players.find((p) => p.summonerName === "EvoLuci4n#EUNE")!.team).toBe("blue");
    expect(state.players.find((p) => p.summonerName === "Lulu Bot")!.team).toBe("red");
    const odd = normalizeLiveData({
      ...INPUT,
      playerlist: [{ championName: "Ahri", summonerName: "Muhed", team: "PURPLE" }],
      activeplayer: { summonerName: "Muhed", currentGold: 0 },
    })!;
    expect(odd.localPlayer.team).toBe("blue");
  });

  it("maps summoner spells from the spell object with cooldown always 0", () => {
    const local = normalizeLiveData(INPUT)!.localPlayer;
    expect(local.summonerSpells).toEqual([
      { name: "Ignite", cooldownRemainingSec: 0 },
      { name: "Flash", cooldownRemainingSec: 0 },
    ]);
  });

  it("maps events, omitting team/championName for unknown killers and Recipient events", () => {
    const state = normalizeLiveData(INPUT)!;
    expect(state.events.map((event) => event.name)).toEqual([
      "GameStart",
      "MinionsSpawning",
      "ChampionKill",
      "FirstBlood",
    ]);
    // KillerName "EvoLuci4n" matches playerlist summonerName "EvoLuci4n#EUNE"
    // once the riot tag is stripped, so team/championName are derived.
    expect(state.events[2]).toEqual({
      name: "ChampionKill",
      timeSec: expect.closeTo(136.443909, 5),
      team: "blue",
      championName: "Riven",
    });
    expect(state.events[3]).toEqual({ name: "FirstBlood", timeSec: expect.closeTo(136.443909, 5) });
  });

  it("derives team/championName from a KillerName that matches a player", () => {
    const state = normalizeLiveData({
      playerlist: [{ championName: "Ahri", summonerName: "Muhed", team: "ORDER" }],
      activeplayer: { summonerName: "Muhed", currentGold: 0 },
      events: { Events: [{ EventName: "ChampionKill", EventTime: 5, KillerName: "Muhed" }] },
      gameTimeSec: 10,
      isMayhem: true,
      gameMode: "ARAM",
    })!;
    expect(state.events).toEqual([{ name: "ChampionKill", timeSec: 5, team: "blue", championName: "Ahri" }]);
    expect(state.isMayhem).toBe(true);
    expect(state.gameMode).toBe("ARAM");
  });

  it("falls back to players[0] when activeplayer matches no playerlist entry", () => {
    const state = normalizeLiveData({ ...INPUT, activeplayer: { summonerName: "Nobody", riotId: "Nobody#EU", currentGold: 999 } })!;
    expect(state.localPlayer).toBe(state.players[0]);
    expect(state.localPlayer.scores.totalGold).toBe(0);
  });

  it("matches the local player by riotId fallback", () => {
    const state = normalizeLiveData({ ...INPUT, activeplayer: { riotId: "EvoLuci4n#EUNE", currentGold: 42 } })!;
    expect(state.localPlayer.summonerName).toBe("EvoLuci4n#EUNE");
    expect(state.localPlayer.scores.totalGold).toBe(42);
  });

  it("returns null for a non-array playerlist or missing activeplayer", () => {
    expect(normalizeLiveData({ ...INPUT, playerlist: {} })).toBeNull();
    expect(normalizeLiveData({ ...INPUT, playerlist: "nope" })).toBeNull();
    expect(normalizeLiveData({ ...INPUT, playerlist: [] })).toBeNull();
    expect(normalizeLiveData({ ...INPUT, activeplayer: null })).toBeNull();
    expect(normalizeLiveData({ ...INPUT, activeplayer: undefined })).toBeNull();
    expect(normalizeLiveData({ ...INPUT, activeplayer: "nope" })).toBeNull();
  });

  it("defaults a player entry missing items/spells/scores and tolerates bad events", () => {
    const state = normalizeLiveData({
      playerlist: [{ championName: "Ahri", summonerName: "Muhed", team: "ORDER" }],
      activeplayer: { summonerName: "Muhed", currentGold: 5 },
      events: { Events: "not-an-array" },
      gameTimeSec: 0,
      isMayhem: false,
      gameMode: "UNKNOWN",
    })!;
    expect(state.players[0].items).toEqual([]);
    expect(state.players[0].summonerSpells).toEqual([]);
    expect(state.players[0].scores).toEqual({ kills: 0, deaths: 0, assists: 0, creepScore: 0, totalGold: 5 });
    expect(state.events).toEqual([]);
  });
});
