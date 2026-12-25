import {
  computeEnemyThreats,
  computeObjectiveCountdowns,
  computeRecommendations,
  computeTeamDiffs,
  type AugmentDef,
  type Catalog,
  type GameState,
  type Settings,
} from "@lol/domain";
import type { OverlayState } from "@lol/ports";

export function buildOverlayState(
  game: GameState,
  catalog: Catalog | null,
  settings: Settings,
  augments: AugmentDef[],
  ddragonVersion: string | null = null,
): OverlayState {
  const recommendations =
    catalog === null
      ? {
          diffs: computeTeamDiffs(game),
          objectives: computeObjectiveCountdowns(game),
          nextItem: null,
          buildPath: [],
          augmentPicks: [],
          enemyThreats: computeEnemyThreats(game),
        }
      : computeRecommendations(game, catalog, augments);
  return { game, recommendations, settings, ddragonVersion };
}
