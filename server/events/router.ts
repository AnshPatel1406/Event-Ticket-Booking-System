import { Router } from "express";
import type { Pool } from "pg";
import { requireAuth } from "../auth/require-auth.ts";

export function createEventsRouter(pool: Pool) {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (_req, res) => {
    const result = await pool.query(
      `SELECT id, code, name, venue, category, starts_at AS "startsAt",
              price_minor AS "priceMinor", seats_available AS "seatsAvailable"
       FROM events
       WHERE starts_at > CURRENT_TIMESTAMP
       ORDER BY starts_at, id`,
    );
    res.json(result.rows);
  });
  router.post("/", async (req, res) => {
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

  router.post("/:id/book", async (req, res) => {
    const tickets = req.body?.tickets;
    if (!Number.isInteger(tickets) || tickets < 1 || tickets > 2_147_483_647) {
      res.status(400).json({ error: "Tickets must be a positive whole number within the event capacity." });
      return;
    }
    const result = await pool.query(
      `WITH reserved AS (
         UPDATE events SET seats_available = seats_available - $1
         WHERE id = $2 AND starts_at > CURRENT_TIMESTAMP AND seats_available >= $1
         RETURNING id, price_minor
       )
       INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor)
       SELECT $3, id, $1, price_minor FROM reserved
       RETURNING id`,
      [tickets, req.params.id, res.locals.userId],
    );
    if (!result.rowCount) {
      res.status(409).json({ error: "The event is unavailable or has too few seats remaining." });
      return;
    }
    res.status(201).json(result.rows[0]);
  });
  return router;
}
