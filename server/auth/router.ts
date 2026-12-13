// Handles public account creation and login.
// Mounted by app.ts at /api/auth; both routes use the users table.
import bcrypt from "bcryptjs";
import { Router } from "express";
import { issueAccessToken } from "./token.ts";
import type { Pool } from "pg";

const invalidCredentials = { error: "Invalid email or password." };

// Registration and login must identify the same account regardless of case or outer spaces.
function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

// Use the same account store for registration and credential checks.
export function createAuthRouter(pool: Pool) {
  const router = Router();

  // POST /api/auth/register (public). 201 created; 400 invalid credentials; 409 duplicate email.
  router.post("/register", async (req, res) => {
    const { email, password } = req.body ?? {};
    const hasEmail = typeof email === "string" && email.trim().length > 0;
    // Reject passwords bcrypt would silently truncate before hashing.
    const hasPassword = typeof password === "string" && password.length > 0 && !bcrypt.truncates(password);
    if (!hasEmail || !hasPassword) {
      res.status(400).json({ error: "Provide an email and a password of 1 to 72 bytes." });
      return;
    }

    const hash = await bcrypt.hash(password, 12);
    // Let the unique email constraint settle competing registrations; return only public fields.
    const result = await pool.query(
      `INSERT INTO users (email, password_hash) VALUES ($1, $2)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, email, role`,
      [normalizeEmail(email), hash],
    );
    if (result.rows.length === 0) {
      res.status(409).json({ error: "Email already registered." });
      return;
    }
    res.status(201).json(result.rows[0]);
  });

  // POST /api/auth/login (public). 200 token; 401 unknown account or invalid credentials.
  router.post("/login", async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string" || bcrypt.truncates(password)) {
      res.status(401).json(invalidCredentials);
      return;
    }
    // Look up the normalized email and compare against the saved hash rather than storing passwords.
    const result = await pool.query(
      "SELECT id, password_hash FROM users WHERE email = $1",
      [normalizeEmail(email)],
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      res.status(401).json(invalidCredentials);
      return;
    }
    const token = await issueAccessToken(user.id);
    res.json({ token });
  });

  return router;
}
