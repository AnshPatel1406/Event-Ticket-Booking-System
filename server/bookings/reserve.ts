import type { Pool } from "pg";

export async function reserveTickets(pool: Pool, eventId: string, buyerId: string, tickets: number) {
  // Only the updated event can supply the price and ID for the booking.
  const result = await pool.query<{ id: string }>(
    `WITH reserved AS (
       UPDATE events SET seats_available = seats_available - $1
       WHERE id = $2 AND starts_at > CURRENT_TIMESTAMP AND seats_available >= $1
       RETURNING id, price_minor
     )
     INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor)
     SELECT $3, id, $1, price_minor FROM reserved
     RETURNING id`,
    [tickets, eventId, buyerId],
  );
  return result.rows[0] ?? null;
}
