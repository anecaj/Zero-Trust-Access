import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "/Zero-Trust-Access/",
  server: {
    proxy: {
      "/api": { target: "http://localhost:5002", changeOrigin: true },
    },
  },
});
