import type { AugmentDef, Catalog, GameState, Recommendations } from "../types.js";
import { computeBuildPath, computeNextItem } from "./build-path.js";
import { computeEnemyThreats } from "./enemy-threats.js";
import { computeObjectiveCountdowns } from "./objectives.js";
import { computeTeamDiffs } from "./team-diffs.js";

export function computeRecommendations(
  state: GameState,
  catalog: Catalog,
  augments: AugmentDef[],
): Recommendations {
  void augments; // TODO(Task 9): used by rankAugments.
  return {
    diffs: computeTeamDiffs(state),
    objectives: computeObjectiveCountdowns(state),
    nextItem: computeNextItem(state, catalog),
    buildPath: computeBuildPath(state, catalog),
    enemyThreats: computeEnemyThreats(state),
    // TODO(Task 9): wire in rankAugments(state, catalog, augments).
    augmentPicks: [],
  };
}
