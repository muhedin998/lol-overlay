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
      <h2>Augments</h2>
      <ul>
        {augmentPicks.map((pick) => (
          <li key={pick.def.id}>
            <span>{pick.def.name}</span> <span className="augment-score">{pick.score}</span>
            <span className="augment-reason">{pick.reason}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
