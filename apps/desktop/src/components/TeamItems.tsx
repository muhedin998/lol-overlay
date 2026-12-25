import type { PlayerState } from "@lol/domain";
import { ChampionIcon } from "../shared/ChampionIcon.js";
import { ItemIcon } from "../shared/ItemIcon.js";
import "./TeamItems.css";

export function TeamItems({
  players,
  ddragonVersion,
}: {
  players: PlayerState[];
  ddragonVersion: string | null;
}): React.JSX.Element {
  return (
    <div className="panel team-items" data-testid="panel-team-items">
      {players.map((player) => (
        <div key={player.summonerName} className="team-item-row">
          <ChampionIcon name={player.championName} version={ddragonVersion} size={24} />
          <span className="team-item-name">{player.championName}</span>
          <span className="team-item-icons">
            {player.items.map((item) => (
              <ItemIcon key={item.itemId} itemId={item.itemId} version={ddragonVersion} size={24} />
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}
