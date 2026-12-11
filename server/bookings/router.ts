import { Router } from "express";
import type { Pool } from "pg";
import { requireAuth } from "../auth/require-auth.ts";

export function createBookingsRouter(pool: Pool) {
  const router = Router();
  router.use(requireAuth);

  router.get("/me", async (_req, res) => {
    const result = await pool.query(
      `SELECT b.id, b.event_id AS "eventId", e.name AS "eventName", e.venue,
              e.starts_at AS "startsAt", b.tickets, b.unit_price_minor AS "unitPriceMinor",
              b.total_minor::text AS "totalMinor", b.booked_at AS "bookedAt", b.status
       FROM bookings b JOIN events e ON e.id = b.event_id
       WHERE b.user_id = $1
       ORDER BY b.booked_at DESC, b.id`,
      [res.locals.userId],
    );
    res.json(result.rows);
  });
  router.post("/:id/cancel", async (req, res) => {
    const result = await pool.query<{ owned: boolean; id: string | null }>(
      `WITH owned_event AS (
         SELECT e.id, e.starts_at, b.id AS booking_id FROM events e JOIN bookings b ON b.event_id = e.id
         WHERE b.id = CASE WHEN pg_input_is_valid($1, 'uuid') THEN $1::uuid END
           AND b.user_id = $2
         FOR UPDATE OF e
       ), cancelled AS (
         UPDATE bookings b SET status = 'cancelled' FROM owned_event e
         WHERE b.event_id = e.id AND b.id = e.booking_id AND b.user_id = $2
           AND b.status = 'confirmed' AND e.starts_at > clock_timestamp()
         RETURNING b.id, b.event_id, b.tickets
       ), restored AS (
         UPDATE events e SET seats_available = e.seats_available + c.tickets
         FROM cancelled c WHERE e.id = c.event_id RETURNING c.id
       )
       SELECT EXISTS (SELECT 1 FROM owned_event) AS owned, (SELECT id FROM restored) AS id`,
      [req.params.id, res.locals.userId],
    );
    const outcome = result.rows[0];
    if (!outcome.owned) {
      res.status(404).json({ error: "Booking not found." });
    } else if (!outcome.id) {
      res.status(409).json({ error: "Only confirmed bookings for upcoming events can be cancelled." });
    } else {
      res.json({ id: outcome.id, status: "cancelled" });
    }
  });
  return router;
}
