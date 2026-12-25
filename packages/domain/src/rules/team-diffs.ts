import type { GameState, TeamDiffs } from "../types.js";

function countByTeam(state: GameState, name: string): { blue: number; red: number } {
  const counts = { blue: 0, red: 0 };
  for (const event of state.events) {
    if (event.name === name && event.team) counts[event.team] += 1;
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
      blueGold += player.scores.totalGold;
      blueKills += player.scores.kills;
    } else {
      redGold += player.scores.totalGold;
      redKills += player.scores.kills;
    }
  }
  const towers = countByTeam(state, "TowerKill");
  const dragons = countByTeam(state, "DragonKill");
  const barons = countByTeam(state, "BaronKill");
  return {
    goldDiff: blueGold - redGold,
    killDiff: blueKills - redKills,
    towerDiff: towers.blue - towers.red,
    dragonDiff: dragons.blue - dragons.red,
    baronDiff: barons.blue - barons.red,
  };
}
