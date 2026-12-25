import type { AugmentDef, Catalog, GameState, Recommendations } from "../types.js";
import { rankAugments } from "./augments.js";
import { computeBuildPath, computeNextItem } from "./build-path.js";
import { computeEnemyThreats } from "./enemy-threats.js";
import { computeObjectiveCountdowns } from "./objectives.js";
import { computeTeamDiffs } from "./team-diffs.js";

export function computeRecommendations(
  state: GameState,
  catalog: Catalog,
  augments: AugmentDef[],
): Recommendations {
  return {
    diffs: computeTeamDiffs(state),
    objectives: computeObjectiveCountdowns(state),
    nextItem: computeNextItem(state, catalog),
    buildPath: computeBuildPath(state, catalog),
    enemyThreats: computeEnemyThreats(state),
    augmentPicks: rankAugments(state, catalog, augments),
  };
}
