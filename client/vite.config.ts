import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "PORT");
  return {
    root: fileURLToPath(new URL(".", import.meta.url)),
    plugins: [react(), tailwind()],
    server: { host: "127.0.0.1", proxy: { "/api": "http://127.0.0.1:" + (process.env.PORT || env.PORT || 3000) } },
    build: { outDir: "../dist/client", emptyOutDir: true },
  };
});
