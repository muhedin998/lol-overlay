export type TeamId = "blue" | "red";

export interface ItemState {
  itemId: number;
  displayName: string;
  price: number;
}

export interface SummonerSpellState {
  name: string;
  cooldownRemainingSec: number;
}

export interface PlayerState {
  championName: string;
  summonerName: string;
  team: TeamId;
  level: number;
  isDead: boolean;
  items: ItemState[];
  scores: {
    kills: number;
    deaths: number;
    assists: number;
    creepScore: number;
    totalGold: number;
  };
  summonerSpells: SummonerSpellState[];
}

export interface GameEvent {
  name: string;
  timeSec: number;
  team?: TeamId;
  championName?: string;
}

export interface GameState {
  gameTimeSec: number;
  gameMode: string;
  queueId: number | null;
  isMayhem: boolean;
  localPlayer: PlayerState;
  players: PlayerState[];
  events: GameEvent[];
}

export interface ChampionInfo {
  name: string;
  tags: string[];
  stats: {
    attackDamage: number;
    abilityPower: number;
    armor: number;
    magicResist: number;
    hp: number;
  };
}

export interface ItemInfo {
  id: number;
  name: string;
  goldTotal: number;
  stats: Record<string, number>;
  tags: string[];
}

export interface Catalog {
  champions: Map<string, ChampionInfo>;
  items: Map<number, ItemInfo>;
}

export type DamageType = "AD" | "AP" | "TANK";

export interface AugmentDef {
  id: string;
  name: string;
  damageTypes: DamageType[];
  tags: string[];
  phase: "early" | "mid" | "late";
  description: string;
}

export interface TeamDiffs {
  goldDiff: number;
  killDiff: number;
  towerDiff: number;
  dragonDiff: number;
  baronDiff: number;
}

export interface NextItemRecommendation {
  item: ItemInfo;
  reason: string;
  affordable: boolean;
}

export interface AugmentPick {
  def: AugmentDef;
  score: number;
  reason: string;
}

export interface EnemyThreat {
  championName: string;
  isDead: boolean;
  summonerSpells: SummonerSpellState[];
}

export interface ObjectiveCountdown {
  kind: "dragon" | "baron" | "riftHerald";
  readyAtSec: number;
  secondsRemaining: number;
}

export interface Recommendations {
  diffs: TeamDiffs;
  objectives: ObjectiveCountdown[];
  nextItem: NextItemRecommendation | null;
  buildPath: ItemInfo[];
  augmentPicks: AugmentPick[];
  enemyThreats: EnemyThreat[];
}
