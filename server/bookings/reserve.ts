// Reserves tickets and writes the purchase receipt together.
// Called by the event booking route with the verified buyer ID.
import type { Pool } from "pg";

// A single SQL statement rolls back the seat deduction if inserting the receipt fails.
export async function reserveTickets(pool: Pool, eventId: string, buyerId: string, tickets: number) {
  const result = await pool.query<{ id: string | null; started: boolean }>(
    `WITH locked AS (
       -- Two buyers of the last seat take turns checking this row.
       SELECT id, starts_at, seats_available FROM events
       WHERE id = $2 AND archived_at IS NULL FOR UPDATE
     ), eligible AS MATERIALIZED (
       -- Check the clock after acquiring the lock. Both outcomes use this same instant.
       SELECT *, starts_at > clock_timestamp() AS upcoming FROM locked
     ), reserved AS (
       UPDATE events e SET seats_available = available.seats_available - $1
       FROM eligible available
       WHERE e.id = available.id AND available.upcoming AND available.seats_available >= $1
       RETURNING e.id, e.price_minor
     ), booked AS (
       -- Only a successful deduction creates a receipt, using the price when the seat was claimed.
       INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, booked_at)
       SELECT $3, id, $1, price_minor, clock_timestamp() FROM reserved
       RETURNING id
     ), rejected AS (
       -- Record a capacity conflict for the buyer's history without charging for tickets.
       INSERT INTO booking_rejections (user_id, event_id, tickets)
       SELECT $3, id, $1 FROM eligible WHERE upcoming AND seats_available < $1
     )
     SELECT (SELECT id FROM booked) AS id, NOT upcoming AS started FROM eligible`,
    [tickets, eventId, buyerId],
  );
  const event = result.rows[0];
  if (!event) return { error: "The event is unavailable." };
  if (event.id) return { id: event.id };
  if (event.started) return { error: "This event has already started." };
  return { error: "Not enough seats available." };
}
