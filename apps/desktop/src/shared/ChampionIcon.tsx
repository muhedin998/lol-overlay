import type { ReactElement } from "react";
import { resolveDdragonVersion } from "./ddragon.js";

export function ChampionIcon({
  name,
  version,
  size = 32,
}: {
  name: string;
  version: string | null;
  size?: number;
}): ReactElement {
  return (
    <img
      src={`https://ddragon.leagueoflegends.com/cdn/${resolveDdragonVersion(version)}/img/champion/${name}.png`}
      alt={name}
      width={size}
      height={size}
      style={{ pointerEvents: "none" }}
    />
  );
}
