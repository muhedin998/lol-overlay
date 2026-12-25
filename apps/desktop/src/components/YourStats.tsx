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
      <ChampionIcon name={player.championName} version={ddragonVersion} size={28} />
      <span>{player.championName}</span>
      <span>Level {player.level}</span>
      <span>
        {scores.kills}/{scores.deaths}/{scores.assists}
      </span>
      <span>CS {scores.creepScore}</span>
      <span>{scores.totalGold} gold</span>
      {player.isDead && <span className="dead">Dead</span>}
    </div>
  );
}
