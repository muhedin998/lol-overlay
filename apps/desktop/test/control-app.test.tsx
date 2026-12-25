/** @vitest-environment jsdom */
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, type Settings } from "@lol/domain";
import { ControlApp } from "../src/ControlApp.js";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let currentSettings: Settings;
let updateSettings: ReturnType<typeof vi.fn<(patch: Partial<Settings>) => Promise<Settings>>>;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  currentSettings = structuredClone(DEFAULT_SETTINGS);
  updateSettings = vi.fn(async (patch: Partial<Settings>): Promise<Settings> => {
    currentSettings = { ...currentSettings, ...patch };
    return currentSettings;
  });
  window.overlay = {
    onState: () => () => undefined,
    getSettings: async (): Promise<Settings> => structuredClone(currentSettings),
    updateSettings,
  };
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
  vi.restoreAllMocks();
});

async function renderControlApp(): Promise<void> {
  await act(async () => {
    root.render(createElement(ControlApp));
  });
}

describe("ControlApp", () => {
  it("renders with default settings when getSettings rejects", async () => {
    window.overlay.getSettings = async (): Promise<Settings> => {
      throw new Error("ipc unavailable");
    };
    await renderControlApp();
    expect(container.querySelector('input[data-testid="panel-topBar"]')).not.toBeNull();
    expect(container.textContent).toContain(DEFAULT_SETTINGS.hotkey);
  });

  it("renders a checkbox per panel and the hotkey read-only", async () => {
    await renderControlApp();
    for (const id of ["topBar", "teamItems", "yourBuild", "augments", "yourStats", "enemyThreats", "objectives"]) {
      expect(container.querySelector(`input[data-testid="panel-${id}"]`), id).not.toBeNull();
    }
    expect(container.textContent).toContain(DEFAULT_SETTINGS.hotkey);
    expect(container.querySelector('input[data-testid="hotkey"]')).toBeNull();
  });

  it("toggling the augments checkbox calls updateSettings with augments off", async () => {
    await renderControlApp();
    const checkbox = container.querySelector<HTMLInputElement>('input[data-testid="panel-augments"]');
    expect(checkbox?.checked).toBe(true);
    await act(async () => {
      checkbox?.click();
    });
    expect(updateSettings).toHaveBeenCalledWith({ panels: { ...DEFAULT_SETTINGS.panels, augments: false } });
  });

  it("mode select defaults to auto and changing it calls updateSettings immediately", async () => {
    await renderControlApp();
    const select = container.querySelector<HTMLSelectElement>('select[data-testid="mode"]');
    expect(select?.value).toBe("auto");
    expect(Array.from(select?.options ?? []).map((option) => option.value)).toEqual([
      "auto",
      "summoners-rift",
      "aram",
      "mayhem",
    ]);
    await act(async () => {
      if (!select) return;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")?.set;
      setter?.call(select, "mayhem");
      select.dispatchEvent(new window.Event("change", { bubbles: true }));
    });
    expect(updateSettings).toHaveBeenCalledWith({ mode: "mayhem" });
  });

  it("opacity slider change calls updateSettings with the new opacity", async () => {
    await renderControlApp();
    const slider = container.querySelector<HTMLInputElement>('input[data-testid="opacity"]');
    expect(slider?.type).toBe("range");
    expect(slider?.min).toBe("0.3");
    expect(slider?.max).toBe("1");
    await act(async () => {
      if (!slider) return;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
      setter?.call(slider, "0.6");
      slider.dispatchEvent(new window.Event("input", { bubbles: true }));
    });
    expect(updateSettings).toHaveBeenCalledWith({ opacity: 0.6 });
  });
});
