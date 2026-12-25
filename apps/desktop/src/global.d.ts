import type { Settings } from "@lol/domain";
import type { OverlayState } from "@lol/ports";

// Renderer-side view of the bridge exposed by electron/preload.ts
// (kept separate so renderer code never imports Electron types).
declare global {
  interface Window {
    overlay: {
      onState(cb: (state: OverlayState | { type: "no-game" }) => void): () => void;
      getSettings(): Promise<Settings>;
      updateSettings(patch: Partial<Settings>): Promise<Settings>;
    };
  }
}

export {};
