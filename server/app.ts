import express from "express";
import { requireAuth } from "./auth/require-auth.js";
import type { Pool } from "pg";
import { createAuthRouter } from "./auth/router.js";

export function createApp(pool: Pool) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", createAuthRouter(pool));
  app.get("/api/events", requireAuth, (_req, res) => {
    res.json([]);
  });
  app.post("/api/events", requireAuth, async (req, res) => {
    const account = await pool.query("SELECT role FROM users WHERE id = $1", [res.locals.userId]);
    if (account.rows[0]?.role !== "admin") {
      res.status(403).json({ error: "Admin access required." });
      return;
    }
    const { code, name, venue, category, startsAt, priceMinor, seatsAvailable } = req.body ?? {};
    const hasDetails = [code, name, venue, category].every(value => typeof value === "string" && value.trim());
    const hasTime = typeof startsAt === "string" && Number.isFinite(Date.parse(startsAt));
    const validCounts = [priceMinor, seatsAvailable].every(value =>
      Number.isInteger(value) && value >= 0 && value <= 2147483647);
    if (!hasDetails || !hasTime || !validCounts) {
      res.status(400).json({ error: "Invalid event details." });
      return;
    }
    const result = await pool.query(
      `INSERT INTO events (code, name, venue, category, starts_at, price_minor, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (code) DO NOTHING RETURNING id`,
      [code.trim(), name.trim(), venue.trim(), category.trim(), new Date(startsAt), priceMinor, seatsAvailable],
    );
    if (!result.rows.length) {
      res.status(409).json({ error: "Event code already exists." });
      return;
    }
    res.status(201).json(result.rows[0]);
  });
  return app;
}
