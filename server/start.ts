import { createApp } from "./app.ts";
import { signingKey } from "./auth/token.ts";
import { openDatabase } from "./database.ts";

const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT.");
signingKey();

const pool = openDatabase();
try {
  await pool.query("SELECT 1");
  const server = createApp(pool).listen(port, host);
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  console.log(`API listening on http://${host}:${port}`);
  const shutdown = () => server.close(() => { void pool.end(); });
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
} catch (error) {
  await pool.end();
  throw error;
}
