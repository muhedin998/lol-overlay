import type { AugmentDef, Catalog, GameState, Recommendations } from "../types.js";
import { computeObjectiveCountdowns } from "./objectives.js";
import { computeTeamDiffs } from "./team-diffs.js";

export function computeRecommendations(
  state: GameState,
  catalog: Catalog,
  augments: AugmentDef[],
): Recommendations {
  void catalog; // TODO(Task 8/9): used by computeNextItem/computeBuildPath/rankAugments.
  void augments; // TODO(Task 9): used by rankAugments.
  return {
    diffs: computeTeamDiffs(state),
    objectives: computeObjectiveCountdowns(state),
    // TODO(Task 8): wire in computeNextItem(state, catalog),
    // computeBuildPath(state, catalog) and computeEnemyThreats(state).
    nextItem: null,
    buildPath: [],
    enemyThreats: [],
    // TODO(Task 9): wire in rankAugments(state, catalog, augments).
    augmentPicks: [],
  };
}
