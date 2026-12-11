import express from "express";
import bcrypt from "bcryptjs";
import type { Pool } from "pg";

export function createApp(pool: Pool) {
  const app = express();
  app.use(express.json());
  app.post("/api/auth/register", async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || !email.trim() || typeof password !== "string" ||
        !password || bcrypt.truncates(password)) {
      res.status(400).json({ error: "Provide an email and a password of 1 to 72 bytes." });
      return;
    }

    const hash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO users (email, password_hash) VALUES ($1, $2)
       RETURNING id, email, role`,
      [email.trim().toLowerCase(), hash],
    );
    res.status(201).json(result.rows[0]);
  });
  return app;
}
