import type { TeamDiffs } from "@lol/domain";
import { formatTime } from "../shared/formatTime.js";
import "./TopBar.css";

function signed(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}

export function TopBar({
  diffs,
  gameTimeSec,
  isMayhem,
}: {
  diffs: TeamDiffs;
  gameTimeSec: number;
  isMayhem: boolean;
}): React.JSX.Element {
  return (
    <div className="panel top-bar" data-testid="panel-top-bar">
      <div className="scorebug-side scorebug-blue num">
        <span>
          <b>est. gold</b> {signed(diffs.goldDiff)}
        </span>
        <span>
          <b>kills</b> {signed(diffs.killDiff)}
        </span>
      </div>
      <div className="scorebug-center">
        <span className="top-bar-time num">{formatTime(gameTimeSec)}</span>
        {isMayhem && <span className="top-bar-badge">Mayhem</span>}
      </div>
      <div className="scorebug-side scorebug-red num">
        <span>
          <b>towers</b> {signed(diffs.towerDiff)}
        </span>
        <span>
          <b>dragons</b> {signed(diffs.dragonDiff)}
        </span>
        <span>
          <b>barons</b> {signed(diffs.baronDiff)}
        </span>
      </div>
    </div>
  );
}
