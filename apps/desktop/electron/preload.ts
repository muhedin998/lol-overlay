import { contextBridge, ipcRenderer } from "electron";
import type { Settings } from "@lol/domain";
import type { OverlayState } from "@lol/ports";

export interface OverlayApi {
  onState(cb: (state: OverlayState | { type: "no-game" }) => void): () => void;
  getSettings(): Promise<Settings>;
  updateSettings(patch: Partial<Settings>): Promise<Settings>;
}

declare global {
  interface Window {
    overlay: OverlayApi;
  }
}

contextBridge.exposeInMainWorld("overlay", {
  onState(cb: (state: OverlayState | { type: "no-game" }) => void): () => void {
    const listener = (_event: Electron.IpcRendererEvent, state: OverlayState | { type: "no-game" }): void => {
      cb(state);
    };
    ipcRenderer.on("overlay:state", listener);
    return () => {
      ipcRenderer.removeListener("overlay:state", listener);
    };
  },
  getSettings: (): Promise<Settings> => ipcRenderer.invoke("settings:get"),
  updateSettings: (patch: Partial<Settings>): Promise<Settings> => ipcRenderer.invoke("settings:update", patch),
});
