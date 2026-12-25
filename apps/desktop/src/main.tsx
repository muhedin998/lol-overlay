import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ControlApp } from "./ControlApp.js";
import { OverlayApp } from "./OverlayApp.js";
import "./index.css";

const isControlWindow = new URLSearchParams(location.search).get("window") === "control";

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>{isControlWindow ? <ControlApp /> : <OverlayApp />}</StrictMode>,
  );
}
