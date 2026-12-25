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

function normalizePlayer(raw: RawRecord): PlayerState {
  const items = Array.isArray(raw.items)
    ? raw.items.filter(isRecord).map((item) => ({
        itemId: num(item.itemID),
        displayName: str(item.displayName),
        price: num(item.price),
      }))
    : [];
  // The real API exposes no summoner-spell cooldowns; keep the field at 0.
  const spells = isRecord(raw.summonerSpells) ? raw.summonerSpells : {};
  const spell = (key: string) => {
    const entry = spells[key];
    return isRecord(entry) && typeof entry.displayName === "string"
      ? { name: entry.displayName, cooldownRemainingSec: 0 }
      : null;
  };
  const summonerSpells = [spell("summonerSpellOne"), spell("summonerSpellTwo")].filter(
    (entry): entry is NonNullable<typeof entry> => entry !== null,
  );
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
      totalGold: 0,
    },
    summonerSpells,
  };
}

function normalizeEvents(raw: unknown, players: PlayerState[]): GameEvent[] {
  if (!isRecord(raw) || !Array.isArray(raw.Events)) return [];
  // KillerName arrives without the riot tag ("EvoLuci4n" vs "EvoLuci4n#EUNE"),
  // so index by both the full name and the tag-stripped name.
  const bySummonerName = new Map<string, PlayerState>();
  for (const player of players) {
    bySummonerName.set(player.summonerName, player);
    bySummonerName.set(player.summonerName.split("#")[0], player);
  }
  const events: GameEvent[] = [];
  for (const entry of raw.Events) {
    if (!isRecord(entry) || typeof entry.EventName !== "string") continue;
    const event: GameEvent = { name: entry.EventName, timeSec: num(entry.EventTime) };
    const killer = typeof entry.KillerName === "string" ? bySummonerName.get(entry.KillerName) : undefined;
    if (killer) {
      event.team = killer.team;
      event.championName = killer.championName;
    }
    events.push(event);
  }
  return events;
}

export function normalizeLiveData(input: {
  playerlist: unknown;
  activeplayer: unknown;
  events: unknown;
  gameTimeSec: number;
  isMayhem: boolean;
  gameMode: string;
}): GameState | null {
  if (!Array.isArray(input.playerlist) || !isRecord(input.activeplayer)) return null;
  const activeplayer = input.activeplayer;
  const players = input.playerlist.filter(isRecord).map(normalizePlayer);
  if (players.length === 0) return null;

  // Only the local player has a gold figure: activeplayer.currentGold.
  // Match by summonerName, falling back to riotId.
  const matchedIndex = players.findIndex(
    (player) =>
      (typeof activeplayer.summonerName === "string" &&
        player.summonerName === activeplayer.summonerName) ||
      (typeof activeplayer.riotId === "string" &&
        player.summonerName === activeplayer.riotId),
  );
  const localIndex = matchedIndex >= 0 ? matchedIndex : 0;
  if (matchedIndex >= 0) {
    players[matchedIndex] = {
      ...players[matchedIndex]!,
      scores: { ...players[matchedIndex]!.scores, totalGold: num(activeplayer.currentGold) },
    };
  }

  return {
    gameTimeSec: input.gameTimeSec,
    gameMode: input.gameMode,
    queueId: null,
    isMayhem: input.isMayhem,
    localPlayer: players[localIndex]!,
    players,
    events: normalizeEvents(input.events, players),
  };
}
