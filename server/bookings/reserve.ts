// Reserves tickets and writes the purchase receipt together.
// Called by the event booking route with the verified buyer ID.
import type { Pool } from "pg";

// A single SQL statement rolls back the seat deduction if inserting the receipt fails.
export async function reserveTickets(pool: Pool, eventId: string, buyerId: string, tickets: number) {
  // Only the updated event can supply the price and ID for the booking.
  const result = await pool.query<{ id: string | null; started: boolean }>(
    // Competing updates wait for the same row, then recheck how many seats remain.
    `WITH reserved AS (
       UPDATE events SET seats_available = seats_available - $1
       WHERE id = $2 AND archived_at IS NULL AND starts_at > CURRENT_TIMESTAMP AND seats_available >= $1
       RETURNING id, price_minor
     ), booked AS (
       INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor)
       SELECT $3, id, $1, price_minor FROM reserved
       RETURNING id
     )
     SELECT (SELECT id FROM booked) AS id, starts_at <= CURRENT_TIMESTAMP AS started
     FROM events WHERE id = $2 AND archived_at IS NULL`,
    [tickets, eventId, buyerId],
  );
  const event = result.rows[0];
  if (!event) return { error: "The event is unavailable." };
  if (event.id) return { id: event.id };
  return { error: event.started ? "This event has already started." : "Not enough seats available." };
}
