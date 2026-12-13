// Read a buyer's receipts and unsuccessful seat requests for My Bookings.
import type { Pool } from "pg";

// The database clock determines how much of the 30-second confirmation window remains.
export async function bookingHistory(pool: Pool, buyerId: string) {
  const result = await pool.query(
    `SELECT b.id, b.event_id AS "eventId", e.name AS "eventName", e.venue,
            e.starts_at AS "startsAt", b.tickets, b.unit_price_minor AS "unitPriceMinor",
            b.total_minor::text AS "totalMinor", b.booked_at AS "bookedAt", b.status,
            CASE WHEN b.status = 'confirmed' THEN
              GREATEST(0, CEIL(
                EXTRACT(EPOCH FROM (b.booked_at + interval '30 seconds' - statement_timestamp())) * 1000
              ))
              ELSE 0 END::integer AS "confirmationRemainingMs"
     FROM bookings b JOIN events e ON e.id = b.event_id
     WHERE b.user_id = $1
     UNION ALL
     -- A capacity rejection has no purchase price, charge, or confirmation wait.
     SELECT r.id, r.event_id, e.name, e.venue, e.starts_at, r.tickets, NULL,
            '0', r.attempted_at, 'rejected', 0
     FROM booking_rejections r JOIN events e ON e.id = r.event_id
     WHERE r.user_id = $1
     ORDER BY "bookedAt" DESC, id`,
    [buyerId],
  );
  return result.rows;
}
