import type { Pool } from "pg";

export async function cancelBooking(pool: Pool, bookingId: string, buyerId: string) {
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
    [bookingId, buyerId],
  );
  return result.rows[0];
}
