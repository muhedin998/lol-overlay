import { SettingsPanel } from "./components/SettingsPanel.js";
import "./ControlApp.css";

export function ControlApp(): React.JSX.Element {
  return (
    <div className="control-root">
      <h1>Overlay settings</h1>
      <SettingsPanel />
    </div>
  );
}
