// Serves private purchase history and cancellation requests.
// Mounted by app.ts at /api/bookings; archived events remain available to receipts.
import { Router } from "express";
import type { Pool } from "pg";
import { requireAuth } from "../auth/require-auth.ts";
import { bookingHistory } from "./history.ts";
import { cancelBooking } from "./cancel.ts";

// Apply authentication to the whole router so both operations use the verified buyer.
export function createBookingsRouter(pool: Pool) {
  const router = Router();
  router.use(requireAuth);

  // GET /api/bookings/me (logged-in). 200 receipt list; 401 invalid session.
  router.get("/me", async (_req, res) => {
    const receipts = await bookingHistory(pool, res.locals.userId);
    res.json(receipts);
  });

  // POST /api/bookings/:id/cancel (logged-in). 200 cancelled; 401, 404 or 409 on rejection.
  router.post("/:id/cancel", async (req, res) => {
    const outcome = await cancelBooking(pool, req.params.id, res.locals.userId);
    // Hide another buyer's receipt behind the same response as an unknown ID.
    if (!outcome.owned) {
      res.status(404).json({ error: "Booking not found." });
      return;
    }
    if (!outcome.id) {
      res.status(409).json({ error: "Only confirmed bookings for upcoming events can be cancelled." });
      return;
    }
    res.json({ id: outcome.id, status: "cancelled" });
  });
  return router;
}
