import type { Catalog, DamageType, GameState, ItemInfo, NextItemRecommendation } from "../types.js";
import { classifyDamageType } from "./damage-type.js";

// Enemy base stats sit near armor 21 / magicResist 30; above these the
// variable slot switches to penetration instead of the standard core item.
const HIGH_ARMOR = 35;
const HIGH_MAGIC_RESIST = 40;
const EARLY_BOOTS_SEC = 600;

const CORE_TAG: Record<DamageType, string> = { AD: "Damage", AP: "AbilityPower", TANK: "Health" };
const CORE_REASON: Record<DamageType, string> = {
  AD: "core_damage",
  AP: "core_ability_power",
  TANK: "core_health",
};

function enemyDefense(state: GameState, catalog: Catalog): { armor: number; magicResist: number } {
  const enemies = state.players.filter(
    (player) => player.team !== state.localPlayer.team && catalog.champions.has(player.championName),
  );
  if (enemies.length === 0) return { armor: 0, magicResist: 0 };
  const averages = enemies.reduce(
    (totals, player) => {
      const base = catalog.champions.get(player.championName)!;
      for (const owned of player.items) {
        const item = catalog.items.get(owned.itemId);
        if (item) {
          totals.armor += item.stats.Armor ?? 0;
          totals.magicResist += item.stats.MagicResist ?? 0;
        }
      }
      return { armor: totals.armor + base.stats.armor, magicResist: totals.magicResist + base.stats.magicResist };
    },
    { armor: 0, magicResist: 0 },
  );
  return { armor: averages.armor / enemies.length, magicResist: averages.magicResist / enemies.length };
}

function templateFor(damageType: DamageType, highDefense: boolean): string[] {
  const variable = highDefense ? "ArmorPenetration" : CORE_TAG[damageType];
  return [CORE_TAG[damageType], variable, CORE_TAG[damageType], CORE_TAG[damageType]];
}

export function computeBuildPath(state: GameState, catalog: Catalog): ItemInfo[] {
  const damageType = classifyDamageType(catalog.champions.get(state.localPlayer.championName));
  const defense = enemyDefense(state, catalog);
  const selectors = templateFor(damageType, defense.armor >= HIGH_ARMOR || defense.magicResist >= HIGH_MAGIC_RESIST);
  // Boots early in the game, otherwise last.
  if (state.gameTimeSec < EARLY_BOOTS_SEC) selectors.splice(1, 0, "Boots");
  else selectors.push("Boots");

  const used = new Set<number>();
  const path: ItemInfo[] = [];
  for (const tag of selectors) {
    // Prefer the priciest unused item with the tag: tag-first-match in
    // catalog order would recommend a Long Sword at 30 minutes.
    const item = [...catalog.items.values()]
      .filter((candidate) => !used.has(candidate.id) && candidate.tags.includes(tag))
      .sort((a, b) => b.goldTotal - a.goldTotal)[0];
    if (item) {
      used.add(item.id);
      path.push(item);
    }
  }
  return path;
}

export function computeNextItem(state: GameState, catalog: Catalog): NextItemRecommendation | null {
  const owned = new Set(state.localPlayer.items.map((item) => item.itemId));
  const item = computeBuildPath(state, catalog).find((candidate) => !owned.has(candidate.id));
  if (!item) return null;

  const damageType = classifyDamageType(catalog.champions.get(state.localPlayer.championName));
  const reason = item.tags.includes("Boots")
    ? state.gameTimeSec < EARLY_BOOTS_SEC
      ? "early_game_boots"
      : "boots"
    : item.tags.includes("ArmorPenetration")
      ? enemyDefense(state, catalog).magicResist >= HIGH_MAGIC_RESIST
        ? "enemy_magic_resist_high"
        : "enemy_armor_high"
      : CORE_REASON[damageType];
  return {
    item,
    reason,
    affordable: state.localPlayer.scores.totalGold >= item.goldTotal,
  };
}
