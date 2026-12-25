import { useEffect, useState } from "react";
import type { OverlayState } from "@lol/ports";

export function useOverlayState(): { state: OverlayState | null; noGame: boolean } {
  const [state, setState] = useState<OverlayState | null>(null);
  const [noGame, setNoGame] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.overlay) return undefined;
    return window.overlay.onState((payload) => {
      if ("type" in payload) {
        setState(null);
        setNoGame(true);
      } else {
        setState(payload);
        setNoGame(false);
      }
    });
  }, []);

  return { state, noGame };
}
