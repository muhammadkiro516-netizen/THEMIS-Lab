import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    host: true,
    port: 3200,
  },
  build: {
    chunkSizeWarningLimit: 2600,
    rollupOptions: {
      output: {
        // Kelompok chunk dengan prioritas. React dan pustaka kecil bersama (zustand, clsx, dst.) diambil
        // lebih dulu, sehingga beranda tidak ikut memuat three.js (~1 MB) dan recharts; keduanya baru
        // diunduh saat #/dashboard atau #/peron dibuka. Tampilan tidak berubah sama sekali.
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 5 },
            {
              name: "vendor",
              test: /node_modules[\\/](zustand|use-sync-external-store|clsx|tailwind-merge|@babel[\\/]runtime|lucide-react)[\\/]/,
              priority: 4,
            },
            {
              name: "three",
              test: /node_modules[\\/](three|three-stdlib|@react-three|postprocessing|maath|its-fine|suspend-react|react-use-measure|three-mesh-bvh|troika-[^\\/]+|meshline|camera-controls|stats-gl|@monogrid|@use-gesture|detect-gpu|hls\.js|tunnel-rat)[\\/]/,
              priority: 3,
            },
            { name: "charts", test: /node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor|@reduxjs|redux|react-redux|reselect|immer|es-toolkit|decimal\.js-light|internmap|eventemitter3|react-is|tiny-invariant)[\\/]/, priority: 3 },
            { name: "motion", test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/, priority: 3 },
          ],
        },
      },
    },
  },
});
