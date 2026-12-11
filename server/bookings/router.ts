import { Router } from "express";
import type { Pool } from "pg";
import { requireAuth } from "../auth/require-auth.ts";

import { cancelBooking } from "./cancel.ts";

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
    const outcome = await cancelBooking(pool, req.params.id, res.locals.userId);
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
