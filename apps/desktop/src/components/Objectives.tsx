import type { ObjectiveCountdown } from "@lol/domain";
import { formatTime } from "../shared/formatTime.js";
import "./Objectives.css";

const LABELS: Record<ObjectiveCountdown["kind"], string> = {
  dragon: "Dragon",
  baron: "Baron",
  riftHerald: "Herald",
};

export function Objectives({
  objectives,
}: {
  objectives: ObjectiveCountdown[];
}): React.JSX.Element {
  return (
    <div className="panel objectives" data-testid="panel-objectives">
      {objectives.map((objective) => (
        <span
          key={objective.kind}
          className={`objective-chip${objective.secondsRemaining <= 0 ? " is-ready" : ""}`}
        >
          <span className="objective-kind">{LABELS[objective.kind]}</span>
          <span className="objective-time num">{formatTime(objective.secondsRemaining)}</span>
        </span>
      ))}
    </div>
  );
}
