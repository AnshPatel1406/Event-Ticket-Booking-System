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
  const inserted = await pool.query(
    `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'admin')
     ON CONFLICT (email) DO NOTHING RETURNING id`,
    [email, hash],
  );
  if (inserted.rowCount) {
    console.log("Demo admin created.");
  } else {
    const existing = await pool.query("SELECT role, password_hash FROM users WHERE email = $1", [email]);
    const account = existing.rows[0];
    if (account?.role !== "admin" || !(await bcrypt.compare(password, account.password_hash))) {
      throw new Error("Email in use. Choose another demo email or use the existing admin credentials.");
    }
    console.log("Demo admin already configured.");
  }
} finally {
  await pool.end();
}
