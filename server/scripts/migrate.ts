// ENTRY POINT: npm run db:migrate upgrades the configured PostgreSQL database.
// Runs numbered files from server/migrations in filename order.
import { readdir, readFile } from "node:fs/promises";
import { openDatabase } from "../database.ts";

const pool = openDatabase();
const client = await pool.connect();
try {
  // Apply the pending batch and its history entries together or undo both.
  await client.query("BEGIN");
  // An advisory lock makes concurrent migration runs wait their turn.
  await client.query("SELECT pg_advisory_xact_lock(187491250)");
  // Track filenames so a later startup can skip migrations already committed.
  await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (filename text PRIMARY KEY)");
  const directory = new URL("../migrations/", import.meta.url);
  const filenames = await readdir(directory);
  const migrations = filenames.filter(file => /^\d+_.*\.sql$/.test(file)).sort();
  // Read history after taking the lock so it includes any changes by the previous runner.
  const history = await client.query<{ filename: string }>("SELECT filename FROM schema_migrations");
  const applied = new Set(history.rows.map(row => row.filename));
  const pending = migrations.filter(file => !applied.has(file));
  for (const file of pending) {
    // Execute the schema change before recording its filename.
    const sql = await readFile(new URL(file, directory), "utf8");
    await client.query(sql);
    // Record success on the same connection so a rollback also removes this entry.
    await client.query("INSERT INTO schema_migrations VALUES ($1)", [file]);
  }
  // Make the whole batch visible and release the migration lock.
  await client.query("COMMIT");
  console.log("Applied migrations:", pending.join(", ") || "none pending");
} catch (error) {
  // Restore the previous schema and history if any file fails.
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
