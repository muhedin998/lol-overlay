import type { ChampionInfo, GameState, ItemInfo, PlayerState } from "../src/types.js";

export function makeChampion(overrides: Partial<ChampionInfo> = {}): ChampionInfo {
  return {
    name: "Ahri",
    tags: [],
    stats: { attackDamage: 60, abilityPower: 0, armor: 21, magicResist: 30, hp: 582 },
    ...overrides,
  };
}

export function makeItem(overrides: Partial<ItemInfo> = {}): ItemInfo {
  return { id: 1, name: "Item", goldTotal: 1000, stats: {}, tags: [], ...overrides };
}

export function makePlayer(overrides: Partial<PlayerState> = {}): PlayerState {
  return {
    championName: "Ahri",
    summonerName: "Player",
    team: "blue",
    level: 1,
    isDead: false,
    items: [],
    scores: { kills: 0, deaths: 0, assists: 0, creepScore: 0, totalGold: 0 },
    summonerSpells: [],
    ...overrides,
  };
}

export function makeGameState(overrides: Partial<GameState> = {}): GameState {
  const players = overrides.players ?? [
    makePlayer({ summonerName: "Blue1", team: "blue" }),
    makePlayer({ summonerName: "Red1", team: "red" }),
  ];
  return {
    gameTimeSec: 0,
    gameMode: "CLASSIC",
    queueId: 420,
    isMayhem: false,
    localPlayer: overrides.localPlayer ?? players[0] ?? makePlayer(),
    players,
    events: [],
    ...overrides,
  };
}
