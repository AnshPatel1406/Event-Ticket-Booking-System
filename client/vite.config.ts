// ENTRY POINT: npm run dev:web starts Vite with these settings.
// Also configures the frontend build used by npm run build:web.
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "PORT");
  return {
    root: fileURLToPath(new URL(".", import.meta.url)),
    plugins: [react(), tailwind()],
    // Forward relative API requests to Express so the browser can use one origin.
    server: { host: "127.0.0.1", proxy: { "/api": "http://127.0.0.1:" + (process.env.PORT || env.PORT || 3000) } },
    build: { outDir: "../dist/client", emptyOutDir: true },
  };
});
