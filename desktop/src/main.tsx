import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Disable browser context menu (Inspect, Reload, View Source) and DevTools shortcuts in release builds.
if (import.meta.env.PROD) {
    document.addEventListener("contextmenu", (event) => {
        event.preventDefault();
    });

    document.addEventListener("keydown", (event) => {
        const key = event.key.toLowerCase();
        const hasMod = event.ctrlKey || event.metaKey;

        if (
            event.key === "F12" ||
            event.key === "F5" ||
            (hasMod && event.shiftKey && (key === "i" || key === "j" || key === "c")) ||
            (hasMod && (key === "u" || key === "r"))
        ) {
            event.preventDefault();
        }
    });
}

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
