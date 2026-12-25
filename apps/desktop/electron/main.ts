import { app, BrowserWindow, globalShortcut, ipcMain, screen } from "electron";
import { join } from "node:path";
import { createOverlayService, loadAugments } from "@lol/app";
import { DataDragonCache, DataDragonRepository, defaultFetchJson } from "@lol/data-dragon";
import type { Settings } from "@lol/domain";
import { LiveClientDataSource } from "@lol/live-client";
import { FileSettingsStore } from "@lol/settings";
import { configureOverlayWindow, overlayWindowOptions, PRELOAD_PATH } from "./window-options.js";

let overlayWindow: BrowserWindow | null = null;
let service: ReturnType<typeof createOverlayService> | null = null;

function rendererUrl(kind: "overlay" | "control"): string {
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) return `${devServerUrl.replace(/\/$/, "")}?window=${kind}`;
  const url = new URL("../dist/index.html", import.meta.url);
  url.search = `?window=${kind}`;
  return url.toString();
}

void app.whenReady().then(() => {
  const userData = app.getPath("userData");
  const settingsStore = new FileSettingsStore(join(userData, "settings.json"));
  const gameData = new DataDragonRepository(new DataDragonCache(join(userData, "ddragon")), defaultFetchJson);

  service = createOverlayService({
    liveDataSource: new LiveClientDataSource(),
    gameData,
    settingsStore,
    augments: loadAugments(),
    publisher: {
      publish: (state) => {
        if (overlayWindow !== null && !overlayWindow.isDestroyed()) {
          overlayWindow.webContents.send("overlay:state", state);
        }
      },
    },
  });

  overlayWindow = new BrowserWindow(overlayWindowOptions(screen.getPrimaryDisplay().workArea));
  configureOverlayWindow(overlayWindow);
  void overlayWindow.loadURL(rendererUrl("overlay"));

  const controlWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: { preload: PRELOAD_PATH, contextIsolation: true, nodeIntegration: false },
  });
  void controlWindow.loadURL(rendererUrl("control"));

  ipcMain.handle("settings:get", (): Settings => settingsStore.load());
  ipcMain.handle("settings:update", (_event, patch: Partial<Settings>): Settings => service?.updateSettings(patch) ?? settingsStore.save(patch));

  globalShortcut.register(settingsStore.load().hotkey, () => {
    if (overlayWindow === null || overlayWindow.isDestroyed()) return;
    if (overlayWindow.isVisible()) overlayWindow.hide();
    else overlayWindow.show();
  });

  void service.start();
});

app.on("before-quit", () => {
  service?.stop();
  globalShortcut.unregisterAll();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
