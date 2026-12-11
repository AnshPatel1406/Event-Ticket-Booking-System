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
  return router;
}
