import type { ItemInfo, NextItemRecommendation } from "@lol/domain";
import { ItemIcon } from "../shared/ItemIcon.js";
import "./YourBuild.css";

const REASONS: Record<string, string> = {
  early_game_boots: "Early boots",
  boots: "Boots",
  enemy_armor_high: "Enemy armor is high",
  enemy_magic_resist_high: "Enemy magic resist is high",
  core_damage: "Core damage item",
  core_ability_power: "Core ability power",
  core_health: "Core health item",
};

export function YourBuild({
  nextItem,
  buildPath,
  ownedItemIds,
  totalGold,
  ddragonVersion,
}: {
  nextItem: NextItemRecommendation | null;
  buildPath: ItemInfo[];
  ownedItemIds: number[];
  totalGold: number;
  ddragonVersion: string | null;
}): React.JSX.Element {
  const owned = new Set(ownedItemIds);
  const progress = nextItem ? Math.min(1, totalGold / Math.max(1, nextItem.item.goldTotal)) : 1;
  return (
    <div className="panel your-build" data-testid="panel-your-build">
      <h2>Your build</h2>
      {nextItem === null ? (
        <p className="your-build-done">Build complete</p>
      ) : (
        <div className="your-build-next">
          <ItemIcon itemId={nextItem.item.id} version={ddragonVersion} size={44} />
          <div className="your-build-next-text">
            <span className="your-build-next-name">{nextItem.item.name}</span>
            <span className="your-build-next-why">{REASONS[nextItem.reason] ?? nextItem.reason}</span>
            <span className="your-build-next-gold num">
              {nextItem.affordable ? (
                <>Affordable · {nextItem.item.goldTotal} gold</>
              ) : (
                <>
                  Not affordable · {Math.round(totalGold)} / {nextItem.item.goldTotal} gold
                </>
              )}
            </span>
            <span className="gold-track" aria-hidden="true">
              <span
                className={`gold-fill${nextItem.affordable ? " is-ready" : ""}`}
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </span>
          </div>
        </div>
      )}
      <div className="your-build-path">
        {buildPath.map((item) => (
          <span
            key={item.id}
            className={`your-build-slot${owned.has(item.id) ? " owned" : ""}`}
            title={item.name}
          >
            <ItemIcon itemId={item.id} version={ddragonVersion} size={28} />
          </span>
        ))}
      </div>
    </div>
  );
}
