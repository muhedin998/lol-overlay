import type { AugmentPick } from "@lol/domain";
import "./AugmentPanel.css";

export function AugmentPanel({
  augmentPicks,
  isMayhem,
}: {
  augmentPicks: AugmentPick[];
  isMayhem: boolean;
}): React.JSX.Element | null {
  if (!isMayhem || augmentPicks.length === 0) return null;
  return (
    <div className="panel augment-panel" data-testid="panel-augments">
      <h2>Augments for you</h2>
      <ul>
        {augmentPicks.map((pick, index) => (
          <li key={pick.def.id} className={index === 0 ? "is-top" : undefined}>
            <span className="augment-rank num">{index + 1}</span>
            <span className="augment-main">
              <span className="augment-name">{pick.def.name}</span>
              <span className="augment-reason">{pick.reason}</span>
            </span>
            <span className="augment-score num">{pick.score}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
