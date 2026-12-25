import type { ReactElement } from "react";
import { resolveDdragonVersion } from "./ddragon.js";

export function ItemIcon({
  itemId,
  version,
  size = 32,
}: {
  itemId: number;
  version: string | null;
  size?: number;
}): ReactElement {
  return (
    <img
      src={`https://ddragon.leagueoflegends.com/cdn/${resolveDdragonVersion(version)}/img/item/${itemId}.png`}
      alt={`Item ${itemId}`}
      width={size}
      height={size}
      style={{ pointerEvents: "none" }}
    />
  );
}
