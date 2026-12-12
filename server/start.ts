// ENTRY POINT: npm start launches the API and the local React development server.
// Builds the app with a shared PostgreSQL connection pool.
import { createApp } from "./app.ts";
import { signingKey } from "./auth/token.ts";
import { openDatabase } from "./database.ts";
import { createServer } from "node:http";
import type { ViteDevServer } from "vite";

// Reading HOST and PORT and then Validating the PORT  
const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT.");

// Validates short or missing JWT_SECRET before login 
// if in case , the server stops at boot
signingKey();

// call openDatabase() for pg connection pool 
// and run SELECT 1 to prove DB is reachable
const pool = openDatabase();
const server = createServer(createApp(pool));
let frontend: ViteDevServer | undefined;

// Stop forwarding browser requests, then let active API requests finish before closing PostgreSQL.
async function shutdown() {
  try {
    await frontend?.close();
  } finally {
    if (server.listening) await new Promise<void>(resolve => server.close(() => resolve()));
    await pool.end();
  }
}

try {
  await pool.query("SELECT 1");
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  const apiHost = host.includes(":") ? `[${host}]` : host;
  const apiUrl = `http://${apiHost}:${port}`;
  // EC2 can install production dependencies only; Vite is needed just for local development.
  if (!process.argv.includes("--api-only")) {
    const { createServer: createViteServer } = await import("vite");
    frontend = await createViteServer({
      configFile: "client/vite.config.ts",
      server: { proxy: { "/api": apiUrl } },
    });
    await frontend.listen();
  }
  console.log(`API listening on ${apiUrl}`);
  if (frontend) console.log(`Local frontend: ${frontend.resolvedUrls!.local[0]}`);
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
} catch (error) {
  await shutdown();
  throw error;
}
