import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Lets Chrome and Edge install the site as an app (public/sw.js). Only in the published build, so the local test page keeps its own worker.
// The plain import.meta.env.PROD form is needed: Vite swaps it for true when building. The local test page has no import.meta.env, hence the try.
let published = false;
try { published = import.meta.env.PROD; } catch { /* local test page */ }
if (published && "serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
