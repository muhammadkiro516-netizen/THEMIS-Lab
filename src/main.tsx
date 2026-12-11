import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "@/App";
// Barlow: teks UI (terinspirasi rambu & papan transportasi).
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/700.css";
// Barlow Semi Condensed: angka besar (okupansi, persen), selalu tabular-nums.
import "@fontsource/barlow-semi-condensed/600.css";
import "@fontsource/barlow-semi-condensed/700.css";
// IBM Plex Mono: nilai teknis kecil (jam, ID kamera, keyakinan, ms).
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@/index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
