import type { GameState, TeamDiffs } from "../types.js";

// estimate: the live-client API reports gold only for the local player
// (activeplayer.currentGold), so team gold is estimated per player from
// owned item prices plus flat values for creep score, kills, and assists.
const GOLD_PER_CREEP_SCORE = 21;
const GOLD_PER_KILL = 300;
const GOLD_PER_ASSIST = 150;

function estimatedGold(player: GameState["players"][number]): number {
  const itemGold = player.items.reduce((sum, item) => sum + item.price, 0);
  return (
    itemGold +
    player.scores.creepScore * GOLD_PER_CREEP_SCORE +
    player.scores.kills * GOLD_PER_KILL +
    player.scores.assists * GOLD_PER_ASSIST
  );
}

function countByTeam(state: GameState, names: string[]): { blue: number; red: number } {
  const counts = { blue: 0, red: 0 };
  for (const event of state.events) {
    if (names.includes(event.name) && event.team) counts[event.team] += 1;
  }
  return counts;
}

export function computeTeamDiffs(state: GameState): TeamDiffs {
  let blueGold = 0;
  let redGold = 0;
  let blueKills = 0;
  let redKills = 0;
  for (const player of state.players) {
    if (player.team === "blue") {
      blueGold += estimatedGold(player);
      blueKills += player.scores.kills;
    } else {
      redGold += estimatedGold(player);
      redKills += player.scores.kills;
    }
  }
  // Live feed uses TurretKilled; TowerKill is the historical name.
  const towers = countByTeam(state, ["TowerKill", "TurretKilled"]);
  const dragons = countByTeam(state, ["DragonKill"]);
  const barons = countByTeam(state, ["BaronKill"]);
  return {
    goldDiff: blueGold - redGold,
    killDiff: blueKills - redKills,
    towerDiff: towers.blue - towers.red,
    dragonDiff: dragons.blue - dragons.red,
    baronDiff: barons.blue - barons.red,
  };
}
