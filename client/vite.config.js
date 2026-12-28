import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    fs: { allow: [fileURLToPath(new URL("../", import.meta.url))] },
    proxy: {
      "/api": "http://localhost:5000"
    }
  }
});
