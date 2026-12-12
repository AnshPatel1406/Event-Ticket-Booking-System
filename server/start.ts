// ENTRY POINT: npm start launches the API and the local React development server.
// Builds the app with a shared PostgreSQL connection pool.
import { createApp } from "./app.ts";
import { signingKey } from "./auth/token.ts";
import { openDatabase } from "./database.ts";
import { createServer } from "node:http";
import { createServer as createViteServer, type ViteDevServer } from "vite";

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
  // Forward /api to this Express instance even when the developer overrides HOST or PORT.
  frontend = await createViteServer({
    configFile: "client/vite.config.ts",
    server: { proxy: { "/api": apiUrl } },
  });
  // Vite can choose another port if its default is busy. Its URL is ready after listen() resolves.
  await frontend.listen();
  console.log(`API listening on ${apiUrl}`);
  console.log(`Local frontend: ${frontend.resolvedUrls!.local[0]}`);
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
} catch (error) {
  await shutdown();
  throw error;
}
