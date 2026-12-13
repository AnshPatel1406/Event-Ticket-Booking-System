// ENTRY POINT: npm run admin:create provisions the local demo administrator.
// Uses the configured database and credentials from the environment.
import bcrypt from "bcryptjs";
import { openDatabase } from "../database.ts";

const email = process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.DEMO_ADMIN_PASSWORD;
if (!email || !password || bcrypt.truncates(password)) {
  throw new Error("Set DEMO_ADMIN_EMAIL and a DEMO_ADMIN_PASSWORD of 1 to 72 bytes.");
}

const pool = openDatabase();
try {
  const hash = await bcrypt.hash(password, 12);
  // Insert once; a repeated setup must never overwrite credentials or promote an existing buyer.
  const inserted = await pool.query(
    `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'admin')
     ON CONFLICT (email) DO NOTHING RETURNING id`,
    [email, hash],
  );
  if (inserted.rowCount) {
    console.log("Demo admin created.");
  } else {
    // An existing email is safe to reuse only if both its role and password match.
    const existing = await pool.query("SELECT role, password_hash FROM users WHERE email = $1", [email]);
    const account = existing.rows[0];
    const matchesAdmin = account?.role === "admin" && await bcrypt.compare(password, account.password_hash);
    if (!matchesAdmin) {
      throw new Error("Email in use. Choose another demo email or use the existing admin credentials.");
    }
    console.log("Demo admin already configured.");
  }
} finally {
  await pool.end();
}
