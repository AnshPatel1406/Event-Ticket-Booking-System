import bcrypt from "bcryptjs";
import { Router } from "express";
import { SignJWT } from "jose";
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

  router.post("/login", async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string" || bcrypt.truncates(password)) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }
    const result = await pool.query("SELECT id, password_hash FROM users WHERE email = $1", [
      email.trim().toLowerCase(),
    ]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }
    const secret = new TextEncoder().encode(process.env.JWT_SECRET);
    if (secret.byteLength < 32) throw new Error("JWT_SECRET must contain at least 32 bytes.");
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(user.id)
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(secret);
    res.json({ token });
  });

  return router;
}
