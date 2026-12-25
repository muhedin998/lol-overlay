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
  // Data Dragon file names drop spaces/punctuation: "Miss Fortune" -> "MissFortune".
  const fileName = name.replace(/[^A-Za-z0-9]/g, "");
  return (
    <img
      src={`https://ddragon.leagueoflegends.com/cdn/${resolveDdragonVersion(version)}/img/champion/${fileName}.png`}
      alt={name}
      width={size}
      height={size}
      style={{ pointerEvents: "none" }}
    />
  );
}
