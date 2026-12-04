import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Server API (server/main.ts) memasang Vite sebagai middleware, jadi /api dan
// /media dilayani di port yang sama tanpa proxy.
export default defineConfig({
  plugins: [react()],
  build: { outDir: "dist", chunkSizeWarningLimit: 4000 },
});
