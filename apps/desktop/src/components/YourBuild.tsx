import type { ItemInfo, NextItemRecommendation } from "@lol/domain";
import { ItemIcon } from "../shared/ItemIcon.js";
import "./YourBuild.css";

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
  return (
    <div className="panel your-build" data-testid="panel-your-build">
      <h2>Your build</h2>
      {nextItem === null ? (
        <p>Build complete</p>
      ) : (
        <div className="your-build-next">
          <ItemIcon itemId={nextItem.item.id} version={ddragonVersion} />
          <span>{nextItem.item.name}</span>
          <span>{nextItem.affordable ? "Affordable" : "Not affordable"}</span>
          <span>{totalGold} gold</span>
        </div>
      )}
      <div className="your-build-path">
        {buildPath.map((item) => (
          <span key={item.id} className={owned.has(item.id) ? "owned" : undefined}>
            <ItemIcon itemId={item.id} version={ddragonVersion} size={28} />
          </span>
        ))}
      </div>
    </div>
  );
}
