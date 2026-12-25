import type { GameEvent, GameState, PlayerState } from "@lol/domain";

type RawRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is RawRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const num = (value: unknown, fallback = 0): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const str = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : fallback;

const bool = (value: unknown, fallback = false): boolean =>
  typeof value === "boolean" ? value : fallback;

// shortcut: synthetic-only values (docs/probe-findings.md is UNVERIFIED);
// a real capture may need this one function changed.
export function detectMayhem(gameData: Record<string, unknown>): boolean {
  return gameData.gameMode === "ARAM" && gameData.queueId === 1800;
}

function normalizePlayer(raw: RawRecord, now: number): PlayerState {
  const items = Array.isArray(raw.items)
    ? raw.items.filter(isRecord).map((item) => ({
        itemId: num(item.itemID),
        displayName: str(item.displayName),
        price: num(item.price),
      }))
    : [];
  const summonerSpells = Array.isArray(raw.summonerSpells)
    ? raw.summonerSpells.filter(isRecord).map((spell) => ({
        name: str(spell.name),
        cooldownRemainingSec: Math.max(
          0,
          Math.round((num(spell.cooldownExpires) - now) / 1000),
        ),
      }))
    : [];
  const scores = isRecord(raw.scores) ? raw.scores : {};
  return {
    championName: str(raw.championName),
    summonerName: str(raw.summonerName),
    team: raw.team === "CHAOS" ? "red" : "blue",
    level: num(raw.level),
    isDead: bool(raw.isDead),
    items,
    scores: {
      kills: num(scores.kills),
      deaths: num(scores.deaths),
      assists: num(scores.assists),
      creepScore: num(scores.creepScore),
      totalGold: num(scores.totalGold),
    },
    summonerSpells,
  };
}

function normalizeEvents(raw: RawRecord): GameEvent[] {
  if (!isRecord(raw.events) || !Array.isArray(raw.events.EventList)) return [];
  const events: GameEvent[] = [];
  for (const entry of raw.events.EventList) {
    if (!isRecord(entry) || typeof entry.EventName !== "string") continue;
    events.push({ name: entry.EventName, timeSec: num(entry.EventTime) });
  }
  return events;
}

export function normalizeAllGame(raw: unknown, now: number = Date.now()): GameState | null {
  if (!isRecord(raw)) return null;
  const gameData = raw.gameData;
  if (!isRecord(gameData) || typeof gameData.gameTime !== "number") return null;
  if (!Array.isArray(raw.playerList)) return null;
  const players = raw.playerList.filter(isRecord).map((player) => normalizePlayer(player, now));
  if (players.length === 0) return null;

  const localName = isRecord(raw.localPlayer) ? raw.localPlayer.summonerName : undefined;
  const localPlayer =
    typeof localName === "string"
      ? (players.find((player) => player.summonerName === localName) ?? players[0])
      : players[0];

  return {
    gameTimeSec: gameData.gameTime,
    gameMode: str(gameData.gameMode),
    queueId: typeof gameData.queueId === "number" ? gameData.queueId : null,
    isMayhem: detectMayhem(gameData),
    localPlayer,
    players,
    events: normalizeEvents(raw),
  };
}
