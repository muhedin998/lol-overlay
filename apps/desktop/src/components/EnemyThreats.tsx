import type { EnemyThreat } from "@lol/domain";
import { ChampionIcon } from "../shared/ChampionIcon.js";
import "./EnemyThreats.css";

export function EnemyThreats({
  threats,
  ddragonVersion,
}: {
  threats: EnemyThreat[];
  ddragonVersion: string | null;
}): React.JSX.Element {
  return (
    <div className="panel enemy-threats" data-testid="panel-enemy-threats">
      <h2>Enemy threats</h2>
      {threats.map((threat) => (
        <div key={threat.championName} className={`threat-row${threat.isDead ? " is-dead" : ""}`}>
          <ChampionIcon name={threat.championName} version={ddragonVersion} size={28} />
          <span className="threat-name">{threat.championName}</span>
          {threat.isDead && <span className="threat-dead">dead</span>}
          <span className="threat-spells">
            {threat.summonerSpells.map((spell) => (
              <span key={spell.name} className="threat-spell">
                {spell.name}
              </span>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}
