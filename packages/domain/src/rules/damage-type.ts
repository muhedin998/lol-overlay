import type { ChampionInfo, DamageType } from "../types.js";

// Data Dragon exposes no AP stat, so classify via tags + base attack damage.
// Priority: Tank -> Mage (AP) -> high attack damage (AD) -> TANK fallback
// for unknown/unclassifiable champions, never throwing.
export function classifyDamageType(champion: ChampionInfo | undefined | null): DamageType {
  if (!champion) return "TANK";
  if (champion.tags.includes("Tank")) return "TANK";
  if (champion.tags.includes("Mage")) return "AP";
  if (champion.stats.attackDamage >= 60) return "AD";
  return "TANK";
}
