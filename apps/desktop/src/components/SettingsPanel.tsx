import { useEffect, useState } from "react";
import { DEFAULT_SETTINGS, type ModeOverride, type PanelId, type Settings } from "@lol/domain";
import "./SettingsPanel.css";

const PANEL_IDS: PanelId[] = ["topBar", "teamItems", "yourBuild", "augments", "yourStats", "enemyThreats", "objectives"];

const MODES: { value: ModeOverride; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "summoners-rift", label: "Summoner's Rift" },
  { value: "aram", label: "ARAM" },
  { value: "mayhem", label: "Mayhem" },
];

const LABELS: Record<PanelId, string> = {
  topBar: "Top bar",
  teamItems: "Team items",
  yourBuild: "Your build",
  augments: "Augments",
  yourStats: "Your stats",
  enemyThreats: "Enemy threats",
  objectives: "Objectives",
};

export function SettingsPanel(): React.JSX.Element | null {
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    let cancelled = false;
    void window.overlay
      .getSettings()
      .then((loaded) => {
        if (!cancelled) setSettings(loaded);
      })
      .catch(() => {
        // Main process unreachable: show defaults rather than a blank panel.
        if (!cancelled) setSettings({ ...DEFAULT_SETTINGS, panels: { ...DEFAULT_SETTINGS.panels } });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (settings === null) return null;

  const togglePanel = (id: PanelId): void => {
    const panels = { ...settings.panels, [id]: !settings.panels[id] };
    setSettings({ ...settings, panels });
    void window.overlay.updateSettings({ panels });
  };

  const changeMode = (mode: ModeOverride): void => {
    setSettings({ ...settings, mode });
    void window.overlay.updateSettings({ mode });
  };

  const changeOpacity = (opacity: number): void => {
    setSettings({ ...settings, opacity });
    void window.overlay.updateSettings({ opacity });
  };

  return (
    <div className="settings-panel">
      <section className="settings-group">
        <h2 className="settings-group-title">Panels</h2>
        {PANEL_IDS.map((id) => (
          <label key={id}>
            <input
              type="checkbox"
              data-testid={`panel-${id}`}
              checked={settings.panels[id]}
              onChange={() => togglePanel(id)}
            />
            {LABELS[id]}
          </label>
        ))}
      </section>
      <section className="settings-group">
        <h2 className="settings-group-title">Display</h2>
        <label>
          Opacity
          <input
            type="range"
            data-testid="opacity"
            min={0.3}
            max={1}
            step={0.05}
            value={settings.opacity}
            onChange={(event) => changeOpacity(Number(event.target.value))}
          />
          <span className="settings-value">{settings.opacity.toFixed(2)}</span>
        </label>
      </section>
      <section className="settings-group">
        <h2 className="settings-group-title">Game mode</h2>
        <label>
          Mode
          <select
            data-testid="mode"
            value={settings.mode}
            onChange={(event) => changeMode(event.target.value as ModeOverride)}
          >
            {MODES.map((mode) => (
              <option key={mode.value} value={mode.value}>
                {mode.label}
              </option>
            ))}
          </select>
        </label>
        <p className="settings-value">
          The game API does not report the mode, so pick Mayhem here to show augment picks.
        </p>
      </section>
      <section className="settings-group">
        <h2 className="settings-group-title">Hotkey</h2>
        <div>
          <span>Show / hide overlay: </span>
          <span className="settings-value" data-testid="hotkey">
            {settings.hotkey}
          </span>
        </div>
      </section>
    </div>
  );
}
