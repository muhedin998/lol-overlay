import type { EnemyThreat, GameState } from "../types.js";

export function computeEnemyThreats(state: GameState): EnemyThreat[] {
  return state.players
    .filter((player) => player.team !== state.localPlayer.team)
    .map((player) => ({
      championName: player.championName,
      isDead: player.isDead,
      summonerSpells: [...player.summonerSpells],
    }))
    .sort((a, b) => Number(b.isDead) - Number(a.isDead) || a.championName.localeCompare(b.championName));
}
