import type { PlayerState } from "@lol/domain";
import { ChampionIcon } from "../shared/ChampionIcon.js";
import "./YourStats.css";

export function YourStats({
  player,
  ddragonVersion,
}: {
  player: PlayerState;
  ddragonVersion: string | null;
}): React.JSX.Element {
  const { scores } = player;
  return (
    <div className="panel your-stats" data-testid="panel-your-stats">
      <ChampionIcon name={player.championName} version={ddragonVersion} size={36} />
      <div className="your-stats-main">
        <span className="your-stats-name">
          {player.championName}
          <span className="your-stats-level num">Lv {player.level}</span>
        </span>
        <span className="your-stats-kda num">
          {scores.kills}/{scores.deaths}/{scores.assists}
        </span>
      </div>
      <div className="your-stats-side num">
        <span>
          <b>CS</b> {scores.creepScore}
        </span>
        <span>
          <b>gold</b> {Math.round(scores.totalGold)}
        </span>
        {player.isDead && <span className="your-stats-dead">dead</span>}
      </div>
    </div>
  );
}
