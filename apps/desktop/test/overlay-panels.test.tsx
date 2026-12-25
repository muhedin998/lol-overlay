/** @vitest-environment jsdom */
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, type Settings } from "@lol/domain";
import type { OverlayState } from "@lol/ports";
import { OverlayApp } from "../src/OverlayApp.js";
import { YourBuild } from "../src/components/YourBuild.js";
import { useOverlayState } from "../src/hooks/useOverlayState.js";
import { makeFixtureState } from "./fixtures.js";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Payload = OverlayState | { type: "no-game" };

let container: HTMLDivElement;
let root: Root;
let emit: ((payload: Payload) => void) | null = null;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  window.overlay = {
    onState: (cb: (payload: Payload) => void) => {
      emit = cb;
      return () => {
        emit = null;
      };
    },
    getSettings: async (): Promise<Settings> => DEFAULT_SETTINGS,
    updateSettings: async (patch: Partial<Settings>): Promise<Settings> => ({ ...DEFAULT_SETTINGS, ...patch }),
  };
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
  vi.restoreAllMocks();
});

async function renderApp(): Promise<void> {
  await act(async () => {
    root.render(createElement(OverlayApp));
  });
}

describe("OverlayApp", () => {
  it("renders all 7 panels for a fixture state", async () => {
    await renderApp();
    await act(async () => {
      emit?.(makeFixtureState());
    });
    for (const id of ["top-bar", "team-items", "your-build", "augments", "your-stats", "enemy-threats", "objectives"]) {
      expect(container.querySelector(`[data-testid="panel-${id}"]`), id).not.toBeNull();
    }
  });

  it("omits a panel when its settings toggle is false", async () => {
    const settings: Settings = {
      ...DEFAULT_SETTINGS,
      panels: { ...DEFAULT_SETTINGS.panels, augments: false },
    };
    await renderApp();
    await act(async () => {
      emit?.(makeFixtureState(settings));
    });
    expect(container.querySelector('[data-testid="panel-augments"]')).toBeNull();
    expect(container.querySelector('[data-testid="panel-top-bar"]')).not.toBeNull();
  });

  it("renders nothing when the bridge reports no game", async () => {
    await renderApp();
    await act(async () => {
      emit?.({ type: "no-game" });
    });
    expect(container.firstChild).toBeNull();
  });

  it("falls back to a ddragon version when ddragonVersion is null", async () => {
    await renderApp();
    await act(async () => {
      emit?.(makeFixtureState());
    });
    const img = container.querySelector('img[src*="/cdn/14.24.1/img/"]');
    expect(img).not.toBeNull();
  });
});

describe("YourBuild", () => {
  it("shows the next item name and not-affordable when affordable is false", async () => {
    const state = makeFixtureState();
    const { nextItem, buildPath } = state.recommendations;
    expect(nextItem).not.toBeNull();
    await act(async () => {
      root.render(
        createElement(YourBuild, {
          nextItem,
          buildPath,
          ownedItemIds: [],
          totalGold: state.game.localPlayer.scores.totalGold,
          ddragonVersion: null,
        }),
      );
    });
    expect(container.textContent).toContain(nextItem?.item.name ?? "");
    expect(container.textContent).toMatch(/not affordable/i);
  });
});

describe("useOverlayState", () => {
  it("reports noGame only after a no-game payload", async () => {
    const seen: { value: { state: OverlayState | null; noGame: boolean } | null } = { value: null };
    function Harness(): null {
      seen.value = useOverlayState();
      return null;
    }
    await act(async () => {
      root.render(createElement(Harness));
    });
    expect(seen.value).toEqual({ state: null, noGame: false });
    await act(async () => {
      emit?.({ type: "no-game" });
    });
    expect(seen.value).toEqual({ state: null, noGame: true });
    await act(async () => {
      emit?.(makeFixtureState());
    });
    expect(seen.value?.noGame).toBe(false);
    expect(seen.value?.state).not.toBeNull();
  });
});
