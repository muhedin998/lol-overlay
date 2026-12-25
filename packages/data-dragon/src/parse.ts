import type { Catalog, ChampionInfo, ItemInfo } from "@lol/domain";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function num(value: unknown): number {
  return typeof value === "number" ? value : 0;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

export function isValidGameDataJson(payload: unknown): boolean {
  return isRecord(payload) && isRecord(payload.data) && !Array.isArray(payload.data);
}

function dataOf(payload: unknown): Record<string, unknown> {
  if (!isRecord(payload) || !isRecord(payload.data)) {
    throw new Error("invalid Data Dragon payload");
  }
  return payload.data;
}

function parseChampion(entry: Record<string, unknown>): ChampionInfo | null {
  if (typeof entry.name !== "string" || typeof entry.id !== "string") return null;
  const stats = isRecord(entry.stats) ? entry.stats : {};
  return {
    name: entry.name,
    tags: stringList(entry.tags),
    stats: {
      attackDamage: num(stats.attackdamage),
      abilityPower: 0, // Data Dragon has no AP stat; Task 8 classifies via tags + attackDamage.
      armor: num(stats.armor),
      magicResist: num(stats.spellblock),
      hp: num(stats.hp),
    },
  };
}

function parseItem(key: string, entry: Record<string, unknown>): ItemInfo | null {
  if (typeof entry.name !== "string") return null;
  const id = Number(entry.id ?? key);
  if (!Number.isFinite(id)) return null;
  const rawStats = isRecord(entry.stats) ? entry.stats : {};
  const stats: Record<string, number> = {};
  for (const [stat, value] of Object.entries(rawStats)) {
    if (typeof value === "number") stats[stat] = value;
  }
  return {
    id,
    name: entry.name,
    goldTotal: isRecord(entry.gold) ? num(entry.gold.total) : 0,
    stats,
    tags: stringList(entry.tags),
  };
}

export function parseCatalog(championJson: unknown, itemJson: unknown): Catalog {
  const champions = new Map<string, ChampionInfo>();
  for (const entry of Object.values(dataOf(championJson))) {
    if (!isRecord(entry)) continue;
    const champion = parseChampion(entry);
    if (champion) champions.set(champion.name, champion);
  }
  const items = new Map<number, ItemInfo>();
  for (const [key, entry] of Object.entries(dataOf(itemJson))) {
    if (!isRecord(entry)) continue;
    const item = parseItem(key, entry);
    if (item) items.set(item.id, item);
  }
  return { champions, items };
}
