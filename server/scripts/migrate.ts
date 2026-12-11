import { readdir, readFile } from "node:fs/promises";
import { openDatabase } from "../database.ts";

const pool = openDatabase();
const client = await pool.connect();
try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(187491250)");
  await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (filename text PRIMARY KEY)");
  const directory = new URL("../migrations/", import.meta.url);
  const files = (await readdir(directory)).filter(file => /^\d+_.*\.sql$/.test(file)).sort();
  const applied = await client.query("SELECT filename FROM schema_migrations");
  const pending = files.filter(file => !applied.rows.some(row => row.filename === file));
  for (const file of pending) {
    await client.query(await readFile(new URL(file, directory), "utf8"));
    await client.query("INSERT INTO schema_migrations VALUES ($1)", [file]);
  }
  await client.query("COMMIT");
  console.log("Applied migrations:", pending.join(", ") || "none pending");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
