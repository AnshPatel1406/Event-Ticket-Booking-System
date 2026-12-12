// ENTRY POINT: npm start launches the HTTP server.
// Builds the app with a shared PostgreSQL connection pool.
import { createApp } from "./app.ts";
import { signingKey } from "./auth/token.ts";
import { openDatabase } from "./database.ts";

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
try {
  await pool.query("SELECT 1");
  const server = createApp(pool).listen(port, host);
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  console.log(`API listening on http://${host}:${port}`);
  // Finish active HTTP requests before closing the shared database pool.
  const shutdown = () => server.close(() => { void pool.end(); });
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
} catch (error) {
  await pool.end();
  throw error;
}
