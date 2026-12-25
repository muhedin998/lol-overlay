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
  const groups: { key: "blue" | "red"; label: string; rows: PlayerState[] }[] = [
    { key: "blue", label: "Blue side", rows: players.filter((p) => p.team === "blue") },
    { key: "red", label: "Red side", rows: players.filter((p) => p.team === "red") },
  ];
  return (
    <div className="panel team-items" data-testid="panel-team-items">
      {groups.map((group) => (
        <div key={group.key} className={`team-group team-group-${group.key}`}>
          <div className="team-group-label">{group.label}</div>
          {group.rows.map((player) => (
            <div key={player.summonerName} className={`team-item-row${player.isDead ? " is-dead" : ""}`}>
              <ChampionIcon name={player.championName} version={ddragonVersion} size={28} />
              <span className="team-item-meta">
                <span className="team-item-name">{player.championName}</span>
                <span className="team-item-sub num">
                  Lv {player.level} · {player.scores.kills}/{player.scores.deaths}/{player.scores.assists} · CS{" "}
                  {player.scores.creepScore}
                </span>
              </span>
              <span className="team-item-icons">
                {player.items.map((item) => (
                  <ItemIcon key={item.itemId} itemId={item.itemId} version={ddragonVersion} size={26} />
                ))}
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
