// Builds a private PostgreSQL schema for each test database instance.
// API integration tests use its pool and cleanup function.
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { Pool } from "pg";

const connectionString = process.env.TEST_DATABASE_URL ??
  "postgresql://tickets_test:local_test_only@127.0.0.1:55432/tickets_test";

// A random schema and connection search path keep concurrent suites away from each other's rows.
export async function createTestDatabase() {
  const schema = "test_" + randomUUID().replaceAll("-", "");
  const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
  async function close() {
    try {
      // Drop only this instance's schema, including its tables and test triggers.
      await pool.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    } finally {
      await pool.end();
    }
  }

  try {
    // Create the isolated namespace before applying the production schema files.
    await pool.query(`CREATE SCHEMA ${schema}`);
    const directory = new URL("../migrations/", import.meta.url);
    const files = (await readdir(directory)).filter(file => file.endsWith(".sql")).sort();
    for (const file of files) {
      // Use the actual migrations so tests exercise production constraints and generated columns.
      await pool.query(await readFile(new URL(file, directory), "utf8"));
    }
    return { pool, close };
  } catch (error) {
    await close();
    throw error;
  }
}
