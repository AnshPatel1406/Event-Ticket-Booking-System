// Cancels a purchase and returns its tickets in one database statement.
// Called by the bookings router after it identifies the signed-in buyer.
import type { Pool } from "pg";

// Separate unknown ownership from an ineligible receipt so the route can choose 404 or 409.
export async function cancelBooking(pool: Pool, bookingId: string, buyerId: string) {
  // Lock the event before checking the deadline; only a newly cancelled receipt restores seats.
  const result = await pool.query<{ owned: boolean; id: string | null }>(
    `WITH owned_event AS (
       SELECT e.id, e.starts_at, b.id AS booking_id
       FROM events e JOIN bookings b ON b.event_id = e.id
       WHERE b.id = CASE WHEN pg_input_is_valid($1, 'uuid') THEN $1::uuid END
         AND b.user_id = $2
       FOR UPDATE OF e
     ), cancelled AS (
       UPDATE bookings b SET status = 'cancelled' FROM owned_event e
       WHERE b.event_id = e.id AND b.id = e.booking_id AND b.user_id = $2
         AND b.status = 'confirmed' AND e.starts_at > clock_timestamp()
       RETURNING b.id, b.event_id, b.tickets
     ), restored AS (
       -- A repeat cancellation produces no cancelled row, so it returns no seats.
       UPDATE events e SET seats_available = e.seats_available + c.tickets
       FROM cancelled c WHERE e.id = c.event_id RETURNING c.id
     )
     SELECT EXISTS (SELECT 1 FROM owned_event) AS owned, (SELECT id FROM restored) AS id`,
    [bookingId, buyerId],
  );
  return result.rows[0];
}
