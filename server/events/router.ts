import { Router, type RequestHandler } from "express";
import type { Pool } from "pg";
import { requireAuth } from "../auth/require-auth.ts";
import { reserveTickets } from "../bookings/reserve.ts";
import { addSeats } from "./add-seats.ts";
import { searchParameters } from "./search.ts";

function validCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 2147483647;
}

function positiveQuantity(value: unknown): value is number {
  return validCount(value) && value > 0;
}

function eventDetails(body: Record<string, unknown> | null | undefined) {
  const { code, name, venue, category, startsAt, priceMinor } = body ?? {};
  if (typeof code !== "string" || !code.trim() || typeof name !== "string" || !name.trim()
      || typeof venue !== "string" || !venue.trim() || typeof category !== "string" || !category.trim()
      || typeof startsAt !== "string" || !Number.isFinite(Date.parse(startsAt)) || !validCount(priceMinor)) {
    return null;
  }
  return [code.trim(), name.trim(), venue.trim(), category.trim(), new Date(startsAt), priceMinor];
}

export function createEventsRouter(pool: Pool) {
  const router = Router();
  router.use(requireAuth);
  async function isAdmin(userId: string) {
    const account = await pool.query("SELECT role FROM users WHERE id = $1", [userId]);
    return account.rows[0]?.role === "admin";
  }
  const requireAdmin: RequestHandler = async (_req, res, next) => {
    if (!(await isAdmin(res.locals.userId))) {
      res.status(403).json({ error: "Admin access required." });
      return;
    }
    next();
  };

  router.get(["/", "/search"], async (req, res) => {
    const params = searchParameters(req.path === "/" ? {} : req.query);
    if (!params) {
      res.status(400).json({ error: "Invalid event search range or filter." });
      return;
    }
    const result = await pool.query(
      `SELECT id, code, name, venue, category, starts_at AS "startsAt",
              price_minor AS "priceMinor", seats_available AS "seatsAvailable"
       FROM events
       WHERE archived_at IS NULL AND starts_at > CURRENT_TIMESTAMP
         AND ($1::text IS NULL OR strpos(lower(name), lower($1)) > 0)
         AND ($2::text IS NULL OR strpos(lower(venue), lower($2)) > 0)
         AND ($3::text IS NULL OR lower(category) = lower($3))
         AND ($4::timestamptz IS NULL OR starts_at >= $4)
         AND ($5::timestamptz IS NULL OR starts_at < $5)
         AND ($6::integer IS NULL OR price_minor >= $6)
         AND ($7::integer IS NULL OR price_minor <= $7)
       ORDER BY starts_at, id`, params,
    );
    res.set("Allow", await isAdmin(res.locals.userId) ? "GET, HEAD, POST" : "GET, HEAD");
    res.set("Cache-Control", "private, no-store").json(result.rows);
  });
  router.post("/", requireAdmin, async (req, res) => {
    const details = eventDetails(req.body);
    const seatsAvailable = req.body?.seatsAvailable;
    if (!details || !validCount(seatsAvailable)) {
      res.status(400).json({ error: "Invalid event details." });
      return;
    }
    const result = await pool.query(
      `INSERT INTO events (code, name, venue, category, starts_at, price_minor, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (code) DO NOTHING RETURNING id`,
      [...details, seatsAvailable],
    );
    if (!result.rows.length) {
      res.status(409).json({ error: "Event code already exists." });
      return;
    }
    res.status(201).json(result.rows[0]);
  });

  router.put("/:id", requireAdmin, async (req, res) => {
    const details = eventDetails(req.body);
    if (!details) {
      res.status(400).json({ error: "Invalid event details." });
      return;
    }
    try {
      const updated = await pool.query(
        `UPDATE events SET code = $1, name = $2, venue = $3, category = $4, starts_at = $5, price_minor = $6
         WHERE archived_at IS NULL AND id = CASE WHEN pg_input_is_valid($7, 'uuid') THEN $7::uuid END RETURNING id`,
        [...details, req.params.id],
      );
      if (!updated.rowCount) {
        res.status(404).json({ error: "Event not found." });
        return;
      }
      res.json(updated.rows[0]);
    } catch (error) {
      if (error instanceof Error && "constraint" in error && error.constraint === "events_code_key"
          && "code" in error && error.code === "23505") {
        res.status(409).json({ error: "Event code already exists." });
        return;
      }
      throw error;
    }
  });

  router.post("/:id/add-seats", requireAdmin, async (req, res) => {
    const seats = req.body?.seats;
    if (!positiveQuantity(seats)) {
      res.status(400).json({ error: "Seats must be a positive whole number within the event capacity." });
      return;
    }
    const result = await addSeats(pool, req.params.id, seats);
    res.status(result.status).json(result.body);
  });

  router.delete("/:id", requireAdmin, async (req, res) => {
    const archived = await pool.query(
      `UPDATE events SET archived_at = CURRENT_TIMESTAMP
       WHERE archived_at IS NULL AND id = CASE WHEN pg_input_is_valid($1, 'uuid') THEN $1::uuid END`,
      [req.params.id],
    );
    if (!archived.rowCount) {
      res.status(404).json({ error: "Event not found." });
      return;
    }
    res.sendStatus(204);
  });

  router.post("/:id/book", async (req, res) => {
    const tickets = req.body?.tickets;
    if (!positiveQuantity(tickets)) {
      res.status(400).json({ error: "Tickets must be a positive whole number within the event capacity." });
      return;
    }
    const booking = await reserveTickets(pool, req.params.id, res.locals.userId, tickets);
    if ("error" in booking) {
      res.status(409).json(booking);
      return;
    }
    res.status(201).json(booking);
  });
  return router;
}
