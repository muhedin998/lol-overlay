import type { ObjectiveCountdown } from "@lol/domain";
import "./Objectives.css";

function formatTime(totalSec: number): string {
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function Objectives({
  objectives,
}: {
  objectives: ObjectiveCountdown[];
}): React.JSX.Element {
  return (
    <div className="panel objectives" data-testid="panel-objectives">
      {objectives.map((objective) => (
        <span key={objective.kind}>
          {objective.kind} in {formatTime(objective.secondsRemaining)}
        </span>
      ))}
    </div>
  );
}
