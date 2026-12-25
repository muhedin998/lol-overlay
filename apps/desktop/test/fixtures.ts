import {
  computeRecommendations,
  DEFAULT_SETTINGS,
  type AugmentDef,
  type Catalog,
  type ChampionInfo,
  type GameState,
  type ItemInfo,
  type PlayerState,
  type Settings,
} from "@lol/domain";
import type { OverlayState } from "@lol/ports";

function champion(overrides: Partial<ChampionInfo> = {}): ChampionInfo {
  return {
    name: "Ahri",
    tags: ["Mage"],
    stats: { attackDamage: 60, abilityPower: 300, armor: 21, magicResist: 30, hp: 582 },
    ...overrides,
  };
}

function item(id: number, name: string, tags: string[], goldTotal = 1000): ItemInfo {
  return { id, name, goldTotal, stats: {}, tags };
}

function player(overrides: Partial<PlayerState> = {}): PlayerState {
  return {
    championName: "Ahri",
    summonerName: "Player",
    team: "blue",
    level: 7,
    isDead: false,
    items: [],
    scores: { kills: 3, deaths: 1, assists: 5, creepScore: 42, totalGold: 0 },
    summonerSpells: [{ name: "Flash", cooldownRemainingSec: 0 }],
    ...overrides,
  };
}

export function makeCatalog(): Catalog {
  return {
    champions: new Map([
      ["Ahri", champion()],
      ["Yasuo", champion({ name: "Yasuo", tags: ["Fighter"], stats: { attackDamage: 350, abilityPower: 0, armor: 21, magicResist: 30, hp: 680 } })],
      ["LeBlanc", champion({ name: "LeBlanc", tags: ["Mage"], stats: { attackDamage: 60, abilityPower: 280, armor: 21, magicResist: 30, hp: 550 } })],
    ]),
    items: new Map([
      [1001, item(1001, "Luden's Tempest", ["AbilityPower"], 3200)],
      [1002, item(1002, "Rabadon's Deathcap", ["AbilityPower"], 3600)],
      [1003, item(1003, "Boots of Swiftness", ["Boots"], 1100)],
      [1004, item(1004, "Randuin's Omen", ["Health"], 3200)],
      [1005, item(1005, "Infinity Edge", ["Damage"], 3400)],
      [1006, item(1006, "Serpent's Fang", ["ArmorPenetration"], 3000)],
    ]),
  };
}

export const FIXTURE_AUGMENTS: AugmentDef[] = [
  {
    id: "fixture-augment",
    name: "Fixture Augment",
    damageTypes: ["AP"],
    tags: ["Mage"],
    phase: "early",
    description: "Fixture augment for renderer tests.",
  },
];

export function makeFixtureState(settings: Settings = DEFAULT_SETTINGS): OverlayState {
  const players: PlayerState[] = [
    player({ championName: "Ahri", summonerName: "Local", team: "blue" }),
    player({
      championName: "Yasuo",
      summonerName: "Enemy1",
      team: "red",
      isDead: true,
      scores: { kills: 1, deaths: 2, assists: 0, creepScore: 30, totalGold: 1800 },
    }),
    player({
      championName: "LeBlanc",
      summonerName: "Enemy2",
      team: "red",
      scores: { kills: 2, deaths: 1, assists: 1, creepScore: 35, totalGold: 2100 },
    }),
  ];
  const game: GameState = {
    gameTimeSec: 300,
    gameMode: "PRACTICE_GAME",
    queueId: null,
    isMayhem: true,
    localPlayer: players[0],
    players,
    events: [{ name: "DragonKill", timeSec: 200, team: "blue" }],
  };
  return {
    game,
    recommendations: computeRecommendations(game, makeCatalog(), FIXTURE_AUGMENTS),
    settings,
    // The app service has no cached-version accessor yet, so this is always null.
    ddragonVersion: null,
  };
}
