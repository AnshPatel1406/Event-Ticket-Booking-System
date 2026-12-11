import { Pool } from "pg";

export function openDatabase() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL before connecting.");
  return new Pool({ connectionString: process.env.DATABASE_URL });
}
