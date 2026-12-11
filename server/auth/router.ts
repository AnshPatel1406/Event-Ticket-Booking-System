import bcrypt from "bcryptjs";
import { Router } from "express";
import type { Pool } from "pg";

export function createAuthRouter(pool: Pool) {
  const router = Router();

  router.post("/register", async (req, res) => {
    const { email, password } = req.body ?? {};
    const hasEmail = typeof email === "string" && email.trim().length > 0;
    const hasPassword = typeof password === "string" && password.length > 0 && !bcrypt.truncates(password);
    if (!hasEmail || !hasPassword) {
      res.status(400).json({ error: "Provide an email and a password of 1 to 72 bytes." });
      return;
    }

    const hash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO users (email, password_hash) VALUES ($1, $2)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, email, role`,
      [email.trim().toLowerCase(), hash],
    );
    if (result.rows.length === 0) {
      res.status(409).json({ error: "Email already registered." });
      return;
    }
    res.status(201).json(result.rows[0]);
  });

  return router;
}
