import type { AugmentDef, AugmentPick, Catalog, GameState } from "../types.js";
import { classifyDamageType } from "./damage-type.js";

// shortcut: curated list, incomplete — extend by adding one entry; no API source exists for Mayhem augments

const EARLY_END_SEC = 900;
const MID_END_SEC = 1800;

type Phase = AugmentDef["phase"];

function gameStage(gameTimeSec: number): Phase {
  if (gameTimeSec < EARLY_END_SEC) return "early";
  if (gameTimeSec < MID_END_SEC) return "mid";
  return "late";
}

function isBehind(state: GameState): boolean {
  const enemies = state.players.filter((player) => player.team !== state.localPlayer.team);
  if (enemies.length === 0) return false;
  const enemyAverageGold =
    enemies.reduce((sum, player) => sum + player.scores.totalGold, 0) / enemies.length;
  return state.localPlayer.scores.totalGold < enemyAverageGold;
}

export function rankAugments(state: GameState, catalog: Catalog, defs: AugmentDef[]): AugmentPick[] {
  if (!state.isMayhem || defs.length === 0) return [];

  const champion = catalog.champions.get(state.localPlayer.championName);
  const damageType = classifyDamageType(champion);
  const championTags = champion?.tags ?? [];
  const stage = gameStage(state.gameTimeSec);
  const behind = isBehind(state);

  const scored = defs.map((def) => {
    let score = 0;
    let reason = "no_match";
    let bestWeight = 0;
    const signal = (weight: number, name: string) => {
      score += weight;
      if (weight > bestWeight) {
        bestWeight = weight;
        reason = name;
      }
    };

    if (def.damageTypes.includes(damageType)) signal(3, "damage_type_match");
    if (def.tags.some((tag) => championTags.includes(tag))) signal(2, "champion_tag_match");
    if (def.phase === stage) signal(2, "phase_match");
    if (behind && def.tags.includes("Comeback")) signal(2, "comeback");

    return { def, score, reason };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, 3);
}
