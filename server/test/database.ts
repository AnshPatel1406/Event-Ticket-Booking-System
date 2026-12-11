import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { Pool } from "pg";

const connectionString = process.env.TEST_DATABASE_URL ??
  "postgresql://tickets_test:local_test_only@127.0.0.1:55432/tickets_test";

export async function createTestDatabase() {
  const schema = "test_" + randomUUID().replaceAll("-", "");
  const pool = new Pool({ connectionString, options: `-c search_path=${schema}` });
  async function close() {
    try {
      await pool.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    } finally {
      await pool.end();
    }
  }

  try {
    await pool.query(`CREATE SCHEMA ${schema}`);
    const directory = new URL("../migrations/", import.meta.url);
    const files = (await readdir(directory)).filter(file => file.endsWith(".sql")).sort();
    for (const file of files) {
      await pool.query(await readFile(new URL(file, directory), "utf8"));
    }
    return { pool, close };
  } catch (error) {
    await close();
    throw error;
  }
}
