// Serves private purchase history and cancellation requests.
// Mounted by app.ts at /api/bookings; archived events remain available to receipts.
import { Router } from "express";
import type { Pool } from "pg";
import { requireAuth } from "../auth/require-auth.ts";

import { cancelBooking } from "./cancel.ts";

// Apply authentication to the whole router so both operations use the verified buyer.
export function createBookingsRouter(pool: Pool) {
  const router = Router();
  router.use(requireAuth);

  // GET /api/bookings/me (logged-in). 200 receipt list; 401 invalid session.
  router.get("/me", async (_req, res) => {
    // Filter by buyer while joining event details; send the large integer total as exact text.
    const result = await pool.query(
      `SELECT b.id, b.event_id AS "eventId", e.name AS "eventName", e.venue,
              e.starts_at AS "startsAt", b.tickets, b.unit_price_minor AS "unitPriceMinor",
              b.total_minor::text AS "totalMinor", b.booked_at AS "bookedAt", b.status,
              CASE WHEN b.status = 'confirmed' THEN
                GREATEST(0, CEIL(EXTRACT(EPOCH FROM (b.booked_at + interval '30 seconds' - statement_timestamp())) * 1000))
                ELSE 0 END::integer AS "confirmationRemainingMs"
       FROM bookings b JOIN events e ON e.id = b.event_id
       WHERE b.user_id = $1
       UNION ALL
       SELECT r.id, r.event_id, e.name, e.venue, e.starts_at, r.tickets, NULL,
              '0', r.attempted_at, 'rejected', 0
       FROM booking_rejections r JOIN events e ON e.id = r.event_id
       WHERE r.user_id = $1
       ORDER BY "bookedAt" DESC, id`,
      [res.locals.userId],
    );
    res.json(result.rows);
  });

  // POST /api/bookings/:id/cancel (logged-in). 200 cancelled; 401, 404 or 409 on rejection.
  router.post("/:id/cancel", async (req, res) => {
    const outcome = await cancelBooking(pool, req.params.id, res.locals.userId);
    // Hide another buyer's receipt behind the same response as an unknown ID.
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
