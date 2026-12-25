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
        <div key={threat.championName} className="threat-row">
          <ChampionIcon name={threat.championName} version={ddragonVersion} size={24} />
          <span>{threat.championName}</span>
          {threat.isDead && <span className="dead">Dead</span>}
          <span>
            {threat.summonerSpells.map((spell) => `${spell.name} ${spell.cooldownRemainingSec}s`).join(", ")}
          </span>
        </div>
      ))}
    </div>
  );
}
