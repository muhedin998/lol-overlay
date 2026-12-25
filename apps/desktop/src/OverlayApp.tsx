import { AugmentPanel } from "./components/AugmentPanel.js";
import { EnemyThreats } from "./components/EnemyThreats.js";
import { Objectives } from "./components/Objectives.js";
import { TeamItems } from "./components/TeamItems.js";
import { TopBar } from "./components/TopBar.js";
import { YourBuild } from "./components/YourBuild.js";
import { YourStats } from "./components/YourStats.js";
import { useOverlayState } from "./hooks/useOverlayState.js";
import "./OverlayApp.css";

export function OverlayApp(): React.JSX.Element | null {
  const { state, noGame } = useOverlayState();
  if (noGame || state === null) return null;

  const { game, recommendations, settings, ddragonVersion } = state;
  const panels = settings.panels;

  return (
    <div className="overlay-root" style={{ opacity: settings.opacity }}>
      {panels.topBar && (
        <TopBar diffs={recommendations.diffs} gameTimeSec={game.gameTimeSec} isMayhem={game.isMayhem} />
      )}
      {panels.teamItems && <TeamItems players={game.players} ddragonVersion={ddragonVersion} />}
      {panels.yourBuild && (
        <YourBuild
          nextItem={recommendations.nextItem}
          buildPath={recommendations.buildPath}
          ownedItemIds={game.localPlayer.items.map((item) => item.itemId)}
          totalGold={game.localPlayer.scores.totalGold}
          ddragonVersion={ddragonVersion}
        />
      )}
      {panels.augments && (
        <AugmentPanel augmentPicks={recommendations.augmentPicks} isMayhem={game.isMayhem} />
      )}
      {panels.yourStats && <YourStats player={game.localPlayer} ddragonVersion={ddragonVersion} />}
      {panels.enemyThreats && (
        <EnemyThreats threats={recommendations.enemyThreats} ddragonVersion={ddragonVersion} />
      )}
      {panels.objectives && <Objectives objectives={recommendations.objectives} />}
    </div>
  );
}
