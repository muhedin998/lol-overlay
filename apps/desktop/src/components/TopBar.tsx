import type { TeamDiffs } from "@lol/domain";
import "./TopBar.css";

function formatTime(totalSec: number): string {
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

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
      <span className="top-bar-time">{formatTime(gameTimeSec)}</span>
      {isMayhem && <span className="top-bar-badge">Mayhem</span>}
      <span>est. gold {signed(diffs.goldDiff)}</span>
      <span>Kills {signed(diffs.killDiff)}</span>
      <span>Towers {signed(diffs.towerDiff)}</span>
      <span>Dragons {signed(diffs.dragonDiff)}</span>
      <span>Barons {signed(diffs.baronDiff)}</span>
    </div>
  );
}
