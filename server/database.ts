// Creates reusable PostgreSQL connections for the API and setup commands.
// Called by start.ts, migrate.ts and create-admin.ts.
import { Pool } from "pg";

// Require an explicit database URL so setup and runtime target the configured database.
export function openDatabase() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL before connecting.");
  return new Pool({ connectionString: process.env.DATABASE_URL });
}
